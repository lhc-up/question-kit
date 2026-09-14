import type { QuestionAnswer } from '../questions/single-choice/model.js'
import type { OptionId, PageId, QuestionId } from '../schema/types.js'
import type { CoreDiagnostic } from '../diagnostics/types.js'

export interface QuestionSnapshot {
    readonly id: QuestionId
    readonly answer?: QuestionAnswer
    readonly optionIdList?: readonly OptionId[]
    readonly questionList?: readonly QuestionSnapshot[]
}

export interface PageSnapshot {
    readonly pageId: PageId
    readonly questionList: readonly QuestionSnapshot[]
}

export interface PaperSnapshot {
    readonly timestamp: number
    readonly pageList: readonly PageSnapshot[]
}

export interface RestoreSnapshotResult {
    readonly structureRestored: boolean
    readonly diagnostics: readonly CoreDiagnostic[]
}
