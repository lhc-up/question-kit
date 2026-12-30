import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const require = createRequire(import.meta.url)
const vitestCli = join(
    dirname(require.resolve('vitest/package.json')),
    'vitest.mjs',
)

// Foundation gate tests inspect real bundles, including on a fresh clone.
await import('./build.mjs')

try {
    await runProcess(process.execPath, [vitestCli, 'run'], {
        timeoutMs: 60_000,
    })
} catch (error) {
    if (!(error instanceof ProcessFailure)) throw error
    console.error(error.message)
    process.exitCode = error.code ?? 1
}
