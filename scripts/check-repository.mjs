import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { repositoryFields } from './lib/repository.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = JSON.parse(
    await readFile(join(root, 'config/repository.json'), 'utf8'),
)
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
assert.equal(manifest.private, true)
assert.equal(
    manifest.repository.url,
    repositoryFields(config.github).repository.url,
)
assert.equal(config.packages.length, 3)
for (const entry of config.packages) {
    assert.match(entry.directory, /^packages\/[a-z\d-]+$/u)
    const directory = join(root, entry.directory)
    const pkg = JSON.parse(
        await readFile(join(directory, 'package.json'), 'utf8'),
    )
    assert.equal(pkg.name, entry.name)
    assert.deepEqual(
        pkg.repository,
        repositoryFields(config.github, entry.directory).repository,
    )
    await access(join(directory, 'package-lock.json'))
    await assert.rejects(access(join(directory, '.git')), { code: 'ENOENT' })
}
const tracked = execFileSync('git', ['ls-files', '--stage'], {
    cwd: root,
    encoding: 'utf8',
})
assert.doesNotMatch(
    tracked,
    /^160000 /mu,
    'Nested repositories must be imported as source, not gitlinks',
)
const paths = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' })
assert.doesNotMatch(paths, /^(?:sources|source|node_modules|\.worktrees)\//mu)
assert.doesNotMatch(paths, /(?:^|\/)node_modules\//mu)
console.log(
    'Repository structure, package metadata and tracked file boundaries passed.',
)
