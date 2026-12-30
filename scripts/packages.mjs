import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = JSON.parse(
    await readFile(join(root, 'config/repository.json'), 'utf8'),
)
const [command, selected] = process.argv.slice(2)
assert.ok(
    ['bootstrap', 'test', 'build', 'verify', 'pack', 'playground'].includes(
        command,
    ),
    'Unknown package command',
)
const packages = selected
    ? config.packages.filter(
          (entry) =>
              entry.name === selected ||
              entry.directory.endsWith(`/${selected}`),
      )
    : config.packages
assert.ok(packages.length, 'Unknown package')
assert.ok(
    command !== 'playground' || packages.length === 1,
    'Select one playground: npm run playground -- editor',
)
assert.ok(process.env.npm_execpath, 'Run this script through npm run')
assert.match(
    process.versions.node,
    /^24\./u,
    'Use the Node 24 version in .nvmrc',
)

for (const entry of packages) {
    console.log(`\n${entry.name}: ${command}`)
    const args =
        command === 'bootstrap'
            ? ['ci', '--ignore-scripts', '--no-audit', '--no-fund']
            : ['run', command]
    const code = await new Promise((resolve, reject) => {
        const child = spawn(
            process.execPath,
            [process.env.npm_execpath, ...args],
            {
                cwd: join(root, entry.directory),
                stdio: 'inherit',
                shell: false,
            },
        )
        child.once('error', reject)
        child.once('close', (code, signal) => resolve(code ?? (signal ? 1 : 0)))
    })
    if (code !== 0) {
        process.exitCode = code
        break
    }
}
