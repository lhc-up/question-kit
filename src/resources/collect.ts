import type { ResourceRef } from './types.js'
import type { RichTextValue } from '../value/types.js'

function decodeAttribute(value: string): string {
    return value
        .replace(/&quot;/giu, '"')
        .replace(/&#39;/giu, "'")
        .replace(/&amp;/giu, '&')
        .replace(/&lt;/giu, '<')
        .replace(/&gt;/giu, '>')
}

function collectHtmlRefs(html: string): ResourceRef[] {
    const refs: ResourceRef[] = []
    const tagPattern = /<([a-z][\w:-]*)\b([^>]*?)(?:\/?>|$)/giu
    for (const match of html.matchAll(tagPattern)) {
        const attributes = match[2] ?? ''
        const idMatch = attributes.match(
            /\bdata-resource-id\s*=\s*["']([^"']+)["']/iu,
        )
        const resourceMatch = attributes.match(
            /\bdata-resource\s*=\s*["']([^"']+)["']/iu,
        )
        const type = match[1] ?? 'resource'
        if (idMatch?.[1]) refs.push({ id: decodeAttribute(idMatch[1]), type })
        if (resourceMatch?.[1]) {
            try {
                const parsed: unknown = JSON.parse(
                    decodeAttribute(resourceMatch[1]),
                )
                if (
                    parsed !== null &&
                    typeof parsed === 'object' &&
                    typeof (parsed as { id?: unknown }).id === 'string'
                ) {
                    const candidate = parsed as Record<string, unknown>
                    refs.push({
                        ...candidate,
                        id: candidate.id as string,
                        type:
                            typeof candidate.type === 'string'
                                ? candidate.type
                                : type,
                    })
                }
            } catch {
                // Malformed metadata is ignored; HTML parsing remains a best effort.
            }
        }
    }
    return refs
}

export function collectResourceRefs(value: RichTextValue): ResourceRef[] {
    const refs: ResourceRef[] = []
    const seen = new Set<string>()
    const add = (resource: ResourceRef): void => {
        if (!resource.id || seen.has(resource.id)) return
        seen.add(resource.id)
        refs.push(resource)
    }
    for (const resource of value.resources) add(resource)
    for (const attachment of value.attachments)
        add({ ...attachment, type: 'attachment' })
    for (const resource of collectHtmlRefs(value.html)) add(resource)
    return refs
}

export function collectResourceIds(value: RichTextValue): string[] {
    return collectResourceRefs(value).map((resource) => resource.id)
}
