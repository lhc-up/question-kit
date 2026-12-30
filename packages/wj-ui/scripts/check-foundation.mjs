import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const binaryExtensions = new Set([
    '.gif',
    '.ico',
    '.jpeg',
    '.jpg',
    '.png',
    '.webp',
    '.woff',
    '.woff2',
])
const decoder = new TextDecoder('utf-8', { fatal: true })

function capture(command, args) {
    return new Promise((resolveCapture, reject) => {
        const child = spawn(command, args, {
            cwd: root,
            shell: false,
            stdio: ['ignore', 'pipe', 'inherit'],
        })
        let stdout = ''
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (chunk) => {
            stdout += chunk
        })
        child.once('error', reject)
        child.once('exit', (code, signal) => {
            if (code === 0) {
                resolveCapture(stdout)
                return
            }
            reject(
                new Error(
                    `${command} failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
        })
    })
}

const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'))
const editorConfig = await readFile(join(root, '.editorconfig'), 'utf8')
const gitAttributes = await readFile(join(root, '.gitattributes'), 'utf8')
const gitIgnore = await readFile(join(root, '.gitignore'), 'utf8')

assert.equal(await readFile(join(root, '.nvmrc'), 'utf8'), '24.19.0\n')
assert.equal(manifest.packageManager, 'npm@11.17.0')
assert.equal(manifest.engines.node, '>=24.19.0 <25')
assert.match(editorConfig, /charset = utf-8/u)
assert.match(editorConfig, /end_of_line = lf/u)
assert.match(editorConfig, /insert_final_newline = true/u)
assert.match(gitAttributes, /^\* text=auto eol=lf$/mu)
for (const ignored of [
    'node_modules/',
    'dist/',
    'coverage/',
    '.staging/',
    '.artifacts/',
    '.tmp/',
]) {
    assert.ok(
        gitIgnore.split('\n').includes(ignored),
        `Missing ignore: ${ignored}`,
    )
}

for (const [name, command] of Object.entries(manifest.scripts)) {
    assert.doesNotMatch(
        command,
        /(?:&&|\|\||;|`|\$\()/u,
        `Script ${name} must use Node orchestration instead of shell operators`,
    )
}
assert.doesNotMatch(manifest.scripts.test, /watch/u)
assert.doesNotMatch(manifest.scripts.verify, /watch/u)

for (const group of [
    manifest.dependencies,
    manifest.devDependencies,
    manifest.peerDependencies,
    manifest.optionalDependencies,
]) {
    for (const spec of Object.values(group ?? {})) {
        assert.doesNotMatch(spec, /^(?:file|link|workspace):/u)
    }
}
assert.equal(lock.packages[''].workspaces, undefined)

const trackedOutput = await capture('git', ['ls-files', '-z'])
const trackedFiles = trackedOutput.split('\0').filter(Boolean)
for (const trackedFile of trackedFiles) {
    if (binaryExtensions.has(extname(trackedFile).toLowerCase())) continue
    let content
    try {
        content = await readFile(join(root, trackedFile))
    } catch (error) {
        if (error?.code === 'ENOENT') continue
        throw error
    }
    if (content.includes(0)) continue
    const text = decoder.decode(content)
    assert.doesNotMatch(text, /\r/u, `${trackedFile} must use LF line endings`)
    assert.ok(
        text.length === 0 || text.endsWith('\n'),
        `${trackedFile} must end with a newline`,
    )
}

async function collectScripts(directory) {
    const entries = await readdir(directory, { withFileTypes: true })
    const files = []
    for (const entry of entries) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) files.push(...(await collectScripts(path)))
        else if (
            entry.isFile() &&
            entry.name.endsWith('.mjs') &&
            entry.name !== 'check-foundation.mjs'
        )
            files.push(path)
    }
    return files
}

for (const scriptPath of await collectScripts(join(root, 'scripts'))) {
    const source = await readFile(scriptPath, 'utf8')
    assert.doesNotMatch(source, /shell\s*:\s*true/u)
    assert.doesNotMatch(
        source,
        /(?:cmd\.exe|powershell(?:\.exe)?|\/bin\/bash)/iu,
    )
}
