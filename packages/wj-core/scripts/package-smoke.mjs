import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn } from 'node:child_process'

await import('./pack.mjs')

const require = createRequire(import.meta.url)
const packResult = JSON.parse(
    await readFile(
        new URL('../.artifacts/latest-pack.json', import.meta.url),
        'utf8',
    ),
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-core-smoke-'))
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
        packResult.tarball,
    ])

    await writeFile(
        join(temporary, 'smoke.mjs'),
        [
            "import assert from 'node:assert/strict'",
            "import { createPaper, parseStemModel, QuestionType } from '@liyun-fe/wj-core'",
            'assert.equal(QuestionType.SingleChoice, 1)',
            "assert.deepEqual(parseStemModel({ html: '<p>plain</p>' }).model.blanks, [])",
            "const paper = createPaper({ pageList: [{ pageId: 'page-1', questionList: [{ id: 'question-1', type: 1, optionList: [{ id: 'option-1' }] }] }] })",
            "paper.setAnswers({ 'question-1': { default: ['option-1'] } })",
            'assert.deepEqual(paper.validate(), { valid: true, issues: [] })',
            "assert.equal(paper.createSnapshot().pageList[0].questionList[0].answer.default[0], 'option-1')",
            'paper.dispose()',
            "await assert.rejects(import('@liyun-fe/wj-core/dist/index.js'), (error) => error?.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED')",
            '',
        ].join('\n'),
    )
    await run(process.execPath, ['smoke.mjs'])

    await writeFile(
        join(temporary, 'smoke.ts'),
        [
            "import { createPaper, type PaperSnapshot } from '@liyun-fe/wj-core'",
            'const paper = createPaper({ pageList: [] })',
            'const snapshot: PaperSnapshot = paper.createSnapshot()',
            'void snapshot',
            '',
        ].join('\n'),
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

    const installedManifest = JSON.parse(
        await readFile(
            join(
                temporary,
                'node_modules',
                '@liyun-fe',
                'wj-core',
                'package.json',
            ),
            'utf8',
        ),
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
} finally {
    await rm(temporary, { recursive: true, force: true })
}
