import type { CapabilityDescriptor } from './types.js'
import { mergeAttributes, Node } from '@tiptap/core'

export interface PlaceholderNode {
    readonly type: 'placeholder'
    readonly id: string
}

export const placeholderCapability: CapabilityDescriptor = Object.freeze({
    id: 'placeholder',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: ['placeholder'],
    modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
    atom: true,
    extensions: Object.freeze([
        Node.create({
            name: 'placeholder',
            group: 'inline',
            inline: true,
            atom: true,
            addAttributes() {
                return { placeholderId: { default: null } }
            },
            parseHTML() {
                return [{ tag: 'span[data-node="placeholder"]' }]
            },
            renderHTML({ node, HTMLAttributes }) {
                return [
                    'span',
                    mergeAttributes(
                        {
                            'data-node': 'placeholder',
                            'data-placeholder-id': node.attrs.placeholderId,
                        },
                        HTMLAttributes,
                    ),
                    '□',
                ]
            },
        }),
    ]) as readonly unknown[],
})

export function createPlaceholder(id: string): PlaceholderNode {
    if (id.trim() === '')
        throw new TypeError('placeholder id must not be empty')
    return Object.freeze({ type: 'placeholder' as const, id })
}
