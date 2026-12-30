import { spawn } from 'node:child_process'

for (const args of [
    ['scripts/check-repository.mjs'],
    [
        '--test',
        'tests/repository.test.mjs',
        'tests/package-git.test.mjs',
        'tests/package-policy.test.mjs',
        'tests/package-clone.test.mjs',
    ],
    ['scripts/packages.mjs', 'verify'],
]) {
    const code = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, args, {
            stdio: 'inherit',
            shell: false,
        })
        child.once('error', reject)
        child.once('close', (code) => resolve(code ?? 1))
    })
    if (code !== 0) {
        process.exitCode = code
        break
    }
}
