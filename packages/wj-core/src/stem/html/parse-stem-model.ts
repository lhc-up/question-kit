import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5'
import type { CoreDiagnostic } from '../../diagnostics/types.js'
import { diagnostic } from '../../diagnostics/types.js'
import { IdRegistry } from '../../normalization/id-registry.js'
import type { RichTextLike } from '../../schema/types.js'
import { freezeDeep } from '../../shared/immutable.js'
import type {
    BlankDefinition,
    BlankKind,
    DecimalBlankDefinition,
    IntegerBlankDefinition,
    NumberBlankDefinition,
    ParseStemModelResult,
    SelectBlankDefinition,
    TextBlankDefinition,
} from '../types.js'

const MAX_HTML_LENGTH = 100_000
const MAX_DATA_LENGTH = 10_000
const MAX_NODE_COUNT = 10_000
const MAX_NODE_DEPTH = 256

type HtmlNode = DefaultTreeAdapterTypes.ChildNode

interface NodeFrame {
    readonly node: HtmlNode
    readonly depth: number
    readonly path: readonly number[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isElement(node: HtmlNode): node is DefaultTreeAdapterTypes.Element {
    return 'attrs' in node && 'childNodes' in node
}

function finiteNumber(value: unknown): number | undefined {
    if (value === '' || value === null || value === undefined) return undefined
    const number = typeof value === 'number' ? value : Number(value)
    return Number.isFinite(number) ? number : undefined
}

function positiveInteger(value: unknown): number | undefined {
    const number = finiteNumber(value)
    return number !== undefined && Number.isInteger(number) && number > 0
        ? number
        : undefined
}

function optionalNumber(
    raw: Record<string, unknown>,
    key: string,
    path: readonly (string | number)[],
    diagnostics: CoreDiagnostic[],
): number | undefined {
    const value = raw[key]
    const number = finiteNumber(value)
    if (
        number === undefined &&
        value !== '' &&
        value !== null &&
        value !== undefined
    ) {
        diagnostics.push(
            diagnostic(
                'invalid-blank-constraint',
                `${key} must be a finite number`,
                [...path, key],
            ),
        )
    }
    return number
}

function optionalRange(
    raw: Record<string, unknown>,
    path: readonly (string | number)[],
    diagnostics: CoreDiagnostic[],
): {
    min?: number
    max?: number
} {
    const min = optionalNumber(raw, 'minValue', path, diagnostics)
    const max = optionalNumber(raw, 'maxValue', path, diagnostics)
    if (min !== undefined && max !== undefined && min > max) {
        diagnostics.push(
            diagnostic(
                'invalid-blank-constraint',
                'minimum cannot be greater than maximum',
                [...path, 'minValue'],
            ),
        )
        return {}
    }
    return {
        ...(min === undefined ? {} : { min }),
        ...(max === undefined ? {} : { max }),
    }
}

function blankKind(
    raw: Record<string, unknown>,
    path: readonly (string | number)[],
    diagnostics: CoreDiagnostic[],
): BlankKind {
    const kinds: Record<string, BlankKind> = {
        '1': 'text',
        '2': 'number',
        '3': 'integer',
        '4': 'decimal',
        '5': 'select',
        '6': 'match',
    }
    const kind = kinds[String(raw.type ?? 1)]
    if (kind !== undefined) return kind
    diagnostics.push(
        diagnostic('invalid-blank-kind', 'blank type is not supported', path),
    )
    return 'text'
}

function normalizeBlank(
    id: string,
    raw: Record<string, unknown>,
    hasData: boolean,
    path: readonly (string | number)[],
    diagnostics: CoreDiagnostic[],
): BlankDefinition {
    const kind = blankKind(raw, [...path, 'type'], diagnostics)
    const allowEmpty =
        typeof raw.allowEmpty === 'boolean'
            ? raw.allowEmpty
            : typeof raw.isNull === 'boolean'
              ? raw.isNull
              : false
    const base = { id, kind, allowEmpty }

    if (kind === 'text') {
        const maxLength = hasData
            ? (positiveInteger(raw.maxCharacter) ?? 10)
            : undefined
        return {
            ...base,
            ...(maxLength === undefined ? {} : { maxLength }),
        } as TextBlankDefinition
    }
    if (kind === 'number') {
        const maxDecimalPlaces =
            raw.maxDecimalForNumber === false
                ? undefined
                : positiveInteger(raw.maxDecimalForNumber)
        return {
            ...base,
            ...optionalRange(raw, path, diagnostics),
            ...(maxDecimalPlaces === undefined ? {} : { maxDecimalPlaces }),
        } as NumberBlankDefinition
    }
    if (kind === 'integer') {
        return {
            ...base,
            ...optionalRange(raw, path, diagnostics),
        } as IntegerBlankDefinition
    }
    if (kind === 'decimal') {
        const legacyPlaces = positiveInteger(raw.decimalNum)
        const minDecimalPlaces =
            positiveInteger(raw.minDecimalForFloat) ?? legacyPlaces
        const maxDecimalPlaces =
            positiveInteger(raw.maxDecimalForFloat) ?? legacyPlaces
        const decimalPlacesAreValid =
            minDecimalPlaces === undefined ||
            maxDecimalPlaces === undefined ||
            minDecimalPlaces <= maxDecimalPlaces
        if (!decimalPlacesAreValid) {
            diagnostics.push(
                diagnostic(
                    'invalid-blank-constraint',
                    'minimum decimal places cannot exceed maximum decimal places',
                    [...path, 'minDecimalForFloat'],
                ),
            )
        }
        return {
            ...base,
            ...optionalRange(raw, path, diagnostics),
            ...(!decimalPlacesAreValid || minDecimalPlaces === undefined
                ? {}
                : { minDecimalPlaces }),
            ...(!decimalPlacesAreValid || maxDecimalPlaces === undefined
                ? {}
                : { maxDecimalPlaces }),
        } as DecimalBlankDefinition
    }
    if (kind === 'select') {
        const options = Array.isArray(raw.selectList)
            ? raw.selectList.filter(
                  (value): value is string => typeof value === 'string',
              )
            : []
        if (options.length === 0) {
            diagnostics.push(
                diagnostic(
                    'invalid-blank-constraint',
                    'select blank must contain at least one option',
                    [...path, 'selectList'],
                ),
            )
        }
        return {
            ...base,
            options: Object.freeze(options),
        } as SelectBlankDefinition
    }
    return { id, kind: 'match', allowEmpty }
}

function emptyResult(
    diagnostics: readonly CoreDiagnostic[] = [],
): ParseStemModelResult {
    return freezeDeep({
        model: { blanks: [], relations: [] },
        diagnostics: [...diagnostics],
    })
}

export function parseStemModel(richText: RichTextLike): ParseStemModelResult {
    const html = richText.html
    if (html === undefined || html === '') return emptyResult()
    if (typeof html !== 'string') {
        return emptyResult([
            diagnostic(
                'invalid-rich-text-html',
                'rich text html must be a string',
                ['html'],
            ),
        ])
    }
    if (html.length > MAX_HTML_LENGTH) {
        return emptyResult([
            diagnostic('html-limit-exceeded', 'rich text html is too long', [
                'html',
            ]),
        ])
    }

    const diagnostics: CoreDiagnostic[] = []
    let fragment: DefaultTreeAdapterTypes.DocumentFragment
    try {
        fragment = parseFragment(html)
    } catch {
        return emptyResult([
            diagnostic(
                'invalid-rich-text-html',
                'rich text html cannot be parsed',
                ['html'],
            ),
        ])
    }

    const ids = new IdRegistry('blank')
    const blanks: BlankDefinition[] = []
    const stack: NodeFrame[] = fragment.childNodes
        .map((node, index) => ({ node, depth: 1, path: [index] }))
        .reverse()
    let visited = 0

    while (stack.length > 0) {
        const frame = stack.pop() as NodeFrame
        visited += 1
        if (visited > MAX_NODE_COUNT || frame.depth > MAX_NODE_DEPTH) {
            diagnostics.push(
                diagnostic(
                    'html-limit-exceeded',
                    'rich text html tree is too large',
                    ['html', ...frame.path],
                ),
            )
            break
        }
        if (!isElement(frame.node)) continue

        const attributes = new Map(
            frame.node.attrs.map(({ name, value }) => [
                name.toLowerCase(),
                value,
            ]),
        )
        const classes = attributes.get('class')?.split(/\s+/u) ?? []
        if (classes.includes('inputFrameBoxElement')) {
            const blankIndex = blanks.length
            const blankPath = ['html', 'blanks', blankIndex] as const
            const id = ids.claim(
                attributes.get('inputid'),
                [...blankPath, 'id'],
                diagnostics,
            )
            const encodedData = attributes.get('data')
            let raw: Record<string, unknown> = {}
            let hasData = encodedData !== undefined
            if (
                encodedData !== undefined &&
                encodedData.length > MAX_DATA_LENGTH
            ) {
                diagnostics.push(
                    diagnostic(
                        'blank-data-limit-exceeded',
                        'blank data is too long',
                        [...blankPath, 'data'],
                    ),
                )
                hasData = false
            } else if (encodedData !== undefined) {
                try {
                    const parsed: unknown = JSON.parse(encodedData)
                    if (!isRecord(parsed))
                        throw new TypeError('blank data must be object')
                    raw = parsed
                } catch {
                    diagnostics.push(
                        diagnostic(
                            'invalid-blank-data',
                            'blank data must be valid JSON object',
                            [...blankPath, 'data'],
                        ),
                    )
                    hasData = false
                }
            }
            blanks.push(
                normalizeBlank(id, raw, hasData, blankPath, diagnostics),
            )
        }

        for (
            let index = frame.node.childNodes.length - 1;
            index >= 0;
            index -= 1
        ) {
            stack.push({
                node: frame.node.childNodes[index] as HtmlNode,
                depth: frame.depth + 1,
                path: [...frame.path, index],
            })
        }
    }

    return freezeDeep({ model: { blanks, relations: [] }, diagnostics })
}

export interface LegacyBlankDefinitionInput {
    readonly id: string
    readonly data?: string
}

export interface LegacyBlankDefinitionResult {
    readonly definition?: BlankDefinition
    readonly diagnostics: readonly CoreDiagnostic[]
}

export function parseLegacyBlankDefinition(
    input: LegacyBlankDefinitionInput,
): LegacyBlankDefinitionResult {
    const encoded =
        input.data === undefined
            ? ''
            : input.data.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    const result = parseStemModel({
        html: `<div class="inputFrameBoxElement" inputid="${input.id.replaceAll('"', '&quot;')}"${encoded === '' ? '' : ` data="${encoded}"`}>_________</div>`,
    })
    return Object.freeze({
        ...(result.model.blanks[0] === undefined
            ? {}
            : { definition: result.model.blanks[0] }),
        diagnostics: result.diagnostics,
    })
}
