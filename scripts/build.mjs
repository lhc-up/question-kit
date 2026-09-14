import { createRequire } from 'node:module'
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { dirname } from 'node:path'
import { spawn } from 'node:child_process'
import postcss from 'postcss'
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

const bundle = await rollup(rollupConfig)
const generated = await bundle.write(rollupConfig.output)
await bundle.close()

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

const componentTarget = new URL(
    '../dist/components/QuestionShell.vue',
    import.meta.url,
)
await mkdir(dirname(fileURLToPath(componentTarget)), { recursive: true })
await copyFile(
    new URL('../src/components/QuestionShell.vue', import.meta.url),
    componentTarget,
)

const css = await readFile(
    new URL('../src/styles/index.css', import.meta.url),
    'utf8',
)
const cssResult = await postcss().process(css, {
    from: 'src/styles/index.css',
    to: 'dist/style.css',
    map: { inline: false, annotation: true, sourcesContent: true },
})
await writeFile(new URL('../dist/style.css', import.meta.url), cssResult.css)
if (cssResult.map) {
    await writeFile(
        new URL('../dist/style.css.map', import.meta.url),
        cssResult.map.toString(),
    )
}

await import('./check-build.mjs')
