import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const changeRoot = dirname(fileURLToPath(import.meta.url))
const root = join(changeRoot, '..', '..', '..')
const core = join(root, 'wj-core')
const id = (prefix, value) => `${prefix}${String(value).padStart(3, '0')}`
const expectedRequirements = Array.from({ length: 46 }, (_, index) =>
  id('P0S2-R', index + 1),
)
const expectedTests = Array.from({ length: 103 }, (_, index) =>
  id('P0S2-T', index + 1),
)
const superseded = new Set([
  'P0S2-T003',
  'P0S2-T024',
  'P0S2-T037',
  'P0S2-T038',
])

const specRoot = join(changeRoot, 'specs')
const capabilities = (await readdir(specRoot, { withFileTypes: true }))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()
assert.deepEqual(capabilities, [
  'cross-question-rule-runtime',
  'paper-derived-state-and-snapshot',
  'paper-schema-ingestion',
  'paper-transaction-events',
  'question-tree-schema-tools',
  'single-choice-answer-runtime',
  'stem-blank-runtime',
])

const specRequirements = []
for (const capability of capabilities) {
  const source = await readFile(join(specRoot, capability, 'spec.md'), 'utf8')
  specRequirements.push(
    ...[...source.matchAll(/^### Requirement: (P0S2-R\d{3})\b/gmu)].map(
      (match) => match[1],
    ),
  )
}
assert.deepEqual([...specRequirements].sort(), expectedRequirements)
assert.equal(new Set(specRequirements).size, expectedRequirements.length)

const traceability = JSON.parse(
  await readFile(join(core, 'tests', 'step2', 'traceability.json'), 'utf8'),
)
assert.deepEqual(
  Object.keys(traceability.requirements).sort(),
  expectedRequirements,
)
assert.deepEqual(traceability.testIds, expectedTests)

const matrix = await readFile(
  join(root, 'docs', '03-Core单选题追踪矩阵.md'),
  'utf8',
)
const matrixRequirements = [
  ...matrix.matchAll(/^\| (P0S2-R\d{3}) \|/gmu),
].map((match) => match[1])
assert.deepEqual(matrixRequirements, expectedRequirements)

const testFiles = (await readdir(join(core, 'tests', 'step2')))
  .filter((name) => name.endsWith('.test.ts'))
  .sort()
const executableTests = new Set()
for (const name of testFiles) {
  const source = await readFile(join(core, 'tests', 'step2', name), 'utf8')
  for (const match of source.matchAll(/P0S2-T\d{3}/gu)) {
    executableTests.add(match[0])
  }
}
assert.deepEqual(
  [...executableTests].sort(),
  expectedTests.filter((testId) => !superseded.has(testId)),
)

const implementation = {
  'cross-question-rule-runtime': [
    'src/rules/compatibility.ts',
    'src/rules/engine.ts',
    'src/model/paper.ts',
  ],
  'paper-derived-state-and-snapshot': [
    'src/runtime/progress.ts',
    'src/runtime/clock.ts',
    'src/runtime/snapshot.ts',
    'src/model/paper.ts',
  ],
  'paper-schema-ingestion': [
    'src/schema/types.ts',
    'src/normalization/paper.ts',
    'src/diagnostics/types.ts',
  ],
  'paper-transaction-events': [
    'src/runtime/events.ts',
    'src/model/paper.ts',
  ],
  'question-tree-schema-tools': ['src/traversal/questions.ts'],
  'single-choice-answer-runtime': [
    'src/questions/single-choice/model.ts',
    'src/model/paper.ts',
  ],
  'stem-blank-runtime': [
    'src/stem/html/parse-stem-model.ts',
    'src/stem/blank/validate.ts',
    'src/stem/relation/relations.ts',
  ],
}
for (const files of Object.values(implementation)) {
  for (const file of files) assert.equal((await stat(join(core, file))).isFile(), true)
}

const baseline = JSON.parse(
  await readFile(join(core, 'api-baseline.json'), 'utf8'),
)
assert.deepEqual(baseline.runtimeExports[0].names, [
  'QuestionType',
  'compileBlankRelations',
  'createPaper',
  'evaluateBlankRelations',
  'parseStemModel',
  'removeQuestionsByType',
  'visitQuestions',
])

const report = {
  format: 'wj-step2-fidelity/v1',
  status: 'pass',
  capabilities: capabilities.map((capability) => ({
    id: capability,
    implementation: implementation[capability],
  })),
  requirements: { expected: 46, specs: 46, traceability: 46, matrix: 46 },
  tests: { totalIds: 103, applicable: 99, executable: 99, superseded: 4 },
  runtimeExports: baseline.runtimeExports[0].names,
}
const reportDirectory = join(changeRoot, 'verification')
await mkdir(reportDirectory, { recursive: true })
await writeFile(
  join(reportDirectory, 'fidelity.json'),
  `${JSON.stringify(report, null, 2)}\n`,
)
console.log('Step 2 fidelity: 7 capabilities, 46 requirements, 99 executable tests')
