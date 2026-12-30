import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { planRelease } from '../config/release-contract.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))

function option(name) {
    const index = process.argv.indexOf(name)
    if (index === -1) return undefined
    assert.ok(process.argv[index + 1], `${name} requires a value`)
    return process.argv[index + 1]
}

const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const targetVersion = option('--version')
assert.ok(targetVersion, '--version is required')
const releasePlan = planRelease({
    packageName: manifest.name,
    currentVersion: option('--current') ?? manifest.version,
    targetVersion,
    requestedDistTag: option('--dist-tag'),
})

await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'release-plan.json'),
    `${JSON.stringify(releasePlan, null, 2)}\n`,
)
console.log(JSON.stringify(releasePlan, null, 2))
