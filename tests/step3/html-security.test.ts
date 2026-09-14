import { describe, expect, it } from 'vitest'

import { sanitizeHtml } from '../../src/html/sanitize.js'

describe('richtext HTML security boundary', () => {
    it('removes scripts, event handlers, and dangerous URLs', () => {
        const result = sanitizeHtml(
            '<p onclick="alert(1)">safe<img src="javascript:alert(1)" onerror="x"></p><script>alert(1)</script>',
        )

        expect(result.html).toContain('<p>safe<img></p>')
        expect(result.html).not.toMatch(/script|onclick|onerror|javascript:/iu)
        expect(result.diagnostics.map((item) => item.code)).toEqual(
            expect.arrayContaining([
                'HTML_EVENT_ATTRIBUTE',
                'HTML_DANGEROUS_URL',
            ]),
        )
    })

    it('keeps only safe styles and URL protocols', () => {
        const result = sanitizeHtml(
            '<p style="color: red; font-size: 14px; background:url(javascript:x); behavior: url(x)"><a href="https://example.test">link</a><a href="data:text/html,x">bad</a></p>',
        )

        expect(result.html).toContain('color: red')
        expect(result.html).toContain('font-size: 14px')
        expect(result.html).not.toContain('background')
        expect(result.html).not.toContain('behavior')
        expect(result.html).not.toContain('data:text/html')
        expect(result.diagnostics.map((item) => item.code)).toContain(
            'HTML_UNSAFE_STYLE',
        )
    })

    it('rejects oversized input before parsing', () => {
        const result = sanitizeHtml('<p>x</p>', { maxInputLength: 3 })
        expect(result.html).toBe('')
        expect(result.diagnostics[0]?.code).toBe('HTML_INPUT_TOO_LARGE')
    })

    it('normalizes malformed nesting without executing content', () => {
        const result = sanitizeHtml('<p><strong>one<p>two<script>x</script>')
        expect(result.html).not.toMatch(/script/iu)
        expect(result.html).toContain('one')
        expect(result.html).toContain('two')
    })
})
