import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const catalog = JSON.parse(
    await readFile(join(root, 'tests', 'step2', 'traceability.json'), 'utf8'),
)

const id = (prefix, value) => `${prefix}${String(value).padStart(3, '0')}`
const expectedRequirements = Array.from({ length: 46 }, (_, index) =>
    id('P0S2-R', index + 1),
)
const expectedTests = Array.from({ length: 103 }, (_, index) =>
    id('P0S2-T', index + 1),
)

assert.equal(catalog.schemaVersion, 1)
assert.deepEqual(Object.keys(catalog.requirements).sort(), expectedRequirements)
assert.deepEqual(catalog.testIds, expectedTests)

const superseded = new Map(catalog.superseded.map((entry) => [entry.id, entry]))
assert.deepEqual([...superseded.keys()].sort(), [
    'P0S2-T003',
    'P0S2-T024',
    'P0S2-T037',
    'P0S2-T038',
])

for (const entry of superseded.values()) {
    assert.match(entry.replacedBy, /^P0S2-T\d{3}$/u)
    assert.ok(expectedTests.includes(entry.replacedBy))
    assert.ok(entry.reason.trim().length > 0)
}

const referencedTests = new Set()
for (const [requirementId, requirement] of Object.entries(
    catalog.requirements,
)) {
    assert.ok(
        requirement.tests.length > 0 ||
            requirement.verification === 'process-gate',
        `${requirementId} must have tests or an explicit process gate`,
    )
    for (const testId of requirement.tests) {
        assert.ok(expectedTests.includes(testId), `${testId} is outside Step 2`)
        assert.ok(!superseded.has(testId), `${testId} is superseded`)
        referencedTests.add(testId)
    }
}

for (const testId of expectedTests) {
    assert.ok(
        superseded.has(testId) || referencedTests.has(testId),
        `${testId} has no requirement mapping`,
    )
}

console.log(
    `Step 2 traceability: ${expectedRequirements.length} requirements, ${expectedTests.length} test ids, ${superseded.size} superseded`,
)
