import assert from 'node:assert/strict'
import { valid } from 'semver'

export const crossRepositoryOrder = Object.freeze([
    '@liyun-fe/wj-core',
    '@liyun-fe/editor',
    '@liyun-fe/wj-ui',
])

const states = new Set(['pending', 'published', 'failed', 'unknown'])

function validateAttempt(attempt) {
    assert.ok(crossRepositoryOrder.includes(attempt.packageName))
    assert.equal(valid(attempt.version), attempt.version)
    assert.ok(states.has(attempt.state))
    assert.ok(Number.isInteger(attempt.attempt) && attempt.attempt >= 1)
    if (attempt.state === 'published' || attempt.state === 'unknown') {
        assert.match(attempt.integrity, /^sha512-/u)
    }
}

export function planCrossRepositoryRecovery(attempts) {
    assert.equal(attempts.length, crossRepositoryOrder.length)
    for (const attempt of attempts) validateAttempt(attempt)
    assert.deepEqual(
        attempts.map((attempt) => attempt.packageName),
        crossRepositoryOrder,
    )

    const hasUnknown = attempts.some((attempt) => attempt.state === 'unknown')
    const hasFailure = attempts.some((attempt) => attempt.state === 'failed')
    const providersReady = attempts
        .slice(0, 2)
        .every((attempt) => attempt.state === 'published')

    const actions = attempts.map((attempt) => {
        if (attempt.state === 'published') {
            return {
                packageName: attempt.packageName,
                action: 'retain',
                version: attempt.version,
                integrity: attempt.integrity,
            }
        }
        if (attempt.state === 'unknown') {
            return {
                packageName: attempt.packageName,
                action: 'inspect-remote',
                version: attempt.version,
            }
        }
        if (hasUnknown) {
            return { packageName: attempt.packageName, action: 'wait' }
        }
        if (attempt.state === 'failed') {
            return {
                packageName: attempt.packageName,
                action: 'retry-failed-repository',
                nextAttempt: attempt.attempt + 1,
            }
        }
        if (hasFailure) {
            return { packageName: attempt.packageName, action: 'wait' }
        }
        if (attempt.packageName === '@liyun-fe/wj-ui' && !providersReady) {
            return { packageName: attempt.packageName, action: 'wait' }
        }
        return { packageName: attempt.packageName, action: 'release' }
    })

    assert.equal(
        actions.some((action) =>
            ['unpublish', 'overwrite-version'].includes(action.action),
        ),
        false,
    )
    return { format: 'wj-cross-repository-recovery/v1', actions }
}

export function reconcileUnknownPublish(attempt, remote) {
    validateAttempt({ ...attempt, state: 'unknown' })
    if (!remote) {
        return {
            packageName: attempt.packageName,
            action: 'retry-failed-repository',
            nextAttempt: attempt.attempt + 1,
        }
    }
    assert.equal(remote.packageName, attempt.packageName)
    assert.equal(remote.version, attempt.version)
    assert.equal(
        remote.integrity,
        attempt.integrity,
        'existing same-version artifact integrity mismatch; hard stop instead of overwrite',
    )
    return {
        packageName: attempt.packageName,
        action: 'retain',
        version: remote.version,
        integrity: remote.integrity,
    }
}
