import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)

describe('editor foundation gate', () => {
    it('has all Part A focused test assets and package artifacts', () => {
        const testNames = [
            'value-types.test.ts',
            'runtime.test.ts',
            'plugin-protocol.test.ts',
            'html-security.test.ts',
            'html-roundtrip.test.ts',
            'vue-bindings.test.ts',
            'resource-resolver.test.ts',
            'foundation-smoke.test.ts',
        ]
        for (const name of testNames)
            expect(existsSync(new URL(`tests/step3/${name}`, root))).toBe(true)

        const manifest = JSON.parse(
            readFileSync(new URL('package.json', root), 'utf8'),
        ) as { exports: Record<string, unknown> }
        expect(Object.keys(manifest.exports)).toEqual([
            '.',
            './vue2',
            './vue3',
            './media',
            './table',
            './formula',
            './fraction',
            './attachments',
            './blank',
        ])

        for (const file of [
            'dist/index.js',
            'dist/index.d.ts',
            'dist/index.js.map',
            'dist/vue2.js',
            'dist/vue2.d.ts',
            'dist/vue2.js.map',
            'dist/vue3.js',
            'dist/vue3.d.ts',
            'dist/vue3.js.map',
        ])
            expect(existsSync(new URL(file, root))).toBe(true)
    })

    it('keeps Core and UI imports out of every foundation bundle', () => {
        for (const file of ['dist/index.js', 'dist/vue2.js', 'dist/vue3.js']) {
            const source = readFileSync(new URL(file, root), 'utf8')
            expect(source).not.toMatch(/@liyun-fe\/(?:wj-core|wj-ui)/u)
        }
    })
})
