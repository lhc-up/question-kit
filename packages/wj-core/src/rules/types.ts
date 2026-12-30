import type { OptionId, QuestionId } from '../schema/types.js'

export interface NormalizedVisibleRule {
    readonly id: QuestionId
    readonly visible: boolean
}

export interface NormalizedRelateRule {
    readonly id: QuestionId
    readonly disabled: readonly OptionId[]
}

export interface NormalizedOptionRules {
    readonly target?: QuestionId
    readonly visible: readonly NormalizedVisibleRule[]
    readonly relate: readonly NormalizedRelateRule[]
}
