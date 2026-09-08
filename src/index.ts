export {
  createRichTextValue,
  deriveText,
  isRichTextValue,
} from './value/factory.js'
export type { RichTextValueInput } from './value/factory.js'
export type {
  Attachment,
  EditorValue,
  RichTextDiagnostic,
  RichTextValue,
  DiagnosticPath,
} from './value/types.js'
export type {
  ResourceRef,
  ResourceResolver,
  ResourceStatus,
} from './resources/types.js'
export type { CapabilityDescriptor, EditorMode } from './capabilities/types.js'
export {
  createEditor,
  type EditorRuntime,
  type EditorRuntimeOptions,
} from './runtime/editor.js'
export {
  createInteractive,
  createReadonly,
  createViewer,
} from './runtime/viewer.js'
export {
  EDITOR_PLUGIN_PROTOCOL_VERSION,
  type CapabilityDependency,
  type CapabilityRuntime,
  type CapabilitySetupContext,
} from './capabilities/types.js'
