import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import type {
  AnswerCommandResult,
  QuestionAnswer,
  QuestionValidationIssue,
} from '../questions/single-choice/model.js'
import type { QuestionId } from '../schema/types.js'
import { freezeDeep } from '../shared/immutable.js'
import type { Page } from './page.js'

export type AnswerMap = Record<QuestionId, QuestionAnswer>

export interface GetAnswersOptions {
  readonly includeHidden?: boolean
}

export interface PaperValidationResult {
  readonly valid: boolean
  readonly issues: readonly QuestionValidationIssue[]
}

interface IndexedQuestion {
  readonly pageId: string
  readonly question: Page['questionList'][number]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class Paper {
  readonly pageList: readonly Page[]
  readonly normalizationDiagnostics: readonly CoreDiagnostic[]
  readonly #questionsById: ReadonlyMap<QuestionId, IndexedQuestion>

  constructor(
    pageList: readonly Page[],
    diagnostics: readonly CoreDiagnostic[],
  ) {
    this.pageList = Object.freeze([...pageList])
    this.normalizationDiagnostics = Object.freeze([...diagnostics])
    const questionsById = new Map<QuestionId, IndexedQuestion>()
    for (const page of this.pageList) {
      for (const question of page.questionList) {
        questionsById.set(question.id, { pageId: page.pageId, question })
      }
    }
    this.#questionsById = questionsById
  }

  getAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, false)
  }

  getLegalAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, true)
  }

  setAnswers(answerMap: AnswerMap): AnswerCommandResult {
    for (const { question } of this.#questionsById.values()) {
      question.clearAnswer()
    }

    const diagnostics: CoreDiagnostic[] = []
    if (!isRecord(answerMap)) {
      diagnostics.push(
        diagnostic('invalid-answer-map', 'answer map must be an object', []),
      )
      return freezeDeep({ diagnostics })
    }

    for (const questionId of Object.keys(answerMap)) {
      const indexed = this.#questionsById.get(questionId)
      if (indexed === undefined) {
        diagnostics.push(
          diagnostic(
            'unknown-question',
            'answer references an unknown question',
            [questionId],
            { questionId },
          ),
        )
        continue
      }
      const result = indexed.question.setAnswer(answerMap[questionId])
      for (const item of result.diagnostics) {
        diagnostics.push(
          freezeDeep({
            ...item,
            pageId: indexed.pageId,
            questionId: indexed.question.id,
          }),
        )
      }
    }
    return freezeDeep({ diagnostics })
  }

  validate(): PaperValidationResult {
    const issues: QuestionValidationIssue[] = []
    for (const { pageId, question } of this.#questionsById.values()) {
      if (
        !question.visible ||
        !question.answerable ||
        (!question.required && !question.isAnswered())
      ) {
        continue
      }
      for (const issue of question.validate().issues) {
        issues.push(freezeDeep({ ...issue, pageId }))
      }
    }
    return freezeDeep({ valid: issues.length === 0, issues })
  }

  dispose(): void {
    // Runtime-owned resources are added by their feature slices.
  }

  private collectAnswers(
    options: GetAnswersOptions,
    legal: boolean,
  ): AnswerMap {
    if (!isRecord(options)) {
      throw new TypeError('get answers options must be an object')
    }
    if (
      options.includeHidden !== undefined &&
      typeof options.includeHidden !== 'boolean'
    ) {
      throw new TypeError('includeHidden must be boolean')
    }

    const answers: AnswerMap = {}
    for (const { question } of this.#questionsById.values()) {
      if (!options.includeHidden && !question.visible) continue
      const answer = legal ? question.getLegalAnswer() : question.getAnswer()
      if (answer !== undefined) answers[question.id] = answer
    }
    return answers
  }
}
