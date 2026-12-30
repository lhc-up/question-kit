import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    classifyReleaseVersion,
    planRelease,
    releaseContract,
} from '../config/release-contract.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const results = []

function expectPlan(currentVersion, targetVersion, distTag) {
    const plan = planRelease({
        packageName: manifest.name,
        currentVersion,
        targetVersion,
        requestedDistTag: distTag,
    })
    assert.equal(plan.distTag, distTag)
    assert.equal(plan.gitTag, `${manifest.name}@${targetVersion}`)
    assert.deepEqual(
        plan.preflightStages.map((stage) => stage.id),
        [
            'verify',
            'pack',
            'package-smoke',
            'downstream',
            'consumer-fixtures',
            'changelog',
            'git-tag-plan',
            'npm-access',
        ],
    )
    assert.deepEqual(plan.postPublishStages, releaseContract.postPublishStages)
    results.push({ currentVersion, targetVersion, distTag, status: 'pass' })
}

function expectRejected(currentVersion, targetVersion, distTag) {
    assert.throws(
        () =>
            planRelease({
                packageName: manifest.name,
                currentVersion,
                targetVersion,
                requestedDistTag: distTag,
            }),
        /Invalid release plan/u,
    )
    results.push({ currentVersion, targetVersion, distTag, status: 'rejected' })
}

expectPlan('0.0.0', '0.0.1-alpha.0', 'alpha')
expectPlan('0.0.1-alpha.0', '0.0.1-alpha.1', 'alpha')
expectPlan('0.0.1-alpha.1', '0.0.1', 'latest')
expectPlan('0.0.1', '0.0.2-rc.0', 'rc')
expectPlan('0.0.2-rc.0', '0.0.2-rc.1', 'rc')
expectPlan('0.0.2-rc.1', '0.0.2', 'latest')
expectPlan('0.0.2', '0.0.3', 'latest')

expectRejected('0.0.0', '0.0.1', 'latest')
expectRejected('0.0.0', '0.0.1-alpha.1', 'alpha')
expectRejected('0.0.1-alpha.0', '0.0.2-rc.0', 'rc')
expectRejected('0.0.1', '0.0.2-alpha.0', 'alpha')
expectRejected('0.0.1', '0.0.2-beta.0', 'beta')
expectRejected('0.0.1', '0.0.2-next.0', 'next')
expectRejected('0.0.1', '0.0.2-rc.0', 'alpha')
expectRejected('0.0.2-rc.1', '0.0.2-rc.0', 'rc')
expectRejected('0.0.2-rc.0', '0.0.3', 'latest')
expectRejected('0.0.2', 'v0.0.3', 'latest')

assert.equal(classifyReleaseVersion('0.0.1').channel, 'latest')
assert.deepEqual(releaseContract.allowedDistTags, ['alpha', 'rc', 'latest'])
assert.deepEqual(releaseContract.forbiddenPrereleaseIdentifiers, ['beta'])
assert.equal(releaseContract.gitTagFormat, '<package-name>@<version>')
assert.equal(releaseContract.preflightStages.at(-1).task, 'TASK033')
assert.equal(
    releaseContract.preflightStages.find((stage) => stage.id === 'downstream')
        .task,
    'TASK034',
)
assert.deepEqual(
    releaseContract.postPublishStages.map((stage) => stage.id),
    ['registry-verification', 'git-tag', 'remote-release'],
)
assert.equal(releaseContract.postPublishStages[0].task, 'TASK035')

await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'release-state-machine.json'),
    `${JSON.stringify(
        {
            format: 'wj-release-state-machine/v1',
            package: manifest.name,
            allowedDistTags: releaseContract.allowedDistTags,
            gitTagFormat: releaseContract.gitTagFormat,
            preflightStages: releaseContract.preflightStages,
            results,
        },
        null,
        2,
    )}\n`,
)
