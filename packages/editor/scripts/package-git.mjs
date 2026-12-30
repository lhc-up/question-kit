import { execFileSync } from 'node:child_process'

export function createPackageGit(root) {
    const prefix = execFileSync('git', ['rev-parse', '--show-prefix'], {
        cwd: root,
        encoding: 'utf8',
    })
        .trim()
        .replaceAll('\\', '/')
    return {
        objectPath: (ref, path) => `${ref}:${prefix}${path}`,
        relativePaths: (output) =>
            output
                .split('\0')
                .filter(Boolean)
                .map((path) => path.replaceAll('\\', '/'))
                .filter((path) => !prefix || path.startsWith(prefix))
                .map((path) => (prefix ? path.slice(prefix.length) : path)),
    }
}
