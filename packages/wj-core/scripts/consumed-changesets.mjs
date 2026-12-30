import assert from 'node:assert/strict'
import { readdir, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import semver from 'semver'

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
}

export async function findConsumedPrereleaseChangesets({
    root,
    base,
    changedPaths,
    runGit,
    objectPath,
}) {
    const manifest = JSON.parse(
        await readFile(resolve(root, 'package.json'), 'utf8'),
    )
    const previousResult = await runGit(
        ['show', objectPath(base, 'package.json')],
        { allowFailure: true },
    )
    if (previousResult.code !== 0) return []
    const previous = JSON.parse(previousResult.stdout)
    if (!semver.gt(manifest.version, previous.version)) return []

    let pre
    try {
        pre = JSON.parse(
            await readFile(resolve(root, '.changeset/pre.json'), 'utf8'),
        )
    } catch (error) {
        if (error?.code === 'ENOENT') return []
        throw error
    }
    if (
        pre.mode !== 'pre' ||
        !pre.tag ||
        !semver.prerelease(manifest.version)?.includes(pre.tag)
    )
        return []
    const changelog = await readFile(resolve(root, 'CHANGELOG.md'), 'utf8')
    assert.match(
        changelog,
        new RegExp(`^## ${escapeRegExp(manifest.version)}$`, 'mu'),
    )

    const candidates =
        changedPaths ??
        (await readdir(resolve(root, '.changeset/pre')))
            .filter((candidate) => candidate.endsWith('.md'))
            .map((candidate) => `.changeset/pre/${candidate}`)
    const consumed = []
    for (const path of candidates.filter((candidate) =>
        /^\.changeset\/pre\/[^/]+\.md$/u.test(candidate),
    )) {
        const old = await runGit(['show', objectPath(base, path)], {
            allowFailure: true,
        })
        if (old.code === 0) continue
        try {
            if ((await stat(resolve(root, path))).isFile()) consumed.push(path)
        } catch (error) {
            if (error?.code !== 'ENOENT') throw error
        }
    }
    return consumed
}
