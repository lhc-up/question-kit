import type { CoreDiagnostic } from '../../diagnostics/types.js'
import { diagnostic } from '../../diagnostics/types.js'
import { freezeDeep } from '../../shared/immutable.js'
import type { BlankRelationInput } from '../types.js'

export interface NormalizeLegacyBlankRelationsResult {
    readonly inputs: readonly BlankRelationInput[]
    readonly diagnostics: readonly CoreDiagnostic[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function normalizeLegacyBlankRelations(
    input: Record<string, unknown>,
    path: readonly (string | number)[],
): NormalizeLegacyBlankRelationsResult {
    if (input.isStrided !== true) {
        return freezeDeep({ inputs: [], diagnostics: [] })
    }
    if (!Array.isArray(input.strideList)) {
        return freezeDeep({
            inputs: [],
            diagnostics: [
                diagnostic(
                    'invalid-blank-relations',
                    'strideList must be an array when isStrided is true',
                    [...path, 'strideList'],
                ),
            ],
        })
    }

    const inputs: BlankRelationInput[] = []
    const diagnostics: CoreDiagnostic[] = []
    for (let index = 0; index < input.strideList.length; index += 1) {
        const relation = input.strideList[index]
        if (!isRecord(relation)) {
            diagnostics.push(
                diagnostic(
                    'invalid-blank-relation',
                    'strideList item must be an object',
                    [...path, 'strideList', index],
                ),
            )
            continue
        }
        inputs.push({
            expression:
                typeof relation.value === 'string' ? relation.value : '',
            message:
                typeof relation.errorMessage === 'string'
                    ? relation.errorMessage
                    : '',
        })
    }

    return freezeDeep({ inputs, diagnostics })
}
