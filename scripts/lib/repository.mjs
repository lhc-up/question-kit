import assert from 'node:assert/strict'

export function parseGitHubRepository(input) {
    assert.equal(typeof input, 'string', 'GitHub repository URL is required')
    const normalized = input.startsWith('git@github.com:')
        ? `https://github.com/${input.slice('git@github.com:'.length)}`
        : input
    const url = new URL(normalized)
    assert.equal(url.protocol, 'https:')
    assert.equal(url.host, 'github.com')
    assert.ok(!url.username && !url.password && !url.search && !url.hash)
    const parts = url.pathname.replace(/\/$/u, '').split('/').filter(Boolean)
    assert.equal(
        parts.length,
        2,
        'Use a repository URL, not a file or branch URL',
    )
    const [owner, rawName] = parts
    const name = rawName.replace(/\.git$/u, '')
    assert.match(owner, /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/iu)
    assert.match(name, /^[a-z\d_.-]{1,100}$/iu)
    assert.ok(name !== '.' && name !== '..')
    return { owner, name }
}

export function repositoryFields(github, directory) {
    assert.ok(
        github?.owner && github?.name,
        'GitHub owner and repository are not configured',
    )
    const { owner, name } = parseGitHubRepository(
        `https://github.com/${github.owner}/${github.name}`,
    )
    if (directory !== undefined)
        assert.match(directory, /^packages\/[a-z\d-]+$/u)
    const base = `https://github.com/${owner}/${name}`
    return {
        repository: {
            type: 'git',
            url: `git+${base}.git`,
            ...(directory ? { directory } : {}),
        },
        homepage: `${base}#readme`,
        bugs: { url: `${base}/issues` },
    }
}

export function releaseReadiness({ github, manifest, files, directory }) {
    const blockers = []
    const add = (code, message) => blockers.push({ code, message })
    if (!github?.owner || !github?.name)
        add('github-repository', 'GitHub repository is not configured')
    else if (
        JSON.stringify(manifest.repository) !==
        JSON.stringify(repositoryFields(github, directory).repository)
    ) {
        add(
            'github-repository',
            'Package repository metadata does not match the configured GitHub repository',
        )
    }
    if (manifest.private !== false)
        add('private', 'Package still has private publish protection')
    if (
        !/^\d+\.\d+\.\d+(?:-(?:alpha|rc)\.\d+)?$/u.test(
            manifest.version ?? '',
        ) ||
        manifest.version === '0.0.0'
    ) {
        add('version', 'A planned release version is required')
    }
    if (
        !manifest.license ||
        manifest.license === 'UNLICENSED' ||
        !files.includes('LICENSE') ||
        !files.includes('NOTICE')
    ) {
        add(
            'license',
            'Approved license terms, LICENSE and NOTICE files are required',
        )
    }
    if (
        manifest.publishConfig?.registry !== 'https://registry.npmjs.org/' ||
        manifest.publishConfig?.access !== 'public'
    ) {
        add(
            'publish-config',
            'Public npm registry and access must be configured',
        )
    }
    return {
        ready: blockers.length === 0,
        blockers,
        externalChecks: [
            'npm-scope-access',
            'trusted-publisher',
            'protected-environment',
        ],
    }
}
