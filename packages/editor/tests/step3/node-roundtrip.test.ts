// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { createEditor } from '../../src/index.js'
import { createRichTextValue } from '../../src/value/factory.js'
import { blankCapability } from '../../src/blank/index.js'
import { defaultMediaCapability } from '../../src/extensions/media.js'
import { formulaCapability } from '../../src/capabilities/formula.js'
import { fractionCapability } from '../../src/capabilities/fraction.js'

describe('tiptap node HTML roundtrip', () => {
    it('parses and serializes blank, media, formula and fraction nodes', () => {
        const runtime = createEditor({
            element: (
                globalThis as unknown as {
                    document: { createElement: (tag: string) => unknown }
                }
            ).document.createElement('div'),
            value: createRichTextValue({
                html: '<p><span data-node="blank" blankId="b1" inputType="number">____</span><img data-node="image" data-resource-id="img-1" width="320"><span data-node="formula" data-latex="\\frac{1}{3}"></span><span data-node="fraction" data-numerator="1" data-denominator="3"></span></p>',
            }),
            capabilities: [
                blankCapability,
                defaultMediaCapability,
                formulaCapability,
                fractionCapability,
            ],
            context: {
                core: {
                    parseStemModel: () => ({
                        model: { blanks: [], relations: [] },
                        diagnostics: [],
                    }),
                },
            },
        })
        const html = runtime.getHTML()
        expect(JSON.stringify(runtime.getJSON())).toContain('img-1')
        expect(html).toContain('data-node="blank"')
        expect(html).toContain('data-node="image"')
        expect(html).toContain('data-node="formula"')
        expect(html).toContain('data-node="fraction"')
        expect(html).toContain('data-resource-id="img-1"')
        expect(html).not.toContain('javascript:')
        runtime.dispose()
    })
})
