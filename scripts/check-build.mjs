import assert from 'node:assert/strict'
import { readFile, readdir, stat } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packageContract } from '../config/package-contract.mjs'
import rollupConfig from '../rollup.config.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const rootEntry = packageContract.entries['.']
const shellEntry = packageContract.entries['./shell']
const styleEntry = packageContract.entries['./style.css']

assert.equal(manifest.name, packageContract.name)
assert.equal(manifest.type, 'module')
assert.equal(manifest.main, rootEntry.import)
assert.equal(manifest.module, rootEntry.import)
assert.equal(manifest.types, rootEntry.types)
assert.deepEqual(manifest.exports, {
    '.': { types: rootEntry.types, import: rootEntry.import },
    './shell': { types: shellEntry.types, import: shellEntry.import },
    './style.css': styleEntry.default,
})
assert.deepEqual(manifest.files, packageContract.files)
assert.deepEqual(manifest.sideEffects, packageContract.sideEffects)
assert.deepEqual(manifest.peerDependencies, packageContract.peerDependencies)
assert.equal(rollupConfig.external('vue'), true)
assert.equal(rollupConfig.external('@liyun-fe/wj-core'), true)
assert.equal(rollupConfig.external('@liyun-fe/editor'), true)
assert.equal(rollupConfig.external('./components/QuestionShell.vue'), true)
assert.equal(rollupConfig.external('./shell.js'), false)

const expectedFiles = [
    'dist/index.js',
    'dist/index.d.ts',
    'dist/index.js.map',
    'dist/shell.js',
    'dist/shell.d.ts',
    'dist/shell.js.map',
    'dist/style.css',
    'dist/style.css.map',
    'dist/components/QuestionShell.vue',
]

for (const relativePath of expectedFiles) {
    assert.equal((await stat(join(root, relativePath))).isFile(), true)
}

for (const relativePath of ['dist/index.js', 'dist/shell.js']) {
    const source = await readFile(join(root, relativePath), 'utf8')
    assert.doesNotMatch(
        source,
        /\brequire\s*\(|module\.exports|exports\.|\brender\s*[:=]/u,
    )
}

for (const relativePath of ['dist/index.d.ts', 'dist/shell.d.ts']) {
    const source = await readFile(join(root, relativePath), 'utf8')
    assert.doesNotMatch(
        source,
        /VueConstructor|DefineComponent|declare module ['"]\*\.vue|typesVersions/u,
    )
}

for (const relativePath of [
    'dist/index.js.map',
    'dist/shell.js.map',
    'dist/style.css.map',
]) {
    const sourceMap = JSON.parse(
        await readFile(join(root, relativePath), 'utf8'),
    )
    assert.ok(Array.isArray(sourceMap.sourcesContent))
    for (const source of sourceMap.sources ?? []) {
        assert.doesNotMatch(source, /^(?:[A-Za-z]:[\\/]|\/)/u)
    }
}

const sfc = await readFile(
    join(root, 'dist/components/QuestionShell.vue'),
    'utf8',
)
assert.match(sfc, /<script>/u)
assert.doesNotMatch(
    sfc,
    /<script\s+setup|<script[^>]+lang=|<style|\.native|\.sync|slot-scope|Teleport|Suspense/u,
)
assert.doesNotMatch(sfc, /\bsetup\s*\(|\bemits\s*:/u)

const shell = await readFile(join(root, 'dist/shell.js'), 'utf8')
assert.match(shell, /\.\/components\/QuestionShell\.vue/u)

const css = await readFile(join(root, 'dist/style.css'), 'utf8')
assert.match(css, /\.wj-shell/u)
assert.match(css, /var\(--wj-/u)
assert.doesNotMatch(css, /@import/u)

async function collectCss(directory) {
    const entries = await readdir(directory, { withFileTypes: true })
    const files = []
    for (const entry of entries) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) files.push(...(await collectCss(path)))
        else if (extname(entry.name) === '.css')
            files.push(relative(root, path).replaceAll('\\', '/'))
    }
    return files
}

assert.deepEqual(await collectCss(join(root, 'src')), ['src/styles/index.css'])
