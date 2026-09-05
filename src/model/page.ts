import type { PageId } from '../schema/types.js'
import type { SingleChoiceQuestion } from '../questions/single-choice/model.js'

export class Page {
  readonly pageId: PageId
  readonly questionList: readonly SingleChoiceQuestion[]

  constructor(pageId: PageId, questionList: readonly SingleChoiceQuestion[]) {
    this.pageId = pageId
    this.questionList = Object.freeze([...questionList])
    Object.freeze(this)
  }
}
