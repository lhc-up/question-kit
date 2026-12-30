import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import {
    authorizeUiUpgrade,
    createProviderDelivery,
    providerPackageNames,
    scanUiSourceBoundary,
} from './cross-package-contract.mjs'
import { runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const workspace = resolve(root, '..')
const npmCli = process.env.npm_execpath
assert.ok(
    npmCli,
    'npm_execpath is required; run through npm run check:cross-package',
)

const providers = [
    {
        packageName: '@liyun-fe/wj-core',
        root: resolve(process.env.WJ_CORE_ROOT ?? join(workspace, 'wj-core')),
    },
    {
        packageName: '@liyun-fe/editor',
        root: resolve(process.env.WJ_EDITOR_ROOT ?? join(workspace, 'editor')),
    },
]
const targetVersion = '0.0.1-alpha.0'
const temporary = await mkdtemp(join(tmpdir(), 'wj-cross-package-'))
const results = []

async function runNpm(args, cwd, capture = false) {
    return runProcess(process.execPath, [npmCli, ...args], {
        cwd,
        capture,
        timeoutMs: 120_000,
    })
}

async function packPackage(directory, manifest, files) {
    await mkdir(join(directory, 'dist'), { recursive: true })
    await writeFile(
        join(directory, 'package.json'),
        `${JSON.stringify(manifest, null, 2)}\n`,
    )
    for (const [name, content] of Object.entries(files)) {
        await writeFile(join(directory, 'dist', name), content)
    }
    const artifacts = join(directory, 'artifacts')
    await mkdir(artifacts)
    const result = await runNpm(
        ['pack', '--json', '--pack-destination', artifacts],
        directory,
        true,
    )
    const [packResult] = JSON.parse(result.stdout)
    return { ...packResult, tarball: join(artifacts, packResult.filename) }
}

function providerManifest(packageName, version) {
    return {
        name: packageName,
        version,
        private: true,
        type: 'module',
        exports: {
            '.': {
                types: './dist/index.d.ts',
                import: './dist/index.js',
            },
        },
        files: ['dist'],
    }
}

async function runJointFixture({
    targetProvider,
    providerPacks,
    uiPack,
    expectedValue,
}) {
    const fixture = join(
        temporary,
        `fixture-${targetProvider.packageName.split('/').at(-1)}`,
    )
    await mkdir(fixture)
    const dependencies = Object.fromEntries(
        providerPacks.map((entry) => [
            entry.name,
            pathToFileURL(entry.tarball).href,
        ]),
    )
    dependencies['@liyun-fe/wj-ui'] = pathToFileURL(uiPack.tarball).href
    await writeFile(
        join(fixture, 'package.json'),
        `${JSON.stringify({ private: true, type: 'module', dependencies }, null, 2)}\n`,
    )
    await writeFile(
        join(fixture, 'fixture.mjs'),
        `import assert from 'node:assert/strict'\nimport { uiContractProbe } from '@liyun-fe/wj-ui'\nassert.equal(uiContractProbe, ${JSON.stringify(expectedValue)})\n`,
    )
    await runNpm(
        [
            'install',
            '--package-lock-only',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
        ],
        fixture,
    )
    await runNpm(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], fixture)
    await runProcess(process.execPath, ['fixture.mjs'], { cwd: fixture })

    const graph = JSON.parse(
        (await runNpm(['ls', '--all', '--json'], fixture, true)).stdout,
    )
    assert.equal(graph.problems, undefined)
    assert.equal(
        graph.dependencies[targetProvider.packageName].version,
        targetVersion,
    )
}

try {
    const sourceBoundary = await scanUiSourceBoundary({
        uiSourceRoot: join(root, 'src'),
        providers,
    })

    const copiedSourceRoot = join(temporary, 'copied-source', 'src')
    await mkdir(copiedSourceRoot, { recursive: true })
    await writeFile(
        join(copiedSourceRoot, 'copied.ts'),
        await readFile(join(providers[0].root, 'src', 'index.ts')),
    )
    await assert.rejects(
        scanUiSourceBoundary({ uiSourceRoot: copiedSourceRoot, providers }),
        /copies provider source/u,
    )

    const internalImportRoot = join(temporary, 'internal-import', 'src')
    await mkdir(internalImportRoot, { recursive: true })
    await writeFile(
        join(internalImportRoot, 'internal.ts'),
        "import '@liyun-fe/editor/src/internal.js'\n",
    )
    await assert.rejects(
        scanUiSourceBoundary({ uiSourceRoot: internalImportRoot, providers }),
        /imports unpublished internal path/u,
    )

    for (const targetProvider of providers) {
        const contractId = `${targetProvider.packageName}:cross-package-probe`
        const requirements = [
            {
                packageName: targetProvider.packageName,
                version: targetVersion,
                contractId,
            },
        ]
        const uiDependencies = Object.fromEntries(
            providerPackageNames.map((packageName) => [
                packageName,
                packageName === targetProvider.packageName
                    ? targetVersion
                    : '0.0.0',
            ]),
        )

        assert.throws(
            () =>
                authorizeUiUpgrade({
                    dependencies: uiDependencies,
                    requirements,
                    deliveries: [],
                }),
            /not delivered/u,
        )

        const providerPacks = []
        let targetPack
        for (const provider of providers) {
            const version =
                provider === targetProvider ? targetVersion : '0.0.0'
            const value = `${provider.packageName}@${version}`
            const pack = await packPackage(
                join(
                    temporary,
                    `${targetProvider.packageName.split('/').at(-1)}-${provider.packageName.split('/').at(-1)}`,
                ),
                providerManifest(provider.packageName, version),
                {
                    'index.js':
                        provider === targetProvider
                            ? `export const crossPackageContractProbe = ${JSON.stringify(value)}\n`
                            : 'export {}\n',
                    'index.d.ts':
                        provider === targetProvider
                            ? 'export declare const crossPackageContractProbe: string\n'
                            : 'export {}\n',
                },
            )
            providerPacks.push({ name: provider.packageName, ...pack })
            if (provider === targetProvider) targetPack = pack
        }

        const delivery = await createProviderDelivery({
            packageName: targetProvider.packageName,
            version: targetVersion,
            contractIds: [contractId],
            tarball: targetPack.tarball,
            integrity: targetPack.integrity,
            gates: { verify: 'pass', pack: 'pass', 'package-smoke': 'pass' },
        })
        const authorization = authorizeUiUpgrade({
            dependencies: uiDependencies,
            requirements,
            deliveries: [delivery],
        })
        assert.equal(authorization.status, 'ready')

        const expectedValue = `${targetProvider.packageName}@${targetVersion}`
        const uiPack = await packPackage(
            join(
                temporary,
                `ui-${targetProvider.packageName.split('/').at(-1)}`,
            ),
            {
                name: '@liyun-fe/wj-ui',
                version: targetVersion,
                private: true,
                type: 'module',
                exports: {
                    '.': {
                        types: './dist/index.d.ts',
                        import: './dist/index.js',
                    },
                },
                files: ['dist'],
                dependencies: uiDependencies,
            },
            {
                'index.js': `export { crossPackageContractProbe as uiContractProbe } from '${targetProvider.packageName}'\n`,
                'index.d.ts': `export { crossPackageContractProbe as uiContractProbe } from '${targetProvider.packageName}'\n`,
            },
        )
        await runJointFixture({
            targetProvider,
            providerPacks,
            uiPack,
            expectedValue,
        })
        results.push({
            testId: 'P0S1-T058',
            provider: targetProvider.packageName,
            targetVersion,
            blockedBeforeDelivery: true,
            authorization,
            jointFixture: 'pass',
        })
    }

    await mkdir(join(root, 'reports'), { recursive: true })
    await writeFile(
        join(root, 'reports', 'cross-package-contract.json'),
        `${JSON.stringify(
            {
                format: 'wj-cross-package-contract/v1',
                sourceBoundary,
                negativeScenarios: {
                    undeliveredContract: 'pass',
                    copiedProviderSource: 'pass',
                    unpublishedInternalImport: 'pass',
                },
                results,
            },
            null,
            2,
        )}\n`,
    )
} finally {
    await rm(temporary, { recursive: true, force: true })
}
