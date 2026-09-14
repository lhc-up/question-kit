import type { Attachment, RichTextValue } from '../value/types.js'
import {
    createRichTextValue,
    type RichTextValueInput,
} from '../value/factory.js'
import type { ResourceRef } from '../resources/types.js'
import {
    defaultRichTextHtmlSchema,
    sanitizeHtml,
    type RichTextHtmlSchema,
    type SanitizeOptions,
    type SanitizedHtml,
} from './sanitize.js'

export interface ParseRichTextOptions extends SanitizeOptions {
    readonly resources?: readonly ResourceRef[]
    readonly attachments?: readonly Attachment[]
    readonly version?: number
    readonly extensions?: Readonly<Record<string, unknown>>
    readonly schema?: RichTextHtmlSchema
}

export function parseRichTextWithDiagnostics(
    input: string,
    options: ParseRichTextOptions = {},
): SanitizedHtml & { readonly value: RichTextValue } {
    const sanitized = sanitizeHtml(input, options)
    const schema = options.schema ?? defaultRichTextHtmlSchema
    const normalized = sanitizeHtml(
        schema.serialize(schema.parse(sanitized.html)),
        options,
    )
    const value = createRichTextValue({
        html: normalized.html,
        resources: options.resources,
        attachments: options.attachments,
        version: options.version,
        extensions: options.extensions,
    } as RichTextValueInput)
    return Object.freeze({
        html: normalized.html,
        diagnostics: Object.freeze([
            ...sanitized.diagnostics,
            ...normalized.diagnostics,
        ]),
        value,
    })
}

export function parseRichText(
    input: string,
    options: ParseRichTextOptions = {},
): RichTextValue {
    return parseRichTextWithDiagnostics(input, options).value
}

export { serializeRichText } from './serialize.js'
export { defaultRichTextHtmlSchema } from './sanitize.js'
export type { RichTextHtmlSchema } from './sanitize.js'
