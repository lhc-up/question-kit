import type { CapabilityDescriptor } from './types.js'

export interface FractionNode {
  readonly type: 'fraction'
  readonly numerator: string
  readonly denominator: string
}

export const fractionCapability: CapabilityDescriptor = Object.freeze({
  id: 'fraction',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['fraction'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  styles: 'editor-formatting',
})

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
