import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runProcess } from './process-runner.mjs'

// Status describes all pending changesets, including local untracked files.
// A disposable single-package repository avoids depending on a local main ref
// or mutating the real repository/configuration during a detached CI checkout.
export async function readChangesetStatus(
    root,
    { additionalChangesets = [] } = {},
) {
    const temporary = await mkdtemp(join(tmpdir(), 'question-kit-changesets-'))
    const cli = fileURLToPath(
        new URL('../node_modules/@changesets/cli/bin.js', import.meta.url),
    )
    try {
        await cp(join(root, 'package.json'), join(temporary, 'package.json'))
        await cp(join(root, '.changeset'), join(temporary, '.changeset'), {
            recursive: true,
        })
        if (additionalChangesets.length > 0) {
            await rm(join(temporary, '.changeset', 'pre'), {
                recursive: true,
                force: true,
            })
            await rm(join(temporary, '.changeset', 'pre.json'), {
                force: true,
            })
            for (const [index, path] of additionalChangesets.entries()) {
                await cp(
                    join(root, path),
                    join(temporary, '.changeset', `consumed-${index}.md`),
                )
            }
        }
        const options = { cwd: temporary, capture: true, timeoutMs: 30000 }
        await runProcess(
            'git',
            ['init', '--quiet', '--initial-branch=main'],
            options,
        )
        await runProcess('git', ['add', '.'], options)
        await runProcess(
            'git',
            [
                '-c',
                'user.name=Changeset Verification',
                '-c',
                'user.email=changesets@example.invalid',
                '-c',
                'commit.gpgsign=false',
                'commit',
                '--quiet',
                '-m',
                'test: snapshot pending release metadata',
            ],
            options,
        )
        const output = join(temporary, 'status.json')
        await runProcess(
            process.execPath,
            [cli, 'status', '--output', output],
            options,
        )
        return JSON.parse(await readFile(output, 'utf8'))
    } finally {
        await rm(temporary, {
            recursive: true,
            force: true,
            maxRetries: 5,
            retryDelay: 100,
        })
    }
}
