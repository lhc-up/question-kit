import { describe, expect, it } from 'vitest'
import {
    formulaCapability,
    normalizeFormula,
} from '../../src/capabilities/formula.js'

describe('formula capability', () => {
    it('declares a LaTeX formula node without prescribing a math font', () => {
        expect(formulaCapability.id).toBe('formula')
        expect(formulaCapability.nodes).toEqual(['formula'])
        expect(formulaCapability.fontPolicy).toBe('editor-style')
        const extension = (
            formulaCapability.extensions as readonly { name?: string }[]
        )[0]
        expect(extension?.name).toBe('formula')
    })

    it('normalizes legacy latex attributes into the value contract', () => {
        expect(
            normalizeFormula({ value: '\\frac{1}{3}', fontsize: '26px' }),
        ).toEqual({
            latex: '\\frac{1}{3}',
        })
    })

    it('serializes formula content as a data attribute', () => {
        const extension = (
            formulaCapability.extensions as readonly {
                config: { renderHTML?: unknown }
            }[]
        )[0]!
        const renderHTML = extension.config.renderHTML as unknown as (
            input: unknown,
        ) => unknown
        const rendered = renderHTML({
            HTMLAttributes: {},
            node: { attrs: { latex: '\\frac{1}{3}' } },
        })
        expect(JSON.stringify(rendered)).toContain('data-latex')
        expect(JSON.stringify(rendered)).not.toContain('<script')
    })
})
