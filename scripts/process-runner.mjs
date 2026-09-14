import { spawn } from 'node:child_process'

export class ProcessFailure extends Error {
    constructor(message, details) {
        super(message)
        this.name = 'ProcessFailure'
        Object.assign(this, details)
    }
}

function waitForExit(child) {
    return new Promise((resolve) => {
        child.once('error', (error) => resolve({ error }))
        child.once('exit', (code, signal) => resolve({ code, signal }))
    })
}

async function terminateProcessTree(pid) {
    if (!pid) return
    if (process.platform === 'win32') {
        const killer = spawn('taskkill', ['/pid', String(pid), '/t', '/f'], {
            shell: false,
            stdio: 'ignore',
        })
        await waitForExit(killer)
        return
    }

    try {
        process.kill(-pid, 'SIGTERM')
    } catch (error) {
        if (error?.code !== 'ESRCH') throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
    try {
        process.kill(-pid, 'SIGKILL')
    } catch (error) {
        if (error?.code !== 'ESRCH') throw error
    }
}

export async function runProcess(command, args, options = {}) {
    const timeoutMs = options.timeoutMs ?? 120_000
    const capture = options.capture ?? false
    const child = spawn(command, args, {
        cwd: options.cwd,
        env: options.env ?? process.env,
        shell: false,
        detached: process.platform !== 'win32',
        stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    })
    let stdout = ''
    let stderr = ''
    if (capture) {
        child.stdout.setEncoding('utf8')
        child.stderr.setEncoding('utf8')
        child.stdout.on('data', (chunk) => {
            stdout += chunk
        })
        child.stderr.on('data', (chunk) => {
            stderr += chunk
        })
    }

    let timedOut = false
    let terminationPromise
    const timer = setTimeout(() => {
        timedOut = true
        terminationPromise = terminateProcessTree(child.pid)
    }, timeoutMs)
    const result = await waitForExit(child)
    clearTimeout(timer)
    if (terminationPromise) await terminationPromise

    if (result.error) throw result.error
    const details = {
        command,
        args,
        code: result.code,
        signal: result.signal,
        timedOut,
        timeoutMs,
        stdout,
        stderr,
    }
    if (timedOut) {
        throw new ProcessFailure(
            `Process timed out after ${timeoutMs}ms: ${command} ${args.join(' ')}`,
            details,
        )
    }
    if (result.code !== 0) {
        throw new ProcessFailure(
            `Process failed with code ${result.code ?? 'null'} and signal ${result.signal ?? 'none'}: ${command} ${args.join(' ')}`,
            details,
        )
    }
    return details
}
