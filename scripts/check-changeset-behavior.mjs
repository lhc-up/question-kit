import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { changesetContract } from '../config/changeset-contract.mjs'
import { ProcessFailure, runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const checker = join(root, 'scripts', 'check-changeset.mjs')
const changesetCli = join(root, 'node_modules', '@changesets', 'cli', 'bin.js')
const temporary = await mkdtemp(join(tmpdir(), 'wj-changeset-'))
const repository = join(temporary, 'repository')
const results = []

async function run(command, args, options = {}) {
    try {
        return await runProcess(command, args, {
            cwd: options.cwd ?? repository,
            capture: true,
            timeoutMs: options.timeoutMs ?? 30_000,
        })
    } catch (error) {
        if (!(error instanceof ProcessFailure)) throw error
        return error
    }
}

async function expectSuccess(id, command) {
    const result = await command()
    assert.equal(
        result.code,
        0,
        `${id} failed:\n${result.stdout}\n${result.stderr}`,
    )
    results.push({ id, status: 'pass' })
    return result
}

async function expectFailure(id, command, pattern) {
    const result = await command()
    const output = `${result.stdout}\n${result.stderr}`
    assert.notEqual(result.code, 0, `${id} unexpectedly passed`)
    assert.equal(result.timedOut, false, `${id} timed out`)
    assert.match(output, pattern)
    results.push({ id, status: 'pass' })
}

async function checkPolicy() {
    return run(process.execPath, [
        checker,
        '--root',
        repository,
        '--base',
        'HEAD',
    ])
}

async function git(args) {
    return run('git', args)
}

async function restore(path, content) {
    await writeFile(path, content)
}

try {
    await mkdir(join(repository, '.changeset'), { recursive: true })
    await mkdir(join(repository, 'src'), { recursive: true })
    const sourceManifest = JSON.parse(
        await readFile(join(root, 'package.json'), 'utf8'),
    )
    await writeFile(
        join(repository, 'package.json'),
        `${JSON.stringify(sourceManifest, null, 2)}\n`,
    )
    await writeFile(
        join(repository, 'CHANGELOG.md'),
        await readFile(join(root, 'CHANGELOG.md'), 'utf8'),
    )
    await writeFile(
        join(repository, '.changeset', 'config.json'),
        await readFile(join(root, '.changeset', 'config.json'), 'utf8'),
    )
    await writeFile(
        join(repository, '.changeset', 'README.md'),
        await readFile(join(root, '.changeset', 'README.md'), 'utf8'),
    )
    const sourcePath = join(repository, 'src', 'index.ts')
    const initialSource = 'export const foundation = true\n'
    await writeFile(sourcePath, initialSource)

    await expectSuccess('initialize repository', () =>
        git(['init', '--initial-branch=main']),
    )
    await expectSuccess('configure git user', () =>
        git(['config', 'user.email', 'changeset-test@example.invalid']),
    )
    await expectSuccess('configure git name', () =>
        git(['config', 'user.name', 'Changeset Test']),
    )
    await expectSuccess('stage baseline', () => git(['add', '.']))
    await expectSuccess('commit baseline', () =>
        git(['commit', '--quiet', '-m', 'test: establish baseline']),
    )

    const manifestBeforeNoop = await readFile(
        join(repository, 'package.json'),
        'utf8',
    )
    const changelogBeforeNoop = await readFile(
        join(repository, 'CHANGELOG.md'),
        'utf8',
    )
    await expectFailure(
        'P0S1-T080 no changeset version',
        () => run(process.execPath, [changesetCli, 'version']),
        /No unreleased changesets found/u,
    )
    assert.equal(
        await readFile(join(repository, 'package.json'), 'utf8'),
        manifestBeforeNoop,
    )
    assert.equal(
        await readFile(join(repository, 'CHANGELOG.md'), 'utf8'),
        changelogBeforeNoop,
    )

    await writeFile(sourcePath, `${initialSource}export const changed = true\n`)
    await expectFailure(
        'P0S1-T081 missing changeset',
        checkPolicy,
        /require a Changeset/u,
    )
    await restore(sourcePath, initialSource)

    const documentationPath = join(repository, 'NOTES.md')
    await writeFile(documentationPath, '# Internal notes\n')
    await expectSuccess('P0S1-T081 documentation exemption', checkPolicy)
    await rm(documentationPath)

    const testPath = join(repository, 'tests', 'internal.test.ts')
    await mkdir(dirname(testPath), { recursive: true })
    await writeFile(testPath, 'export const testOnly = true\n')
    await expectSuccess('P0S1-T081 test exemption', checkPolicy)
    await rm(join(repository, 'tests'), { recursive: true })

    const internalPath = join(repository, 'scripts', 'local-check.mjs')
    await mkdir(dirname(internalPath), { recursive: true })
    await writeFile(internalPath, 'export const localOnly = true\n')
    await expectSuccess('P0S1-T081 internal tooling exemption', checkPolicy)
    await rm(join(repository, 'scripts'), { recursive: true })

    const summary = 'Verify isolated version and changelog behavior.'
    const changesetPath = join(repository, '.changeset', 'synthetic-release.md')
    await writeFile(sourcePath, `${initialSource}export const changed = true\n`)
    await writeFile(
        changesetPath,
        `---\n"${sourceManifest.name}": patch\n---\n\n${summary}\n`,
    )
    await expectSuccess('P0S1-T081 changeset accepted', checkPolicy)
    const sourceBeforeVersion = await readFile(sourcePath, 'utf8')
    const configBeforeVersion = await readFile(
        join(repository, '.changeset', 'config.json'),
        'utf8',
    )
    await expectSuccess('P0S1-T080 isolated version', () =>
        run(process.execPath, [changesetCli, 'version']),
    )
    const versionedManifest = JSON.parse(
        await readFile(join(repository, 'package.json'), 'utf8'),
    )
    const versionedChangelog = await readFile(
        join(repository, 'CHANGELOG.md'),
        'utf8',
    )
    assert.equal(versionedManifest.version, '0.0.1')
    assert.match(versionedChangelog, /0\.0\.1/u)
    assert.match(versionedChangelog, new RegExp(summary.replace('.', '\\.')))
    assert.equal(await readFile(sourcePath, 'utf8'), sourceBeforeVersion)
    assert.equal(
        await readFile(join(repository, '.changeset', 'config.json'), 'utf8'),
        configBeforeVersion,
    )
    await assert.rejects(readFile(changesetPath, 'utf8'), { code: 'ENOENT' })

    const tags = await git(['tag', '--list'])
    const remotes = await git(['remote'])
    assert.equal(tags.stdout.trim(), '')
    assert.equal(remotes.stdout.trim(), '')
    assert.equal(changesetContract.ordinaryPullRequestPublishes, false)
    assert.equal(changesetContract.releaseTrigger, 'release-pr-merged')
    const verifySource = await readFile(
        join(root, 'scripts', 'verify.mjs'),
        'utf8',
    )
    assert.doesNotMatch(
        verifySource,
        /changeset:version|changeset publish|npm publish/u,
    )
    results.push({
        id: 'P0S1-T055 independent package version',
        status: 'pass',
    })
    results.push({
        id: 'P0S1-T082 normal PR has no publish path',
        status: 'pass',
    })

    await mkdir(join(root, 'reports'), { recursive: true })
    await writeFile(
        join(root, 'reports', 'changeset-behavior.json'),
        `${JSON.stringify(
            {
                format: 'wj-changeset-behavior/v1',
                package: sourceManifest.name,
                isolatedVersion: versionedManifest.version,
                releaseTrigger: changesetContract.releaseTrigger,
                remoteSideEffects: false,
                results,
            },
            null,
            2,
        )}\n`,
    )
} finally {
    const temporaryRoot = resolve(tmpdir())
    const temporaryRelativePath = relative(temporaryRoot, resolve(temporary))
    assert.ok(temporaryRelativePath)
    assert.equal(temporaryRelativePath.startsWith('..'), false)
    assert.equal(isAbsolute(temporaryRelativePath), false)
    await rm(temporary, { recursive: true, force: true })
}
