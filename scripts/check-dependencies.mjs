import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { lstat, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { packageContract } from '../config/package-contract.mjs'
import { dependencyPolicy } from '../config/dependency-policy.mjs'

await import('./check-quality.mjs')

const root = fileURLToPath(new URL('..', import.meta.url))
const npmCli = process.env.npm_execpath
assert.ok(
    npmCli,
    'npm_execpath is required; run through npm run check:dependencies',
)

function captureNpm(
    args,
    { allowAuditFailure = false, timeout = 120000 } = {},
) {
    return new Promise((resolveCapture, reject) => {
        const child = spawn(process.execPath, [npmCli, ...args], {
            cwd: root,
            shell: false,
            stdio: ['ignore', 'pipe', 'pipe'],
        })
        let stdout = ''
        let stderr = ''
        child.stdout.setEncoding('utf8')
        child.stderr.setEncoding('utf8')
        child.stdout.on('data', (chunk) => {
            stdout += chunk
        })
        child.stderr.on('data', (chunk) => {
            stderr += chunk
        })
        const timer = setTimeout(() => {
            child.kill()
            reject(
                new Error(`npm ${args.join(' ')} timed out after ${timeout}ms`),
            )
        }, timeout)
        child.once('error', (error) => {
            clearTimeout(timer)
            reject(error)
        })
        child.once('exit', (code, signal) => {
            clearTimeout(timer)
            if (code === 0 || (allowAuditFailure && code === 1)) {
                resolveCapture({ stdout, stderr, code })
                return
            }
            reject(
                new Error(
                    `npm ${args.join(' ')} failed with code ${code ?? 'null'} and signal ${signal ?? 'none'}: ${stderr}`,
                ),
            )
        })
    })
}

const sourceManifest = JSON.parse(
    await readFile(join(root, 'package.json'), 'utf8'),
)
const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'))
const consumerManifest = JSON.parse(
    await readFile(join(root, '.staging', 'package', 'package.json'), 'utf8'),
)
const qualityReport = JSON.parse(
    await readFile(join(root, 'reports', 'package-quality.json'), 'utf8'),
)
const bundleModules = JSON.parse(
    await readFile(join(root, 'reports', 'bundle-modules.json'), 'utf8'),
)

for (const group of [
    'dependencies',
    'devDependencies',
    'peerDependencies',
    'optionalDependencies',
]) {
    assert.deepEqual(
        lock.packages[''][group] ?? {},
        sourceManifest[group] ?? {},
    )
}
assert.equal(sourceManifest.optionalDependencies, undefined)
assert.equal(consumerManifest.optionalDependencies, undefined)

const sourceGraph = JSON.parse(
    (await captureNpm(['ls', '--all', '--long', '--json'])).stdout,
)
assert.equal(sourceGraph.problems, undefined)

const installedInventory = new Map()
function collectInstalled(dependencies = {}) {
    for (const [dependencyName, node] of Object.entries(dependencies)) {
        if (!node.version || !node.path) {
            collectInstalled(node.dependencies)
            continue
        }
        const key = `${dependencyName}@${node.version ?? 'unknown'}`
        const existing = installedInventory.get(key)
        installedInventory.set(key, {
            name: dependencyName,
            version: node.version ?? 'unknown',
            license: node.license ?? existing?.license ?? 'UNKNOWN',
            dev: Boolean(node.dev) && (existing?.dev ?? true),
            resolved: node.resolved ?? existing?.resolved,
        })
        collectInstalled(node.dependencies)
    }
}
collectInstalled(sourceGraph.dependencies)

async function directorySize(directory) {
    if (!directory) return undefined
    let total = 0
    const entries = await readdir(directory, { withFileTypes: true })
    for (const entry of entries) {
        const path = join(directory, entry.name)
        if (entry.isDirectory()) total += await directorySize(path)
        else if (entry.isFile()) total += (await lstat(path)).size
    }
    return total
}

const classifications = new Map()
function classify(group, dependencies = {}) {
    for (const [name, spec] of Object.entries(dependencies)) {
        const entry = classifications.get(name) ?? {
            name,
            specifications: {},
            classifications: [],
        }
        entry.specifications[group] = spec
        if (!entry.classifications.includes(group))
            entry.classifications.push(group)
        classifications.set(name, entry)
    }
}
classify('development', sourceManifest.devDependencies)
classify('runtime', consumerManifest.dependencies)
classify('peer', consumerManifest.peerDependencies)

const directDependencies = []
for (const entry of [...classifications.values()].sort((left, right) =>
    left.name.localeCompare(right.name),
)) {
    const policy = dependencyPolicy[entry.name]
    assert.ok(policy, `Missing dependency policy for ${entry.name}`)
    const installed = sourceGraph.dependencies?.[entry.name]
    const license = installed?.license ?? policy.expectedLicense ?? 'UNRESOLVED'
    directDependencies.push({
        ...entry,
        purpose: policy.purpose,
        alternatives: policy.alternatives,
        delivery: packageContract.inlineDependencies.includes(entry.name)
            ? 'inline'
            : entry.classifications.some((value) => value !== 'development')
              ? 'external'
              : 'development-only',
        license,
        installedBytes: await directorySize(installed?.path),
    })
}

function packageNameFromModuleId(moduleId) {
    const normalized = moduleId.replaceAll('\\', '/')
    const marker = '/node_modules/'
    const index = normalized.lastIndexOf(marker)
    if (index < 0) return undefined
    const segments = normalized.slice(index + marker.length).split('/')
    return segments[0].startsWith('@')
        ? segments.slice(0, 2).join('/')
        : segments[0]
}

const bundledPackages = [
    ...new Set(
        bundleModules.flatMap((chunk) =>
            chunk.modules
                .map((module) => packageNameFromModuleId(module.id))
                .filter(Boolean),
        ),
    ),
].sort()
assert.deepEqual(bundledPackages, [...packageContract.bundleAllowlist].sort())

const formalExternalPackages = new Set([
    ...Object.keys(consumerManifest.dependencies ?? {}),
    ...Object.keys(consumerManifest.peerDependencies ?? {}),
])
for (const externalImport of qualityReport.moduleGraph.externalImports) {
    assert.ok(formalExternalPackages.has(externalImport))
}

let onlineVulnerabilityDatabase
try {
    const auditResult = await captureNpm(['audit', '--omit=dev', '--json'], {
        allowAuditFailure: true,
        timeout: 30000,
    })
    const report = JSON.parse(auditResult.stdout)
    const vulnerabilities = report.metadata?.vulnerabilities
    assert.ok(vulnerabilities)
    onlineVulnerabilityDatabase = {
        status:
            vulnerabilities.high > 0 || vulnerabilities.critical > 0
                ? 'fail'
                : 'pass',
        scope: 'authoring lockfile production graph',
        vulnerabilities,
    }
    assert.equal(vulnerabilities.high, 0)
    assert.equal(vulnerabilities.critical, 0)
} catch (error) {
    if (error instanceof assert.AssertionError) throw error
    onlineVulnerabilityDatabase = {
        status: 'blocked',
        scope: 'authoring lockfile production graph',
        blocker: error.message,
        unblockCondition:
            'Provide a reachable npm audit endpoint and rerun the same command.',
    }
}

const unapprovedProductionLicenses = directDependencies
    .filter(
        (dependency) =>
            dependency.classifications.some(
                (value) => value !== 'development',
            ) &&
            ['UNKNOWN', 'UNRESOLVED', 'UNLICENSED'].includes(
                dependency.license,
            ),
    )
    .map((dependency) => ({
        name: dependency.name,
        license: dependency.license,
    }))

const report = {
    package: sourceManifest.name,
    version: sourceManifest.version,
    generatedFrom: {
        installGraph: 'npm ls --all --long --json',
        bundleGraph: 'reports/bundle-modules.json',
        consumerManifest: '.staging/package/package.json',
    },
    directDependencies,
    installedInventory: [...installedInventory.values()].sort((left, right) =>
        left.name.localeCompare(right.name),
    ),
    bundle: {
        modules: bundleModules,
        allowlist: packageContract.bundleAllowlist,
        bundledPackages,
        externalImports: qualityReport.moduleGraph.externalImports,
    },
    lockfileConsistency: true,
    optionalDependencies: false,
    onlineVulnerabilityDatabase,
    companyLicensePolicy: {
        status: 'blocked',
        blocker:
            'No approved company license allowlist or exception register is configured.',
        unblockCondition:
            'Provide the approved policy and exception records before public release.',
    },
    publicReleaseLicenseStatus: {
        status:
            sourceManifest.private ||
            sourceManifest.license === 'UNLICENSED' ||
            unapprovedProductionLicenses.length > 0
                ? 'blocked'
                : 'ready',
        packageLicense: sourceManifest.license,
        private: sourceManifest.private,
        unapprovedProductionLicenses,
    },
}

await writeFile(
    join(root, 'reports', 'dependency-audit.json'),
    `${JSON.stringify(report, null, 2)}\n`,
)
