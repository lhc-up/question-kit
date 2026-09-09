import { createBlankNode, type BlankNode } from './schema.js'
export interface LegacyBlankInput {
  readonly inputid: string
  readonly data?: string
  readonly width?: number
  readonly displayStyle?: string
}
export interface BlankCore {
  readonly parseStemModel: (value: { html: string }) => {
    model: {
      blanks: readonly {
        id: string
        type: string
        allowEmpty: boolean
        min?: number
        max?: number
        maxDecimalPlaces?: number
      }[]
    }
    diagnostics: readonly unknown[]
  }
}
export function migrateLegacyBlank(
  input: LegacyBlankInput,
  core: BlankCore,
): { node: BlankNode; diagnostics: readonly unknown[] } {
  const parsed = core.parseStemModel({
    html: `<div class="inputFrameBoxElement" inputid="${input.inputid}" data='${input.data ?? '{}'}'>_________</div>`,
  })
  const definition = parsed.model.blanks[0]
  if (!definition) throw new Error('Core did not produce a blank definition')
  return {
    node: createBlankNode({
      blankId: input.inputid,
      inputType: definition.type,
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
