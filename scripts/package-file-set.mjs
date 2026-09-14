import assert from 'node:assert/strict'

export function comparePackageFileSets(expectedFiles, actualFiles) {
    const expected = [...new Set(expectedFiles)].sort()
    const actual = [...new Set(actualFiles)].sort()
    assert.deepEqual(actual, expected)
}
