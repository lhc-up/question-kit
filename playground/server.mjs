import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const port = Number(process.env.PLAYGROUND_PORT ?? 8001)
const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
}
createServer(async (req, res) => {
    try {
        if (req.url === '/') {
            res.writeHead(302, { location: '/playground/' })
            res.end()
            return
        }
        const requestPath = decodeURIComponent(req.url?.split('?')[0] ?? '')
            .replace(/^\/+/, '')
            .replace(/\/$/u, '/index.html')
        const path = normalize(join(root, requestPath))
        if (!path.startsWith(root)) throw new Error('forbidden')
        res.setHeader(
            'content-type',
            types[extname(path)] ?? 'application/octet-stream',
        )
        res.end(await readFile(path))
    } catch {
        res.statusCode = 404
        res.end('Not found')
    }
}).listen(port, () =>
    console.log(`wj-core playground: http://localhost:${port}`),
)
