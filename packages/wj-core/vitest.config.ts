import { defineConfig } from 'vitest/config'

export default defineConfig({
    test: {
        environment: 'node',
        sequence: { seed: 20260814, shuffle: false },
        watch: false,
    },
})
