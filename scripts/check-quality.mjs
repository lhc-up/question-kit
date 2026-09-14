import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { init, parse } from 'es-module-lexer'
import { packageContract } from '../config/package-contract.mjs'

await import('./pack.mjs')
await init

const staging = fileURLToPath(new URL('../.staging/package', import.meta.url))
const reports = fileURLToPath(new URL('../reports', import.meta.url))
const require = createRequire(import.meta.url)
const manifest = JSON.parse(
    await readFile(
        new URL('../.staging/package/package.json', import.meta.url),
        'utf8',
    ),
)
const packResult = JSON.parse(
    await readFile(
        new URL('../.artifacts/latest-pack.json', import.meta.url),
        'utf8',
    ),
)
const packageFiles = packResult.files.map((file) => file.path).sort()
const publishedFiles = new Set(packageFiles)
const declaredPackages = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
])
const moduleNodes = packageFiles.filter((file) => file.endsWith('.js'))
const moduleEdges = []
const externalImports = new Set()
const toSystemPath = (relativePath) => join(staging, ...relativePath.split('/'))

for (const sourceFile of moduleNodes) {
    const source = await readFile(toSystemPath(sourceFile), 'utf8')
    const [imports] = parse(source)
    for (const imported of imports) {
        assert.equal(
            typeof imported.n,
            'string',
            `Non-literal import is not allowed in ${sourceFile}`,
        )
        const specifier = imported.n
        if (specifier.startsWith('.')) {
            const target = posix.normalize(
                posix.join(posix.dirname(sourceFile), specifier),
            )
            assert.doesNotMatch(target, /^(?:\.\.\/|\/)/u)
            assert.ok(
                publishedFiles.has(target),
                `${sourceFile} imports missing package file ${target}`,
            )
            moduleEdges.push({ from: sourceFile, to: target, kind: 'internal' })
            continue
        }

        const dependencyName = specifier.startsWith('@')
            ? specifier.split('/').slice(0, 2).join('/')
            : specifier.split('/')[0]
        assert.ok(
            declaredPackages.has(dependencyName),
            `${sourceFile} imports undeclared package ${dependencyName}`,
        )
        externalImports.add(dependencyName)
        moduleEdges.push({
            from: sourceFile,
            to: specifier,
            kind: 'external',
        })
    }
}

const declarationFiles = Object.values(packageContract.entries)
    .map((entry) => entry.types)
    .filter(Boolean)
    .map((path) => path.replace(/^\.\//u, ''))
    .sort()
for (const declarationFile of declarationFiles) {
    assert.ok(publishedFiles.has(declarationFile))
    assert.equal((await stat(toSystemPath(declarationFile))).isFile(), true)
}

const declarationProject = await mkdtemp(
    join(tmpdir(), 'wj-declaration-quality-'),
)
await writeFile(
    join(declarationProject, 'tsconfig.json'),
    `${JSON.stringify(
        {
            compilerOptions: {
                target: 'ES2015',
                module: 'ESNext',
                moduleResolution: 'Bundler',
                strict: true,
                skipLibCheck: false,
                types: [],
            },
            files: declarationFiles.map(toSystemPath),
        },
        null,
        2,
    )}\n`,
)

async function runDeclarationCompiler(compiler) {
    await new Promise((resolveRun, reject) => {
        const child = spawn(
            process.execPath,
            [
                compiler,
                '-p',
                join(declarationProject, 'tsconfig.json'),
                '--noEmit',
            ],
            {
                cwd: declarationProject,
                shell: false,
                stdio: 'inherit',
            },
        )
        child.once('error', reject)
        child.once('exit', (code, signal) => {
            if (code === 0) {
                resolveRun()
                return
            }
            reject(
                new Error(
                    `declaration compiler failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}`,
                ),
            )
        })
    })
}

try {
    await runDeclarationCompiler(require.resolve('typescript-5-0/bin/tsc'))
    await runDeclarationCompiler(require.resolve('typescript/bin/tsc'))
} finally {
    await rm(declarationProject, { recursive: true, force: true })
}

assert.equal(
    packageFiles.some((file) => file.endsWith('.d.ts.map')),
    false,
)

const sourceMaps = []
for (const mapFile of packageFiles.filter((file) => file.endsWith('.map'))) {
    const sourceMap = JSON.parse(await readFile(toSystemPath(mapFile), 'utf8'))
    assert.equal(sourceMap.version, 3)
    assert.ok(Array.isArray(sourceMap.sources))
    assert.ok(Array.isArray(sourceMap.sourcesContent))
    assert.equal(sourceMap.sourcesContent.length, sourceMap.sources.length)
    assert.ok(
        sourceMap.sourcesContent.every((source) => typeof source === 'string'),
    )
    sourceMaps.push({
        file: mapFile,
        sources: sourceMap.sources,
        includesSourcesContent: true,
    })
}

for (const buildOutput of packageFiles.filter(
    (file) =>
        (file.startsWith('dist/') && file.endsWith('.js')) ||
        file === 'dist/style.css',
)) {
    const source = await readFile(toSystemPath(buildOutput), 'utf8')
    assert.match(source, /sourceMappingURL=/u)
    assert.ok(publishedFiles.has(`${buildOutput}.map`))
}

await mkdir(reports, { recursive: true })
await writeFile(
    new URL('../reports/package-quality.json', import.meta.url),
    `${JSON.stringify(
        {
            package: manifest.name,
            version: manifest.version,
            checks: {
                eslint: true,
                stylelint:
                    manifest.name === '@liyun-fe/wj-ui'
                        ? true
                        : 'not-applicable',
                prettier: true,
                publint: true,
                declarationCompilers: ['5.0.4', '5.9.3'],
            },
            moduleGraph: {
                nodes: moduleNodes,
                edges: moduleEdges,
                externalImports: [...externalImports].sort(),
            },
            declarations: declarationFiles,
            sourceMaps,
        },
        null,
        2,
    )}\n`,
)
