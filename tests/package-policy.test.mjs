import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import {
    mkdtemp,
    mkdir,
    readFile,
    writeFile,
    rm,
    unlink,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const project = fileURLToPath(new URL('..', import.meta.url))

const scenarios = {
    delete: 'requires a changeset when a source file is deleted',
    move: 'requires a changeset when a source file is moved to another package',
    detached: 'accepts an explicit base in CI without a local main branch',
    removedChangeset: 'does not count a deleted changeset as release evidence',
}
for (const operation of Object.keys(scenarios)) {
    test(scenarios[operation], async () => {
        const root = await mkdtemp(join(tmpdir(), 'question-kit-policy-'))
        const core = join(root, 'packages/wj-core')
        const editor = join(root, 'packages/editor')
        const git = (args) =>
            execFileSync('git', args, { cwd: root, encoding: 'utf8' })
        const check = () =>
            spawnSync(
                process.execPath,
                [
                    join(
                        project,
                        'packages/wj-core/scripts/check-changeset.mjs',
                    ),
                    '--root',
                    core,
                    '--base',
                    'HEAD',
                ],
                {
                    cwd: core,
                    encoding: 'utf8',
                    timeout: 15000,
                },
            )
        try {
            await mkdir(join(core, 'src'), { recursive: true })
            await mkdir(join(core, '.changeset'))
            await mkdir(join(editor, 'src'), { recursive: true })
            await writeFile(
                join(core, 'package.json'),
                '{"name":"@liyun-fe/wj-core","private":true,"version":"0.0.0"}\n',
            )
            await writeFile(
                join(core, '.changeset/config.json'),
                await readFile(
                    join(project, 'packages/wj-core/.changeset/config.json'),
                ),
            )
            await writeFile(
                join(core, 'src/value.ts'),
                'export const value = 1\n',
            )
            await writeFile(
                join(editor, 'src/other.ts'),
                'export const other = 1\n',
            )
            if (operation === 'removedChangeset') {
                await writeFile(
                    join(core, '.changeset/existing.md'),
                    '---\n"@liyun-fe/wj-core": patch\n---\n\nExisting change.\n',
                )
            }
            git(['init', '--initial-branch=main'])
            git(['config', 'core.autocrlf', 'false'])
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
            await writeFile(
                join(editor, 'src/other.ts'),
                'export const other = 2\n',
            )
            const siblingOnly = check()
            assert.equal(siblingOnly.status, 0, siblingOnly.stderr)
            if (operation === 'detached') {
                git(['checkout', '--quiet', '--detach'])
                git(['branch', '-d', 'main'])
                await writeFile(
                    join(core, '.changeset/new-feature.md'),
                    '---\n"@liyun-fe/wj-core": patch\n---\n\nNew feature.\n',
                )
                await writeFile(
                    join(core, 'src/value.ts'),
                    'export const value = 2\n',
                )
                const result = check()
                assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`)
                return
            }
            if (operation === 'delete') await unlink(join(core, 'src/value.ts'))
            else if (operation === 'move')
                git([
                    'mv',
                    'packages/wj-core/src/value.ts',
                    'packages/editor/src/moved.ts',
                ])
            else {
                await unlink(join(core, '.changeset/existing.md'))
                await writeFile(
                    join(core, 'src/value.ts'),
                    'export const value = 2\n',
                )
            }
            const result = check()
            assert.equal(result.error, undefined)
            assert.notEqual(
                result.status,
                0,
                'A release-affecting removal must require a Changeset',
            )
            assert.match(
                `${result.stdout}\n${result.stderr}`,
                /Release-affecting changes require a Changeset/u,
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
}
