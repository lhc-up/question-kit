import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const directories = ['wj-core', 'editor', 'wj-ui']

test('first public alpha contains approved MIT legal files and publication metadata', async () => {
    for (const directory of directories) {
        const root = new URL(`../packages/${directory}/`, import.meta.url)
        const manifest = JSON.parse(await readFile(new URL('package.json', root), 'utf8'))
        assert.equal(manifest.private, false, directory)
        assert.equal(manifest.license, 'MIT')
        assert.match(manifest.version, /^\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?$/u)
        assert.notEqual(manifest.version, '0.0.0')
        assert.deepEqual(manifest.publishConfig, {
            registry: 'https://registry.npmjs.org/',
            access: 'public',
        })
        for (const file of ['LICENSE', 'NOTICE']) {
            assert.ok(manifest.files.includes(file))
            assert.match(await readFile(new URL(file, root), 'utf8'), /MIT/u)
        }
        const lock = JSON.parse(await readFile(new URL('package-lock.json', root), 'utf8'))
        assert.equal(lock.version, manifest.version)
        assert.equal(lock.packages[''].version, manifest.version)
        assert.equal(lock.packages[''].license, manifest.license)
        const { packageContract } = await import(new URL('config/package-contract.mjs', root))
        for (const file of ['LICENSE', 'NOTICE']) assert.ok(packageContract.consumerFiles.includes(file))
    }
})

test('release branch resolution supports detached main and rejects unrelated refs', async () => {
    for (const directory of directories) {
        const { resolveReleaseBranch } = await import(`../packages/${directory}/scripts/publish-protection.mjs`)
        assert.equal(resolveReleaseBranch('', { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/main' }), 'main')
        assert.equal(resolveReleaseBranch('', { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/feature' }), 'feature')
        assert.equal(resolveReleaseBranch('', { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/tags/main' }), '')
        assert.equal(resolveReleaseBranch('', { GITHUB_REF: 'refs/heads/main' }), '')
        assert.equal(resolveReleaseBranch('feature', { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/main' }), 'feature')
    }
})
