import type { Attachment, RichTextValue } from './types.js'
import type { ResourceRef } from '../resources/types.js'

export interface RichTextValueInput {
  readonly html: string
  readonly resources?: readonly ResourceRef[]
  readonly attachments?: readonly Attachment[]
  readonly version?: number
  readonly extensions?: Readonly<Record<string, unknown>>
}

const FORBIDDEN = new Set([
  'doc',
  'json',
  'pmDoc',
  'editor',
  'answer',
  'resourceUrls',
  'token',
  'runtime',
])

function clone<T>(value: T, seen = new WeakSet<object>()): T {
  if (value === null) return value
  if (
    typeof value === 'undefined' ||
    typeof value === 'function' ||
    typeof value === 'symbol' ||
    typeof value === 'bigint'
  ) {
    throw new TypeError(
      'RichTextValue extensions must contain JSON-compatible values',
    )
  }
  if (typeof value !== 'object') {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new TypeError(
        'RichTextValue extensions must contain JSON-compatible values',
      )
    }
    return value
  }
  if (seen.has(value))
    throw new TypeError('Circular RichTextValue data is not supported')
  seen.add(value)
  if (Array.isArray(value)) {
    const output = value.map((item) => clone(item, seen)) as T
    seen.delete(value)
    return output
  }
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError(
      'RichTextValue extensions must contain JSON-compatible values',
    )
  }
  const output: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    output[key] = clone(item, seen)
  }
  seen.delete(value)
  return output as T
}

function freezeDeep<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const item of Object.values(value as Record<string, unknown>))
      freezeDeep(item)
    Object.freeze(value)
  }
  return value
}

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/giu, ' ')
    .replace(/&amp;/giu, '&')
    .replace(/&lt;/giu, '<')
    .replace(/&gt;/giu, '>')
    .replace(/&quot;/giu, '"')
    .replace(/&#39;/giu, "'")
    .replace(/&#(x[\da-f]+|\d+);/giu, (_, code: string) => {
      const parsed =
        code[0]?.toLowerCase() === 'x'
          ? Number.parseInt(code.slice(1), 16)
          : Number.parseInt(code, 10)
      return Number.isFinite(parsed) ? String.fromCodePoint(parsed) : _
    })
}

export function deriveText(html: string): string {
  return decodeEntities(
    html
      .replace(/<br\s*\/?>/giu, '\n')
      .replace(/<\/p\s*>/giu, '\n')
      .replace(/<\/div\s*>/giu, '\n')
      .replace(/<!--[\s\S]*?-->|<(?:(?:"[^"]*"|'[^']*'|[^'">])*)>/gu, '')
      .replace(/[ \t]+/gu, ' ')
      .replace(/\n[ \t]+/gu, '\n')
      .replace(/[ \t]+\n/gu, '\n')
      .replace(/\n{3,}/gu, '\n\n')
      .trim(),
  )
}

export function createRichTextValue(input: RichTextValueInput): RichTextValue {
  const value: Record<string, unknown> = {
    html: input.html,
    text: deriveText(input.html),
    resources: clone(input.resources ?? []),
    attachments: clone(input.attachments ?? []),
  }
  if (input.version !== undefined) value.version = input.version
  if (input.extensions !== undefined) value.extensions = clone(input.extensions)
  return freezeDeep(value) as RichTextValue
}

export function isRichTextValue(value: unknown): value is RichTextValue {
  if (value === null || typeof value !== 'object') return false
  const candidate = value as Partial<RichTextValue>
  const keys = Object.keys(candidate as object)
  return (
    !keys.some((key) => FORBIDDEN.has(key)) &&
    typeof candidate.html === 'string' &&
    typeof candidate.text === 'string' &&
    Array.isArray(candidate.resources) &&
    Array.isArray(candidate.attachments) &&
    candidate.resources.every(
      (resource) =>
        resource !== null &&
        typeof resource === 'object' &&
        typeof (resource as ResourceRef).id === 'string' &&
        typeof (resource as ResourceRef).type === 'string',
    ) &&
    candidate.attachments.every(
      (attachment) =>
        attachment !== null &&
        typeof attachment === 'object' &&
        typeof (attachment as Attachment).id === 'string' &&
        typeof (attachment as Attachment).name === 'string',
    )
  )
}
