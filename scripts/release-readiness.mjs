import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { releaseReadiness } from './lib/repository.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const config = JSON.parse(
    await readFile(join(root, 'config/repository.json'), 'utf8'),
)
const selected = process.argv[2]
const packages = config.packages.filter(
    (entry) =>
        !selected ||
        entry.name === selected ||
        entry.directory.endsWith(`/${selected}`),
)
if (!packages.length) throw new Error('Unknown package')
const results = []
for (const entry of packages) {
    results.push({
        package: entry.name,
        ...releaseReadiness({
            github: config.github,
            directory: entry.directory,
            manifest: JSON.parse(
                await readFile(
                    join(root, entry.directory, 'package.json'),
                    'utf8',
                ),
            ),
            files: await readdir(join(root, entry.directory)),
        }),
    })
}
console.log(JSON.stringify(results, null, 2))
if (results.some((entry) => !entry.ready)) process.exitCode = 1
