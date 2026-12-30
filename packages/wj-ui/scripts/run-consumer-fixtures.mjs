import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
    cp,
    mkdir,
    mkdtemp,
    readFile,
    readdir,
    rm,
    writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { runProcess } from './process-runner.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const workspace = resolve(root, '..')
const fixtureRoot = join(root, 'fixtures', 'consumers')
const artifactRoot = join(root, '.artifacts')
const npmCli = process.env.npm_execpath

assert.ok(
    npmCli,
    'npm_execpath is required; run through npm run fixtures:consumers',
)

const fixtures = [
    {
        name: 'vue26-webpack4',
        expectedText: 'Vue 2.6.14 + webpack 4',
    },
    {
        name: 'vue27-webpack4',
        expectedText: 'Vue 2.7.16 + webpack 4',
    },
    {
        name: 'vue3-webpack5',
        expectedText: 'Vue 3.5.41 + webpack 5',
    },
]

const packages = [
    {
        name: '@liyun-fe/wj-core',
        root: resolve(process.env.WJ_CORE_ROOT ?? join(workspace, 'wj-core')),
    },
    {
        name: '@liyun-fe/editor',
        root: resolve(process.env.WJ_EDITOR_ROOT ?? join(workspace, 'editor')),
    },
    { name: '@liyun-fe/wj-ui', root },
]

async function runNpm(args, cwd, capture = false) {
    const result = await runProcess(process.execPath, [npmCli, ...args], {
        cwd,
        capture,
        timeoutMs: 120_000,
    })
    return result.stdout
}

async function hashTree(directory) {
    const hash = createHash('sha256')

    async function visit(current) {
        const entries = await readdir(current, { withFileTypes: true })
        entries.sort((left, right) => left.name.localeCompare(right.name))
        for (const entry of entries) {
            if (entry.name === 'node_modules' || entry.name === 'dist') continue
            const path = join(current, entry.name)
            if (entry.isDirectory()) {
                await visit(path)
            } else if (entry.isFile()) {
                hash.update(relative(directory, path).replaceAll('\\', '/'))
                hash.update(await readFile(path))
            }
        }
    }

    await visit(directory)
    return hash.digest('hex')
}

async function readLatestPack(packageRoot) {
    const result = JSON.parse(
        await readFile(
            join(packageRoot, '.artifacts', 'latest-pack.json'),
            'utf8',
        ),
    )
    assert.ok(result.tarball)
    return result
}

function assertTemporaryLock(lock, packageSpecs) {
    assert.equal(lock.lockfileVersion, 3)
    assert.equal(lock.packages[''].workspaces, undefined)
    for (const [name, spec] of Object.entries(packageSpecs)) {
        assert.equal(lock.packages[''].dependencies[name], spec)
    }
    for (const value of Object.values(lock.packages)) {
        assert.notEqual(value.link, true)
    }
}

async function renderWithPlaywright(browser, fixture, directory) {
    const page = await browser.newPage()
    const pageErrors = []
    page.on('pageerror', (error) => pageErrors.push(error.message))
    try {
        await page.goto(pathToFileURL(join(directory, 'index.html')).href)
        await page.waitForFunction(
            'window.__WJ_FIXTURE_READY__ === true',
            null,
            {
                timeout: 15_000,
            },
        )
        const shell = page.locator('.wj-shell')
        await shell.waitFor({ state: 'visible' })
        assert.equal(
            await page.locator('#fixture-content').textContent(),
            fixture.expectedText,
        )
        assert.equal(
            await shell.evaluate(
                (element) =>
                    element.ownerDocument.defaultView.getComputedStyle(element)
                        .color,
            ),
            'rgb(31, 35, 40)',
        )
        assert.deepEqual(pageErrors, [])
    } finally {
        await page.close()
    }
}

async function executeCopy(
    fixture,
    copyNumber,
    temporary,
    packageSpecs,
    packageVersions,
) {
    const source = join(fixtureRoot, fixture.name)
    const destination = join(temporary, `${fixture.name}-${copyNumber}`)
    await cp(source, destination, { recursive: true })

    const manifestPath = join(destination, 'package.json')
    const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
    manifest.dependencies = {
        ...manifest.dependencies,
        ...packageSpecs,
    }
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)

    await runNpm(
        [
            'install',
            '--package-lock-only',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
        ],
        destination,
    )
    const temporaryLock = JSON.parse(
        await readFile(join(destination, 'package-lock.json'), 'utf8'),
    )
    assertTemporaryLock(temporaryLock, packageSpecs)

    await runNpm(
        ['ci', '--ignore-scripts', '--no-audit', '--no-fund'],
        destination,
    )
    const dependencyGraph = JSON.parse(
        await runNpm(['ls', '--all', '--json'], destination, true),
    )
    assert.equal(dependencyGraph.problems, undefined)
    for (const packageName of Object.keys(packageSpecs)) {
        assert.equal(
            dependencyGraph.dependencies[packageName].version,
            packageVersions[packageName],
        )
    }

    await runNpm(['run', 'build'], destination)
    const bundle = await readFile(join(destination, 'dist', 'bundle.js'))
    return {
        directory: destination,
        bundleHash: createHash('sha256').update(bundle).digest('hex'),
        lockHash: createHash('sha256')
            .update(await readFile(join(destination, 'package-lock.json')))
            .digest('hex'),
        nodeModules: join(destination, 'node_modules'),
    }
}

const sourceHashesBefore = Object.fromEntries(
    await Promise.all(
        fixtures.map(async (fixture) => [
            fixture.name,
            await hashTree(join(fixtureRoot, fixture.name)),
        ]),
    ),
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-ui-consumers-'))
let browser

try {
    for (const packageEntry of packages) {
        await runNpm(['run', 'pack'], packageEntry.root)
    }
    const packResults = await Promise.all(
        packages.map(async (packageEntry) => [
            packageEntry.name,
            await readLatestPack(packageEntry.root),
        ]),
    )
    const packageSpecs = Object.fromEntries(
        packResults.map(([name, result]) => [
            name,
            pathToFileURL(result.tarball).href,
        ]),
    )
    const packageVersions = Object.fromEntries(
        packResults.map(([name, result]) => [name, result.version]),
    )

    browser = await chromium.launch({
        executablePath: chromium.executablePath(),
    })
    console.log('consumer-fixtures: browser launched')
    const results = []
    for (const fixture of fixtures) {
        console.log(`consumer-fixtures: start ${fixture.name}`)
        const first = await executeCopy(
            fixture,
            1,
            temporary,
            packageSpecs,
            packageVersions,
        )
        const second = await executeCopy(
            fixture,
            2,
            temporary,
            packageSpecs,
            packageVersions,
        )
        assert.equal(first.bundleHash, second.bundleHash)
        assert.equal(first.lockHash, second.lockHash)
        assert.notEqual(first.nodeModules, second.nodeModules)
        await renderWithPlaywright(browser, fixture, first.directory)
        console.log(`consumer-fixtures: rendered ${fixture.name}`)
        results.push({
            fixture: fixture.name,
            bundleHash: first.bundleHash,
            lockHash: first.lockHash,
            copies: 2,
            browser: 'chromium',
            rendered: true,
        })
    }

    const sourceHashesAfter = Object.fromEntries(
        await Promise.all(
            fixtures.map(async (fixture) => [
                fixture.name,
                await hashTree(join(fixtureRoot, fixture.name)),
            ]),
        ),
    )
    assert.deepEqual(sourceHashesAfter, sourceHashesBefore)

    await mkdir(artifactRoot, { recursive: true })
    await writeFile(
        join(artifactRoot, 'consumer-fixtures.json'),
        `${JSON.stringify(
            {
                packages: Object.fromEntries(
                    packResults.map(([name, result]) => [
                        name,
                        result.integrity,
                    ]),
                ),
                sourceHashes: sourceHashesAfter,
                results,
            },
            null,
            2,
        )}\n`,
    )
    console.log('consumer-fixtures: report written')
} finally {
    if (browser) await browser.close()
    await rm(temporary, { recursive: true, force: true })
}
