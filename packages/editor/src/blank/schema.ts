export interface BlankNodeAttrs {
    readonly blankId: string
    readonly inputType: string
    readonly [key: string]: unknown
}
export interface BlankNode {
    readonly type: 'blank'
    readonly attrs: BlankNodeAttrs
}
export function createBlankNode(attrs: BlankNodeAttrs): BlankNode {
    if (!attrs.blankId.trim()) throw new TypeError('blankId is required')
    return Object.freeze({ type: 'blank', attrs: Object.freeze({ ...attrs }) })
}
