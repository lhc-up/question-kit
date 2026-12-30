import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { clonePackageRepositories } from '../packages/wj-ui/scripts/clone-package-repositories.mjs'

test('failure injection clones a shared repository and locates its package directories', async () => {
    const temporary = await mkdtemp(join(tmpdir(), 'question-kit-clone-'))
    const source = join(temporary, 'source')
    const target = join(temporary, 'copies')
    const sources = {
        core: join(source, 'packages/wj-core'),
        editor: join(source, 'packages/editor'),
    }
    const git = (args, cwd = source) =>
        execFileSync('git', args, { cwd, encoding: 'utf8' })
    try {
        for (const directory of Object.values(sources)) {
            await mkdir(directory, { recursive: true })
            await writeFile(join(directory, 'package.json'), '{}\n')
        }
        await mkdir(target)
        await writeFile(join(source, '.gitattributes'), '* text=auto eol=lf\n')
        git(['init', '--initial-branch=main'])
        git(['add', '.'])
        git([
            '-c',
            'user.name=Test',
            '-c',
            'user.email=test@example.invalid',
            'commit',
            '-qm',
            'baseline',
        ])
        const copies = await clonePackageRepositories({
            sources,
            destination: target,
            run: async (command, args, options) => ({
                code: 0,
                stdout: execFileSync(command, args, {
                    cwd: options.cwd,
                    encoding: 'utf8',
                }),
            }),
        })
        assert.notEqual(copies.core, sources.core)
        assert.equal(dirname(copies.core), dirname(copies.editor))
        assert.equal(
            await readFile(join(copies.core, 'package.json'), 'utf8'),
            '{}\n',
        )
        assert.notEqual(
            git(['rev-parse', '--show-toplevel'], copies.core).trim(),
            source,
        )
        await writeFile(join(copies.core, 'package.json'), '{"mutated":true}\n')
        assert.equal(
            await readFile(join(sources.core, 'package.json'), 'utf8'),
            '{}\n',
        )
    } finally {
        await rm(temporary, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        })
    }
})
