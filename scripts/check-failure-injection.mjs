import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const workspace = resolve(root, '..')
const npmCli = process.env.npm_execpath
assert.ok(
  npmCli,
  'npm_execpath is required; run through npm run check:failure-injection',
)

const sources = {
  core: resolve(process.env.WJ_CORE_ROOT ?? join(workspace, 'wj-core')),
  editor: resolve(process.env.WJ_EDITOR_ROOT ?? join(workspace, 'editor')),
  ui: root,
}
const temporary = await mkdtemp(join(tmpdir(), 'wj-failure-injection-'))
const temporaryBase = resolve(tmpdir())
assert.ok(
  resolve(temporary).startsWith(`${temporaryBase}\\`) ||
    process.platform !== 'win32',
)

const copies = Object.fromEntries(
  Object.keys(sources).map((name) => [name, join(temporary, name)]),
)
const results = []

async function run(command, args, options = {}) {
  try {
    return await runProcess(command, args, {
      cwd: options.cwd,
      env: { ...process.env, ...options.env },
      capture: true,
      timeoutMs: options.timeoutMs ?? 180_000,
    })
  } catch (error) {
    if (!(error instanceof ProcessFailure)) throw error
    return error
  }
}

async function runNpm(args, cwd, env) {
  return run(process.execPath, [npmCli, ...args], { cwd, env })
}

function diagnostic(result) {
  return `${result.stdout}\n${result.stderr}`.trim()
}

async function expectSuccess(id, command) {
  const result = await command()
  assert.equal(
    result.code,
    0,
    `${id} recovery failed with signal ${result.signal ?? 'none'}:\n${diagnostic(result)}`,
  )
  return result
}

async function expectFailure({ id, testId, repository, command, pattern }) {
  const result = await command()
  const output = diagnostic(result)
  assert.notEqual(result.code, 0, `${id} unexpectedly passed`)
  assert.equal(result.timedOut, false, `${id} timed out instead of failing`)
  assert.match(output, pattern, `${id} did not expose the expected diagnostic`)
  results.push({
    id,
    testId,
    repository,
    exitCode: result.code,
    signal: result.signal,
    diagnostic: output.slice(-2000),
    restored: false,
  })
}

async function withAddedFile(path, content, action) {
  await writeFile(path, content)
  try {
    await action()
  } finally {
    await rm(path, { force: true })
  }
}

async function withChangedFile(path, change, action) {
  const original = await readFile(path, 'utf8')
  const changed = change(original)
  assert.notEqual(changed, original, `fault mutation did not change ${path}`)
  await writeFile(path, changed)
  try {
    await action()
  } finally {
    await writeFile(path, original)
  }
}

async function markRestored(id, command) {
  await expectSuccess(`${id} recovery`, command)
  const result = results.find((entry) => entry.id === id)
  assert.ok(result)
  result.restored = true
}

const sourceStatuses = Object.fromEntries(
  await Promise.all(
    Object.entries(sources).map(async ([name, directory]) => {
      const result = await run(
        'git',
        ['status', '--porcelain=v1', '--untracked-files=all'],
        { cwd: directory },
      )
      assert.equal(result.code, 0, diagnostic(result))
      return [name, result.stdout]
    }),
  ),
)

try {
  for (const [name, source] of Object.entries(sources)) {
    const clone = await run(
      'git',
      ['clone', '--quiet', '--no-hardlinks', source, copies[name]],
      { cwd: temporary },
    )
    assert.equal(clone.code, 0, diagnostic(clone))
    const install = await runNpm(
      ['ci', '--ignore-scripts', '--no-audit', '--no-fund'],
      copies[name],
    )
    assert.equal(install.code, 0, diagnostic(install))
  }

  const lintId = 'P0S1-T047-lint'
  await withAddedFile(
    join(copies.core, 'src', '__failure_lint.ts'),
    'const unusedValue = 1\n',
    () =>
      expectFailure({
        id: lintId,
        testId: 'P0S1-T047',
        repository: 'wj-core',
        command: () => runNpm(['run', 'verify'], copies.core),
        pattern: /verify stage lint failed/iu,
      }),
  )
  await markRestored(lintId, () => runNpm(['run', 'verify'], copies.core))

  const typeId = 'P0S1-T048-type'
  await withAddedFile(
    join(copies.core, 'src', '__failure_type.ts'),
    'export const invalidType: string = 1\n',
    () =>
      expectFailure({
        id: typeId,
        testId: 'P0S1-T048',
        repository: 'wj-core',
        command: () => runNpm(['run', 'typecheck'], copies.core),
        pattern: /Type 'number' is not assignable to type 'string'/iu,
      }),
  )
  await markRestored(typeId, () => runNpm(['run', 'typecheck'], copies.core))

  const testId = 'P0S1-T048-test'
  await withAddedFile(
    join(copies.editor, 'tests', '__failure.test.ts'),
    "import { expect, test } from 'vitest'\n\ntest('injected failure', () => {\n  expect(true).toBe(false)\n})\n",
    () =>
      expectFailure({
        id: testId,
        testId: 'P0S1-T048',
        repository: 'editor',
        command: () => runNpm(['run', 'test'], copies.editor),
        pattern: /injected failure|expected false to be true/iu,
      }),
  )
  await markRestored(testId, () => runNpm(['run', 'test'], copies.editor))

  const buildId = 'P0S1-T048-build'
  const coreContract = join(copies.core, 'config', 'package-contract.mjs')
  await withChangedFile(
    coreContract,
    (content) =>
      content.replace(
        "source: 'src/index.ts'",
        "source: 'src/__missing_entry.ts'",
      ),
    () =>
      expectFailure({
        id: buildId,
        testId: 'P0S1-T048',
        repository: 'wj-core',
        command: () => runNpm(['run', 'build'], copies.core),
        pattern: /Could not resolve entry module|__missing_entry/iu,
      }),
  )
  await markRestored(buildId, () => runNpm(['run', 'build'], copies.core))

  const exportsId = 'P0S1-T049-exports'
  await withChangedFile(
    coreContract,
    (content) =>
      content.replace(
        "import: './dist/index.js'",
        "import: './dist/missing.js'",
      ),
    () =>
      expectFailure({
        id: exportsId,
        testId: 'P0S1-T049',
        repository: 'wj-core',
        command: () => runNpm(['run', 'package:smoke'], copies.core),
        pattern: /missing\.js|ERR_MODULE_NOT_FOUND/iu,
      }),
  )
  await markRestored(exportsId, () =>
    runNpm(['run', 'package:smoke'], copies.core),
  )

  const declarationId = 'P0S1-T049-declaration'
  await withChangedFile(
    coreContract,
    (content) =>
      content.replace(
        "types: './dist/index.d.ts'",
        "types: './dist/missing.d.ts'",
      ),
    () =>
      expectFailure({
        id: declarationId,
        testId: 'P0S1-T049',
        repository: 'wj-core',
        command: () => runNpm(['run', 'package:smoke'], copies.core),
        pattern: /missing\.d\.ts|ERR_ASSERTION/iu,
      }),
  )
  await markRestored(declarationId, () =>
    runNpm(['run', 'package:smoke'], copies.core),
  )

  const packId = 'P0S1-T049-pack'
  await withChangedFile(
    coreContract,
    (content) =>
      content.replace(
        "consumerFiles: ['dist', 'README.md', 'CHANGELOG.md']",
        "consumerFiles: ['dist', 'README.md', 'CHANGELOG.md', 'tests']",
      ),
    () =>
      expectFailure({
        id: packId,
        testId: 'P0S1-T049',
        repository: 'wj-core',
        command: () => runNpm(['run', 'pack'], copies.core),
        pattern: /tests|deep-equal/iu,
      }),
  )
  await markRestored(packId, () => runNpm(['run', 'pack'], copies.core))

  const consumerId = 'P0S1-T050-consumer-render'
  const consumerEntry = join(
    copies.ui,
    'fixtures',
    'consumers',
    'vue26-webpack4',
    'src',
    'main.js',
  )
  const consumerEnvironment = {
    WJ_CORE_ROOT: copies.core,
    WJ_EDITOR_ROOT: copies.editor,
  }
  await withChangedFile(
    consumerEntry,
    (content) =>
      content.replace(
        'Vue 2.6.14 + webpack 4',
        'Injected consumer render failure',
      ),
    () =>
      expectFailure({
        id: consumerId,
        testId: 'P0S1-T050',
        repository: 'wj-ui/vue26-webpack4',
        command: () =>
          runNpm(['run', 'fixtures:consumers'], copies.ui, consumerEnvironment),
        pattern: /Vue 2\.6\.14 \+ webpack 4|Injected consumer render failure/iu,
      }),
  )
  await markRestored(consumerId, () =>
    runNpm(['run', 'fixtures:consumers'], copies.ui, consumerEnvironment),
  )

  assert.equal(
    results.every((result) => result.restored),
    true,
  )
  const regressionCatalog = JSON.parse(
    await readFile(join(root, 'regressions', 'catalog.json'), 'utf8'),
  )
  const expectedScenarioIds = regressionCatalog.cases
    .filter((entry) => entry.gate === 'check:failure-injection')
    .map((entry) => entry.id)
    .sort()
  assert.deepEqual(results.map((entry) => entry.id).sort(), expectedScenarioIds)
  for (const [name, directory] of Object.entries(sources)) {
    const status = await run(
      'git',
      ['status', '--porcelain=v1', '--untracked-files=all'],
      { cwd: directory },
    )
    assert.equal(status.code, 0, diagnostic(status))
    assert.equal(status.stdout, sourceStatuses[name])
  }

  await mkdir(join(root, 'reports'), { recursive: true })
  await writeFile(
    join(root, 'reports', 'failure-injection.json'),
    `${JSON.stringify(
      {
        format: 'wj-failure-injection/v1',
        sourceStatusesPreserved: true,
        temporaryCopies: Object.keys(copies),
        results,
      },
      null,
      2,
    )}\n`,
  )
} finally {
  assert.ok(
    resolve(temporary).startsWith(`${temporaryBase}\\`) ||
      process.platform !== 'win32',
  )
  await rm(temporary, { recursive: true, force: true })
}
