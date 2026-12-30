import assert from 'node:assert/strict'
import { valid } from 'semver'

export const releaseCompletionContract = Object.freeze({
    format: 'wj-release-completion/v1',
    registry: 'https://registry.npmjs.org/',
    requiredIntegrityAlgorithm: 'sha512',
    postVerificationActions: ['git-tag', 'remote-release'],
})

function assertPackageIdentity(value, expected, label) {
    assert.equal(
        value.packageName,
        expected.packageName,
        `${label} package name mismatch`,
    )
    assert.equal(value.version, expected.version, `${label} version mismatch`)
    assert.equal(
        value.integrity,
        expected.integrity,
        `${label} integrity mismatch`,
    )
}

export function validatePublishedArtifact({ expected, remote, installed }) {
    assert.equal(
        valid(expected.version),
        expected.version,
        'expected version must be canonical SemVer',
    )
    assert.match(
        expected.integrity,
        new RegExp(
            `^${releaseCompletionContract.requiredIntegrityAlgorithm}-`,
            'u',
        ),
    )
    assertPackageIdentity(remote, expected, 'remote')
    assertPackageIdentity(installed, expected, 'installed')
    assert.equal(remote.registry, releaseCompletionContract.registry)
    assert.ok(remote.tarball.startsWith(releaseCompletionContract.registry))
    assert.equal(
        installed.requestedSpec,
        expected.version,
        'installed requestedSpec must use the exact published version',
    )
    assert.equal(
        installed.resolved,
        remote.tarball,
        'installed resolved tarball must match the public registry result',
    )
    assert.ok(Array.isArray(installed.entries) && installed.entries.length > 0)
    for (const entry of installed.entries) {
        assert.equal(
            entry.status,
            'pass',
            `public entry ${entry.specifier} did not pass`,
        )
    }
    assert.equal(installed.minimalConsumer, 'pass')

    return Object.freeze({
        format: releaseCompletionContract.format,
        status: 'pass',
        packageName: expected.packageName,
        version: expected.version,
        integrity: expected.integrity,
        registry: releaseCompletionContract.registry,
        tarball: remote.tarball,
        entries: installed.entries,
        minimalConsumer: 'pass',
    })
}

export function planPostVerificationActions(verification) {
    assert.equal(
        verification?.format,
        releaseCompletionContract.format,
        'published artifact verification is required before finalization',
    )
    assert.equal(
        verification.status,
        'pass',
        'published artifact verification must pass before finalization',
    )
    return Object.freeze({
        status: 'ready',
        after: releaseCompletionContract.format,
        packageName: verification.packageName,
        version: verification.version,
        gitTag: `${verification.packageName}@${verification.version}`,
        actions: releaseCompletionContract.postVerificationActions,
    })
}
