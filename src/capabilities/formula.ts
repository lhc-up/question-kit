import type { CapabilityDescriptor } from './types.js'

export interface LegacyFormulaAttrs {
  readonly value?: unknown
  readonly fontsize?: unknown
}

export interface FormulaAttrs {
  readonly latex: string
}

export const formulaCapability: CapabilityDescriptor = Object.freeze({
  id: 'formula',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['formula'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  fontPolicy: 'editor-style',
})

export function normalizeFormula(input: LegacyFormulaAttrs): FormulaAttrs {
  const latex = typeof input.value === 'string' ? input.value.trim() : ''
  return Object.freeze({ latex })
}
