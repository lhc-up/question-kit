import { parseRichText } from '../html/parse.js'
import type { RichTextValue } from '../value/types.js'
import type { ResourceRef } from '../resources/types.js'

export interface LegacyRichTextLike {
    readonly text?: unknown
    readonly html?: unknown
    readonly resourceList?: readonly unknown[]
    readonly imgList?: readonly unknown[]
    readonly isHtml?: unknown
    readonly [key: string]: unknown
}

function asResource(
    value: unknown,
    fallbackType: string,
): ResourceRef | undefined {
    if (typeof value === 'string' && value.trim())
        return { id: value, type: fallbackType }
    if (value === null || typeof value !== 'object' || Array.isArray(value))
        return undefined
    const candidate = value as Record<string, unknown>
    const id =
        typeof candidate.id === 'string'
            ? candidate.id
            : typeof candidate.resourceId === 'string'
              ? candidate.resourceId
              : undefined
    if (!id || !id.trim()) return undefined
    return {
        ...candidate,
        id,
        type:
            typeof candidate.type === 'string' ? candidate.type : fallbackType,
    }
}

export function migrateLegacyHtml(input: LegacyRichTextLike): {
    value: RichTextValue
    diagnostics: readonly unknown[]
} {
    const html =
        typeof input.html === 'string'
            ? input.html
            : typeof input.text === 'string'
              ? input.text
              : ''
    const resources: ResourceRef[] = []
    for (const item of input.resourceList ?? []) {
        const resource = asResource(item, 'resource')
        if (resource) resources.push(resource)
    }
    for (const item of input.imgList ?? []) {
        const resource = asResource(item, 'image')
        if (resource) resources.push(resource)
    }
    const migrated = parseRichText(html, { resources })
    return { value: migrated, diagnostics: [] }
}
