import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { init, parse } from 'es-module-lexer'
import { format } from 'prettier'
import { x as extractTar } from 'tar'
import ts from 'typescript'

await import('./pack.mjs')
await init

const root = fileURLToPath(new URL('..', import.meta.url))
const packResult = JSON.parse(
    await readFile(join(root, '.artifacts', 'latest-pack.json'), 'utf8'),
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-api-baseline-'))
const hash = (content) => createHash('sha256').update(content).digest('hex')

try {
    await extractTar({
        file: packResult.tarball,
        cwd: temporary,
    })
    const packageRoot = join(temporary, 'package')
    const manifest = JSON.parse(
        await readFile(join(packageRoot, 'package.json'), 'utf8'),
    )
    const sourceManifest = JSON.parse(
        await readFile(join(root, 'package.json'), 'utf8'),
    )
    const packageFiles = packResult.files.map((file) => file.path).sort()

    for (const requiredFile of ['README.md', 'CHANGELOG.md', 'package.json']) {
        assert.ok(packageFiles.includes(requiredFile))
    }
    for (const file of ['LICENSE', 'NOTICE']) {
        assert.ok(packageFiles.includes(file))
        assert.equal(
            await readFile(join(packageRoot, file), 'utf8'),
            await readFile(join(root, file), 'utf8'),
        )
    }
    assert.equal(manifest.license, 'MIT')
    assert.equal(sourceManifest.license, 'MIT')
    assert.equal(manifest.private, false)
    assert.deepEqual(manifest.publishConfig, sourceManifest.publishConfig)

    const forbiddenMetadata = [
        'author',
        'contributors',
        'maintainers',
        'funding',
    ]
    for (const field of forbiddenMetadata) {
        assert.equal(sourceManifest[field], undefined)
        assert.equal(manifest[field], undefined)
    }
    for (const field of ['repository', 'homepage', 'bugs']) {
        assert.deepEqual(manifest[field], sourceManifest[field])
    }

    const readme = await readFile(join(packageRoot, 'README.md'), 'utf8')
    const changelog = await readFile(join(packageRoot, 'CHANGELOG.md'), 'utf8')
    assert.equal(readme, await readFile(join(root, 'README.md'), 'utf8'))
    assert.equal(changelog, await readFile(join(root, 'CHANGELOG.md'), 'utf8'))
    assert.match(changelog, /^## Unreleased$/mu)
    assert.doesNotMatch(
        `${readme}\n${changelog}`,
        /(?:example\.com|\bTODO\b|\bTBD\b|placeholder repository)/iu,
    )

    const documentationContracts = {
        '@liyun-fe/wj-core': [
            'npm install @liyun-fe/wj-core',
            "import { createPaper } from '@liyun-fe/wj-core'",
            'framework-neutral questionnaire runtime',
            'parseStemModel',
            'All runtime APIs are synchronous',
        ],
        '@liyun-fe/editor': [
            'npm install @liyun-fe/editor',
            "import * as editor from '@liyun-fe/editor'",
            'exposes no editor input or output contract',
            'contains no questionnaire business dependency',
            'optional framework adapter',
        ],
        '@liyun-fe/wj-ui': [
            'npm install @liyun-fe/wj-ui vue',
            "import { QuestionShell } from '@liyun-fe/wj-ui'",
            "from '@liyun-fe/wj-ui/shell'",
            "import '@liyun-fe/wj-ui/style.css'",
            '@liyun-fe/wj-core',
            '@liyun-fe/editor',
            'host-provided peer',
            'host compilation of published `.vue` files',
        ],
    }
    const requiredReadmeFragments = documentationContracts[manifest.name]
    assert.ok(requiredReadmeFragments)
    for (const fragment of requiredReadmeFragments) {
        assert.ok(
            readme.toLowerCase().includes(fragment.toLowerCase()),
            `README must document: ${fragment}`,
        )
    }

    for (const publicPath of Object.keys(manifest.exports)) {
        const documentedPath =
            publicPath === '.'
                ? manifest.name
                : `${manifest.name}${publicPath.slice(1)}`
        assert.match(
            readme,
            new RegExp(documentedPath.replaceAll('/', '\\/'), 'u'),
        )
    }

    const declarationEntries = Object.entries(manifest.exports)
        .filter(([, entry]) => typeof entry === 'object' && entry.types)
        .map(([publicPath, entry]) => ({
            publicPath,
            relativePath: entry.types.replace(/^\.\//u, ''),
            absolutePath: join(packageRoot, entry.types.replace(/^\.\//u, '')),
        }))
    const program = ts.createProgram(
        declarationEntries.map((entry) => entry.absolutePath),
        {
            target: ts.ScriptTarget.ES2015,
            module: ts.ModuleKind.ESNext,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            strict: true,
            skipLibCheck: false,
            types: [],
        },
    )
    const diagnostics = ts.getPreEmitDiagnostics(program)
    assert.deepEqual(
        diagnostics.map((diagnostic) =>
            ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
        ),
        [],
    )
    const checker = program.getTypeChecker()
    const declarations = []

    for (const entry of declarationEntries) {
        const sourceFile = program.getSourceFile(entry.absolutePath)
        assert.ok(sourceFile)
        const moduleSymbol = checker.getSymbolAtLocation(sourceFile)
        assert.ok(moduleSymbol)
        const symbols = checker
            .getExportsOfModule(moduleSymbol)
            .map((exportedSymbol) => {
                const target =
                    exportedSymbol.flags & ts.SymbolFlags.Alias
                        ? checker.getAliasedSymbol(exportedSymbol)
                        : exportedSymbol
                const declaration =
                    target.valueDeclaration ?? target.declarations?.[0]
                assert.ok(declaration)
                const type =
                    target.flags &
                    (ts.SymbolFlags.Interface |
                        ts.SymbolFlags.TypeAlias |
                        ts.SymbolFlags.TypeParameter)
                        ? checker.getDeclaredTypeOfSymbol(target)
                        : checker.getTypeOfSymbolAtLocation(target, declaration)
                return {
                    name: exportedSymbol.name,
                    kind: ts.SymbolFlags[target.flags] ?? String(target.flags),
                    type: checker.typeToString(
                        type,
                        declaration,
                        ts.TypeFormatFlags.NoTruncation |
                            ts.TypeFormatFlags.UseFullyQualifiedType,
                    ),
                }
            })
            .sort((left, right) => left.name.localeCompare(right.name))
        const content = await readFile(entry.absolutePath)
        declarations.push({
            publicPath: entry.publicPath,
            file: entry.relativePath,
            sha256: hash(content),
            symbols,
        })
    }

    const runtimeExports = []
    for (const [publicPath, entry] of Object.entries(manifest.exports)) {
        if (typeof entry !== 'object' || !entry.import) continue
        const relativePath = entry.import.replace(/^\.\//u, '')
        const source = await readFile(join(packageRoot, relativePath), 'utf8')
        const [, exported] = parse(source)
        runtimeExports.push({
            publicPath,
            file: relativePath,
            names: exported
                .map((value) => value.n)
                .filter(Boolean)
                .sort(),
        })
    }

    const cssEntries = []
    for (const [publicPath, entry] of Object.entries(manifest.exports)) {
        if (typeof entry !== 'string' || !entry.endsWith('.css')) continue
        const relativePath = entry.replace(/^\.\//u, '')
        const content = await readFile(join(packageRoot, relativePath))
        cssEntries.push({
            publicPath,
            file: relativePath,
            sha256: hash(content),
        })
    }

    const baseline = {
        format: 'wj-public-api-baseline/v1',
        package: manifest.name,
        releaseStatus: 'public-alpha-candidate',
        previousRelease: null,
        exports: manifest.exports,
        runtimeExports,
        declarations,
        cssEntries,
        peerDependencies: manifest.peerDependencies ?? {},
        sideEffects: manifest.sideEffects,
    }

    const baselinePath = join(root, 'api-baseline.json')
    if (process.argv.includes('--update')) {
        await writeFile(
            baselinePath,
            await format(JSON.stringify(baseline), { parser: 'json' }),
        )
    } else {
        const expected = JSON.parse(await readFile(baselinePath, 'utf8'))
        assert.deepEqual(baseline, expected)
    }

    await writeFile(
        join(root, 'reports', 'api-extraction.json'),
        `${JSON.stringify(
            {
                tarballIntegrity: packResult.integrity,
                tarballFiles: packageFiles,
                baseline,
                documentation: {
                    readme: true,
                    changelog: true,
                    legalStatus: manifest.license,
                    forbiddenMetadataAbsent: true,
                },
            },
            null,
            2,
        )}\n`,
    )
} finally {
    await rm(temporary, { recursive: true, force: true })
}
