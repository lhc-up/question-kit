import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

describe('capability export contract', () => {
    it('publishes explicit capability subpaths and no internal paths', () => {
        const manifest = JSON.parse(
            readFileSync(
                new URL('../../package.json', import.meta.url),
                'utf8',
            ),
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
        expect(
            Object.keys(manifest.exports).some((path) => path.includes('src')),
        ).toBe(false)
    })
})
