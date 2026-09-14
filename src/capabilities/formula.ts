import type { CapabilityDescriptor } from './types.js'
import { mergeAttributes, Node } from '@tiptap/core'

export interface LegacyFormulaAttrs {
    readonly value?: unknown
    readonly fontsize?: unknown
}

export interface FormulaAttrs {
    readonly latex: string
}

export function normalizeFormula(input: LegacyFormulaAttrs): FormulaAttrs {
    const latex = typeof input.value === 'string' ? input.value.trim() : ''
    return Object.freeze({ latex })
}

const formulaExtension = Node.create({
    name: 'formula',
    group: 'inline',
    inline: true,
    atom: true,
    addAttributes() {
        return { latex: { default: '' } }
    },
    parseHTML() {
        return [
            {
                tag: 'span[data-node="formula"]',
                getAttrs: (element: unknown) => {
                    const target = element as {
                        getAttribute?: (name: string) => string | null
                    }
                    return { latex: target.getAttribute?.('data-latex') ?? '' }
                },
            },
        ]
    },
    renderHTML({ node, HTMLAttributes }) {
        return [
            'span',
            mergeAttributes(
                { 'data-node': 'formula', 'data-latex': node.attrs.latex },
                HTMLAttributes,
            ),
        ]
    },
})

export const formulaCapability: CapabilityDescriptor = Object.freeze({
    id: 'formula',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: ['formula'],
    modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
    fontPolicy: 'editor-style',
    extensions: Object.freeze([formulaExtension]) as readonly unknown[],
})
