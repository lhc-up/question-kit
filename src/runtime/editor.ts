import type { CapabilityDescriptor, EditorMode } from '../capabilities/types.js'
import type { RichTextDiagnostic } from '../value/types.js'
import type { RichTextValue } from '../value/types.js'
import type {
    ResourceRef,
    ResourceUploadHandle,
    ResourceUploadState,
} from '../resources/types.js'
import { createRichTextValue } from '../value/factory.js'
import { parseRichText } from '../html/parse.js'
import { Editor as TiptapEditor } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import FontFamily from '@tiptap/extension-font-family'
import TextAlign from '@tiptap/extension-text-align'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { defaultTextCapability } from '../extensions/default.js'
import { defaultMediaCapability } from '../extensions/media.js'
import { runtimeError } from './diagnostics.js'
import { createCapabilityRegistry } from './registry.js'
import type {
    BlankInteractionContext,
    BlankInteractionState,
} from '../blank/interaction.js'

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
    readonly value?: RichTextValue
    readonly onUpdate?: (value: RichTextValue) => void
    readonly onInteraction?: (state: unknown) => void
    readonly onAttachmentClick?: (attachmentId: string) => void
    readonly element?: unknown
}

export interface EditorRuntime {
    readonly mode: EditorMode
    readonly capabilities: readonly CapabilityDescriptor[]
    readonly diagnostics: readonly RichTextDiagnostic[]
    readonly isDisposed: boolean
    readonly getValue: () => RichTextValue
    readonly setHtml: (html: string) => RichTextValue
    readonly getHTML: () => string
    readonly getJSON: () => unknown
    readonly insertHTML: (html: string) => RichTextValue
    readonly insertBlank: (attrs: Record<string, unknown>) => RichTextValue
    readonly insertMedia: (attrs: Record<string, unknown>) => RichTextValue
    readonly insertFormula: (latex: string) => RichTextValue
    readonly insertFraction: (
        numerator: string,
        denominator: string,
    ) => RichTextValue
    readonly updateFormula: (latex: string) => boolean
    readonly updateFraction: (numerator: string, denominator: string) => boolean
    readonly insertPlaceholder: (id: string) => RichTextValue
    readonly insertPinyin: (character: string) => RichTextValue
    readonly addAttachment: (
        attachment: Record<string, unknown>,
    ) => RichTextValue
    readonly removeAttachment: (id: string) => RichTextValue
    readonly uploadResource: (
        file: unknown,
        metadata?: Record<string, unknown>,
    ) => Promise<ResourceRef>
    readonly startUpload: (
        file: unknown,
        metadata?: Record<string, unknown>,
    ) => ResourceUploadHandle
    readonly getUploadState: (uploadId: string) => ResourceUploadState
    readonly insertTable: (attrs?: {
        rows?: number
        cols?: number
    }) => RichTextValue
    readonly answerBlank: (blankId: string, value: string) => unknown
    readonly toggleMark: (name: string) => boolean
    readonly undo: () => boolean
    readonly redo: () => boolean
    readonly setFontFamily: (family: string) => boolean
    readonly setFontSize: (size: string) => boolean
    readonly setTextColor: (color: string) => boolean
    readonly setHighlight: (color: string) => boolean
    readonly setTextAlign: (align: string) => boolean
    readonly toggleBulletList: () => boolean
    readonly toggleOrderedList: () => boolean
    readonly setIndent: (level: number) => boolean
    readonly setFirstLineIndent: (em: number) => boolean
    readonly reloadResource: (resourceId: string) => Promise<string | undefined>
    readonly addTableRow: () => boolean
    readonly addTableColumn: () => boolean
    readonly deleteTableRow: () => boolean
    readonly deleteTableColumn: () => boolean
    readonly mergeTableCells: () => boolean
    readonly splitTableCell: () => boolean
    readonly getInteractionDiagnostics: () => readonly unknown[]
    readonly getInteractionState: () => BlankInteractionState
    readonly refreshInteractionState: () => void
    dispose: () => void
}

class Runtime implements EditorRuntime {
    readonly mode: EditorMode
    readonly capabilities: readonly CapabilityDescriptor[]
    readonly diagnostics: readonly RichTextDiagnostic[]
    private disposed = false
    private readonly disposers: readonly (() => void)[]
    private currentValue: RichTextValue
    private readonly tiptap?: TiptapEditor
    private readonly onUpdate: ((value: RichTextValue) => void) | undefined
    private readonly context: unknown
    private readonly onInteraction: ((state: unknown) => void) | undefined
    private readonly onAttachmentClick:
        ((attachmentId: string) => void) | undefined
    private readonly hostElement: unknown
    private interactionDiagnostics: readonly unknown[] = Object.freeze([])
    private interactionState: BlankInteractionState = Object.freeze({
        answers: Object.freeze({}),
        diagnostics: Object.freeze([]),
    })
    private uploadSequence = 0
    private readonly uploads = new Map<string, ResourceUploadState>()

    constructor(options: EditorRuntimeOptions, mode: EditorMode) {
        if (!isMode(mode))
            throw runtimeError(
                'E_RUNTIME_MODE',
                `unsupported runtime mode: ${mode}`,
            )
        if (options.mode !== undefined && options.mode !== mode)
            throw runtimeError(
                'E_RUNTIME_MODE',
                `runtime factory requires mode ${mode}, received ${options.mode}`,
            )
        const registry = createCapabilityRegistry(
            options.capabilities ?? [],
            mode,
        )
        this.mode = mode
        this.capabilities = registry.capabilities
        this.diagnostics = Object.freeze([])
        this.currentValue = options.value ?? createRichTextValue({ html: '' })
        this.onUpdate = options.onUpdate
        this.context = options.context
        this.onInteraction = options.onInteraction
        this.onAttachmentClick = options.onAttachmentClick
        const interaction = this.getInteractionContext()
        if (interaction?.state !== undefined)
            this.interactionState = interaction.state
        this.hostElement = options.element
        const hasDocument =
            typeof (globalThis as { document?: unknown }).document !==
            'undefined'
        const capabilityExtensions = this.capabilities.flatMap((capability) => {
            const extensions = capability.extensions
            return Array.isArray(extensions) ? extensions : []
        })
        const extensions = [
            StarterKit,
            Underline,
            TextStyle,
            Color,
            Highlight,
            FontFamily,
            TextAlign.configure({ types: ['heading', 'paragraph'] }),
            Subscript,
            Superscript,
            ...capabilityExtensions.filter((extension) => {
                const name = (extension as { name?: unknown } | null)?.name
                return (
                    [
                        'starterKit',
                        'underline',
                        'textStyle',
                        'color',
                        'highlight',
                        'fontFamily',
                        'textAlign',
                        'subscript',
                        'superscript',
                    ].includes(String(name)) === false
                )
            }),
        ]
        if (hasDocument && options.element !== undefined && mode !== 'editor') {
            const element = options.element as { innerHTML?: string }
            element.innerHTML = parseRichText(this.currentValue.html).html
            if (mode === 'interactive')
                this.installInteractiveListeners(options.element)
            if (mode === 'interactive') this.refreshInteractionState()
            this.refreshMediaResources()
            this.refreshAttachments()
            this.installAttachmentListeners(options.element)
            this.installMediaListeners(options.element)
        }
        if (hasDocument && options.element !== undefined && mode === 'editor') {
            this.tiptap = new TiptapEditor({
                element: options.element as never,
                content: this.currentValue.html,
                editable: mode === 'editor',
                extensions: extensions as never[],
                onUpdate: ({ editor }) => {
                    this.currentValue = createRichTextValue({
                        ...this.currentValue,
                        html: editor.getHTML(),
                    })
                    this.onUpdate?.(this.currentValue)
                },
            })
        }
        this.disposers = registry.setup(
            options.context === undefined
                ? { mode }
                : { mode, context: options.context },
        )
    }

    get isDisposed(): boolean {
        return this.disposed
    }

    getValue(): RichTextValue {
        return this.currentValue
    }

    setHtml(html: string): RichTextValue {
        if (this.mode !== 'editor')
            throw new Error(`runtime mode ${this.mode} is read-only`)
        if (this.tiptap) {
            this.tiptap.commands.setContent(html, false)
            this.currentValue = createRichTextValue({
                ...this.currentValue,
                html: this.tiptap.getHTML(),
            })
        } else {
            this.currentValue = createRichTextValue({
                ...this.currentValue,
                html,
            })
        }
        this.onUpdate?.(this.currentValue)
        return this.currentValue
    }

    getHTML(): string {
        return this.tiptap?.getHTML() ?? this.currentValue.html
    }

    getJSON(): unknown {
        return this.tiptap?.getJSON()
    }

    insertHTML(html: string): RichTextValue {
        if (this.mode !== 'editor')
            throw new Error(`runtime mode ${this.mode} is read-only`)
        const safeHtml = parseRichText(html).html
        if (this.tiptap) {
            this.tiptap.commands.insertContent(safeHtml)
            this.currentValue = createRichTextValue({
                ...this.currentValue,
                html: this.tiptap.getHTML(),
            })
        } else {
            this.currentValue = createRichTextValue({
                ...this.currentValue,
                html: `${this.currentValue.html}${safeHtml}`,
            })
        }
        this.onUpdate?.(this.currentValue)
        return this.currentValue
    }

    toggleMark(name: string): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('mark commands require an editable DOM runtime')
        const result = this.tiptap.chain().focus().toggleMark(name).run()
        this.syncValueFromTiptap()
        return result
    }

    undo(): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('history commands require an editable DOM runtime')
        const result = this.tiptap.chain().focus().undo().run()
        this.syncValueFromTiptap()
        return result
    }

    redo(): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('history commands require an editable DOM runtime')
        const result = this.tiptap.chain().focus().redo().run()
        this.syncValueFromTiptap()
        return result
    }

    setFontFamily(family: string): boolean {
        return this.runTextChain((chain) => chain.setFontFamily!(family))
    }

    setFontSize(size: string): boolean {
        return this.runTextChain((chain) =>
            chain.setMark!('textStyle', { fontSize: size }),
        )
    }

    setTextColor(color: string): boolean {
        return this.runTextChain((chain) => chain.setColor!(color))
    }

    setHighlight(color: string): boolean {
        return this.runTextChain((chain) => chain.toggleHighlight!({ color }))
    }

    setTextAlign(align: string): boolean {
        return this.runTextChain((chain) => chain.setTextAlign!(align))
    }

    toggleBulletList(): boolean {
        return this.runTextChain((chain) => chain.toggleBulletList!())
    }

    toggleOrderedList(): boolean {
        return this.runTextChain((chain) => chain.toggleOrderedList!())
    }

    setIndent(level: number): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('text commands require an editable DOM runtime')
        const value = Math.max(0, Math.floor(level))
        const result = this.tiptap.commands.updateAttributes('paragraph', {
            indent: value,
        })
        this.syncValueFromTiptap()
        return result
    }

    setFirstLineIndent(em: number): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('text commands require an editable DOM runtime')
        const result = this.tiptap.commands.updateAttributes('paragraph', {
            firstLineIndent: Math.max(0, em),
        })
        this.syncValueFromTiptap()
        return result
    }

    private runTextChain(
        command: (
            chain: Record<string, (...args: unknown[]) => unknown>,
        ) => unknown,
    ): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('text commands require an editable DOM runtime')
        const chain = this.tiptap.chain().focus() as unknown as Record<
            string,
            (...args: unknown[]) => unknown
        >
        const result = (command(chain) as { run: () => boolean }).run()
        this.syncValueFromTiptap()
        return result
    }

    addTableRow(): boolean {
        return this.runTableCommand('addRowAfter')
    }

    addTableColumn(): boolean {
        return this.runTableCommand('addColumnAfter')
    }

    deleteTableRow(): boolean {
        return this.runTableCommand('deleteRow')
    }

    deleteTableColumn(): boolean {
        return this.runTableCommand('deleteColumn')
    }

    mergeTableCells(): boolean {
        return this.runTableCommand('mergeCells')
    }

    splitTableCell(): boolean {
        return this.runTableCommand('splitCell')
    }

    private runTableCommand(name: string): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('table commands require an editable DOM runtime')
        if (!this.capabilities.some((capability) => capability.id === 'table'))
            throw new Error('table capability is not registered')
        const chain = this.tiptap.chain().focus() as unknown as Record<
            string,
            () => { run: () => boolean }
        >
        const command = chain[name]
        if (typeof command !== 'function')
            throw new Error(`unsupported table command: ${name}`)
        const result = command.call(chain).run()
        this.syncValueFromTiptap()
        return result
    }

    async reloadResource(resourceId: string): Promise<string | undefined> {
        const resolver = this.getResourceResolver()
        if (!resolver?.reload) return undefined
        const url = await resolver.reload({ id: resourceId, type: 'resource' })
        this.refreshMediaResources()
        return url
    }

    private getResourceResolver():
        | {
              resolve?: (resource: {
                  id: string
                  type: string
              }) => string | undefined
              reload?: (resource: {
                  id: string
                  type: string
              }) => Promise<string | undefined> | string | undefined
          }
        | undefined {
        return (this.context as { resolver?: unknown } | undefined)
            ?.resolver as
            | {
                  resolve?: (resource: {
                      id: string
                      type: string
                  }) => string | undefined
                  reload?: (resource: {
                      id: string
                      type: string
                  }) => Promise<string | undefined> | string | undefined
              }
            | undefined
    }

    private refreshMediaResources(): void {
        const resolver = this.getResourceResolver()
        const host = this.hostElement as
            | {
                  querySelectorAll?: (selector: string) => Iterable<{
                      getAttribute?: (name: string) => string | null
                      setAttribute?: (name: string, value: string) => void
                  }>
              }
            | undefined
        if (!resolver?.resolve || !host?.querySelectorAll) return
        for (const node of host.querySelectorAll('[data-resource-id]')) {
            const id = node.getAttribute?.('data-resource-id')
            if (!id) continue
            const type = node.getAttribute?.('data-node') ?? 'resource'
            const url = resolver.resolve({ id, type })
            if (url === undefined) {
                node.setAttribute?.('data-resource-status', 'error')
            } else {
                node.setAttribute?.('src', url)
                node.setAttribute?.('data-resource-status', 'ready')
            }
        }
    }

    private refreshAttachments(): void {
        if (this.currentValue.attachments.length === 0) return
        const resolver = this.getResourceResolver()
        const host = this.hostElement as { innerHTML?: string } | undefined
        if (!host) return
        const escape = (value: string) =>
            value
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;')
                .replaceAll('"', '&quot;')
        const items = this.currentValue.attachments
            .map((attachment) => {
                const url = resolver?.resolve?.({
                    id: attachment.id,
                    type: 'attachment',
                })
                const status = url === undefined ? 'error' : 'ready'
                return `<li data-attachment-id="${escape(attachment.id)}" data-resource-status="${status}"${url === undefined ? '' : ` data-resource-url="${escape(url)}"`}>${escape(attachment.name)}</li>`
            })
            .join('')
        host.innerHTML = `${host.innerHTML ?? ''}<ul data-attachments="true">${items}</ul>`
    }

    private installMediaListeners(element: unknown): void {
        const host = element as {
            addEventListener?: (
                type: string,
                listener: (event: unknown) => void,
            ) => void
            querySelectorAll?: (selector: string) => Iterable<unknown>
        }
        if (!host.addEventListener) return
        host.addEventListener('error', (event) => {
            const target = (
                event as {
                    target?: {
                        setAttribute?: (name: string, value: string) => void
                    }
                }
            ).target
            target?.setAttribute?.('data-resource-status', 'error')
        })
        host.addEventListener('play', (event) => {
            const target = (event as { target?: unknown }).target
            for (const media of host.querySelectorAll?.('audio,video') ?? []) {
                if (media === target) continue
                ;(media as { pause?: () => void }).pause?.()
            }
        })
    }

    private installAttachmentListeners(element: unknown): void {
        const host = element as {
            addEventListener?: (
                type: string,
                listener: (event: unknown) => void,
            ) => void
        }
        host.addEventListener?.('click', (event) => {
            const target = (
                event as {
                    target?: { getAttribute?: (name: string) => string | null }
                }
            ).target
            const attachmentId = target?.getAttribute?.('data-attachment-id')
            if (!attachmentId) return
            this.onAttachmentClick?.(attachmentId)
        })
    }

    private syncValueFromTiptap(): void {
        if (!this.tiptap) return
        this.currentValue = createRichTextValue({
            ...this.currentValue,
            html: this.tiptap.getHTML(),
        })
        this.onUpdate?.(this.currentValue)
    }

    insertBlank(attrs: Record<string, unknown>): RichTextValue {
        if (this.mode !== 'editor')
            throw new Error(`runtime mode ${this.mode} is read-only`)
        if (!this.capabilities.some((capability) => capability.id === 'blank'))
            throw new Error('blank capability is not registered')
        return this.insertHTML(
            `<span data-node="blank" data-blank-id="${String(attrs.blankId ?? '')}" data-input-type="${String(attrs.inputType ?? 'text')}">${String(attrs.placeholder ?? '_________')}</span>`,
        )
    }

    insertMedia(attrs: Record<string, unknown>): RichTextValue {
        if (this.mode !== 'editor')
            throw new Error(`runtime mode ${this.mode} is read-only`)
        if (!this.capabilities.some((capability) => capability.id === 'media'))
            throw new Error('media capability is not registered')
        const mediaType =
            attrs.mediaType === 'audio' || attrs.mediaType === 'video'
                ? attrs.mediaType
                : 'image'
        const tag = mediaType === 'image' ? 'img' : mediaType
        return this.insertHTML(
            `<${tag} data-node="${mediaType}" data-resource-id="${String(attrs.resourceId ?? '')}"${attrs.width === undefined ? '' : ` width="${String(attrs.width)}"`}>`,
        )
    }

    insertFormula(latex: string): RichTextValue {
        if (
            !this.capabilities.some((capability) => capability.id === 'formula')
        )
            throw new Error('formula capability is not registered')
        return this.insertHTML(
            `<span data-node="formula" data-latex="${latex.replaceAll('"', '&quot;')}"></span>`,
        )
    }

    insertFraction(numerator: string, denominator: string): RichTextValue {
        if (
            !this.capabilities.some(
                (capability) => capability.id === 'fraction',
            )
        )
            throw new Error('fraction capability is not registered')
        return this.insertHTML(
            `<span data-node="fraction" data-numerator="${numerator.replaceAll('"', '&quot;')}" data-denominator="${denominator.replaceAll('"', '&quot;')}"></span>`,
        )
    }

    updateFormula(latex: string): boolean {
        return this.updateNodeAttributes('formula', { latex })
    }

    updateFraction(numerator: string, denominator: string): boolean {
        return this.updateNodeAttributes('fraction', { numerator, denominator })
    }

    insertPlaceholder(id: string): RichTextValue {
        if (
            !this.capabilities.some(
                (capability) => capability.id === 'placeholder',
            )
        )
            throw new Error('placeholder capability is not registered')
        return this.insertHTML(
            `<span data-node="placeholder" data-placeholder-id="${id}"></span>`,
        )
    }

    insertPinyin(character: string): RichTextValue {
        if (!this.capabilities.some((capability) => capability.id === 'pinyin'))
            throw new Error('pinyin capability is not registered')
        if ([...character].length !== 1)
            throw new TypeError('pinyin insertion expects one character')
        return this.insertHTML(character)
    }

    addAttachment(attachment: Record<string, unknown>): RichTextValue {
        if (
            !this.capabilities.some(
                (capability) => capability.id === 'attachments',
            )
        )
            throw new Error('attachments capability is not registered')
        const attachments = [
            ...this.currentValue.attachments,
            attachment,
        ] as never
        this.currentValue = createRichTextValue({
            ...this.currentValue,
            html: this.currentValue.html,
            attachments,
        })
        this.onUpdate?.(this.currentValue)
        return this.currentValue
    }

    removeAttachment(id: string): RichTextValue {
        if (
            !this.capabilities.some(
                (capability) => capability.id === 'attachments',
            )
        )
            throw new Error('attachments capability is not registered')
        const attachments = this.currentValue.attachments.filter(
            (attachment) => attachment.id !== id,
        )
        this.currentValue = createRichTextValue({
            ...this.currentValue,
            html: this.currentValue.html,
            attachments,
        })
        this.onUpdate?.(this.currentValue)
        return this.currentValue
    }

    async uploadResource(
        file: unknown,
        metadata: Record<string, unknown> = {},
    ): Promise<ResourceRef> {
        return this.startUpload(file, metadata).promise
    }

    startUpload(
        file: unknown,
        metadata: Record<string, unknown> = {},
    ): ResourceUploadHandle {
        const upload = (this.context as { upload?: unknown } | undefined)
            ?.upload
        if (typeof upload !== 'function')
            throw new Error('resource upload requires a host uploader')
        const uploadId = `upload-${++this.uploadSequence}`
        this.uploads.set(
            uploadId,
            Object.freeze({ uploadId, status: 'uploading' }),
        )
        const result = upload(file, metadata) as unknown
        const promise =
            result !== null && typeof result === 'object' && 'promise' in result
                ? (result as { promise: Promise<unknown> }).promise
                : (result as Promise<unknown>)
        const hostCancel =
            result !== null && typeof result === 'object' && 'cancel' in result
                ? (result as { cancel?: () => void }).cancel
                : undefined
        const normalized = promise
            .then((resource) => {
                if (
                    resource === null ||
                    typeof resource !== 'object' ||
                    typeof (resource as { id?: unknown }).id !== 'string' ||
                    typeof (resource as { type?: unknown }).type !== 'string'
                )
                    throw new Error('host uploader must return a ResourceRef')
                this.uploads.set(
                    uploadId,
                    Object.freeze({
                        uploadId,
                        status: 'ready',
                        resource: resource as ResourceRef,
                    }),
                )
                return resource as ResourceRef
            })
            .catch((error) => {
                this.uploads.set(
                    uploadId,
                    Object.freeze({ uploadId, status: 'error', error }),
                )
                throw error
            })
        return {
            uploadId,
            promise: normalized,
            cancel: () => {
                hostCancel?.()
                this.uploads.set(
                    uploadId,
                    Object.freeze({ uploadId, status: 'canceled' }),
                )
            },
        }
    }

    getUploadState(uploadId: string): ResourceUploadState {
        return (
            this.uploads.get(uploadId) ??
            Object.freeze({ uploadId, status: 'idle' })
        )
    }

    private updateNodeAttributes(
        capability: string,
        attrs: Record<string, unknown>,
    ): boolean {
        if (this.mode !== 'editor' || !this.tiptap)
            throw new Error('node commands require an editable DOM runtime')
        if (!this.capabilities.some((item) => item.id === capability))
            throw new Error(`${capability} capability is not registered`)
        const result = this.tiptap.commands.updateAttributes(capability, attrs)
        this.syncValueFromTiptap()
        return result
    }

    insertTable(attrs: { rows?: number; cols?: number } = {}): RichTextValue {
        if (!this.capabilities.some((capability) => capability.id === 'table'))
            throw new Error('table capability is not registered')
        const rows = Math.max(1, Math.floor(attrs.rows ?? 2))
        const cols = Math.max(1, Math.floor(attrs.cols ?? 2))
        const body = Array.from(
            { length: rows },
            () => `<tr>${'<td></td>'.repeat(cols)}</tr>`,
        ).join('')
        return this.insertHTML(`<table><tbody>${body}</tbody></table>`)
    }

    answerBlank(blankId: string, value: string): unknown {
        if (this.mode !== 'interactive')
            throw new Error(`runtime mode ${this.mode} does not accept answers`)
        if (!this.capabilities.some((capability) => capability.id === 'blank'))
            throw new Error('blank capability is not registered')
        const interaction = this.getInteractionContext()
        if (interaction !== undefined) {
            const result = interaction.onInput({ blankId, value })
            if (result !== undefined) this.interactionState = result
            this.interactionDiagnostics = this.interactionState.diagnostics
            this.refreshInteractionState()
            this.onInteraction?.(this.interactionState)
            return result
        }
        throw new Error(
            'interactive blank requires a generic interaction context',
        )
    }

    getInteractionDiagnostics(): readonly unknown[] {
        return this.interactionDiagnostics
    }

    getInteractionState(): BlankInteractionState {
        return this.interactionState
    }

    refreshInteractionState(): void {
        this.applyInteractionState()
        this.applyInteractionDiagnostics()
    }

    private getInteractionContext(): BlankInteractionContext | undefined {
        return (
            this.context as
                { interaction?: BlankInteractionContext } | undefined
        )?.interaction
    }

    private applyInteractionState(): void {
        const host = this.hostElement as
            | {
                  querySelectorAll?: (selector: string) => Iterable<{
                      getAttribute?: (name: string) => string | null
                      setAttribute?: (name: string, value: string) => void
                  }>
              }
            | undefined
        if (!host?.querySelectorAll) return
        for (const node of host.querySelectorAll('[data-blank-id]')) {
            const blankId = node.getAttribute?.('data-blank-id')
            if (typeof blankId !== 'string') continue
            const answer = this.interactionState.answers[blankId]
            if (answer !== undefined) {
                node.setAttribute?.('data-answer', answer)
                ;(node as { textContent?: string }).textContent = answer
            }
        }
    }

    private applyInteractionDiagnostics(): void {
        const host = this.hostElement as
            | {
                  querySelectorAll?: (selector: string) => Iterable<{
                      getAttribute?: (name: string) => string | null
                      setAttribute?: (name: string, value: string) => void
                      removeAttribute?: (name: string) => void
                  }>
              }
            | undefined
        if (!host?.querySelectorAll) return
        const diagnosticsByBlank = new Map<
            string,
            { code: string; message: string }
        >()
        for (const diagnostic of this.interactionDiagnostics as readonly {
            code: string
            message: string
            blankIds: readonly string[]
        }[]) {
            for (const blankId of diagnostic.blankIds)
                diagnosticsByBlank.set(blankId, diagnostic)
        }
        for (const node of host.querySelectorAll('[data-blank-id]')) {
            const blankId = node.getAttribute?.('data-blank-id')
            const diagnostic =
                typeof blankId !== 'string'
                    ? undefined
                    : diagnosticsByBlank.get(blankId)
            if (diagnostic === undefined) {
                node.removeAttribute?.('aria-invalid')
                node.removeAttribute?.('data-error-code')
                node.removeAttribute?.('data-error-message')
            } else {
                node.setAttribute?.('aria-invalid', 'true')
                node.setAttribute?.('data-error-code', String(diagnostic.code))
                node.setAttribute?.(
                    'data-error-message',
                    String(diagnostic.message),
                )
            }
        }
    }

    private installInteractiveListeners(element: unknown): void {
        const host = element as {
            addEventListener?: (
                type: string,
                listener: (event: unknown) => void,
            ) => void
        }
        host.addEventListener?.('input', (event) => {
            const target = (
                event as {
                    target?: {
                        getAttribute?: (name: string) => string | null
                        value?: string
                        textContent?: string
                    }
                }
            ).target
            const blankId = target?.getAttribute?.('data-blank-id')
            if (!blankId) return
            this.answerBlank(
                blankId,
                target?.value ?? target?.textContent ?? '',
            )
        })
    }

    dispose(): void {
        if (this.disposed) return
        this.disposed = true
        this.tiptap?.destroy()
        for (const dispose of [...this.disposers].reverse()) dispose()
    }
}

export function createRuntime(
    options: EditorRuntimeOptions = {},
    mode: EditorMode = 'editor',
): EditorRuntime {
    const explicit = options.capabilities ?? []
    const explicitById = new Map(
        explicit.map((capability) => [capability.id, capability]),
    )
    const capabilities = [
        explicitById.get(defaultTextCapability.id) ?? defaultTextCapability,
        explicitById.get(defaultMediaCapability.id) ?? defaultMediaCapability,
        ...explicit.filter(
            (capability) =>
                capability.id !== defaultTextCapability.id &&
                capability.id !== defaultMediaCapability.id,
        ),
    ]
    return new Runtime({ ...options, capabilities }, mode)
}

export function createEditor(
    options: EditorRuntimeOptions = {},
): EditorRuntime {
    return createRuntime(options, options.mode ?? 'editor')
}
