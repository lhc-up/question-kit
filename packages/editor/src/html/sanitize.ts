import type { RichTextDiagnostic } from '../value/types.js'

export interface SanitizeOptions {
    readonly maxInputLength?: number
    readonly maxNodes?: number
    readonly maxDepth?: number
}

export interface SanitizedHtml {
    readonly html: string
    readonly diagnostics: readonly RichTextDiagnostic[]
}

export interface RichTextHtmlSchema {
    readonly parse: (html: string) => unknown
    readonly serialize: (doc: unknown) => string
}

export const defaultRichTextHtmlSchema: RichTextHtmlSchema = Object.freeze({
    parse: (html: string) => html,
    serialize: (doc: unknown) => (typeof doc === 'string' ? doc : ''),
})

const TAGS = new Set([
    'a',
    'audio',
    'b',
    'br',
    'code',
    'del',
    'div',
    'em',
    'font',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'i',
    'img',
    'li',
    'ol',
    'p',
    'pre',
    's',
    'span',
    'strong',
    'sub',
    'sup',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
    'video',
])
const VOID_TAGS = new Set(['br', 'img', 'source'])
const DANGEROUS_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed'])
const ATTRS = new Set([
    'alt',
    'class',
    'colspan',
    'controls',
    'height',
    'href',
    'id',
    'loop',
    'muted',
    'poster',
    'rowspan',
    'src',
    'start',
    'target',
    'title',
    'width',
    'data-resource-id',
    'data-resource-type',
    'data-attachment-id',
    'data-node',
    'data-blank-id',
    'data-input-type',
    'data-allow-empty',
    'data-placeholder',
    'data-name',
    'data-align',
    'data-hidden-name',
    'data-placeholder-id',
    'data-latex',
    'data-numerator',
    'data-denominator',
])
const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])
const SAFE_STYLES = new Set([
    'color',
    'font-family',
    'font-size',
    'font-style',
    'font-weight',
    'height',
    'margin-left',
    'text-align',
    'text-decoration',
    'vertical-align',
    'width',
])
const URL_ATTRS = new Set(['href', 'src', 'poster'])

function diagnostic(code: string, message: string): RichTextDiagnostic {
    return Object.freeze({ code, message, severity: 'warning' })
}

function safeUrl(value: string): boolean {
    const trimmed = value.trim()
    if (trimmed === '' || trimmed.startsWith('#') || trimmed.startsWith('/'))
        return true
    const protocol = /^([a-z][a-z\d+.-]*):/iu.exec(trimmed)?.[1]
    return (
        protocol === undefined ||
        SAFE_PROTOCOLS.has(`${protocol.toLowerCase()}:`)
    )
}

function safeStyle(value: string): { value: string; unsafe: boolean } {
    const declarations: string[] = []
    let unsafe = false
    for (const declaration of value.split(';')) {
        const separator = declaration.indexOf(':')
        if (separator < 1) {
            if (declaration.trim() !== '') unsafe = true
            continue
        }
        const property = declaration.slice(0, separator).trim().toLowerCase()
        const propertyValue = declaration.slice(separator + 1).trim()
        if (
            !SAFE_STYLES.has(property) ||
            /url\s*\(|expression\s*\(|[<>]/iu.test(propertyValue)
        ) {
            unsafe = true
            continue
        }
        declarations.push(`${property}: ${propertyValue}`)
    }
    return { value: declarations.join('; '), unsafe }
}

function readTag(
    source: string,
    start: number,
):
    | {
          end: number
          closing: boolean
          name: string
          attrs: string
          selfClosing: boolean
      }
    | undefined {
    let quote = ''
    for (let index = start + 1; index < source.length; index += 1) {
        const character = source[index]
        if (quote !== '') {
            if (character === quote) quote = ''
        } else if (character === '"' || character === "'") quote = character
        else if (character === '>') {
            const token = source.slice(start + 1, index)
            const closing = /^\s*\//u.test(token)
            const normalized = token.replace(/^\s*\/?\s*/u, '')
            const match = /^([A-Za-z][\w:-]*)/u.exec(normalized)
            if (!match)
                return {
                    end: index + 1,
                    closing: false,
                    name: '',
                    attrs: '',
                    selfClosing: true,
                }
            const rest = normalized.slice(match[0].length)
            return {
                end: index + 1,
                closing,
                name: match[0].toLowerCase(),
                attrs: rest,
                selfClosing: /\/\s*$/u.test(rest),
            }
        }
    }
    return undefined
}

function serializeAttrs(
    raw: string,
    diagnostics: RichTextDiagnostic[],
): string {
    const attrs: string[] = []
    const matcher = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]*)))?/gu
    for (const match of raw.matchAll(matcher)) {
        const name = match[1]?.toLowerCase()
        if (name === undefined || name === '') continue
        const value = match[2] ?? match[3] ?? match[4] ?? ''
        if (name.startsWith('on')) {
            diagnostics.push(
                diagnostic(
                    'HTML_EVENT_ATTRIBUTE',
                    `event attribute removed: ${name}`,
                ),
            )
            continue
        }
        if (name === 'style') {
            const style = safeStyle(value)
            if (style.unsafe)
                diagnostics.push(
                    diagnostic(
                        'HTML_UNSAFE_STYLE',
                        'unsafe style declarations removed',
                    ),
                )
            if (style.value !== '') attrs.push(`style="${style.value}"`)
            continue
        }
        if (!ATTRS.has(name)) continue
        if (URL_ATTRS.has(name) && !safeUrl(value)) {
            diagnostics.push(
                diagnostic(
                    'HTML_DANGEROUS_URL',
                    `dangerous URL removed from ${name}`,
                ),
            )
            continue
        }
        attrs.push(
            `${name}="${value.replace(/&/gu, '&amp;').replace(/"/gu, '&quot;')}"`,
        )
    }
    return attrs.length === 0 ? '' : ` ${attrs.join(' ')}`
}

export function sanitizeHtml(
    input: string,
    options: SanitizeOptions = {},
): SanitizedHtml {
    if (typeof input !== 'string')
        throw new TypeError('HTML input must be a string')
    const maxInputLength = options.maxInputLength ?? 1_000_000
    if (input.length > maxInputLength)
        return Object.freeze({
            html: '',
            diagnostics: Object.freeze([
                diagnostic(
                    'HTML_INPUT_TOO_LARGE',
                    `HTML input exceeds ${maxInputLength} characters`,
                ),
            ]),
        })
    const maxNodes = options.maxNodes ?? 10_000
    const maxDepth = options.maxDepth ?? 100
    const diagnostics: RichTextDiagnostic[] = []
    const output: string[] = []
    const stack: string[] = []
    let index = 0
    let nodes = 0
    let blocked: string | undefined
    while (index < input.length) {
        const open = input.indexOf('<', index)
        if (open < 0) {
            if (blocked === undefined) output.push(input.slice(index))
            break
        }
        if (blocked === undefined) output.push(input.slice(index, open))
        const tag = readTag(input, open)
        if (tag === undefined) {
            if (blocked === undefined) output.push('&lt;')
            index = open + 1
            continue
        }
        index = tag.end
        if (tag.name === '') continue
        nodes += 1
        if (nodes > maxNodes) {
            diagnostics.push(
                diagnostic(
                    'HTML_NODE_LIMIT',
                    `HTML node count exceeds ${maxNodes}`,
                ),
            )
            break
        }
        if (blocked !== undefined) {
            if (tag.closing && tag.name === blocked) blocked = undefined
            continue
        }
        if (DANGEROUS_TAGS.has(tag.name)) {
            diagnostics.push(
                diagnostic(
                    'HTML_UNSUPPORTED_TAG',
                    `dangerous tag removed: ${tag.name}`,
                ),
            )
            if (!tag.closing && !tag.selfClosing) blocked = tag.name
            continue
        }
        if (tag.closing) {
            const position = stack.lastIndexOf(tag.name)
            if (position >= 0) {
                stack.splice(position)
                if (!VOID_TAGS.has(tag.name)) output.push(`</${tag.name}>`)
            }
            continue
        }
        if (stack.length >= maxDepth) {
            diagnostics.push(
                diagnostic(
                    'HTML_DEPTH_LIMIT',
                    `HTML nesting exceeds ${maxDepth}`,
                ),
            )
            continue
        }
        if (!TAGS.has(tag.name)) {
            diagnostics.push(
                diagnostic(
                    'HTML_UNSUPPORTED_TAG',
                    `unsupported tag removed: ${tag.name}`,
                ),
            )
            continue
        }
        output.push(`<${tag.name}${serializeAttrs(tag.attrs, diagnostics)}>`)
        if (!tag.selfClosing && !VOID_TAGS.has(tag.name)) stack.push(tag.name)
    }
    while (stack.length > 0) output.push(`</${stack.pop()!}>`)
    return Object.freeze({
        html: output.join(''),
        diagnostics: Object.freeze(diagnostics),
    })
}
