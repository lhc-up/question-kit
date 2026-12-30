import { describe, expect, it } from 'vitest'
import { sanitizeHtml } from '../../src/html/sanitize.js'
import { parseRichText } from '../../src/html/parse.js'

describe('richtext security payloads', () => {
    it('removes scripts, event handlers, dangerous URLs and executable styles', () => {
        const input =
            '<p onclick="alert(1)"><a href="javascript:alert(1)">x</a><img src="data:text/html,<script>alert(1)</script>"><span style="behavior:url(x);color:red">y</span><script>alert(1)</script></p>'
        const sanitized = sanitizeHtml(input)
        expect(sanitized.html).not.toMatch(
            /<script|onclick|javascript:|behavior:/iu,
        )
        expect(parseRichText(input).html).not.toMatch(
            /<script|onclick|javascript:/iu,
        )
    })

    it('does not execute malformed or oversized HTML', () => {
        const malformed = parseRichText(
            '<p><div><img src="https://cdn.test/x.png"></p>',
        )
        expect(malformed.html).not.toContain('<script')
        expect(sanitizeHtml('x'.repeat(1_000_001)).html).toBe('')
    })
})
