import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { x as extractTar } from 'tar'

await import('./pack.mjs')
const pack = JSON.parse(
    await readFile(
        new URL('../.artifacts/latest-pack.json', import.meta.url),
        'utf8',
    ),
)
const temporary = await mkdtemp(join(tmpdir(), 'wj-core-portable-'))

function run(command, args) {
    return new Promise((resolve, reject) => {
        const child = spawn(command, args, {
            cwd: temporary,
            shell: false,
            stdio: ['ignore', 'pipe', 'inherit'],
        })
        let output = ''
        child.stdout.setEncoding('utf8')
        child.stdout.on('data', (chunk) => (output += chunk))
        child.once('error', reject)
        child.once('exit', (code) =>
            code === 0
                ? resolve(output)
                : reject(new Error(`consumer exited ${code}`)),
        )
    })
}

let browser
let server
try {
    await extractTar({ file: pack.tarball, cwd: temporary })
    const fixtureSource = await readFile(
        new URL('./portable-fixture.mjs', import.meta.url),
        'utf8',
    )
    await writeFile(join(temporary, 'portable-fixture.mjs'), fixtureSource)
    await writeFile(
        join(temporary, 'node-consumer.mjs'),
        "import * as api from './package/dist/index.js'; import { runPortableFixture } from './portable-fixture.mjs'; console.log(JSON.stringify(runPortableFixture(api)))\n",
    )
    const nodeResult = JSON.parse(
        await run(process.execPath, ['node-consumer.mjs']),
    )

    await writeFile(
        join(temporary, 'mini-consumer.mjs'),
        [
            "import vm from 'node:vm'",
            "import { readFile } from 'node:fs/promises'",
            "import { runPortableFixture } from './portable-fixture.mjs'",
            "const source = await readFile('./package/dist/index.js', 'utf8')",
            "const context = vm.createContext({ globalThis: undefined, jsep: { parse: () => { throw new Error('host jsep used') } } })",
            "const module = new vm.SourceTextModule(source, { context, identifier: 'wj-core' })",
            "await module.link(() => { throw new Error('unexpected external import') })",
            'await module.evaluate()',
            'console.log(JSON.stringify(runPortableFixture(module.namespace)))',
            '',
        ].join('\n'),
    )
    const miniProgramResult = JSON.parse(
        await run(process.execPath, [
            '--no-warnings',
            '--experimental-vm-modules',
            'mini-consumer.mjs',
        ]),
    )

    server = createServer(async (request, response) => {
        const files = {
            '/core.js': join(temporary, 'package', 'dist', 'index.js'),
            '/fixture.js': join(temporary, 'portable-fixture.mjs'),
        }
        if (request.url === '/') {
            response.setHeader('content-type', 'text/html')
            response.end(
                "<script type=module>import * as api from '/core.js'; import {runPortableFixture} from '/fixture.js'; globalThis.result=runPortableFixture(api)</script>",
            )
            return
        }
        const file = files[request.url]
        if (file === undefined) {
            response.statusCode = 404
            response.end()
            return
        }
        response.setHeader('content-type', 'text/javascript')
        response.end(await readFile(file))
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    assert.ok(address && typeof address === 'object')
    browser = await chromium.launch({
        executablePath: chromium.executablePath(),
    })
    const page = await browser.newPage()
    await page.goto(`http://127.0.0.1:${address.port}/`)
    await page.waitForFunction(() => globalThis.result !== undefined)
    const browserResult = await page.evaluate(() => globalThis.result)

    assert.deepEqual(miniProgramResult, nodeResult)
    assert.deepEqual(browserResult, nodeResult)
    await writeFile(
        new URL('../reports/portable-consumers.json', import.meta.url),
        `${JSON.stringify({ status: 'pass', consumers: ['node', 'chromium', 'mini-program-vm'] }, null, 2)}\n`,
    )
} finally {
    await browser?.close()
    await new Promise((resolve) => (server ? server.close(resolve) : resolve()))
    await rm(temporary, { recursive: true, force: true })
}
