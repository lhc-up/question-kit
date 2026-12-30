import type { PageId } from '../schema/types.js'
import type { SingleChoiceQuestion } from '../questions/single-choice/model.js'
import {
    calculateProgress,
    type ProgressSnapshot,
} from '../runtime/progress.js'

export class Page {
    readonly pageId: PageId
    #questionList: readonly SingleChoiceQuestion[]

    constructor(pageId: PageId, questionList: readonly SingleChoiceQuestion[]) {
        this.pageId = pageId
        this.#questionList = Object.freeze([...questionList])
        Object.freeze(this)
    }

    get questionList(): readonly SingleChoiceQuestion[] {
        return Object.freeze([...this.#questionList])
    }

    /** @internal */
    reorderQuestions(questions: readonly SingleChoiceQuestion[]): void {
        this.#questionList = Object.freeze([...questions])
    }

    getProgress(): ProgressSnapshot {
        return calculateProgress(this.questionList)
    }
}
