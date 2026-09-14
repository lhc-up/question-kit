import { describe, expect, it } from 'vitest'

import {
    parseRichText,
    serializeRichText,
    type RichTextHtmlSchema,
} from '../../src/html/parse.js'

describe('richtext HTML parse and serialize boundary', () => {
    it('returns a complete RichTextValue and preserves object-level data', () => {
        const value = parseRichText('<p>Hello <strong>world</strong></p>', {
            resources: [{ id: 'img-1', type: 'image' }],
            attachments: [{ id: 'file-1', name: 'a.pdf' }],
        })

        expect(value).toMatchObject({
            html: '<p>Hello <strong>world</strong></p>',
            text: 'Hello world',
            resources: [{ id: 'img-1', type: 'image' }],
            attachments: [{ id: 'file-1', name: 'a.pdf' }],
        })
        expect(Object.isFrozen(value)).toBe(true)
    })

    it('serializes only the normalized value and never raw executable HTML', () => {
        const value = parseRichText('<p>safe<script>alert(1)</script></p>')
        const output = serializeRichText(value)
        expect(output.html).toContain('safe')
        expect(output.html).not.toMatch(/script|alert/iu)
        expect(output.text).toBe('safe')
    })

    it('routes sanitized content through an explicit schema parse/serialize boundary', () => {
        const calls: string[] = []
        const schema: RichTextHtmlSchema = {
            parse: (html) => {
                calls.push(`parse:${html}`)
                return {
                    html: html
                        .replaceAll('<b>', '<strong>')
                        .replaceAll('</b>', '</strong>'),
                }
            },
            serialize: (doc) => {
                calls.push('serialize')
                return (doc as { html: string }).html
            },
        }
        const value = parseRichText('<p><b>x</b><script>bad</script></p>', {
            schema,
        })
        expect(value.html).toBe('<p><strong>x</strong></p>')
        expect(calls[0]).toMatch(/^parse:/u)
        expect(calls).toContain('serialize')
    })
})
