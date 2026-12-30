import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'

import {
    createRichTextValue,
    deriveText,
    isRichTextValue,
} from '../../src/value/factory.js'
import type { Attachment, EditorValue } from '../../src/value/types.js'
import type { ResourceRef } from '../../src/resources/types.js'
import type {
    CapabilityDescriptor,
    EditorMode,
} from '../../src/capabilities/types.js'

describe('RichTextValue contracts', () => {
    it('derives plain text and deep-clones persisted collections', () => {
        const resources: ResourceRef[] = [
            { id: 'image-1', type: 'image', meta: { width: 20 } },
        ]
        const attachments: Attachment[] = [
            { id: 'file-1', name: 'worksheet.pdf', meta: { size: 42 } },
        ]
        const value = createRichTextValue({
            html: '<p>Hello <strong>world</strong><br>next &amp; last</p>',
            resources,
            attachments,
        })

        expect(value).toMatchObject({
            html: '<p>Hello <strong>world</strong><br>next &amp; last</p>',
            text: 'Hello world\nnext & last',
            resources,
            attachments,
        })
        ;(resources[0]!.meta as Record<string, unknown>).width = 99
        ;(attachments[0] as { name: string }).name = 'mutated.pdf'
        expect(value.resources[0]!.meta!.width).toBe(20)
        expect(value.attachments[0]!.name).toBe('worksheet.pdf')
        expect(Object.isFrozen(value)).toBe(true)
        expect(Object.isFrozen(value.resources)).toBe(true)
        expect(Object.isFrozen(value.resources[0])).toBe(true)
        expect(Object.isFrozen(value.attachments[0])).toBe(true)
    })

    it('retains object-level resources and attachments without runtime fields', () => {
        const value = createRichTextValue({
            html: '<p>content</p>',
            resources: [
                {
                    id: 'audio-1',
                    type: 'audio',
                    attributes: { align: 'center' },
                },
            ],
            attachments: [{ id: 'file-1', name: 'a.txt' }],
            version: 2,
            extensions: { legacy: { source: 'v1' } },
        })

        expect(value.version).toBe(2)
        expect(value.extensions).toEqual({ legacy: { source: 'v1' } })
        for (const forbidden of [
            'doc',
            'json',
            'pmDoc',
            'editor',
            'answer',
            'resourceUrls',
            'token',
            'runtime',
        ]) {
            expect(value).not.toHaveProperty(forbidden)
        }
        expect(isRichTextValue(value)).toBe(true)
        expect(isRichTextValue({ html: '<p>x</p>' })).toBe(false)
        expect(
            isRichTextValue({
                html: '<p>x</p>',
                text: 'x',
                resources: [],
                attachments: [],
                answer: { value: 'secret' },
            }),
        ).toBe(false)
    })

    it('keeps nested extension fields while removing only forbidden top-level runtime fields', () => {
        const input = {
            html: '<p>x</p>',
            resources: [
                { id: 'image-1', type: 'image', runtime: { hint: 'keep' } },
            ],
            extensions: {
                custom: { token: 'domain-data', answer: 'domain-data' },
            },
            resourceUrls: { 'image-1': 'https://temporary.invalid' },
            runtime: { editor: true },
        } as never
        const value = createRichTextValue(input)

        expect(value).not.toHaveProperty('resourceUrls')
        expect(value).not.toHaveProperty('runtime')
        expect(value.resources[0]).toHaveProperty('runtime.hint', 'keep')
        expect(value.extensions).toEqual({
            custom: { token: 'domain-data', answer: 'domain-data' },
        })
    })

    it('rejects circular or non JSON-compatible nested values', () => {
        const circular: Record<string, unknown> = {}
        circular.self = circular
        expect(() =>
            createRichTextValue({ html: '<p>x</p>', extensions: circular }),
        ).toThrow(/circular|json/iu)
        expect(() =>
            createRichTextValue({
                html: '<p>x</p>',
                extensions: { callback: () => undefined },
            }),
        ).toThrow(/json|serializable|unsupported/iu)
    })

    it('copies an own __proto__ field as data without changing the output prototype', () => {
        const extension = Object.create(null) as Record<string, unknown>
        Object.defineProperty(extension, '__proto__', {
            value: { marker: true },
            enumerable: true,
            writable: true,
            configurable: true,
        })
        const value = createRichTextValue({
            html: '<p>x</p>',
            extensions: extension,
        })

        expect(Object.getPrototypeOf(value.extensions)).toBe(Object.prototype)
        expect(
            (
                (value.extensions as Record<string, unknown>)
                    .__proto__ as Record<string, unknown>
            ).marker,
        ).toBe(true)
        expect(
            (Object.prototype as Record<string, unknown>).polluted,
        ).toBeUndefined()
    })

    it('derives text across quoted tag attributes and numeric entities', () => {
        expect(deriveText('<p title=">">A</p><p>B &#169; &#x1F600;</p>')).toBe(
            'A\nB © 😀',
        )
        expect(deriveText('<p>bad &#x110000; &#999999999;</p>')).toBe(
            'bad &#x110000; &#999999999;',
        )
    })

    it('strictly validates derived text, versions, and nested JSON-compatible data', () => {
        const valid = createRichTextValue({ html: '<p>x</p>', version: 2 })
        expect(isRichTextValue(valid)).toBe(true)
        expect(isRichTextValue({ ...valid, text: 'wrong' })).toBe(false)
        expect(
            isRichTextValue({ ...valid, version: Number.POSITIVE_INFINITY }),
        ).toBe(false)
        expect(
            isRichTextValue({
                ...valid,
                extensions: { callback: () => undefined },
            }),
        ).toBe(false)
    })

    it('describes runtime values, diagnostics, resources, capabilities, and modes', () => {
        const runtime: EditorValue = {
            richText: createRichTextValue({ html: '<p>x</p>' }),
            text: 'x',
            diagnostics: [],
            mode: 'editor',
        }
        const capability: CapabilityDescriptor = {
            id: 'table',
            protocolVersion: 1,
            version: '1.0.0',
            nodes: ['table', 'tableRow'],
        }
        const modes: EditorMode[] = [
            'editor',
            'readonly',
            'interactive',
            'viewer',
        ]
        expect(runtime.mode).toBe('editor')
        expect(capability.nodes).toContain('table')
        expect(modes).toHaveLength(4)
    })

    it('documents the value contract and current root exports', () => {
        const readme = readFileSync(
            new URL('../../README.md', import.meta.url),
            'utf8',
        )
        expect(readme).toContain('createRichTextValue')
        expect(readme).toContain('RichTextValue')
        expect(readme).toContain('createEditor')
        expect(readme).toContain('capabilities')
    })
})
