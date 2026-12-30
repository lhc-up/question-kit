import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = JSON.parse(
    await readFile(join(root, 'config/repository.json'), 'utf8'),
)
const selected = config.packages.find(
    (entry) => entry.directory === `packages/${process.argv[2]}`,
)
assert.ok(selected, 'Select a configured package')
assert.ok(process.env.npm_execpath, 'Run through npm run release:verify')
const directory = join(root, selected.directory)
const pack = JSON.parse(
    await readFile(join(directory, '.artifacts/latest-pack.json'), 'utf8'),
)
const code = await new Promise((resolve, reject) => {
    const child = spawn(
        process.execPath,
        [
            process.env.npm_execpath,
            'run',
            'release:verify-published',
            '--',
            '--integrity',
            pack.integrity,
        ],
        {
            cwd: directory,
            stdio: 'inherit',
            shell: false,
        },
    )
    child.once('error', reject)
    child.once('close', (code) => resolve(code ?? 1))
})
if (code !== 0) process.exitCode = code
