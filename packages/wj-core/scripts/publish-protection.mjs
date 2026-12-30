import { chmod, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { publishContract } from '../config/publish-contract.mjs'

export class PublishProtectionError extends Error {
    constructor(code, message) {
        super(message)
        this.name = 'PublishProtectionError'
        this.code = code
    }
}

function reject(code, message) {
    throw new PublishProtectionError(code, message)
}

export function resolveReleaseBranch(localBranch, environment = process.env) {
    if (localBranch) return localBranch
    if (environment.GITHUB_ACTIONS !== 'true') return ''
    const prefix = 'refs/heads/'
    return environment.GITHUB_REF?.startsWith(prefix)
        ? environment.GITHUB_REF.slice(prefix.length)
        : ''
}

export function validatePublishContext({ manifest, files, context }) {
    if (manifest.private === true) {
        reject(
            'private-package',
            'Package is private; publish is blocked before network access',
        )
    }
    if (!publishContract.packageNames.includes(manifest.name)) {
        reject(
            'package-name',
            `Unexpected public package name: ${manifest.name}`,
        )
    }
    if (
        manifest.publishConfig?.registry !== publishContract.registry ||
        manifest.publishConfig?.access !== publishContract.access
    ) {
        reject(
            'registry',
            `publishConfig must target ${publishContract.registry} with public access`,
        )
    }
    if (!manifest.license || manifest.license === 'UNLICENSED') {
        reject('legal', 'An approved public license is required')
    }
    for (const legalFile of ['LICENSE', 'NOTICE']) {
        if (!files.includes(legalFile))
            reject('legal', `${legalFile} is required`)
    }
    if (context.ci !== true || context.protectedJob !== true) {
        reject('ci-identity', 'A protected CI release job is required')
    }
    if (
        context.event !== publishContract.event ||
        context.branch !== publishContract.branch
    ) {
        reject(
            'release-trigger',
            'Only a protected manual release on main may publish',
        )
    }
    if (!context.cleanTree)
        reject('clean-tree', 'The release worktree must be clean')
    if (!context.head || context.verifiedCommit !== context.head) {
        reject(
            'verify-evidence',
            'Full verification must belong to the release commit',
        )
    }
    if (
        context.downstreamVerifiedCommit !== context.head ||
        context.fixturesVerifiedCommit !== context.head
    ) {
        reject(
            'consumer-evidence',
            'Downstream and fixture evidence must match the release commit',
        )
    }
    if (
        context.scope !== publishContract.scope ||
        context.permissionVerified !== true
    ) {
        reject(
            'npm-permission',
            'Public npm scope and publish permission are not verified',
        )
    }
    if (!publishContract.authModes.includes(context.authMode)) {
        reject('auth-mode', 'An approved npm authentication mode is required')
    }
    if (context.authMode === 'automation-token' && !context.token) {
        reject('auth-token', 'The protected automation token is unavailable')
    }
    if (context.authMode === 'oidc' && !context.identity) {
        reject(
            'oidc-identity',
            'The trusted-publishing identity is unavailable',
        )
    }
    return { authMode: context.authMode, registry: publishContract.registry }
}

export async function withNpmAuthConfig(
    { authMode, token, registry = publishContract.registry },
    action,
) {
    if (!publishContract.authModes.includes(authMode)) {
        reject('auth-mode', `Unsupported npm authentication mode: ${authMode}`)
    }
    if (authMode === 'automation-token' && !token) {
        reject('auth-token', 'The protected automation token is unavailable')
    }
    const directory = await mkdtemp(join(tmpdir(), 'wj-npm-auth-'))
    const userConfig = join(directory, '.npmrc')
    const temporaryRoot = resolve(tmpdir())
    const temporaryRelativePath = relative(temporaryRoot, resolve(directory))
    if (
        !temporaryRelativePath ||
        temporaryRelativePath.startsWith('..') ||
        isAbsolute(temporaryRelativePath)
    ) {
        throw new Error(
            'Refusing to use an npm auth path outside the temp root',
        )
    }
    const lines = [`registry=${registry}`]
    if (authMode === 'automation-token') {
        lines.push(`//registry.npmjs.org/:_authToken=${token}`)
    } else {
        lines.push('provenance=true')
    }

    try {
        await writeFile(userConfig, `${lines.join('\n')}\n`, { mode: 0o600 })
        await chmod(userConfig, 0o600)
        return await action(userConfig)
    } finally {
        await rm(directory, { recursive: true, force: true })
    }
}

export async function readAuthConfig(path) {
    return readFile(path, 'utf8')
}
