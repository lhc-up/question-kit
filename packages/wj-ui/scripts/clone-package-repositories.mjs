import assert from 'node:assert/strict'
import { isAbsolute, join, relative, resolve } from 'node:path'

export async function clonePackageRepositories({ sources, destination, run }) {
    const repositories = new Map()
    const copies = {}
    for (const [name, source] of Object.entries(sources)) {
        const identity = await run('git', ['rev-parse', '--show-toplevel'], {
            cwd: source,
        })
        assert.equal(identity.code, 0, identity.stderr)
        const repository = resolve(identity.stdout.trim())
        const prefix = relative(repository, resolve(source))
        assert.ok(!prefix.startsWith('..') && !isAbsolute(prefix))
        if (!repositories.has(repository)) {
            const target = join(destination, `repository-${repositories.size}`)
            const cloned = await run(
                'git',
                ['clone', '--quiet', '--no-hardlinks', repository, target],
                { cwd: destination },
            )
            assert.equal(cloned.code, 0, cloned.stderr)
            const branch = await run('git', ['branch', '--show-current'], {
                cwd: target,
            })
            assert.equal(branch.code, 0, branch.stderr)
            if (branch.stdout.trim() !== 'main') {
                const baseline = await run('git', ['branch', 'main', 'HEAD'], {
                    cwd: target,
                })
                assert.equal(baseline.code, 0, baseline.stderr)
            }
            repositories.set(repository, target)
        }
        copies[name] = join(repositories.get(repository), prefix)
    }
    return copies
}
