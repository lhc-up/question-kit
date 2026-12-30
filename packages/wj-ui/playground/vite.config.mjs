import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    base: '/playground/',
    server: {
        port: Number(process.env.PLAYGROUND_PORT ?? 8003),
    },
    build: {
        outDir: '../.artifacts/playground',
        emptyOutDir: true,
    },
})
