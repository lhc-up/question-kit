import type { BlankNode } from './schema.js'
export function updateBlankNode(
    node: BlankNode,
    attrs: Readonly<Record<string, unknown>>,
): BlankNode {
    return Object.freeze({
        type: 'blank',
        attrs: Object.freeze({
            ...node.attrs,
            ...attrs,
            blankId: node.attrs.blankId,
            inputType:
                typeof attrs.inputType === 'string'
                    ? attrs.inputType
                    : node.attrs.inputType,
        }),
    })
}
