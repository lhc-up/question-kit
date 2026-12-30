import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { parseGitHubRepository, repositoryFields } from './lib/repository.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = JSON.parse(
    await readFile(join(root, 'config/repository.json'), 'utf8'),
)
const args = process.argv.slice(2)
assert.ok(
    args.length === 0 || (args.length === 2 && args[0] === '--url'),
    'Usage: npm run repository:configure -- --url <GitHub repository URL>',
)
if (args.length) config.github = parseGitHubRepository(args[1])
const targets = [{ directory: '', name: 'question-kit' }, ...config.packages]
const outputs = []
for (const target of targets) {
    const path = join(root, target.directory, 'package.json')
    const manifest = JSON.parse(await readFile(path, 'utf8'))
    assert.equal(manifest.name, target.name)
    Object.assign(
        manifest,
        repositoryFields(config.github, target.directory || undefined),
    )
    outputs.push({ path, manifest })
}
for (const { path, manifest } of outputs)
    await writeFile(path, `${JSON.stringify(manifest, null, 4)}\n`)
await writeFile(
    join(root, 'config/repository.json'),
    `${JSON.stringify(config, null, 4)}\n`,
)
console.log(
    `Repository metadata configured: https://github.com/${config.github.owner}/${config.github.name}`,
)
