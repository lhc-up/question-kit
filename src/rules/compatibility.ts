import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import { freezeDeep } from '../shared/immutable.js'
import type {
    NormalizedOptionRules,
    NormalizedRelateRule,
    NormalizedVisibleRule,
} from './types.js'

export interface NormalizeOptionRulesResult {
    readonly rules?: NormalizedOptionRules
    readonly diagnostics: readonly CoreDiagnostic[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function nonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.length > 0
}

export function normalizeOptionRules(
    value: unknown,
    path: readonly (string | number)[],
): NormalizeOptionRulesResult {
    if (value === undefined) return freezeDeep({ diagnostics: [] })
    if (!isRecord(value)) {
        return freezeDeep({
            diagnostics: [
                diagnostic(
                    'invalid-option-rules',
                    'rules must be an object',
                    path,
                ),
            ],
        })
    }

    const diagnostics: CoreDiagnostic[] = []
    const visible: NormalizedVisibleRule[] = []
    const coveredTargets = new Set<string>()
    if (Array.isArray(value.visiable)) {
        for (let index = 0; index < value.visiable.length; index += 1) {
            const item = value.visiable[index]
            if (
                !isRecord(item) ||
                !nonEmptyString(item.id) ||
                typeof item.visiable !== 'boolean'
            ) {
                diagnostics.push(
                    diagnostic(
                        'invalid-visible-rule',
                        'visiable rule must contain an id and boolean visiable',
                        [...path, 'visiable', index],
                    ),
                )
                continue
            }
            if (coveredTargets.has(item.id)) continue
            coveredTargets.add(item.id)
            visible.push({ id: item.id, visible: item.visiable })
        }
    } else if (value.visiable !== undefined) {
        diagnostics.push(
            diagnostic('invalid-visible-rules', 'visiable must be an array', [
                ...path,
                'visiable',
            ]),
        )
    }

    if (Array.isArray(value.show)) {
        for (let index = 0; index < value.show.length; index += 1) {
            const id = value.show[index]
            if (!nonEmptyString(id)) {
                diagnostics.push(
                    diagnostic(
                        'invalid-show-rule',
                        'show rule must contain a question id',
                        [...path, 'show', index],
                    ),
                )
                continue
            }
            if (coveredTargets.has(id)) continue
            coveredTargets.add(id)
            visible.push({ id, visible: true })
        }
    } else if (value.show !== undefined) {
        diagnostics.push(
            diagnostic('invalid-show-rules', 'show must be an array', [
                ...path,
                'show',
            ]),
        )
    }

    const relate: NormalizedRelateRule[] = []
    if (Array.isArray(value.relate)) {
        for (let index = 0; index < value.relate.length; index += 1) {
            const item = value.relate[index]
            if (!isRecord(item) || !nonEmptyString(item.id)) {
                diagnostics.push(
                    diagnostic(
                        'invalid-relate-rule',
                        'relate rule must contain a question id',
                        [...path, 'relate', index],
                    ),
                )
                continue
            }
            if (!Array.isArray(item.disabled)) {
                diagnostics.push(
                    diagnostic(
                        'invalid-relate-rule',
                        'relate disabled must be an array',
                        [...path, 'relate', index, 'disabled'],
                    ),
                )
                continue
            }
            const disabled = item.disabled.filter(nonEmptyString)
            relate.push({ id: item.id, disabled })
        }
    } else if (value.relate !== undefined) {
        diagnostics.push(
            diagnostic('invalid-relate-rules', 'relate must be an array', [
                ...path,
                'relate',
            ]),
        )
    }

    const target = nonEmptyString(value.target) ? value.target : undefined
    if (
        value.target !== undefined &&
        value.target !== '' &&
        target === undefined
    ) {
        diagnostics.push(
            diagnostic('invalid-target-rule', 'target must be a question id', [
                ...path,
                'target',
            ]),
        )
    }

    const hasRules =
        target !== undefined || visible.length > 0 || relate.length > 0
    return freezeDeep({
        ...(hasRules
            ? {
                  rules: {
                      ...(target === undefined ? {} : { target }),
                      visible,
                      relate,
                  },
              }
            : {}),
        diagnostics,
    })
}
