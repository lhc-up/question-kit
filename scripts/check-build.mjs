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
assert.deepEqual(manifest.exports, {
  '.': { types: rootEntry.types, import: rootEntry.import },
})
assert.deepEqual(manifest.files, packageContract.files)
assert.equal(manifest.sideEffects, packageContract.sideEffects)
assert.equal(manifest.dependencies, undefined)
assert.equal(manifest.peerDependencies, undefined)

for (const relativePath of [
  'dist/index.js',
  'dist/index.d.ts',
  'dist/index.js.map',
]) {
  assert.equal(
    (await stat(new URL(`../${relativePath}`, import.meta.url))).isFile(),
    true,
  )
}

const javascript = await readFile(
  new URL('../dist/index.js', import.meta.url),
  'utf8',
)
const declaration = await readFile(
  new URL('../dist/index.d.ts', import.meta.url),
  'utf8',
)
const sourceMap = JSON.parse(
  await readFile(new URL('../dist/index.js.map', import.meta.url), 'utf8'),
)

assert.doesNotMatch(javascript, /\brequire\s*\(|module\.exports|exports\./u)
assert.doesNotMatch(javascript, /@liyun-fe\/wj-core|@liyun-fe\/wj-ui/u)
assert.doesNotMatch(
  declaration,
  /@liyun-fe\/wj-core|@liyun-fe\/wj-ui|declare module ['"]\*\.vue/u,
)
assert.ok(Array.isArray(sourceMap.sourcesContent))

for (const source of sourceMap.sources ?? []) {
  assert.doesNotMatch(source, /^(?:[A-Za-z]:[\\/]|\/)/u)
}
