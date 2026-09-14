import type { PageId, QuestionId } from '../schema/types.js'

export interface AnswerChangeEvent {
    readonly type: 'answerChange'
    readonly questionIds: readonly QuestionId[]
}

export interface QuestionStateChangeEvent {
    readonly type: 'questionStateChange'
    readonly questionIds: readonly QuestionId[]
}

export interface ProgressChangeEvent {
    readonly type: 'progressChange'
    readonly pageIds: readonly PageId[]
}

export interface StructureChangeEvent {
    readonly type: 'structureChange'
    readonly pageIds: readonly PageId[]
    readonly questionIds: readonly QuestionId[]
}

export interface PaperEventMap {
    readonly answerChange: AnswerChangeEvent
    readonly questionStateChange: QuestionStateChangeEvent
    readonly progressChange: ProgressChangeEvent
    readonly structureChange: StructureChangeEvent
}

export type PaperEventType = keyof PaperEventMap
export type PaperEvent = PaperEventMap[PaperEventType]
export type Unsubscribe = () => void
