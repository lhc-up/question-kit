import type { BlankId } from '../../schema/types.js'
import { freezeDeep } from '../../shared/immutable.js'
import type { BlankDefinition } from '../types.js'

export type BlankValidationRule =
    | 'required-blank'
    | 'invalid-blank-value'
    | 'blank-max-length'
    | 'invalid-number'
    | 'invalid-integer'
    | 'invalid-decimal-places'
    | 'blank-minimum'
    | 'blank-maximum'
    | 'invalid-selection'

export interface BlankValidationIssue {
    readonly rule: BlankValidationRule
    readonly blankId: BlankId
    readonly path: readonly [BlankId]
}

export interface BlankValidationResult {
    readonly valid: boolean
    readonly issues: readonly BlankValidationIssue[]
}

function issue(
    rule: BlankValidationRule,
    blankId: BlankId,
): BlankValidationIssue {
    return { rule, blankId, path: [blankId] }
}

function toHalfWidth(value: string): string {
    let normalized = ''
    for (const character of value) {
        const code = character.charCodeAt(0)
        if (code === 12_288) normalized += ' '
        else if (code >= 65_281 && code <= 65_374) {
            normalized += String.fromCharCode(code - 65_248)
        } else normalized += character
    }
    return normalized
}

function decimalPlaces(value: string): number {
    const point = value.indexOf('.')
    return point < 0 ? 0 : value.length - point - 1
}

export function validateBlankValue(
    blank: BlankDefinition,
    value: unknown,
): BlankValidationResult {
    if (value === '' || value === null || value === undefined) {
        const issues = blank.allowEmpty
            ? []
            : [issue('required-blank', blank.id)]
        return freezeDeep({ valid: issues.length === 0, issues })
    }
    if (typeof value !== 'string') {
        const issues = [issue('invalid-blank-value', blank.id)]
        return freezeDeep({ valid: false, issues })
    }

    const normalized = toHalfWidth(value)
    const issues: BlankValidationIssue[] = []
    if (blank.kind === 'text') {
        if (
            blank.maxLength !== undefined &&
            normalized.length > blank.maxLength
        ) {
            issues.push(issue('blank-max-length', blank.id))
        }
    } else if (blank.kind === 'select') {
        if (!blank.options.includes(normalized)) {
            issues.push(issue('invalid-selection', blank.id))
        }
    } else if (blank.kind !== 'match') {
        const numberPattern = /^(?:-|\+)?\d+(?:\.\d+)?$/u
        const integerPattern = /^-?\d+$/u
        if (blank.kind === 'integer' && !integerPattern.test(normalized)) {
            issues.push(issue('invalid-integer', blank.id))
        } else if (!numberPattern.test(normalized)) {
            issues.push(issue('invalid-number', blank.id))
        } else {
            const number = Number(normalized)
            if (blank.min !== undefined && number < blank.min) {
                issues.push(issue('blank-minimum', blank.id))
            }
            if (blank.max !== undefined && number > blank.max) {
                issues.push(issue('blank-maximum', blank.id))
            }
            if (blank.kind === 'number') {
                const maximum = blank.maxDecimalPlaces ?? 6
                if (decimalPlaces(normalized) > maximum) {
                    issues.push(issue('invalid-decimal-places', blank.id))
                }
            }
            if (blank.kind === 'decimal') {
                const places = decimalPlaces(normalized)
                if (
                    places > 6 ||
                    (blank.minDecimalPlaces !== undefined &&
                        places < blank.minDecimalPlaces) ||
                    (blank.maxDecimalPlaces !== undefined &&
                        places > blank.maxDecimalPlaces)
                ) {
                    issues.push(issue('invalid-decimal-places', blank.id))
                }
            }
        }
    }

    return freezeDeep({ valid: issues.length === 0, issues })
}
