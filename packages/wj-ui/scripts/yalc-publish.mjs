import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

await import('./pack.mjs')

const root = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const yalcCli = require.resolve('yalc/src/yalc.js')
const args = [
    yalcCli,
    'publish',
    '.staging/package',
    '--private',
    '--no-scripts',
    '--no-workspace-resolve',
]
if (process.env.YALC_STORE_FOLDER) {
    args.push('--store-folder', process.env.YALC_STORE_FOLDER)
}

await new Promise((resolveRun, reject) => {
    const child = spawn(process.execPath, args, {
        cwd: root,
        shell: false,
        stdio: 'inherit',
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
        if (code === 0) {
            resolveRun()
            return
        }
        reject(
            new Error(
                `yalc publish failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
            ),
        )
    })
})
