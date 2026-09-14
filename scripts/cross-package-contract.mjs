import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import {
    dirname,
    extname,
    isAbsolute,
    join,
    relative,
    resolve,
} from 'node:path'
import { parse as parseSfc } from '@vue/compiler-sfc'
import { valid } from 'semver'
import ts from 'typescript'
import { x as extractTarball } from 'tar'

export const providerPackageNames = Object.freeze([
    '@liyun-fe/wj-core',
    '@liyun-fe/editor',
])

const deliveryFormat = 'wj-provider-delivery/v1'
const requiredGateIds = ['verify', 'pack', 'package-smoke']
const sourceExtensions = new Set([
    '.css',
    '.js',
    '.jsx',
    '.mjs',
    '.ts',
    '.tsx',
    '.vue',
])

function assertCanonicalVersion(version, label) {
    assert.equal(valid(version), version, `${label} must be canonical SemVer`)
}

function calculateIntegrity(content) {
    return `sha512-${createHash('sha512').update(content).digest('base64')}`
}

export async function createProviderDelivery({
    packageName,
    version,
    contractIds,
    tarball,
    integrity,
    gates,
}) {
    assert.ok(
        providerPackageNames.includes(packageName),
        `unsupported provider ${packageName}`,
    )
    assertCanonicalVersion(version, `${packageName} delivery version`)
    assert.ok(Array.isArray(contractIds) && contractIds.length > 0)
    assert.equal(new Set(contractIds).size, contractIds.length)
    for (const gateId of requiredGateIds) {
        assert.equal(
            gates?.[gateId],
            'pass',
            `${packageName} ${gateId} gate has not passed`,
        )
    }

    const archive = await readFile(tarball)
    assert.equal(
        calculateIntegrity(archive),
        integrity,
        `${packageName} tarball integrity mismatch`,
    )
    const temporary = await mkdtemp(join(tmpdir(), 'wj-provider-delivery-'))
    try {
        await extractTarball({
            cwd: temporary,
            file: tarball,
            filter: (path) => path === 'package/package.json',
        })
        const manifest = JSON.parse(
            await readFile(join(temporary, 'package', 'package.json'), 'utf8'),
        )
        assert.equal(manifest.name, packageName)
        assert.equal(manifest.version, version)
    } finally {
        await rm(temporary, { recursive: true, force: true })
    }

    return Object.freeze({
        format: deliveryFormat,
        packageName,
        version,
        contractIds: Object.freeze([...contractIds]),
        artifact: Object.freeze({ kind: 'tarball', tarball, integrity }),
        gates: Object.freeze({ ...gates }),
    })
}

export function authorizeUiUpgrade({ dependencies, requirements, deliveries }) {
    const deliveryByPackage = new Map(
        deliveries.map((delivery) => [delivery.packageName, delivery]),
    )
    const authorized = []

    for (const requirement of requirements) {
        assert.ok(providerPackageNames.includes(requirement.packageName))
        assertCanonicalVersion(
            requirement.version,
            `${requirement.packageName} requirement`,
        )
        assert.equal(
            dependencies[requirement.packageName],
            requirement.version,
            `UI must formally depend on ${requirement.packageName}@${requirement.version}`,
        )
        const delivery = deliveryByPackage.get(requirement.packageName)
        assert.ok(
            delivery,
            `${requirement.packageName}@${requirement.version} contract ${requirement.contractId} is not delivered`,
        )
        assert.equal(delivery.format, deliveryFormat)
        assert.equal(
            delivery.version,
            requirement.version,
            `${requirement.packageName} delivery version does not match the UI dependency`,
        )
        assert.ok(
            delivery.contractIds.includes(requirement.contractId),
            `${requirement.packageName} contract ${requirement.contractId} is not delivered`,
        )
        for (const gateId of requiredGateIds) {
            assert.equal(
                delivery.gates[gateId],
                'pass',
                `${requirement.packageName} ${gateId} gate has not passed`,
            )
        }
        authorized.push({
            packageName: requirement.packageName,
            version: requirement.version,
            contractId: requirement.contractId,
            integrity: delivery.artifact.integrity,
        })
    }

    return { status: 'ready', authorized }
}

async function collectSourceFiles(directory) {
    const files = []
    for (const entry of await readdir(directory, { withFileTypes: true })) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) files.push(...(await collectSourceFiles(path)))
        else if (entry.isFile() && sourceExtensions.has(extname(path)))
            files.push(path)
    }
    return files
}

function collectModuleSpecifiers(source, fileName) {
    const specifiers = []
    const sourceFile = ts.createSourceFile(
        fileName,
        source,
        ts.ScriptTarget.Latest,
        true,
        fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    )

    function visit(node) {
        if (
            (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
            node.moduleSpecifier &&
            ts.isStringLiteral(node.moduleSpecifier)
        ) {
            specifiers.push(node.moduleSpecifier.text)
        }
        if (
            ts.isCallExpression(node) &&
            node.arguments.length === 1 &&
            ts.isStringLiteral(node.arguments[0]) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
                (ts.isIdentifier(node.expression) &&
                    node.expression.text === 'require'))
        ) {
            specifiers.push(node.arguments[0].text)
        }
        ts.forEachChild(node, visit)
    }
    visit(sourceFile)
    return specifiers
}

function parseSourceUnits(source, path) {
    if (extname(path) !== '.vue') return [{ source, fileName: path }]
    const descriptor = parseSfc(source, { filename: path }).descriptor
    return [descriptor.script, descriptor.scriptSetup]
        .filter(Boolean)
        .map((block, index) => ({
            source: block.content,
            fileName: `${path}.${index}.${block.lang ?? 'js'}`,
        }))
}

function isWithin(path, directory) {
    const fromDirectory = relative(directory, path)
    return (
        fromDirectory === '' ||
        (!fromDirectory.startsWith('..') && !isAbsolute(fromDirectory))
    )
}

export async function scanUiSourceBoundary({ uiSourceRoot, providers }) {
    const providerMetadata = await Promise.all(
        providers.map(async (provider) => {
            const manifest = JSON.parse(
                await readFile(join(provider.root, 'package.json'), 'utf8'),
            )
            assert.equal(manifest.name, provider.packageName)
            const publicSpecifiers = new Set(
                Object.keys(manifest.exports).map((subpath) =>
                    subpath === '.'
                        ? provider.packageName
                        : `${provider.packageName}/${subpath.slice(2)}`,
                ),
            )
            const hashes = new Map()
            for (const path of await collectSourceFiles(
                join(provider.root, 'src'),
            )) {
                const source = await readFile(path)
                hashes.set(
                    createHash('sha256').update(source).digest('hex'),
                    path,
                )
            }
            return { ...provider, publicSpecifiers, hashes }
        }),
    )

    const checkedFiles = []
    for (const path of await collectSourceFiles(uiSourceRoot)) {
        const content = await readFile(path)
        const source = content.toString('utf8')
        const hash = createHash('sha256').update(content).digest('hex')
        for (const provider of providerMetadata) {
            const copiedFrom = provider.hashes.get(hash)
            assert.equal(
                copiedFrom,
                undefined,
                `${path} copies provider source ${copiedFrom}`,
            )
        }

        for (const unit of parseSourceUnits(source, path)) {
            for (const specifier of collectModuleSpecifiers(
                unit.source,
                unit.fileName,
            )) {
                for (const provider of providerMetadata) {
                    if (
                        specifier === provider.packageName ||
                        specifier.startsWith(`${provider.packageName}/`)
                    ) {
                        assert.ok(
                            provider.publicSpecifiers.has(specifier),
                            `${path} imports unpublished internal path ${specifier}`,
                        )
                    }
                    if (specifier.startsWith('.')) {
                        const target = resolve(dirname(path), specifier)
                        assert.equal(
                            isWithin(target, provider.root),
                            false,
                            `${path} penetrates provider source through ${specifier}`,
                        )
                    }
                }
            }
        }
        checkedFiles.push(path)
    }

    return {
        checkedFiles: checkedFiles.length,
        providers: providerPackageNames,
    }
}
