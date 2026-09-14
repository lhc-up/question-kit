import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { ciContract } from '../config/ci-contract.mjs'
import { runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'npm_execpath is required; run through npm run ci:local')
const lockPath = fileURLToPath(new URL('../package-lock.json', import.meta.url))
const hashLock = async () =>
    createHash('sha256')
        .update(await readFile(lockPath))
        .digest('hex')
const lockHash = await hashLock()

for (const stage of ciContract.stages) {
    await runProcess(process.execPath, [npmCli, ...stage.args], {
        cwd: root,
        timeoutMs: stage.name === 'verify' ? 900_000 : 240_000,
    })
}
assert.equal(await hashLock(), lockHash)
await mkdir(new URL('../reports', import.meta.url), { recursive: true })
await writeFile(
    new URL('../reports/ci-local.json', import.meta.url),
    `${JSON.stringify(
        {
            format: 'wj-local-ci/v1',
            lockSha256: lockHash,
            stages: ciContract.stages.map((stage) => stage.name),
            externalCapabilities: ciContract.externalCapabilities,
        },
        null,
        2,
    )}\n`,
)
