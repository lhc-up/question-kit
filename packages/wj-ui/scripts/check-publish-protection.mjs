import assert from 'node:assert/strict'
import { access, mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { publishContract } from '../config/publish-contract.mjs'
import { ProcessFailure, runProcess } from './process-runner.mjs'
import {
    PublishProtectionError,
    readAuthConfig,
    validatePublishContext,
    withNpmAuthConfig,
} from './publish-protection.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourceManifest = JSON.parse(
    await readFile(join(root, 'package.json'), 'utf8'),
)
const stagedManifest = JSON.parse(
    await readFile(join(root, '.staging', 'package', 'package.json'), 'utf8'),
)

assert.equal(sourceManifest.private, false)
assert.equal(stagedManifest.private, false)
assert.equal(sourceManifest.license, 'MIT')
assert.deepEqual(sourceManifest.publishConfig, {
    registry: publishContract.registry,
    access: publishContract.access,
})
assert.deepEqual(stagedManifest.publishConfig, sourceManifest.publishConfig)

const validManifest = {
    ...sourceManifest,
    private: false,
    license: 'MIT',
    publishConfig: {
        registry: publishContract.registry,
        access: publishContract.access,
    },
}
const validContext = {
    ci: true,
    protectedJob: true,
    event: publishContract.event,
    branch: publishContract.branch,
    cleanTree: true,
    head: 'verified-commit',
    verifiedCommit: 'verified-commit',
    downstreamVerifiedCommit: 'verified-commit',
    fixturesVerifiedCommit: 'verified-commit',
    scope: publishContract.scope,
    permissionVerified: true,
    authMode: 'oidc',
    identity: 'protected-ci-identity',
}
const legalFiles = ['LICENSE', 'NOTICE']

function expectBlocked(
    code,
    manifest,
    context = validContext,
    files = legalFiles,
) {
    assert.throws(
        () => validatePublishContext({ manifest, context, files }),
        (error) =>
            error instanceof PublishProtectionError && error.code === code,
    )
}

expectBlocked('private-package', { ...sourceManifest, private: true })
expectBlocked('package-name', { ...validManifest, name: '@other/package' })
expectBlocked('registry', { ...validManifest, publishConfig: undefined })
expectBlocked('legal', { ...validManifest, license: 'UNLICENSED' })
expectBlocked('legal', validManifest, validContext, ['LICENSE'])
expectBlocked('ci-identity', validManifest, { ...validContext, ci: false })
expectBlocked('release-trigger', validManifest, {
    ...validContext,
    event: 'push',
})
expectBlocked('clean-tree', validManifest, {
    ...validContext,
    cleanTree: false,
})
expectBlocked('verify-evidence', validManifest, {
    ...validContext,
    verifiedCommit: 'other-commit',
})
expectBlocked('consumer-evidence', validManifest, {
    ...validContext,
    fixturesVerifiedCommit: 'other-commit',
})
expectBlocked('npm-permission', validManifest, {
    ...validContext,
    permissionVerified: false,
})
expectBlocked('auth-mode', validManifest, {
    ...validContext,
    authMode: undefined,
})
expectBlocked('auth-token', validManifest, {
    ...validContext,
    authMode: 'automation-token',
    token: undefined,
})
expectBlocked('oidc-identity', validManifest, {
    ...validContext,
    identity: undefined,
})
assert.deepEqual(
    validatePublishContext({
        manifest: validManifest,
        context: validContext,
        files: legalFiles,
    }),
    { authMode: 'oidc', registry: publishContract.registry },
)

const fakeToken = ['test', 'only', 'credential', 'not', 'real'].join('-')
let temporaryUserConfig
await withNpmAuthConfig(
    { authMode: 'automation-token', token: fakeToken },
    async (userConfig) => {
        temporaryUserConfig = userConfig
        const content = await readAuthConfig(userConfig)
        assert.match(content, /^registry=https:\/\/registry\.npmjs\.org\/$/mu)
        assert.ok(content.includes(fakeToken))
    },
)
await assert.rejects(access(temporaryUserConfig), { code: 'ENOENT' })

const tracked = await runProcess('git', ['ls-files', '-z'], {
    cwd: root,
    capture: true,
    timeoutMs: 15_000,
})
const filesToScan = tracked.stdout.split('\0').filter(Boolean)
async function collect(directory, prefix) {
    const collected = []
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name)
        const relativePath = join(prefix, entry.name)
        if (entry.isDirectory())
            collected.push(...(await collect(path, relativePath)))
        else if (entry.isFile() && !entry.name.endsWith('.tgz'))
            collected.push(relativePath)
    }
    return collected
}
for (const generated of ['.staging/package', 'reports']) {
    try {
        filesToScan.push(...(await collect(join(root, generated), generated)))
    } catch (error) {
        if (error?.code !== 'ENOENT') throw error
    }
}

const tokenPattern = new RegExp(['npm', '_', '[A-Za-z0-9]{24,}'].join(''), 'u')
const authAssignmentPattern = new RegExp(
    [
        '(?:NODE_AUTH_TOKEN|NPM_TOKEN|_authToken)',
        '\\s*[:=]\\s*',
        '["\']?[A-Za-z0-9._-]{20,}',
    ].join(''),
    'u',
)
assert.match(['npm', '_', 'A'.repeat(24)].join(''), tokenPattern)
assert.match(`NPM_TOKEN=${'A'.repeat(24)}`, authAssignmentPattern)
const findings = []
for (const relativePath of [...new Set(filesToScan)]) {
    let content
    try {
        content = await readFile(join(root, relativePath))
    } catch (error) {
        if (error?.code === 'ENOENT') continue
        throw error
    }
    if (content.includes(0)) continue
    const text = content.toString('utf8')
    if (tokenPattern.test(text) || authAssignmentPattern.test(text)) {
        findings.push(relativePath.replaceAll('\\', '/'))
    }
}
assert.deepEqual(findings, [])

for (const capability of publishContract.externalCapabilities) {
    assert.equal(
        capability.status,
        capability.id === 'legal-approval' ? 'ready' : 'blocked',
    )
    assert.ok(capability.reason)
    assert.ok(capability.unblock)
}

await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'publish-protection.json'),
    `${JSON.stringify(
        {
            format: 'wj-publish-protection/v1',
            package: sourceManifest.name,
            sourceState: {
                private: sourceManifest.private,
                publishConfig: sourceManifest.publishConfig,
            },
            stagedState: {
                private: stagedManifest.private,
                publishConfig: stagedManifest.publishConfig,
            },
            guardRejections: 14,
            temporaryAuthConfigRemoved: true,
            scannedFiles: new Set(filesToScan).size,
            secretFindings: 0,
            externalCapabilities: publishContract.externalCapabilities,
        },
        null,
        2,
    )}\n`,
)

try {
    await runProcess(
        process.execPath,
        [join(root, 'scripts', 'release-publish.mjs')],
        {
            cwd: root,
            capture: true,
            env: {
                ...process.env,
                WJ_RELEASE_CI: 'false',
                WJ_RELEASE_PROTECTED_JOB: 'false',
            },
            timeoutMs: 15_000,
        },
    )
    assert.fail('unprotected release command unexpectedly passed')
} catch (error) {
    assert.ok(error instanceof ProcessFailure)
    assert.match(
        `${error.stdout}\n${error.stderr}`,
        /protected CI release job/u,
    )
}
