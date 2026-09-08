export type EditorMode = 'editor' | 'readonly' | 'interactive' | 'viewer'

export interface CapabilityDescriptor {
  readonly id: string
  readonly protocolVersion: number
  readonly version: string
  readonly nodes: readonly string[]
  readonly [key: string]: unknown
}
