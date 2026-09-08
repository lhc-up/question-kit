import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import type { RichTextDiagnostic } from '../value/types.js'
import { runtimeError } from './diagnostics.js'
import { createCapabilityRegistry } from './registry.js'

const MODES: readonly EditorMode[] = [
  'editor',
  'readonly',
  'interactive',
  'viewer',
]

function isMode(value: unknown): value is EditorMode {
  return typeof value === 'string' && MODES.includes(value as EditorMode)
}

export interface EditorRuntimeOptions {
  readonly mode?: EditorMode
  readonly capabilities?: readonly CapabilityDescriptor[]
  readonly context?: unknown
}

export interface EditorRuntime {
  readonly mode: EditorMode
  readonly capabilities: readonly CapabilityDescriptor[]
  readonly diagnostics: readonly RichTextDiagnostic[]
  readonly isDisposed: boolean
  dispose: () => void
}

class Runtime implements EditorRuntime {
  readonly mode: EditorMode
  readonly capabilities: readonly CapabilityDescriptor[]
  readonly diagnostics: readonly RichTextDiagnostic[]
  private disposed = false
  private readonly disposers: readonly (() => void)[]

  constructor(options: EditorRuntimeOptions, mode: EditorMode) {
    if (!isMode(mode))
      throw runtimeError('E_RUNTIME_MODE', `unsupported runtime mode: ${mode}`)
    if (options.mode !== undefined && options.mode !== mode)
      throw runtimeError(
        'E_RUNTIME_MODE',
        `runtime factory requires mode ${mode}, received ${options.mode}`,
      )
    const registry = createCapabilityRegistry(options.capabilities ?? [], mode)
    this.mode = mode
    this.capabilities = registry.capabilities
    this.diagnostics = Object.freeze([])
    this.disposers = registry.setup(
      options.context === undefined
        ? { mode }
        : { mode, context: options.context },
    )
  }

  get isDisposed(): boolean {
    return this.disposed
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const dispose of [...this.disposers].reverse()) dispose()
  }
}

export function createRuntime(
  options: EditorRuntimeOptions = {},
  mode: EditorMode = 'editor',
): EditorRuntime {
  return new Runtime(options, mode)
}

export function createEditor(
  options: EditorRuntimeOptions = {},
): EditorRuntime {
  return createRuntime(options, options.mode ?? 'editor')
}
