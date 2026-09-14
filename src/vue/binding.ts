import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import {
    createEditor,
    type EditorRuntime,
    type EditorRuntimeOptions,
} from '../runtime/editor.js'
import {
    createInteractive,
    createReadonly,
    createViewer,
} from '../runtime/viewer.js'
import {
    createRichTextValue,
    type RichTextValueInput,
} from '../value/factory.js'
import type { RichTextValue } from '../value/types.js'
import type {
    ResourceRef,
    ResourceUploadHandle,
    ResourceUploadState,
} from '../resources/types.js'

export type VueBindingEvent = (event: string, payload?: unknown) => void

export interface VueBindingOptions {
    readonly value: RichTextValue
    readonly emit: VueBindingEvent
    readonly capabilities?: readonly CapabilityDescriptor[]
    readonly context?: unknown
    readonly element?: unknown
    readonly onInteraction?: (state: unknown) => void
    readonly onAttachmentClick?: (attachmentId: string) => void
}

export interface VueBinding {
    readonly runtime: EditorRuntime
    readonly value: RichTextValue
    update: (input: RichTextValueInput) => RichTextValue | undefined
    insertHTML: (html: string) => RichTextValue
    toggleMark: (name: string) => boolean
    undo: () => boolean
    redo: () => boolean
    toggleOrderedList: () => boolean
    setIndent: (level: number) => boolean
    setFirstLineIndent: (em: number) => boolean
    updateFormula: (latex: string) => boolean
    updateFraction: (numerator: string, denominator: string) => boolean
    insertPlaceholder: (id: string) => RichTextValue
    insertPinyin: (character: string) => RichTextValue
    addAttachment: (attachment: Record<string, unknown>) => RichTextValue
    removeAttachment: (id: string) => RichTextValue
    uploadResource: (
        file: unknown,
        metadata?: Record<string, unknown>,
    ) => Promise<ResourceRef>
    startUpload: (
        file: unknown,
        metadata?: Record<string, unknown>,
    ) => ResourceUploadHandle
    getUploadState: (uploadId: string) => ResourceUploadState
    answer: (payload: unknown) => void
    answerBlank: (blankId: string, value: string) => unknown
    getInteractionDiagnostics: () => readonly unknown[]
    getInteractionState: () => unknown
    setValue: (value: RichTextValue) => void
    dispose: () => void
}

function runtimeFor(
    mode: EditorMode,
    options: VueBindingOptions,
): EditorRuntime {
    const runtimeOptions: EditorRuntimeOptions = {
        value: options.value,
        ...(options.capabilities === undefined
            ? {}
            : { capabilities: options.capabilities }),
        ...(options.context === undefined ? {} : { context: options.context }),
        ...(options.element === undefined ? {} : { element: options.element }),
        ...(options.onInteraction === undefined
            ? {}
            : { onInteraction: options.onInteraction }),
        ...(options.onAttachmentClick === undefined
            ? {}
            : { onAttachmentClick: options.onAttachmentClick }),
    }
    if (mode === 'editor') return createEditor(runtimeOptions)
    if (mode === 'viewer') return createViewer(runtimeOptions)
    if (mode === 'readonly') return createReadonly(runtimeOptions)
    return createInteractive(runtimeOptions)
}

export function createVueBinding(
    mode: EditorMode,
    modelEvent: 'input' | 'update:modelValue',
    options: VueBindingOptions,
): VueBinding {
    let current = options.value
    const runtime = runtimeFor(mode, options)
    const modelWritable = mode === 'editor'

    return {
        runtime,
        get value() {
            return current
        },
        update(input) {
            if (!modelWritable) return undefined
            const next = createRichTextValue({
                ...current,
                ...input,
                html: input.html,
                resources: input.resources ?? current.resources,
                attachments: input.attachments ?? current.attachments,
                ...(input.version === undefined && current.version === undefined
                    ? {}
                    : { version: input.version ?? current.version }),
                ...(input.extensions === undefined &&
                current.extensions === undefined
                    ? {}
                    : { extensions: input.extensions ?? current.extensions }),
            })
            current = next
            if (mode === 'editor') runtime.setHtml(next.html)
            options.emit(modelEvent, next)
            return next
        },
        insertHTML(html) {
            const next = runtime.insertHTML(html)
            current = next
            options.emit(modelEvent, next)
            return next
        },
        toggleMark(name) {
            return runtime.toggleMark(name)
        },
        undo() {
            return runtime.undo()
        },
        redo() {
            return runtime.redo()
        },
        toggleOrderedList() {
            return runtime.toggleOrderedList()
        },
        setIndent(level) {
            return runtime.setIndent(level)
        },
        setFirstLineIndent(em) {
            return runtime.setFirstLineIndent(em)
        },
        updateFormula(latex) {
            return runtime.updateFormula(latex)
        },
        updateFraction(numerator, denominator) {
            return runtime.updateFraction(numerator, denominator)
        },
        insertPlaceholder(id) {
            return runtime.insertPlaceholder(id)
        },
        insertPinyin(character) {
            return runtime.insertPinyin(character)
        },
        addAttachment(attachment) {
            return runtime.addAttachment(attachment)
        },
        removeAttachment(id) {
            return runtime.removeAttachment(id)
        },
        uploadResource(file, metadata) {
            return runtime.uploadResource(file, metadata)
        },
        startUpload(file, metadata) {
            return runtime.startUpload(file, metadata)
        },
        getUploadState(uploadId) {
            return runtime.getUploadState(uploadId)
        },
        answer(payload) {
            if (mode === 'interactive') options.emit('answer', payload)
        },
        answerBlank(blankId, value) {
            const result = runtime.answerBlank(blankId, value)
            options.emit('answer', {
                blankId,
                value,
                result,
                diagnostics: runtime.getInteractionDiagnostics(),
            })
            return result
        },
        getInteractionDiagnostics() {
            return runtime.getInteractionDiagnostics()
        },
        getInteractionState() {
            return runtime.getInteractionState()
        },
        setValue(value) {
            current = value
            if (mode === 'editor' && !runtime.isDisposed)
                runtime.setHtml(value.html)
        },
        dispose() {
            runtime.dispose()
        },
    }
}
