import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { ciContract } from '../config/ci-contract.mjs'

const manifest = JSON.parse(
    await readFile(new URL('../package.json', import.meta.url), 'utf8'),
)

assert.deepEqual(
    ciContract.stages.map((stage) => stage.name),
    ['ci', 'verify'],
)
assert.deepEqual(ciContract.stages[0].args, [
    'ci',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
])
assert.deepEqual(ciContract.stages[1].args, ['run', 'verify'])
assert.equal(manifest.scripts['ci:local'], 'node ./scripts/ci.mjs')
assert.equal(manifest.scripts.verify, 'node ./scripts/verify.mjs')
assert.deepEqual(
    ciContract.externalCapabilities.map((entry) => entry.id).sort(),
    ['branch-protection', 'linux-ci', 'platform-online-scan'],
)
for (const capability of ciContract.externalCapabilities) {
    assert.equal(capability.status, 'blocked')
    assert.ok(capability.reason.length > 0)
    assert.ok(capability.unblock.length > 0)
}
