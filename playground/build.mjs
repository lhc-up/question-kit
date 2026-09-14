import { access, mkdir, writeFile } from 'node:fs/promises'
for (const file of ['index.html', 'app.js', 'style.css', 'server.mjs'])
    await access(new URL(`./${file}`, import.meta.url))
await mkdir(new URL('../.artifacts/', import.meta.url), { recursive: true })
await writeFile(
    new URL('../.artifacts/playground-build.json', import.meta.url),
    `${JSON.stringify({ package: '@liyun-fe/wj-ui', status: 'pass', port: 8003 }, null, 2)}\n`,
)
console.log('wj-ui playground build: pass')
