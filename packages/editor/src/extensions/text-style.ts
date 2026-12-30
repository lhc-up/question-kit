import type { CapabilityDescriptor } from '../capabilities/types.js'

export const DEFAULT_TEXT_STYLES = Object.freeze([
    'bold',
    'italic',
    'underline',
    'strike',
    'code',
    'subscript',
    'superscript',
    'color',
    'backgroundColor',
    'fontFamily',
    'fontSize',
    'textAlign',
    'indent',
])

export const textStyleCapability: CapabilityDescriptor = Object.freeze({
    id: 'text-style',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [],
    styles: DEFAULT_TEXT_STYLES,
})
