import { describe, expect, it } from 'vitest'
import { createEditor } from '../../src/runtime/editor.js'
import {
    defaultTextCapability,
    defaultTextExtensions,
} from '../../src/extensions/default.js'
import {
    DEFAULT_TEXT_STYLES,
    textStyleCapability,
} from '../../src/extensions/text-style.js'

describe('default text capability', () => {
    it('declares the baseline document nodes and can be registered once', () => {
        expect(defaultTextCapability.id).toBe('default-text')
        expect(defaultTextCapability.nodes).toEqual(
            expect.arrayContaining(['doc', 'paragraph', 'text', 'heading']),
        )
        const runtime = createEditor({ capabilities: [defaultTextCapability] })
        expect(runtime.capabilities.map(({ id }) => id)).toEqual([
            'default-text',
            'media',
        ])
        runtime.dispose()
    })

    it('exposes official StarterKit extensions without duplicating schema logic', () => {
        expect(defaultTextExtensions).toHaveLength(10)
        expect(defaultTextExtensions[0]?.name).toBe('starterKit')
        expect(defaultTextExtensions[1]?.name).toBe('underline')
        expect(
            defaultTextExtensions.map((extension) => extension.name),
        ).toEqual([
            'starterKit',
            'underline',
            'textStyle',
            'color',
            'highlight',
            'fontFamily',
            'textAlign',
            'subscript',
            'superscript',
            'paragraphIndent',
        ])
    })

    it('keeps text styles as a separate declarative capability', () => {
        expect(textStyleCapability.id).toBe('text-style')
        expect(DEFAULT_TEXT_STYLES).toEqual(
            expect.arrayContaining(['bold', 'italic', 'underline', 'color']),
        )
        expect(textStyleCapability.nodes).toEqual([])
    })
})
