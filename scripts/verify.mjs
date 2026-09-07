import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const npmCli = process.env.npm_execpath
const stages = Object.freeze([
  'check:foundation',
  'check:ci',
  'lint',
  'format:check',
  'typecheck',
  'test',
  'check:changeset',
  'check:changeset:behavior',
  'check:release',
  'check:release:completion',
  'build',
  'check:build',
  'pack',
  'check:publish',
  'check:package',
  'check:quality',
  'check:dependencies',
  'check:api',
  'check:api:compatibility',
  'check:yalc',
  'package:smoke',
])

if (!npmCli) {
  throw new Error(
    'npm_execpath is required; run this command through npm run verify',
  )
}

async function verifyStep3Traceability() {
  const traceability = JSON.parse(
    await readFile(join(root, 'tests', 'step3', 'traceability.json'), 'utf8'),
  )
  assert.equal(traceability.schemaVersion, 1)
  assert.equal(traceability.step, 'Step 3')

  const step3Files = (await readdir(join(root, 'tests', 'step3')))
    .filter((name) => name.endsWith('.test.ts'))
    .map((name) => join(root, 'tests', 'step3', name))
  step3Files.push(join(root, 'tests', 'public-api.test.ts'))
  const sources = await Promise.all(
    step3Files.map((file) => readFile(file, 'utf8')),
  )
  const executableTestIds = new Set(
    sources.flatMap((source) =>
      [...source.matchAll(/RT-S3-T\d{3}/gu)].map((m) => m[0]),
    ),
  )
  const declaredTestIds = new Set(traceability.testIds)
  assert.deepEqual([...declaredTestIds].sort(), [...executableTestIds].sort())

  for (const [requirementId, mapping] of Object.entries({
    ...traceability.requirements,
    ...traceability.inventory,
  })) {
    assert.match(requirementId, /^RT-(?:S3-R|B|X|Q|H)\d{3}$/u)
    assert.ok(Array.isArray(mapping.tests) && mapping.tests.length > 0)
    for (const testId of mapping.tests) {
      assert.ok(
        declaredTestIds.has(testId) && executableTestIds.has(testId),
        `${requirementId} references a non-executable test ${testId}`,
      )
    }
  }

  const publicApiSource = await readFile(
    join(root, 'tests', 'public-api.test.ts'),
    'utf8',
  )
  assert.match(publicApiSource, /createEditor/u)
  assert.match(publicApiSource, /createRichTextValue/u)
}

await verifyStep3Traceability()

for (const stage of stages) {
  try {
    await runProcess(process.execPath, [npmCli, 'run', stage])
  } catch (error) {
    if (!(error instanceof ProcessFailure)) throw error
    console.error(
      `verify stage ${stage} failed with code ${error.code ?? 'null'} and signal ${error.signal ?? 'none'}${error.timedOut ? ` after ${error.timeoutMs}ms timeout` : ''}`,
    )
    process.exitCode = error.code ?? 1
    break
  }
}
