import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    compareApiBaselines,
    requiredChangesetLevel,
    validateChangesetLevel,
} from '../config/api-compatibility.mjs'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

function fixture() {
    return {
        format: 'wj-public-api-baseline/v1',
        package: manifest.name,
        exports: {
            '.': { types: './dist/index.d.ts', import: './dist/index.js' },
            './feature': {
                types: './dist/feature.d.ts',
                import: './dist/feature.js',
            },
            './style.css': './dist/style.css',
        },
        runtimeExports: [
            { publicPath: '.', names: ['Value'] },
            { publicPath: './feature', names: ['feature'] },
        ],
        declarations: [
            {
                publicPath: '.',
                symbols: [
                    {
                        name: 'Value',
                        kind: 'TypeAlias',
                        type: 'string | number',
                    },
                ],
            },
            {
                publicPath: './feature',
                symbols: [
                    { name: 'feature', kind: 'Function', type: '() => void' },
                ],
            },
        ],
        cssEntries: [{ publicPath: './style.css', sha256: 'before' }],
        peerDependencies: { vue: '>=2.6.14 <4' },
    }
}

function expectBreaking(change, kind) {
    const previous = fixture()
    const current = structuredClone(previous)
    change(current)
    const diff = compareApiBaselines(previous, current)
    assert.equal(diff.impact, 'breaking')
    assert.ok(diff.changes.some((entry) => entry.kind === kind))
    assert.equal(requiredChangesetLevel(diff.impact, '0.4.0'), 'minor')
    assert.equal(requiredChangesetLevel(diff.impact, '1.4.0'), 'major')
    assert.throws(
        () =>
            validateChangesetLevel({
                diff,
                currentVersion: '0.4.0',
                actualLevel: 'patch',
            }),
        /requires at least a minor Changeset/u,
    )
    return diff
}

expectBreaking(
    (current) => current.runtimeExports[0].names.splice(0),
    'runtime-export-removed',
)
expectBreaking((current) => {
    delete current.exports['./feature']
}, 'export-subpath-removed')
expectBreaking((current) => {
    current.declarations[0].symbols[0].type = 'string'
}, 'type-narrowed')
expectBreaking((current) => {
    current.cssEntries = []
    delete current.exports['./style.css']
}, 'css-entry-removed')
expectBreaking((current) => {
    current.peerDependencies.vue = '>=3.5.41 <4'
}, 'peer-range-narrowed')

const additive = fixture()
additive.runtimeExports[0].names.push('Added')
const additiveDiff = compareApiBaselines(fixture(), additive)
assert.equal(additiveDiff.impact, 'additive')
assert.equal(
    validateChangesetLevel({
        diff: additiveDiff,
        currentVersion: '0.4.0',
        actualLevel: 'minor',
    }).status,
    'pass',
)

async function git(args, allowFailure = false) {
    try {
        return await runProcess('git', args, {
            cwd: root,
            capture: true,
            timeoutMs: 15_000,
        })
    } catch (error) {
        if (allowFailure && error instanceof ProcessFailure) return error
        throw error
    }
}

async function comparisonRef() {
    const requested = process.env.API_BASE_REF ?? process.env.CHANGESET_BASE_REF
    if (requested)
        return (await git(['merge-base', requested, 'HEAD'])).stdout.trim()
    const branch = (await git(['branch', '--show-current'])).stdout.trim()
    if (branch === 'main') return 'HEAD'
    const main = await git(['rev-parse', '--verify', 'main^{commit}'], true)
    if (main.code !== 0) {
        throw new Error(
            'API_BASE_REF is required outside main when main is unavailable locally',
        )
    }
    return (await git(['merge-base', 'main', 'HEAD'])).stdout.trim()
}

const current = JSON.parse(
    await readFile(join(root, 'reports', 'api-extraction.json'), 'utf8'),
).baseline
const base = await comparisonRef()
const previousResult = await git(['show', `${base}:api-baseline.json`], true)
let actual
if (previousResult.code !== 0) {
    actual = { status: 'initial-baseline', base, diff: null, changeset: null }
} else {
    const previous = JSON.parse(previousResult.stdout)
    const diff = compareApiBaselines(previous, current)
    let changeset = {
        status: 'not-required',
        requiredLevel: 'none',
        actualLevel: 'none',
    }
    if (diff.impact !== 'none') {
        const temporary = await mkdtemp(join(tmpdir(), 'wj-changeset-status-'))
        try {
            const output = join(temporary, 'status.json')
            const changesetCli = fileURLToPath(
                new URL(
                    '../node_modules/@changesets/cli/bin.js',
                    import.meta.url,
                ),
            )
            await runProcess(
                process.execPath,
                [changesetCli, 'status', '--output', output],
                {
                    cwd: root,
                    timeoutMs: 30_000,
                },
            )
            const status = JSON.parse(await readFile(output, 'utf8'))
            const release = status.releases.find(
                (entry) => entry.name === manifest.name,
            )
            changeset = validateChangesetLevel({
                diff,
                currentVersion: manifest.version,
                actualLevel: release?.type ?? 'none',
            })
        } finally {
            await rm(temporary, { recursive: true, force: true })
        }
    }
    actual = { status: 'pass', base, diff, changeset }
}

await writeFile(
    join(root, 'reports', 'api-compatibility.json'),
    `${JSON.stringify(
        {
            format: 'wj-api-compatibility-check/v1',
            package: manifest.name,
            previousRelease: current.previousRelease,
            syntheticScenarios: {
                runtimeExportRemoval: 'breaking',
                subpathRemoval: 'breaking',
                typeNarrowing: 'breaking',
                cssEntryRemoval: 'breaking',
                peerRangeNarrowing: 'breaking',
                additiveExport: 'additive',
            },
            actual,
        },
        null,
        2,
    )}\n`,
)
