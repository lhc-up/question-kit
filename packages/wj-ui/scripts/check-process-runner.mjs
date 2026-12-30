import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const temporaryBase = resolve(tmpdir())
const temporary = await mkdtemp(join(tmpdir(), 'wj-process-check-'))
const fixedSeed = '20260814'

function isControlledTemporary(path) {
    const resolved = resolve(path)
    return (
        resolved === temporaryBase ||
        resolved.startsWith(
            `${temporaryBase}${process.platform === 'win32' ? '\\' : '/'}`,
        )
    )
}

async function processExists(pid) {
    try {
        process.kill(pid, 0)
        return true
    } catch (error) {
        if (error?.code === 'ESRCH') return false
        throw error
    }
}

async function waitUntilStopped(pid) {
    for (let attempt = 0; attempt < 50; attempt += 1) {
        if (!(await processExists(pid))) return
        await new Promise((resolveWait) => setTimeout(resolveWait, 100))
    }
    assert.fail(`descendant process ${pid} survived timeout cleanup`)
}

assert.ok(isControlledTemporary(temporary))

try {
    const pathResults = []
    for (const name of ['plain-path', 'path with space', '非ASCII-问卷']) {
        const directory = join(temporary, name)
        await mkdir(directory)
        const result = await runProcess(
            process.execPath,
            ['-e', 'process.stdout.write(process.cwd())'],
            { cwd: directory, capture: true, timeoutMs: 5_000 },
        )
        assert.equal(resolve(result.stdout), resolve(directory))
        pathResults.push({ name, cwd: result.stdout })
    }

    const seedResult = await runProcess(
        process.execPath,
        ['-e', 'process.stdout.write(process.env.WJ_TEST_SEED ?? "")'],
        {
            capture: true,
            timeoutMs: 5_000,
            env: { ...process.env, WJ_TEST_SEED: fixedSeed },
        },
    )
    assert.equal(seedResult.stdout, fixedSeed)

    const server = createServer()
    await new Promise((resolveListen, reject) => {
        server.once('error', reject)
        server.listen(0, '127.0.0.1', resolveListen)
    })
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    assert.ok(address.port > 0)
    await new Promise((resolveClose, reject) => {
        server.close((error) => (error ? reject(error) : resolveClose()))
    })

    const descendantPidPath = join(temporary, 'descendant.pid')
    const parentCode =
        "const { spawn } = require('node:child_process'); const { writeFileSync } = require('node:fs'); const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' }); writeFileSync(process.argv[1], String(child.pid)); setInterval(() => {}, 1000)"
    let timeoutFailure
    try {
        await runProcess(
            process.execPath,
            ['-e', parentCode, descendantPidPath],
            {
                capture: true,
                timeoutMs: 500,
            },
        )
    } catch (error) {
        timeoutFailure = error
    }
    assert.ok(timeoutFailure instanceof ProcessFailure)
    assert.equal(timeoutFailure.timedOut, true)
    const descendantPid = Number(await readFile(descendantPidPath, 'utf8'))
    assert.ok(Number.isInteger(descendantPid) && descendantPid > 0)
    await waitUntilStopped(descendantPid)

    let firstFailure
    try {
        await runProcess(process.execPath, ['-e', 'process.exit(23)'], {
            timeoutMs: 5_000,
        })
    } catch (error) {
        firstFailure = error
    }
    assert.ok(firstFailure instanceof ProcessFailure)
    assert.equal(firstFailure.code, 23)
    assert.equal(firstFailure.timedOut, false)

    await mkdir(join(root, 'reports'), { recursive: true })
    await writeFile(
        join(root, 'reports', 'process-runner.json'),
        `${JSON.stringify(
            {
                format: 'wj-process-runner/v1',
                fixedSeed,
                dynamicPort: address.port,
                pathResults,
                timeout: {
                    milliseconds: timeoutFailure.timeoutMs,
                    descendantStopped: true,
                },
                firstFailure: {
                    code: firstFailure.code,
                    retries: 0,
                },
            },
            null,
            2,
        )}\n`,
    )
} finally {
    assert.ok(isControlledTemporary(temporary))
    await rm(temporary, { recursive: true, force: true })
}
