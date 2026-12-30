import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    planCrossRepositoryRecovery,
    reconcileUnknownPublish,
} from '../config/cross-repository-release.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const version = '0.0.1-alpha.0'
const coreIntegrity = `sha512-${'A'.repeat(88)}`
const editorIntegrity = `sha512-${'B'.repeat(88)}`
const uiIntegrity = `sha512-${'C'.repeat(88)}`

const partialFailure = planCrossRepositoryRecovery([
    {
        packageName: '@liyun-fe/wj-core',
        version,
        state: 'published',
        integrity: coreIntegrity,
        attempt: 1,
    },
    {
        packageName: '@liyun-fe/editor',
        version,
        state: 'failed',
        attempt: 1,
    },
    {
        packageName: '@liyun-fe/wj-ui',
        version,
        state: 'pending',
        attempt: 1,
    },
])
assert.deepEqual(
    partialFailure.actions.map((entry) => entry.action),
    ['retain', 'retry-failed-repository', 'wait'],
)
assert.equal(partialFailure.actions[0].integrity, coreIntegrity)
assert.equal(
    partialFailure.actions.some((entry) => entry.action === 'unpublish'),
    false,
)

const providersPublished = planCrossRepositoryRecovery([
    {
        packageName: '@liyun-fe/wj-core',
        version,
        state: 'published',
        integrity: coreIntegrity,
        attempt: 1,
    },
    {
        packageName: '@liyun-fe/editor',
        version,
        state: 'published',
        integrity: editorIntegrity,
        attempt: 2,
    },
    {
        packageName: '@liyun-fe/wj-ui',
        version,
        state: 'pending',
        attempt: 1,
    },
])
assert.deepEqual(
    providersPublished.actions.map((entry) => entry.action),
    ['retain', 'retain', 'release'],
)

const unknown = {
    packageName: '@liyun-fe/wj-ui',
    version,
    state: 'unknown',
    integrity: uiIntegrity,
    attempt: 1,
}
const unknownPlan = planCrossRepositoryRecovery([
    {
        packageName: '@liyun-fe/wj-core',
        version,
        state: 'published',
        integrity: coreIntegrity,
        attempt: 1,
    },
    {
        packageName: '@liyun-fe/editor',
        version,
        state: 'published',
        integrity: editorIntegrity,
        attempt: 1,
    },
    unknown,
])
assert.equal(unknownPlan.actions.at(-1).action, 'inspect-remote')
assert.equal(
    reconcileUnknownPublish(unknown, undefined).action,
    'retry-failed-repository',
)
assert.equal(
    reconcileUnknownPublish(unknown, {
        packageName: unknown.packageName,
        version,
        integrity: uiIntegrity,
    }).action,
    'retain',
)
assert.throws(
    () =>
        reconcileUnknownPublish(unknown, {
            packageName: unknown.packageName,
            version,
            integrity: `sha512-${'D'.repeat(88)}`,
        }),
    /integrity mismatch; hard stop/u,
)

await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'cross-repository-release.json'),
    `${JSON.stringify(
        {
            format: 'wj-cross-repository-recovery/v1',
            partialFailure,
            providersPublished,
            unknownResult: {
                initialAction: 'inspect-remote',
                sameIntegrity: 'retain',
                absentVersion: 'retry-failed-repository',
                differentIntegrity: 'hard-stop',
            },
            destructiveActions: 0,
        },
        null,
        2,
    )}\n`,
)
