import type { RichTextValue } from '../value/types.js'
import { createRichTextValue } from '../value/factory.js'
import {
    defaultRichTextHtmlSchema,
    sanitizeHtml,
    type RichTextHtmlSchema,
} from './sanitize.js'

export interface SerializeRichTextOptions {
    readonly schema?: RichTextHtmlSchema
}

export function serializeRichText(
    value: RichTextValue,
    options: SerializeRichTextOptions = {},
): RichTextValue {
    if (
        value === null ||
        typeof value !== 'object' ||
        typeof value.html !== 'string'
    ) {
        throw new TypeError('serializeRichText expects a RichTextValue')
    }
    const sanitized = sanitizeHtml(value.html)
    const schema = options.schema ?? defaultRichTextHtmlSchema
    const normalized = sanitizeHtml(
        schema.serialize(schema.parse(sanitized.html)),
    ).html
    const input = {
        html: normalized,
        resources: value.resources,
        attachments: value.attachments,
        ...(value.version === undefined ? {} : { version: value.version }),
        ...(value.extensions === undefined
            ? {}
            : { extensions: value.extensions }),
    }
    return createRichTextValue(input)
}
