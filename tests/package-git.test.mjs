import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import { createPackageGit } from '../packages/wj-core/scripts/package-git.mjs'

test('scopes changed paths and historical files to a nested package', async () => {
    const root = await mkdtemp(join(tmpdir(), 'question-kit-git-'))
    const core = join(root, 'packages', 'wj-core')
    const editor = join(root, 'packages', 'editor')
    const git = (args, cwd = root) =>
        execFileSync('git', args, { cwd, encoding: 'utf8' })
    try {
        await mkdir(core, { recursive: true })
        await mkdir(editor, { recursive: true })
        await writeFile(
            join(core, 'package.json'),
            '{"name":"@liyun-fe/wj-core"}\n',
        )
        await writeFile(
            join(editor, 'package.json'),
            '{"name":"@liyun-fe/editor"}\n',
        )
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
        await writeFile(join(editor, 'other.md'), 'another package\n')
        await writeFile(join(core, 'local.md'), 'this package\n')
        const scoped = createPackageGit(core)
        assert.deepEqual(
            scoped.relativePaths(
                git(
                    [
                        'ls-files',
                        '--full-name',
                        '--others',
                        '--exclude-standard',
                        '-z',
                    ],
                    core,
                ),
            ),
            ['local.md'],
        )
        assert.equal(
            scoped.objectPath('HEAD', 'package.json'),
            'HEAD:packages/wj-core/package.json',
        )
        assert.match(
            git(['show', scoped.objectPath('HEAD', 'package.json')], core),
            /wj-core/,
        )
    } finally {
        await rm(root, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        })
    }
})
