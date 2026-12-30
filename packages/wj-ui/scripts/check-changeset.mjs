import assert from 'node:assert/strict'
import { createPackageGit } from './package-git.mjs'
import { readChangesetStatus } from './changeset-status.mjs'
import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { changesetContract } from '../config/changeset-contract.mjs'
import { findConsumedPrereleaseChangesets } from './consumed-changesets.mjs'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const sourceRoot = fileURLToPath(new URL('..', import.meta.url))
function option(name) {
    const index = process.argv.indexOf(name)
    if (index === -1) return undefined
    assert.ok(process.argv[index + 1], `${name} requires a value`)
    return process.argv[index + 1]
}

const root = resolve(option('--root') ?? sourceRoot)
const packageGit = createPackageGit(root)
const requestedBase = option('--base') ?? process.env.CHANGESET_BASE_REF

async function runGit(args, { allowFailure = false } = {}) {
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

function paths(output) {
    return packageGit.relativePaths(output)
}

async function comparisonRef() {
    if (requestedBase) {
        const result = await runGit(['merge-base', requestedBase, 'HEAD'])
        return result.stdout.trim()
    }

    const branch = await runGit(['branch', '--show-current'])
    if (branch.stdout.trim() === changesetContract.baseBranch) return 'HEAD'

    const base = await runGit(
        ['rev-parse', '--verify', `${changesetContract.baseBranch}^{commit}`],
        { allowFailure: true },
    )
    if (base.code !== 0) {
        throw new Error(
            `CHANGESET_BASE_REF is required outside ${changesetContract.baseBranch} when that branch is unavailable locally`,
        )
    }
    const result = await runGit([
        'merge-base',
        changesetContract.baseBranch,
        'HEAD',
    ])
    return result.stdout.trim()
}

async function changedFiles(base) {
    const committed =
        base === 'HEAD'
            ? []
            : paths(
                  (
                      await runGit([
                          'diff',
                          '--name-only',
                          '--no-renames',
                          '--diff-filter=ACDMRT',
                          '-z',
                          `${base}...HEAD`,
                      ])
                  ).stdout,
              )
    const working = paths(
        (
            await runGit([
                'diff',
                '--name-only',
                '--no-renames',
                '--diff-filter=ACDMRT',
                '-z',
                'HEAD',
            ])
        ).stdout,
    )
    const untracked = paths(
        (
            await runGit([
                'ls-files',
                '--full-name',
                '--others',
                '--exclude-standard',
                '-z',
            ])
        ).stdout,
    )
    return [...new Set([...committed, ...working, ...untracked])].sort()
}

function publicManifest(manifest) {
    const published = structuredClone(manifest)
    for (const field of [
        'version',
        'scripts',
        'devDependencies',
        'packageManager',
        'engines',
    ]) {
        delete published[field]
    }
    return published
}

async function manifestAffectsRelease(base) {
    const current = JSON.parse(
        await readFile(resolve(root, 'package.json'), 'utf8'),
    )
    const previousResult = await runGit(
        ['show', packageGit.objectPath(base, 'package.json')],
        {
            allowFailure: true,
        },
    )
    if (previousResult.code !== 0) return true
    const previous = JSON.parse(previousResult.stdout)
    return (
        JSON.stringify(publicManifest(current)) !==
        JSON.stringify(publicManifest(previous))
    )
}

function isTest(path) {
    return (
        /(^|\/)(?:tests?|__tests__|fixtures)(\/|$)/u.test(path) ||
        /\.(?:spec|test)\.[cm]?[jt]sx?$/u.test(path)
    )
}

function isChangeset(path, consumedPrereleaseChangesets) {
    return (
        (/^\.changeset\/[^/]+\.md$/u.test(path) &&
            path !== '.changeset/README.md') ||
        consumedPrereleaseChangesets.has(path)
    )
}

async function classify(path, base, consumedPrereleaseChangesets) {
    if (isChangeset(path, consumedPrereleaseChangesets)) {
        try {
            return (await stat(resolve(root, path))).isFile()
                ? 'changeset'
                : 'internal'
        } catch (error) {
            if (error?.code === 'ENOENT') return 'internal'
            throw error
        }
    }
    if (path === 'package.json')
        return (await manifestAffectsRelease(base)) ? 'release' : 'internal'
    if (changesetContract.releaseFiles.includes(path)) return 'release'
    if (
        changesetContract.releasePathPrefixes.some((prefix) =>
            path.startsWith(prefix),
        )
    )
        return 'release'
    if (path.endsWith('.md') || isTest(path)) return 'internal'
    if (changesetContract.internalFiles.includes(path)) return 'internal'
    if (
        changesetContract.internalPathPrefixes.some((prefix) =>
            path.startsWith(prefix),
        )
    )
        return 'internal'
    return 'release'
}

const config = JSON.parse(
    await readFile(resolve(root, '.changeset', 'config.json'), 'utf8'),
)
assert.equal(config.baseBranch, changesetContract.baseBranch)
assert.equal(config.access, 'public')
assert.equal(config.commit, false)
assert.deepEqual(config.fixed, [])
assert.deepEqual(config.linked, [])
assert.deepEqual(config.ignore, [])
assert.deepEqual(config.privatePackages, { version: true, tag: false })
assert.equal(changesetContract.releaseTrigger, 'workflow-dispatch')
assert.equal(changesetContract.ordinaryPullRequestPublishes, false)

const base = await comparisonRef()
const changed = await changedFiles(base)
const consumedPrereleaseChangesets = new Set(
    await findConsumedPrereleaseChangesets({
        root,
        base,
        changedPaths: changed,
        runGit,
        objectPath: packageGit.objectPath,
    }),
)
const classified = await Promise.all(
    changed.map(async (path) => [
        path,
        await classify(path, base, consumedPrereleaseChangesets),
    ]),
)
const releaseFiles = classified
    .filter(([, category]) => category === 'release')
    .map(([path]) => path)
const changesets = classified
    .filter(([, category]) => category === 'changeset')
    .map(([path]) => path)

if (releaseFiles.length > 0 && changesets.length === 0) {
    throw new Error(
        `Release-affecting changes require a Changeset:\n${releaseFiles.map((path) => `- ${path}`).join('\n')}`,
    )
}

if (changesets.length > 0) {
    const status = await readChangesetStatus(root, {
        additionalChangesets: [...consumedPrereleaseChangesets],
    })
    assert.ok(Array.isArray(status.releases))
}

console.log(
    `Changeset policy passed (${releaseFiles.length} release file(s), ${changesets.length} changeset(s), ${changed.length - releaseFiles.length - changesets.length} exempt file(s)).`,
)
