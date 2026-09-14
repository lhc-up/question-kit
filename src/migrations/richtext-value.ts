import { migrateLegacyHtml, type LegacyRichTextLike } from './legacy-html.js'
import type { RichTextValue } from '../value/types.js'

export function migrateLegacyRichTextValue(input: LegacyRichTextLike) {
    return migrateLegacyHtml(input)
}

export interface LegacyRichTextChannels {
    readonly title?: LegacyRichTextLike
    readonly tips?: LegacyRichTextLike
    readonly optionList?: readonly LegacyRichTextLike[]
    readonly otherOptionData?: LegacyRichTextLike
}

export interface MigratedRichTextChannels {
    readonly title?: RichTextValue
    readonly tips?: RichTextValue
    readonly optionList?: readonly RichTextValue[]
    readonly otherOptionData?: RichTextValue
}

export function migrateLegacyChannels(
    input: LegacyRichTextChannels,
): MigratedRichTextChannels {
    return {
        ...(input.title === undefined
            ? {}
            : { title: migrateLegacyHtml(input.title).value }),
        ...(input.tips === undefined
            ? {}
            : { tips: migrateLegacyHtml(input.tips).value }),
        ...(input.optionList === undefined
            ? {}
            : {
                  optionList: input.optionList.map(
                      (item) => migrateLegacyHtml(item).value,
                  ),
              }),
        ...(input.otherOptionData === undefined
            ? {}
            : {
                  otherOptionData: migrateLegacyHtml(input.otherOptionData)
                      .value,
              }),
    }
}
