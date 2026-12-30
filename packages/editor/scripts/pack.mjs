import assert from 'node:assert/strict'
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { packageContract } from '../config/package-contract.mjs'
import { consumerPublicationFields } from '../config/publish-contract.mjs'

await import('./build.mjs')

const root = fileURLToPath(new URL('..', import.meta.url))
const staging = join(root, '.staging', 'package')
const artifacts = join(root, '.artifacts')
const sourceManifest = JSON.parse(
    await readFile(join(root, 'package.json'), 'utf8'),
)
let previousFileSet
try {
    const previous = JSON.parse(
        await readFile(join(artifacts, 'latest-pack.json'), 'utf8'),
    )
    previousFileSet = previous.files.map((file) => file.path).sort()
} catch (error) {
    if (error?.code !== 'ENOENT') throw error
}

await rm(dirname(staging), { recursive: true, force: true })
await rm(artifacts, { recursive: true, force: true })
await mkdir(staging, { recursive: true })
await mkdir(artifacts, { recursive: true })

for (const path of packageContract.consumerFiles) {
    await cp(join(root, path), join(staging, path), { recursive: true })
}

const consumerManifest = {
    name: packageContract.name,
    version: sourceManifest.version,
    ...consumerPublicationFields(sourceManifest),
    description: sourceManifest.description,
    type: 'module',
    main: packageContract.entries['.'].import,
    module: packageContract.entries['.'].import,
    types: packageContract.entries['.'].types,
    exports: Object.fromEntries(
        Object.entries(packageContract.entries).map(([publicPath, entry]) => [
            publicPath,
            { types: entry.types, import: entry.import },
        ]),
    ),
    files: packageContract.consumerFiles,
    sideEffects: packageContract.sideEffects,
    license: sourceManifest.license,
    ...(sourceManifest.repository
        ? { repository: sourceManifest.repository }
        : {}),
    ...(sourceManifest.homepage ? { homepage: sourceManifest.homepage } : {}),
    ...(sourceManifest.bugs ? { bugs: sourceManifest.bugs } : {}),
}

await writeFile(
    join(staging, 'package.json'),
    `${JSON.stringify(consumerManifest, null, 2)}\n`,
)

const npmCli = process.env.npm_execpath
assert.ok(npmCli, 'npm_execpath is required; run through npm run pack')

const stdout = await new Promise((resolve, reject) => {
    const child = spawn(
        process.execPath,
        [npmCli, 'pack', '--json', '--pack-destination', artifacts],
        {
            cwd: staging,
            shell: false,
            stdio: ['ignore', 'pipe', 'inherit'],
        },
    )
    let output = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
        output += chunk
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
        if (code === 0) resolve(output)
        else
            reject(
                new Error(
                    `npm pack failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
    })
})

const [packResult] = JSON.parse(stdout)
assert.ok(packResult)
const currentFileSet = packResult.files.map((file) => file.path).sort()
if (previousFileSet) assert.deepEqual(currentFileSet, previousFileSet)
for (const file of packResult.files) {
    assert.doesNotMatch(
        file.path,
        /(?:^|\/)(?:tests|fixtures|node_modules|package-lock\.json|scripts)(?:\/|$)/u,
    )
}

await writeFile(
    join(artifacts, 'latest-pack.json'),
    `${JSON.stringify({ ...packResult, tarball: join(artifacts, packResult.filename) }, null, 2)}\n`,
)
