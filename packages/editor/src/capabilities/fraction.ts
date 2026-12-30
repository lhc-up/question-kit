import type { CapabilityDescriptor } from './types.js'
import { mergeAttributes, Node } from '@tiptap/core'

export interface FractionNode {
    readonly type: 'fraction'
    readonly numerator: string
    readonly denominator: string
}

export function createFraction(
    numerator: string,
    denominator: string,
): FractionNode {
    return Object.freeze({
        type: 'fraction' as const,
        numerator,
        denominator,
    })
}

const fractionExtension = Node.create({
    name: 'fraction',
    group: 'inline',
    inline: true,
    atom: true,
    addAttributes() {
        return { numerator: { default: '' }, denominator: { default: '' } }
    },
    parseHTML() {
        return [
            {
                tag: 'span[data-node="fraction"]',
                getAttrs: (element: unknown) => {
                    const target = element as {
                        getAttribute?: (name: string) => string | null
                    }
                    return {
                        numerator:
                            target.getAttribute?.('data-numerator') ?? '',
                        denominator:
                            target.getAttribute?.('data-denominator') ?? '',
                    }
                },
            },
        ]
    },
    renderHTML({ node, HTMLAttributes }) {
        return [
            'span',
            mergeAttributes(
                {
                    'data-node': 'fraction',
                    'data-numerator': node.attrs.numerator,
                    'data-denominator': node.attrs.denominator,
                },
                HTMLAttributes,
            ),
        ]
    },
})

export const fractionCapability: CapabilityDescriptor = Object.freeze({
    id: 'fraction',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: ['fraction'],
    modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
    styles: 'editor-formatting',
    extensions: Object.freeze([fractionExtension]) as readonly unknown[],
})
