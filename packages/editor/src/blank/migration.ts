import { createBlankNode, type BlankNode } from './schema.js'
export interface LegacyBlankInput {
    readonly inputid: string
    readonly data?: string
    readonly width?: number
    readonly displayStyle?: string
}
export interface BlankCore {
    readonly parseLegacyBlankDefinition: (input: {
        id: string
        data?: string
    }) => {
        definition?: {
            id: string
            kind: string
            allowEmpty: boolean
            min?: number
            max?: number
            maxDecimalPlaces?: number
        }
        diagnostics: readonly unknown[]
    }
}
export function migrateLegacyBlank(
    input: LegacyBlankInput,
    core: BlankCore,
): { node: BlankNode; diagnostics: readonly unknown[] } {
    const parsed = core.parseLegacyBlankDefinition({
        id: input.inputid,
        ...(input.data === undefined ? {} : { data: input.data }),
    })
    const definition = parsed.definition
    if (!definition) throw new Error('Core did not produce a blank definition')
    return {
        node: createBlankNode({
            blankId: input.inputid,
            inputType: definition.kind,
            allowEmpty: definition.allowEmpty,
            ...(definition.min === undefined ? {} : { min: definition.min }),
            ...(definition.max === undefined ? {} : { max: definition.max }),
            ...(definition.maxDecimalPlaces === undefined
                ? {}
                : { maxDecimalPlaces: definition.maxDecimalPlaces }),
            ...(input.width === undefined ? {} : { width: input.width }),
            ...(input.displayStyle === undefined
                ? {}
                : { displayStyle: input.displayStyle }),
        }),
        diagnostics: parsed.diagnostics,
    }
}
