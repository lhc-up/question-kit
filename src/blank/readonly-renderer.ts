import type { BlankNode } from './schema.js'
export function renderReadonlyBlank(node: BlankNode) {
    return Object.freeze({
        blankId: node.attrs.blankId,
        inputType: node.attrs.inputType,
        text:
            typeof node.attrs.placeholder === 'string'
                ? node.attrs.placeholder
                : '_________',
        interactive: false as const,
    })
}
