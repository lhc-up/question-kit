import type { ResourceRef } from '../resources/types.js'

export interface Attachment {
    readonly id: string
    readonly name: string
    readonly meta?: Readonly<Record<string, unknown>>
    readonly [key: string]: unknown
}

export interface RichTextValue {
    readonly html: string
    readonly text: string
    readonly resources: readonly ResourceRef[]
    readonly attachments: readonly Attachment[]
    readonly version?: number
    readonly extensions?: Readonly<Record<string, unknown>>
    readonly [key: string]: unknown
}

export interface EditorValue {
    readonly richText: RichTextValue
    readonly text: string
    readonly diagnostics: readonly RichTextDiagnostic[]
    readonly mode: import('../capabilities/types.js').EditorMode
}

export type DiagnosticPath = readonly (string | number)[]

export interface RichTextDiagnostic {
    readonly code: string
    readonly message: string
    readonly severity: 'info' | 'warning' | 'error'
    readonly paths?: readonly DiagnosticPath[]
    readonly details?: Readonly<Record<string, unknown>>
}
