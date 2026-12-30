import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

await import('./pack.mjs')

const require = createRequire(import.meta.url)
const uiPack = JSON.parse(
    await readFile(
        new URL('../.artifacts/latest-pack.json', import.meta.url),
        'utf8',
    ),
)
const corePack = JSON.parse(
    await readFile(
        join(
            process.env.WJ_CORE_ROOT ??
                join(
                    fileURLToPath(new URL('../..', import.meta.url)),
                    'wj-core',
                ),
            '.artifacts',
            'latest-pack.json',
        ),
        'utf8',
    ),
)
const editorPack = JSON.parse(
    await readFile(
        join(
            process.env.WJ_EDITOR_ROOT ??
                join(
                    fileURLToPath(new URL('../..', import.meta.url)),
                    'editor',
                ),
            '.artifacts',
            'latest-pack.json',
        ),
        'utf8',
    ),
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-ui-smoke-'))
const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'npm_execpath is required; run through npm run package:smoke')

function run(command, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: temporary,
            shell: false,
            stdio: 'inherit',
        })
        child.once('error', reject)
        child.once('exit', (code, signal) => {
            if (code === 0) resolve()
            else {
                reject(
                    new Error(
                        `Command failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                    ),
                )
            }
        })
    })
}

try {
    await writeFile(
        join(temporary, 'package.json'),
        '{"private":true,"type":"module"}\n',
    )
    await run(process.execPath, [
        npmCli,
        'install',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        'vue@3.5.41',
        corePack.tarball,
        editorPack.tarball,
        uiPack.tarball,
    ])

    await writeFile(
        join(temporary, 'smoke.mjs'),
        "import assert from 'node:assert/strict'\nconst core = await import('@liyun-fe/wj-core')\nconst editor = await import('@liyun-fe/editor')\nconst blank = await import('@liyun-fe/editor/blank')\nassert.equal(typeof core.createPaper, 'function')\nassert.equal(typeof core.parseStemModel, 'function')\nassert.equal(typeof editor.createEditor, 'function')\nassert.equal(blank.blankCapability.id, 'blank')\nassert.match(import.meta.resolve('@liyun-fe/wj-ui'), /dist\\/index\\.js$/)\nassert.match(import.meta.resolve('@liyun-fe/wj-ui/shell'), /dist\\/shell\\.js$/)\nassert.match(import.meta.resolve('@liyun-fe/wj-ui/style.css'), /dist\\/style\\.css$/)\nawait assert.rejects(import('@liyun-fe/wj-ui/dist/index.js'), (error) => error?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED')\n",
    )
    await run(process.execPath, ['smoke.mjs'])

    await writeFile(
        join(temporary, 'smoke.ts'),
        "import { QuestionShell } from '@liyun-fe/wj-ui'\nimport type { CompatibleComponent } from '@liyun-fe/wj-ui/shell'\nconst component: CompatibleComponent = QuestionShell\nvoid component\n",
    )
    await writeFile(
        join(temporary, 'tsconfig.json'),
        '{"compilerOptions":{"target":"ES2015","module":"ESNext","moduleResolution":"Bundler","strict":true,"skipLibCheck":false},"include":["smoke.ts"]}\n',
    )
    await run(process.execPath, [
        require.resolve('typescript-5-0/bin/tsc'),
        '-p',
        'tsconfig.json',
        '--noEmit',
    ])
    await run(process.execPath, [
        require.resolve('typescript/bin/tsc'),
        '-p',
        'tsconfig.json',
        '--noEmit',
    ])

    const installedRoot = join(temporary, 'node_modules', '@liyun-fe', 'wj-ui')
    for (const path of [
        'shell.js',
        'shell.d.ts',
        'style.css',
        'style.css.map',
        'dist/components/QuestionShell.vue',
    ]) {
        assert.equal((await stat(join(installedRoot, path))).isFile(), true)
    }
    const installedManifest = JSON.parse(
        await readFile(join(installedRoot, 'package.json'), 'utf8'),
    )
    for (const field of [
        'scripts',
        'devDependencies',
        'packageManager',
        'engines',
    ]) {
        assert.equal(installedManifest[field], undefined)
    }
    assert.equal(installedManifest.private, false)
    assert.deepEqual(installedManifest.publishConfig, {
        registry: 'https://registry.npmjs.org/',
        access: 'public',
    })
    assert.deepEqual(installedManifest.dependencies, {
        '@liyun-fe/wj-core': '0.0.1-alpha.0',
        '@liyun-fe/editor': '0.0.1-alpha.0',
    })
} finally {
    await rm(temporary, { recursive: true, force: true })
}
