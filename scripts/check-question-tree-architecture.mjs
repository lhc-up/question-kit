import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const sourceRoot = join(root, 'src')
const forbiddenNames =
    /\b(?:walkQuestions|traverseQuestionTree|transformQuestionTree|getFlatQuestionList)\b/u

async function sourceFiles(directory) {
    const files = []
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) files.push(...(await sourceFiles(path)))
        else if (entry.isFile() && extname(entry.name) === '.ts')
            files.push(path)
    }
    return files
}

for (const path of await sourceFiles(sourceRoot)) {
    const source = await readFile(path, 'utf8')
    assert.doesNotMatch(
        source,
        forbiddenNames,
        `${relative(root, path)} defines a second question-tree traversal`,
    )
}

console.log('Question tree architecture: one public Visitor vocabulary')
