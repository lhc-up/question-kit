import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

export default defineConfig({
    plugins: [vue()],
    test: {
        environment: 'jsdom',
        sequence: { seed: 20260814, shuffle: false },
        watch: false,
    },
})
