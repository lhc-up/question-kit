import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    planPostVerificationActions,
    releaseCompletionContract,
    validatePublishedArtifact,
} from '../config/release-completion.mjs'
import { runProcess } from './process-runner.mjs'
import { retryRegistryView } from './registry-propagation.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.equal(
    manifest.private,
    false,
    'Public onboarding must complete before registry verification',
)
assert.equal(
    manifest.publishConfig?.registry,
    releaseCompletionContract.registry,
)

function option(name) {
    const index = process.argv.indexOf(name)
    if (index === -1) return undefined
    assert.ok(process.argv[index + 1], `${name} requires a value`)
    return process.argv[index + 1]
}

const version = option('--version') ?? manifest.version
const integrity = option('--integrity')
assert.ok(integrity, '--integrity is required')
const npmCli = process.env.npm_execpath
assert.ok(
    npmCli,
    'npm_execpath is required; run through npm run release:verify-published',
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-published-package-'))

function exportTargets(value) {
    if (typeof value === 'string') return [value]
    if (!value || typeof value !== 'object') return []
    return Object.values(value).flatMap(exportTargets)
}

try {
    const specification = `${manifest.name}@${version}`
    const view = await retryRegistryView(() =>
        runProcess(
            process.execPath,
            [
                npmCli,
                'view',
                specification,
                '--json',
                '--registry',
                releaseCompletionContract.registry,
            ],
            { cwd: temporary, capture: true, timeoutMs: 60_000 },
        ),
    )
    const remoteManifest = JSON.parse(view.stdout)
    await writeFile(
        join(temporary, 'package.json'),
        `${JSON.stringify({ private: true, type: 'module' }, null, 2)}\n`,
    )
    await runProcess(
        process.execPath,
        [
            npmCli,
            'install',
            '--save-exact',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
            '--registry',
            releaseCompletionContract.registry,
            specification,
        ],
        { cwd: temporary, timeoutMs: 120_000 },
    )

    const lock = JSON.parse(
        await readFile(join(temporary, 'package-lock.json'), 'utf8'),
    )
    const lockEntry = lock.packages[`node_modules/${manifest.name}`]
    const installedRoot = join(
        temporary,
        'node_modules',
        ...manifest.name.split('/'),
    )
    const installedManifest = JSON.parse(
        await readFile(join(installedRoot, 'package.json'), 'utf8'),
    )
    const entries = []
    for (const [subpath, value] of Object.entries(installedManifest.exports)) {
        for (const target of exportTargets(value)) {
            assert.equal(
                (await stat(join(installedRoot, target))).isFile(),
                true,
            )
        }
        entries.push({
            specifier:
                subpath === '.'
                    ? manifest.name
                    : `${manifest.name}/${subpath.slice(2)}`,
            status: 'pass',
        })
    }
    await writeFile(
        join(temporary, 'smoke.mjs'),
        `import assert from 'node:assert/strict'\nassert.ok(import.meta.resolve(${JSON.stringify(manifest.name)}).includes('node_modules'))\n`,
    )
    await runProcess(process.execPath, ['smoke.mjs'], { cwd: temporary })

    const verification = validatePublishedArtifact({
        expected: { packageName: manifest.name, version, integrity },
        remote: {
            packageName: remoteManifest.name,
            version: remoteManifest.version,
            integrity: remoteManifest.dist.integrity,
            registry: releaseCompletionContract.registry,
            tarball: remoteManifest.dist.tarball,
        },
        installed: {
            packageName: installedManifest.name,
            version: installedManifest.version,
            integrity: lockEntry.integrity,
            requestedSpec: lock.packages[''].dependencies[manifest.name],
            resolved: lockEntry.resolved,
            entries,
            minimalConsumer: 'pass',
        },
    })
    const report = {
        ...verification,
        finalization: planPostVerificationActions(verification),
    }
    await mkdir(join(root, 'reports'), { recursive: true })
    await writeFile(
        join(root, 'reports', 'published-artifact.json'),
        `${JSON.stringify(report, null, 2)}\n`,
    )
    console.log(JSON.stringify(report, null, 2))
} finally {
    await rm(temporary, { recursive: true, force: true })
}
