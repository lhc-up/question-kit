import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import {
    mkdir,
    mkdtemp,
    readFile,
    readdir,
    rm,
    writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { comparePackageFileSets } from './package-file-set.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'npm_execpath is required; run through npm run check:yalc')

async function findPublishedPackage(directory, packageName) {
    const entries = await readdir(directory, { withFileTypes: true })
    for (const entry of entries) {
        const path = join(directory, entry.name)
        if (!entry.isDirectory()) continue
        try {
            const manifest = JSON.parse(
                await readFile(join(path, 'package.json'), 'utf8'),
            )
            if (manifest.name === packageName) return path
        } catch (error) {
            if (error?.code !== 'ENOENT') throw error
        }
        const nested = await findPublishedPackage(path, packageName)
        if (nested) return nested
    }
    return undefined
}

async function collectFiles(directory) {
    const files = []
    async function visit(current) {
        const entries = await readdir(current, { withFileTypes: true })
        for (const entry of entries) {
            const path = join(current, entry.name)
            if (entry.isDirectory()) await visit(path)
            else if (entry.isFile())
                files.push(relative(directory, path).replaceAll('\\', '/'))
        }
    }
    await visit(directory)
    return files.sort()
}

const store = await mkdtemp(join(tmpdir(), 'wj-yalc-store-'))
try {
    await new Promise((resolveRun, reject) => {
        const child = spawn(process.execPath, [npmCli, 'run', 'yalc:publish'], {
            cwd: root,
            env: {
                ...process.env,
                YALC_STORE_FOLDER: store,
            },
            shell: false,
            stdio: 'inherit',
        })
        child.once('error', reject)
        child.once('exit', (code, signal) => {
            if (code === 0) {
                resolveRun()
                return
            }
            reject(
                new Error(
                    `yalc:publish failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
        })
    })

    const packResult = JSON.parse(
        await readFile(join(root, '.artifacts', 'latest-pack.json'), 'utf8'),
    )
    const expectedFiles = packResult.files.map((file) => file.path).sort()
    const publishedRoot = await findPublishedPackage(store, packResult.name)
    assert.ok(
        publishedRoot,
        `Package ${packResult.name} was not written to yalc store`,
    )
    const yalcFiles = await collectFiles(publishedRoot)
    assert.ok(yalcFiles.includes('yalc.sig'))
    const publishedPackageFiles = yalcFiles.filter(
        (file) => file !== 'yalc.sig',
    )
    comparePackageFileSets(expectedFiles, publishedPackageFiles)

    assert.throws(
        () =>
            comparePackageFileSets(expectedFiles, [
                ...publishedPackageFiles,
                'drift-only-file.txt',
            ]),
        assert.AssertionError,
    )

    await mkdir(join(root, 'reports'), { recursive: true })
    await writeFile(
        join(root, 'reports', 'yalc-check.json'),
        `${JSON.stringify(
            {
                package: packResult.name,
                version: packResult.version,
                files: publishedPackageFiles,
                yalcMetadata: ['yalc.sig'],
                driftInjectionRejected: true,
                formalAcceptance: false,
            },
            null,
            2,
        )}\n`,
    )
} finally {
    await rm(store, { recursive: true, force: true })
}
