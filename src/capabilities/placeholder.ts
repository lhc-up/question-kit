import type { CapabilityDescriptor } from './types.js'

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
})

export function createPlaceholder(id: string): PlaceholderNode {
  if (id.trim() === '') throw new TypeError('placeholder id must not be empty')
  return Object.freeze({ type: 'placeholder' as const, id })
}
