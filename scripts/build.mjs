import { createRequire } from 'node:module'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { rollup } from 'rollup'
import rollupConfig from '../rollup.config.mjs'

const require = createRequire(import.meta.url)

function run(command, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, { stdio: 'inherit', shell: false })
        child.once('error', reject)
        child.once('exit', (code, signal) => {
            if (code === 0) {
                resolve()
                return
            }
            reject(
                new Error(
                    `Command failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
        })
    })
}

await rm(new URL('../dist', import.meta.url), { recursive: true, force: true })
await run(process.execPath, [
    require.resolve('typescript/bin/tsc'),
    '-p',
    'tsconfig.declarations.json',
])

const configs = Array.isArray(rollupConfig) ? rollupConfig : [rollupConfig]
const generatedOutputs = []
for (const config of configs) {
    const bundle = await rollup(config)
    const generated = await bundle.write(config.output)
    generatedOutputs.push(...generated.output)
    await bundle.close()
}
await mkdir(new URL('../reports', import.meta.url), { recursive: true })
await writeFile(
    new URL('../reports/bundle-modules.json', import.meta.url),
    `${JSON.stringify(
        generatedOutputs
            .filter((output) => output.type === 'chunk')
            .map((chunk) => ({
                file: chunk.fileName,
                modules: Object.entries(chunk.modules).map(([id, module]) => ({
                    id,
                    renderedLength: module.renderedLength,
                })),
            })),
        null,
        2,
    )}\n`,
)
await import('./check-build.mjs')
