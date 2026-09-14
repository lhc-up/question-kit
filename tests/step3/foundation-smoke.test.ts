import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { createRichTextValue } from '../../src/value/factory.js'
import { createVue2Binding } from '../../src/vue2.js'
import { createVue3Binding } from '../../src/vue3.js'

describe('foundation public entry smoke', () => {
    it('declares root and Vue subpath package entries', () => {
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
    })

    it('exposes synchronous Vue 2 and Vue 3 bindings over the same runtime', () => {
        const value = createRichTextValue({ html: '<p>smoke</p>' })
        const vue2 = createVue2Binding({ value, emit: () => undefined })
        const vue3 = createVue3Binding({ value, emit: () => undefined })

        expect(vue2.runtime.mode).toBe('editor')
        expect(vue3.runtime.mode).toBe('editor')
        expect(vue2.update({ html: '<p>next</p>' })?.html).toBe('<p>next</p>')
        expect(vue3.update({ html: '<p>next</p>' })?.html).toBe('<p>next</p>')
        vue2.dispose()
        vue3.dispose()
    })
})
