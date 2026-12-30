import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ProcessFailure, runProcess } from './process-runner.mjs'
import { clonePackageRepositories } from './clone-package-repositories.mjs'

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

let copies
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

function validateTddEvidence({
    redDiagnostic,
    greenSource,
    requiredAssertion,
}) {
    if (!/AssertionError|expected .* to/iu.test(redDiagnostic)) {
        throw new Error('RED must be caused by the intended assertion')
    }
    if (
        /syntax|parse|transform|dependency|configuration/iu.test(redDiagnostic)
    ) {
        throw new Error(
            'RED must not be caused by syntax, dependency, or configuration',
        )
    }
    if (!greenSource.includes(requiredAssertion)) {
        throw new Error('GREEN must retain the required assertion')
    }
    if (
        /\b(?:describe|it|test)\.(?:only|skip|skipIf|todo)\s*\(/u.test(
            greenSource,
        )
    ) {
        throw new Error('GREEN must not skip or focus the required test')
    }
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
    assert.match(
        output,
        pattern,
        `${id} did not expose the expected diagnostic`,
    )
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

async function withRemovedFile(path, action) {
    const original = await readFile(path, 'utf8')
    await rm(path)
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
    copies = await clonePackageRepositories({
        sources,
        destination: temporary,
        run,
    })
    for (const name of Object.keys(sources)) {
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
                    runNpm(
                        ['run', 'fixtures:consumers'],
                        copies.ui,
                        consumerEnvironment,
                    ),
                pattern:
                    /Vue 2\.6\.14 \+ webpack 4|Injected consumer render failure/iu,
            }),
    )
    await markRestored(consumerId, () =>
        runNpm(['run', 'fixtures:consumers'], copies.ui, consumerEnvironment),
    )

    const dependencyId = 'P0S1-T091-dependency-pollution'
    const coreManifest = join(copies.core, 'package.json')
    await withChangedFile(
        coreManifest,
        (content) => {
            const manifest = JSON.parse(content)
            manifest.dependencies = { 'injected-runtime': '1.0.0' }
            return `${JSON.stringify(manifest, null, 2)}\n`
        },
        () =>
            expectFailure({
                id: dependencyId,
                testId: 'P0S1-T091',
                repository: 'wj-core',
                command: () =>
                    runNpm(['run', 'check:dependencies'], copies.core),
                pattern:
                    /dependencies|package-lock|deep-equal|injected-runtime/iu,
            }),
    )
    await markRestored(dependencyId, () =>
        runNpm(['run', 'check:dependencies'], copies.core),
    )

    const peerId = 'P0S1-T091-peer-pollution'
    const uiManifest = join(copies.ui, 'package.json')
    await withChangedFile(
        uiManifest,
        (content) => {
            const manifest = JSON.parse(content)
            manifest.peerDependencies.vue = '^4.0.0'
            return `${JSON.stringify(manifest, null, 2)}\n`
        },
        () =>
            expectFailure({
                id: peerId,
                testId: 'P0S1-T091',
                repository: 'wj-ui',
                command: () => runNpm(['run', 'check:dependencies'], copies.ui),
                pattern: /peerDependencies|package-lock|deep-equal|vue/iu,
            }),
    )
    await markRestored(peerId, () =>
        runNpm(['run', 'check:dependencies'], copies.ui),
    )

    const publicCoreManifest = JSON.parse(
        await readFile(join(sources.core, 'package.json'), 'utf8'),
    )
    await writeFile(
        coreManifest,
        `${JSON.stringify(publicCoreManifest, null, 2)}\n`,
    )
    for (const legalFile of ['LICENSE', 'NOTICE']) {
        await writeFile(
            join(copies.core, legalFile),
            await readFile(join(sources.core, legalFile)),
        )
    }

    const changesetId = 'P0S1-T081-changeset-missing'
    const coreSource = join(copies.core, 'src', 'index.ts')
    const coreChangeset = join(
        copies.core,
        '.changeset',
        'failure-injection-missing-change.md',
    )
    await writeFile(
        coreChangeset,
        '---\n"@liyun-fe/wj-core": patch\n---\n\nInjected changeset.\n',
    )
    await withChangedFile(
        coreSource,
        (content) => `${content}\nexport const injectedPublicChange = true\n`,
        () =>
            withRemovedFile(coreChangeset, () =>
                expectFailure({
                    id: changesetId,
                    testId: 'P0S1-T081',
                    repository: 'wj-core',
                    command: () =>
                        runNpm(['run', 'check:changeset'], copies.core),
                    pattern: /require a Changeset/iu,
                }),
            ),
    )
    await markRestored(changesetId, () =>
        runNpm(['run', 'check:changeset'], copies.core),
    )

    const releaseId = 'P0S1-T083-release-protection'
    await withChangedFile(
        coreManifest,
        (content) => {
            const manifest = JSON.parse(content)
            manifest.publishConfig ??= {}
            manifest.publishConfig.registry = 'https://invalid.example/'
            return `${JSON.stringify(manifest, null, 2)}\n`
        },
        () =>
            expectFailure({
                id: releaseId,
                testId: 'P0S1-T083',
                repository: 'wj-core',
                command: () => runNpm(['run', 'release:publish'], copies.core),
                pattern: /public packages must target|publishConfig|registry/iu,
            }),
    )
    const unprotectedRelease = await runNpm(
        ['run', 'release:publish'],
        copies.core,
    )
    assert.notEqual(unprotectedRelease.code, 0)
    assert.equal(unprotectedRelease.timedOut, false)
    assert.match(diagnostic(unprotectedRelease), /protected CI release job/iu)
    results.find((entry) => entry.id === releaseId).restored = true

    const penetrationId = 'P0S1-T052-source-penetration'
    await withChangedFile(
        uiManifest,
        (content) => {
            const manifest = JSON.parse(content)
            manifest.dependencies = { '@liyun-fe/wj-core': 'file:../wj-core' }
            return `${JSON.stringify(manifest, null, 2)}\n`
        },
        () =>
            expectFailure({
                id: penetrationId,
                testId: 'P0S1-T052',
                repository: 'wj-ui',
                command: () => runNpm(['run', 'check:foundation'], copies.ui),
                pattern: /file|link|workspace/iu,
            }),
    )
    await markRestored(penetrationId, () =>
        runNpm(['run', 'check:foundation'], copies.ui),
    )

    const skipId = 'P0S1-T062-skip-bypass'
    await withAddedFile(
        join(copies.ui, 'tests', '__skipped_required.test.ts'),
        "import { test } from 'vitest'\n\ntest.skip('required behavior', () => {})\n",
        () =>
            expectFailure({
                id: skipId,
                testId: 'P0S1-T062',
                repository: 'wj-ui',
                command: () => runNpm(['run', 'check:regressions'], copies.ui),
                pattern: /must not focus or skip required tests|test\.skip/iu,
            }),
    )
    await markRestored(skipId, () =>
        runNpm(['run', 'check:regressions'], copies.ui),
    )

    const fakeRedId = 'P0S1-T102-fake-red'
    await withAddedFile(
        join(copies.editor, 'tests', '__fake_red.test.ts'),
        "import { test } from 'vitest'\n\ntest('invalid syntax is not RED', () => {\n  const = true\n})\n",
        async () => {
            const result = await runNpm(['run', 'test'], copies.editor)
            const output = diagnostic(result)
            assert.notEqual(result.code, 0, `${fakeRedId} unexpectedly passed`)
            assert.equal(result.timedOut, false)
            assert.match(output, /syntax|parse|transform|Expected identifier/iu)
            assert.doesNotMatch(output, /AssertionError|expected .* to/iu)
            assert.throws(
                () =>
                    validateTddEvidence({
                        redDiagnostic: output,
                        greenSource: 'expect(actual).toBe(false)',
                        requiredAssertion: 'expect(actual).toBe(false)',
                    }),
                /RED must be caused by the intended assertion/iu,
            )
            results.push({
                id: fakeRedId,
                testId: 'P0S1-T102',
                repository: 'editor',
                exitCode: result.code,
                signal: result.signal,
                diagnostic: output.slice(-2000),
                restored: false,
            })
        },
    )
    await markRestored(fakeRedId, () => runNpm(['run', 'test'], copies.editor))
    const assertionRed = 'AssertionError: expected true to be false'
    assert.throws(
        () =>
            validateTddEvidence({
                redDiagnostic: assertionRed,
                greenSource: "test('behavior', () => {})",
                requiredAssertion: 'expect(actual).toBe(false)',
            }),
        /retain the required assertion/iu,
    )
    assert.throws(
        () =>
            validateTddEvidence({
                redDiagnostic: assertionRed,
                greenSource: 'expect(actual).toBe(true)',
                requiredAssertion: 'expect(actual).toBe(false)',
            }),
        /retain the required assertion/iu,
    )
    validateTddEvidence({
        redDiagnostic: assertionRed,
        greenSource: 'expect(actual).toBe(false)',
        requiredAssertion: 'expect(actual).toBe(false)',
    })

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
    assert.deepEqual(
        results.map((entry) => entry.id).sort(),
        expectedScenarioIds,
    )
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
