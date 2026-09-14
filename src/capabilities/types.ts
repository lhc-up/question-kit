export type EditorMode = 'editor' | 'readonly' | 'interactive' | 'viewer'

export const EDITOR_PLUGIN_PROTOCOL_VERSION = 1

export interface CapabilitySetupContext {
    readonly mode: EditorMode
    readonly capabilities: readonly CapabilityDescriptor[]
    readonly context?: unknown
}

export interface CapabilityRuntime {
    readonly dispose?: () => void
}

export interface CapabilityDependency {
    readonly id: string
    readonly range?: string
}

export interface CapabilityDescriptor {
    readonly id: string
    readonly protocolVersion: number
    readonly version: string
    readonly nodes: readonly string[]
    readonly modes?: readonly EditorMode[]
    readonly dependencies?: readonly (string | CapabilityDependency)[]
    readonly setup?: (
        context: CapabilitySetupContext,
    ) => CapabilityRuntime | void
    readonly [key: string]: unknown
}
