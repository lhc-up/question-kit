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

const FOUNDATION_TEST_IDS = Object.freeze([
    'RT-S3-T001',
    'RT-S3-T002',
    'RT-S3-T003',
    'RT-S3-T004',
    'RT-S3-T005',
    'RT-S3-T006',
])
const FOUNDATION_REQUIREMENTS = Object.freeze({
    'RT-S3-R001': Object.freeze(['RT-S3-T001']),
    'RT-S3-R002': Object.freeze(['RT-S3-T002']),
    'RT-S3-R003': Object.freeze(['RT-S3-T003']),
    'RT-S3-R004': Object.freeze(['RT-S3-T004']),
    'RT-S3-R005': Object.freeze(['RT-S3-T005']),
    'RT-S3-R006': Object.freeze(['RT-S3-T006']),
})
const FOUNDATION_INVENTORY = Object.freeze({
    'RT-B001': Object.freeze(['RT-S3-T001', 'RT-S3-T002']),
})

function assertUnique(ids, label) {
    assert.equal(
        new Set(ids).size,
        ids.length,
        `${label} contains duplicate IDs`,
    )
}

function sorted(ids) {
    return [...ids].sort()
}

function stripComments(source) {
    return source.replace(/\/\*[\s\S]*?\*\//gu, '').replace(/\/\/.*$/gmu, '')
}

if (!npmCli) {
    throw new Error(
        'npm_execpath is required; run this command through npm run verify',
    )
}

async function verifyStep3Traceability() {
    const traceability = JSON.parse(
        await readFile(
            join(root, 'tests', 'step3', 'traceability.json'),
            'utf8',
        ),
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
    const executableTestIds = sources.flatMap((source) =>
        stripComments(source)
            .split(/\r?\n/u)
            .flatMap((line) => {
                const testCall = line.trimStart()
                if (
                    !testCall.startsWith('it(') &&
                    !testCall.startsWith('test(')
                ) {
                    return []
                }
                const titleSource = testCall.replace(/^(?:it|test)\(\s*/u, '')
                const quote = titleSource[0]
                if (quote !== "'" && quote !== '"') return []
                const titleEnd = titleSource.indexOf(quote, 1)
                if (titleEnd < 0) return []
                const match = titleSource
                    .slice(1, titleEnd)
                    .match(/^(RT-S3-T\d{3})(?:\s|$)/u)
                return match ? [match[1]] : []
            }),
    )
    assertUnique(executableTestIds, 'executable test IDs')
    assert.deepEqual(sorted(executableTestIds), sorted(FOUNDATION_TEST_IDS))

    assert.ok(Array.isArray(traceability.testIds), 'testIds must be an array')
    assertUnique(traceability.testIds, 'declared test IDs')
    assert.deepEqual(sorted(traceability.testIds), sorted(FOUNDATION_TEST_IDS))

    const requirementIds = Object.keys(traceability.requirements ?? {})
    assert.deepEqual(
        requirementIds.sort(),
        Object.keys(FOUNDATION_REQUIREMENTS).sort(),
    )
    for (const [requirementId, expectedTests] of Object.entries(
        FOUNDATION_REQUIREMENTS,
    )) {
        const mapping = traceability.requirements[requirementId]
        assert.ok(
            mapping && Array.isArray(mapping.tests),
            `${requirementId} must map tests`,
        )
        assertUnique(mapping.tests, `${requirementId} tests`)
        assert.deepEqual(sorted(mapping.tests), sorted(expectedTests))
    }

    assert.deepEqual(traceability.inventoryScope, {
        kind: 'explicit',
        ids: Object.keys(FOUNDATION_INVENTORY),
    })
    const inventoryIds = Object.keys(traceability.inventory ?? {})
    assert.deepEqual(
        inventoryIds.sort(),
        Object.keys(FOUNDATION_INVENTORY).sort(),
    )
    for (const [inventoryId, expectedTests] of Object.entries(
        FOUNDATION_INVENTORY,
    )) {
        const mapping = traceability.inventory[inventoryId]
        assert.ok(
            mapping && Array.isArray(mapping.tests),
            `${inventoryId} must map tests`,
        )
        assertUnique(mapping.tests, `${inventoryId} tests`)
        assert.deepEqual(sorted(mapping.tests), sorted(expectedTests))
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
