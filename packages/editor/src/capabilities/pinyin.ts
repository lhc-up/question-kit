import type { CapabilityDescriptor } from './types.js'

export const pinyinCapability: CapabilityDescriptor = Object.freeze({
    id: 'pinyin',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [],
    modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
    insertion: 'text',
})

export function insertPinyin(text: string, character: string): string {
    if ([...character].length !== 1)
        throw new TypeError('pinyin insertion expects one character')
    return `${text}${character}`
}
