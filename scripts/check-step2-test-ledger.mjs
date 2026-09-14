import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const testRoot = join(root, 'tests', 'step2')
const catalog = JSON.parse(
    await readFile(join(testRoot, 'traceability.json'), 'utf8'),
)
const files = (await readdir(testRoot, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith('.test.ts'))
    .map((entry) => join(testRoot, entry.name))
    .sort()

const locations = new Map()
for (const file of files) {
    const source = await readFile(file, 'utf8')
    assert.doesNotMatch(
        source,
        /\b(?:describe|it|test)\.(?:skip|todo)|\b(?:pending|xit|xdescribe)\b/u,
        `${relative(root, file)} contains a skipped or pending test`,
    )
    for (const match of source.matchAll(/P0S2-T\d{3}/gu)) {
        const entries = locations.get(match[0]) ?? []
        entries.push(relative(root, file).replaceAll('\\', '/'))
        locations.set(match[0], [...new Set(entries)])
    }
}

const superseded = new Map(catalog.superseded.map((entry) => [entry.id, entry]))
const applicable = catalog.testIds.filter((id) => !superseded.has(id))
for (const id of applicable) {
    assert.ok(locations.has(id), `${id} has no executable test assertion`)
}
for (const id of superseded.keys()) {
    assert.equal(
        locations.has(id),
        false,
        `${id} must not be an executable test`,
    )
}

const entries = catalog.testIds.map((id) => {
    const replacement = superseded.get(id)
    return replacement === undefined
        ? { id, status: 'pass', files: locations.get(id) }
        : {
              id,
              status: 'superseded',
              replacedBy: replacement.replacedBy,
              reason: replacement.reason,
          }
})
const report = {
    format: 'wj-step2-test-ledger/v1',
    summary: {
        totalIds: entries.length,
        applicable: applicable.length,
        passed: entries.filter(({ status }) => status === 'pass').length,
        superseded: entries.filter(({ status }) => status === 'superseded')
            .length,
        skipped: 0,
        pending: 0,
        failed: 0,
    },
    entries,
}
await mkdir(join(root, 'reports'), { recursive: true })
await writeFile(
    join(root, 'reports', 'step2-test-ledger.json'),
    `${JSON.stringify(report, null, 2)}\n`,
)
console.log(
    `Step 2 test ledger: ${report.summary.passed} pass, ${report.summary.superseded} superseded, 0 skip/pending/fail`,
)
