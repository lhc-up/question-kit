import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const catalog = JSON.parse(
    await readFile(join(root, 'regressions', 'catalog.json'), 'utf8'),
)
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))

assert.equal(catalog.format, 'wj-regression-catalog/v1')
assert.equal(catalog.owner, manifest.name)
assert.match(catalog.nextId, /^P0S1-T\d{3}$/u)
assert.ok(Array.isArray(catalog.cases) && catalog.cases.length > 0)

const statuses = new Set(['pending', 'blocked', 'pass', 'fail'])
const identifiers = new Set()
let highestTestNumber = 0
for (const entry of catalog.cases) {
    assert.match(entry.id, /^P0S1-T\d{3}(?:-[a-z0-9-]+)?$/u)
    assert.equal(identifiers.has(entry.id), false, `duplicate ${entry.id}`)
    identifiers.add(entry.id)
    highestTestNumber = Math.max(
        highestTestNumber,
        Number(/^P0S1-T(\d{3})/u.exec(entry.id)[1]),
    )
    for (const field of [
        'source',
        'affectedRepository',
        'command',
        'fixture',
        'minimalReproduction',
        'firstFailingVersion',
        'fixedVersion',
        'gate',
        'lastExecuted',
    ]) {
        assert.equal(typeof entry[field], 'string', `${entry.id}.${field}`)
        assert.ok(entry[field].length > 0, `${entry.id}.${field}`)
    }
    assert.ok(
        Array.isArray(entry.requirements) && entry.requirements.length > 0,
    )
    assert.equal(statuses.has(entry.status), true)
    assert.match(entry.lastExecuted, /^\d{4}-\d{2}-\d{2}$/u)
    assert.ok(
        manifest.scripts[entry.gate],
        `${entry.id} gate must be an npm script`,
    )
    if (entry.status === 'pass') {
        assert.match(entry.fixedCommit, /^[0-9a-f]{7,40}$/u)
    }
}

assert.ok(
    Number(/^P0S1-T(\d{3})$/u.exec(catalog.nextId)[1]) > highestTestNumber,
    'nextId must be greater than every registered test number',
)

async function collectFiles(directory) {
    const files = []
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) files.push(...(await collectFiles(path)))
        else if (entry.isFile()) files.push(path)
    }
    return files
}

for (const directory of ['tests', 'fixtures']) {
    for (const path of await collectFiles(join(root, directory))) {
        if (!['.js', '.ts', '.vue'].includes(extname(path))) continue
        const source = await readFile(path, 'utf8')
        assert.doesNotMatch(
            source,
            /\b(?:describe|it|test)\.(?:only|skip|skipIf|todo)\s*\(/u,
            `${path} must not focus or skip required tests`,
        )
    }
}
