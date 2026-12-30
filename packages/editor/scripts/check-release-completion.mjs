import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    planPostVerificationActions,
    releaseCompletionContract,
    validatePublishedArtifact,
} from '../config/release-completion.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const expected = {
    packageName: manifest.name,
    version: '0.0.1-alpha.0',
    integrity: `sha512-${'A'.repeat(88)}`,
}
const remote = {
    ...expected,
    registry: releaseCompletionContract.registry,
    tarball: `${releaseCompletionContract.registry}@liyun-fe/${manifest.name.split('/').at(-1)}/-/package.tgz`,
}
const installed = {
    ...expected,
    requestedSpec: expected.version,
    resolved: remote.tarball,
    entries: [{ specifier: manifest.name, status: 'pass' }],
    minimalConsumer: 'pass',
}

assert.throws(
    () =>
        validatePublishedArtifact({
            expected,
            remote: { ...remote, integrity: `sha512-${'B'.repeat(88)}` },
            installed,
        }),
    /integrity/u,
)
assert.throws(
    () =>
        validatePublishedArtifact({
            expected,
            remote: { ...remote, version: '0.0.1-alpha.1' },
            installed,
        }),
    /version/u,
)
assert.throws(
    () =>
        validatePublishedArtifact({
            expected,
            remote,
            installed: {
                ...installed,
                requestedSpec: `${manifest.name}@latest`,
            },
        }),
    /requestedSpec/u,
)
assert.throws(
    () =>
        validatePublishedArtifact({
            expected,
            remote,
            installed: {
                ...installed,
                entries: [{ specifier: manifest.name, status: 'fail' }],
            },
        }),
    /public entry/u,
)
assert.throws(
    () => planPostVerificationActions(undefined),
    /verification is required/u,
)

const verification = validatePublishedArtifact({ expected, remote, installed })
const finalization = planPostVerificationActions(verification)
assert.deepEqual(finalization.actions, ['git-tag', 'remote-release'])
assert.equal(finalization.gitTag, `${expected.packageName}@${expected.version}`)

await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'release-completion.json'),
    `${JSON.stringify(
        {
            format: releaseCompletionContract.format,
            package: manifest.name,
            localContractTests: 'pass',
            actualPublicRegistryVerification: {
                status: 'blocked',
                reason: 'This local contract check does not perform a real public registry publication.',
                unblock:
                    'Complete an authorized publication and run release:verify-published with the exact npm integrity.',
            },
            finalization,
        },
        null,
        2,
    )}\n`,
)
