import { createRequire } from 'node:module'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { rollup } from 'rollup'
import { dts } from 'rollup-plugin-dts'
import rollupConfig from '../rollup.config.mjs'
import { assertEs2015Module } from './check-es2015.mjs'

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

const declarationBundle = await rollup({
    input: fileURLToPath(
        new URL('../.staging/declarations/index.d.ts', import.meta.url),
    ),
    plugins: [dts()],
})
await declarationBundle.write({ file: 'dist/index.d.ts', format: 'es' })
await declarationBundle.close()
await rm(new URL('../.staging/declarations', import.meta.url), {
    recursive: true,
    force: true,
})

const bundle = await rollup(rollupConfig)
const generated = await bundle.write(rollupConfig.output)
await bundle.close()
const javascript = await readFile(
    new URL('../dist/index.js', import.meta.url),
    'utf8',
)
assertEs2015Module(javascript, 'dist/index.js')
await mkdir(new URL('../reports', import.meta.url), { recursive: true })
await writeFile(
    new URL('../reports/bundle-modules.json', import.meta.url),
    `${JSON.stringify(
        generated.output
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
