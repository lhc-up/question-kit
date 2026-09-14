import { ProcessFailure, runProcess } from './process-runner.mjs'

const npmCli = process.env.npm_execpath
const stages = Object.freeze([
    'check:foundation',
    'check:ci',
    'check:process',
    'lint',
    'format:check',
    'typecheck',
    'test',
    'check:changeset',
    'check:changeset:behavior',
    'check:release',
    'check:release:completion',
    'check:release:recovery',
    'check:regressions',
    'build',
    'check:build',
    'pack',
    'check:publish',
    'check:package',
    'check:quality',
    'check:dependencies',
    'check:api',
    'check:api:compatibility',
    'check:yalc',
    'package:smoke',
    'check:cross-package',
    'fixtures:consumers',
])

if (!npmCli) {
    throw new Error(
        'npm_execpath is required; run this command through npm run verify',
    )
}

for (const stage of stages) {
    try {
        await runProcess(process.execPath, [npmCli, 'run', stage], {
            timeoutMs: stage === 'fixtures:consumers' ? 180_000 : 120_000,
        })
    } catch (error) {
        if (!(error instanceof ProcessFailure)) throw error
        console.error(
            `verify stage ${stage} failed with code ${error.code ?? 'null'} and signal ${error.signal ?? 'none'}${error.timedOut ? ` after ${error.timeoutMs}ms timeout` : ''}`,
        )
        process.exitCode = error.code ?? 1
        break
    }
}
