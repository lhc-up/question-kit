import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyReleaseVersion } from '../config/release-contract.mjs'
import { consumerPublicationFields } from '../config/publish-contract.mjs'
import { runProcess } from './process-runner.mjs'
import {
    resolveReleaseBranch,
    validatePublishContext,
    withNpmAuthConfig,
} from './publish-protection.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

consumerPublicationFields(manifest)
const files = await readdir(root)
if (manifest.private === true) {
    validatePublishContext({ manifest, files, context: {} })
}

async function git(args) {
    return runProcess('git', args, {
        cwd: root,
        capture: true,
        timeoutMs: 15_000,
    })
}

const head = (await git(['rev-parse', 'HEAD'])).stdout.trim()
const branch = resolveReleaseBranch(
    (await git(['branch', '--show-current'])).stdout.trim(),
)
const status = (await git(['status', '--porcelain=v1'])).stdout.trim()
const context = {
    ci: process.env.WJ_RELEASE_CI === 'true',
    protectedJob: process.env.WJ_RELEASE_PROTECTED_JOB === 'true',
    event: process.env.WJ_RELEASE_EVENT,
    branch,
    cleanTree: status === '',
    head,
    verifiedCommit: process.env.WJ_RELEASE_VERIFIED_COMMIT,
    downstreamVerifiedCommit: process.env.WJ_RELEASE_DOWNSTREAM_COMMIT,
    fixturesVerifiedCommit: process.env.WJ_RELEASE_FIXTURES_COMMIT,
    scope: process.env.WJ_NPM_SCOPE,
    permissionVerified: process.env.WJ_NPM_PERMISSION_VERIFIED === 'true',
    authMode: process.env.WJ_RELEASE_AUTH_MODE,
    token: process.env.NODE_AUTH_TOKEN,
    identity: process.env.WJ_RELEASE_IDENTITY,
}
validatePublishContext({ manifest, files, context })
const release = classifyReleaseVersion(manifest.version)

const npmCli = process.env.npm_execpath
assert.ok(
    npmCli,
    'npm_execpath is required; run through npm run release:publish',
)
for (const stage of ['verify', 'pack', 'package:smoke']) {
    await runProcess(process.execPath, [npmCli, 'run', stage], {
        cwd: root,
        timeoutMs: stage === 'verify' ? 2_400_000 : 180_000,
    })
}

const staging = join(root, '.staging', 'package')
const stagedManifest = JSON.parse(
    await readFile(join(staging, 'package.json'), 'utf8'),
)
assert.equal(stagedManifest.name, manifest.name)
assert.equal(stagedManifest.version, manifest.version)
consumerPublicationFields(stagedManifest)
const changelog = await readFile(join(root, 'CHANGELOG.md'), 'utf8')
assert.match(changelog, new RegExp(`^## ${manifest.version}$`, 'mu'))

await withNpmAuthConfig(context, async (userConfig) => {
    const environment = { ...process.env, NPM_CONFIG_USERCONFIG: userConfig }
    delete environment.NODE_AUTH_TOKEN
    delete environment.NPM_TOKEN
    const args = [
        npmCli,
        'publish',
        staging,
        '--registry',
        'https://registry.npmjs.org/',
        '--tag',
        release.channel,
        '--access',
        'public',
    ]
    if (context.authMode === 'oidc') args.push('--provenance')
    await runProcess(process.execPath, args, {
        cwd: root,
        env: environment,
        timeoutMs: 180_000,
    })
})
