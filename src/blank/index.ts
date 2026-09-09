import type {
  CapabilityDescriptor,
  CapabilitySetupContext,
} from '../capabilities/types.js'
import { blankExtension } from './tiptap.js'
export { createBlankNode } from './schema.js'
export type { BlankNode, BlankNodeAttrs } from './schema.js'

export const blankCapability: CapabilityDescriptor = Object.freeze({
  id: 'blank',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['blank'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  extensions: Object.freeze([blankExtension]) as readonly unknown[],
  setup(context: CapabilitySetupContext) {
    const core = (context.context as { core?: unknown } | undefined)?.core
    if (
      !core ||
      typeof (core as { parseStemModel?: unknown }).parseStemModel !==
        'function'
    )
      throw new Error('blank capability requires Core runtime')
  },
})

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
