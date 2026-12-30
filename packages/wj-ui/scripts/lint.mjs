import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'

const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'npm_execpath is required; run through npm run lint')

for (const stage of ['lint:js', 'lint:css']) {
    await new Promise((resolveRun, reject) => {
        const child = spawn(process.execPath, [npmCli, 'run', stage], {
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
                    `lint stage ${stage} failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
        })
    })
}
