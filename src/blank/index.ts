import type { CapabilityDescriptor } from '../capabilities/types.js'

export const blankCapability: CapabilityDescriptor = Object.freeze({
  id: 'blank',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['blank'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
})

export interface BlankNodeAttrs {
  readonly blankId: string
  readonly inputType: string
}
export function createBlankNode(attrs: BlankNodeAttrs) {
  return Object.freeze({
    type: 'blank' as const,
    attrs: Object.freeze({ ...attrs }),
  })
}
export function mapCoreDiagnostic(input: {
  code: string
  message: string
  paths?: readonly (readonly (string | number)[])[]
}) {
  const blankIds = (input.paths ?? []).flatMap((path) =>
    typeof path[0] === 'string' ? [path[0]] : [],
  )
  return Object.freeze({
    source: 'core' as const,
    code: input.code,
    message: input.message,
    blankIds: Object.freeze([...new Set(blankIds)]),
  })
}
