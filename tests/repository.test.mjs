import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
    parseGitHubRepository,
    repositoryFields,
    releaseReadiness,
} from '../scripts/lib/repository.mjs'

test('normalizes a personal GitHub repository URL', () => {
    assert.deepEqual(
        parseGitHubRepository(
            'https://github.com/example-user/question-kit.git',
        ),
        {
            owner: 'example-user',
            name: 'question-kit',
        },
    )
    assert.deepEqual(
        parseGitHubRepository('git@github.com:lhc-up/question-kit.git'),
        {
            owner: 'lhc-up',
            name: 'question-kit',
        },
    )
})

test('rejects credentials, other hosts and repository subpaths', () => {
    for (const value of [
        'https://example.com/user/question-kit',
        'https://token@github.com/user/question-kit',
        'https://github.com/user/question-kit/tree/main',
        'https://github.com/user/question-kit?token=value',
        'https://github.com/user/..',
    ])
        assert.throws(() => parseGitHubRepository(value))
})

test('points each package to its directory within the same repository', () => {
    assert.deepEqual(
        repositoryFields(
            { owner: 'example-user', name: 'question-kit' },
            'packages/wj-core',
        ),
        {
            repository: {
                type: 'git',
                url: 'git+https://github.com/example-user/question-kit.git',
                directory: 'packages/wj-core',
            },
            homepage: 'https://github.com/example-user/question-kit#readme',
            bugs: {
                url: 'https://github.com/example-user/question-kit/issues',
            },
        },
    )
    assert.throws(() =>
        repositoryFields(
            { owner: null, name: 'question-kit' },
            'packages/wj-core',
        ),
    )
})

test('reports blockers without disabling private protection', () => {
    const result = releaseReadiness({
        github: { owner: null, name: 'question-kit' },
        manifest: {
            name: '@liyun-fe/wj-core',
            private: true,
            version: '0.0.0',
            license: 'UNLICENSED',
        },
        files: ['README.md'],
    })
    assert.equal(result.ready, false)
    for (const code of [
        'github-repository',
        'private',
        'version',
        'license',
        'publish-config',
    ]) {
        assert.ok(
            result.blockers.some((entry) => entry.code === code),
            code,
        )
    }
})

test('requires matching metadata and distinguishes external checks', () => {
    const github = { owner: 'example-user', name: 'question-kit' }
    const manifest = {
        name: '@liyun-fe/wj-core',
        private: false,
        version: '0.0.1-alpha.0',
        license: 'MIT',
        ...repositoryFields(github, 'packages/wj-core'),
        publishConfig: {
            registry: 'https://registry.npmjs.org/',
            access: 'public',
        },
    }
    const result = releaseReadiness({
        github,
        manifest,
        files: ['LICENSE', 'NOTICE'],
        directory: 'packages/wj-core',
    })
    assert.equal(result.ready, true)
    assert.deepEqual(result.externalChecks, [
        'npm-scope-access',
        'trusted-publisher',
        'protected-environment',
    ])
    assert.equal(
        releaseReadiness({
            github,
            manifest: { ...manifest, repository: {} },
            files: ['LICENSE', 'NOTICE'],
            directory: 'packages/wj-core',
        }).ready,
        false,
    )
})
