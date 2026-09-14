import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { packageContract } from '../config/package-contract.mjs'

const manifest = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
)
const rootEntry = packageContract.entries['.']

assert.equal(manifest.name, packageContract.name)
assert.equal(manifest.type, 'module')
assert.equal(manifest.main, rootEntry.import)
assert.equal(manifest.module, rootEntry.import)
assert.equal(manifest.types, rootEntry.types)
assert.deepEqual(
    manifest.exports,
    Object.fromEntries(
        Object.entries(packageContract.entries).map(([publicPath, entry]) => [
            publicPath,
            { types: entry.types, import: entry.import },
        ]),
    ),
)
assert.deepEqual(manifest.files, packageContract.files)
assert.equal(manifest.sideEffects, packageContract.sideEffects)
assert.equal(manifest.dependencies, undefined)
assert.equal(manifest.peerDependencies, undefined)

for (const entry of Object.values(packageContract.entries)) {
    for (const relativePath of [
        entry.import,
        entry.types,
        `${entry.import}.map`,
    ]) {
        assert.equal(
            (
                await stat(new URL(`../${relativePath}`, import.meta.url))
            ).isFile(),
            true,
        )
    }
    const javascript = await readFile(
        new URL(`../${entry.import}`, import.meta.url),
        'utf8',
    )
    const declaration = await readFile(
        new URL(`../${entry.types}`, import.meta.url),
        'utf8',
    )
    const sourceMap = JSON.parse(
        await readFile(
            new URL(`../${entry.import}.map`, import.meta.url),
            'utf8',
        ),
    )
    assert.doesNotMatch(javascript, /\brequire\s*\(|module\.exports|exports\./u)
    assert.doesNotMatch(javascript, /@liyun-fe\/wj-core|@liyun-fe\/wj-ui/u)
    assert.doesNotMatch(
        declaration,
        /@liyun-fe\/wj-core|@liyun-fe\/wj-ui|declare module ['"]\*\.vue/u,
    )
    assert.ok(Array.isArray(sourceMap.sourcesContent))
    for (const source of sourceMap.sources ?? [])
        assert.doesNotMatch(source, /^(?:[A-Za-z]:[\\/]|\/)/u)
}
