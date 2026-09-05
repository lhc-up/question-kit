import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import type {
  AnswerCommandResult,
  QuestionAnswer,
  QuestionValidationIssue,
} from '../questions/single-choice/model.js'
import { createRuleEngine, type RuleEngine } from '../rules/engine.js'
import type {
  HiddenAnswerPolicy,
  OptionId,
  QuestionId,
} from '../schema/types.js'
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
  readonly #ruleEngine: RuleEngine
  readonly #hiddenAnswerPolicy: HiddenAnswerPolicy

  constructor(
    pageList: readonly Page[],
    diagnostics: readonly CoreDiagnostic[],
    hiddenAnswerPolicy: HiddenAnswerPolicy,
  ) {
    this.pageList = Object.freeze([...pageList])
    this.#hiddenAnswerPolicy = hiddenAnswerPolicy
    const questionsById = new Map<QuestionId, IndexedQuestion>()
    for (const page of this.pageList) {
      for (const question of page.questionList) {
        questionsById.set(question.id, { pageId: page.pageId, question })
      }
    }
    this.#questionsById = questionsById
    const questions = [...questionsById.values()].map(({ question }) => ({
      id: question.id,
      optionIds: question.optionList.map(({ id }) => id),
    }))
    const sources = [...questionsById.values()].flatMap(({ question }) =>
      question.optionList.flatMap((option) =>
        option.rules === undefined
          ? []
          : [
              {
                sourceQuestionId: question.id,
                sourceOptionId: option.id,
                optionLogic: 'or' as const,
                rules: option.rules,
              },
            ],
      ),
    )
    this.#ruleEngine = createRuleEngine({ questions, sources })
    this.normalizationDiagnostics = Object.freeze([
      ...diagnostics,
      ...this.#ruleEngine.diagnostics,
    ])
    for (const { question } of this.#questionsById.values()) {
      question.attachRuntime((answer) =>
        this.setQuestionAnswer(question.id, answer),
      )
    }
    this.recomputeRules()
  }

  getAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, false)
  }

  getLegalAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, true)
  }

  setAnswers(answerMap: AnswerMap): AnswerCommandResult {
    for (const { question } of this.#questionsById.values()) {
      question.clearAnswerLocally()
    }

    const diagnostics: CoreDiagnostic[] = []
    if (!isRecord(answerMap)) {
      diagnostics.push(
        diagnostic('invalid-answer-map', 'answer map must be an object', []),
      )
      diagnostics.push(...this.recomputeRules())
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
      const result = indexed.question.applyAnswer(answerMap[questionId])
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
    diagnostics.push(...this.recomputeRules())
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

  private setQuestionAnswer(
    questionId: QuestionId,
    answer: QuestionAnswer | undefined,
  ): AnswerCommandResult {
    const indexed = this.#questionsById.get(questionId)
    if (indexed === undefined) {
      throw new Error('attached question is missing from its Paper')
    }
    const result = indexed.question.applyAnswer(answer)
    const diagnostics = [...result.diagnostics, ...this.recomputeRules()]
    return freezeDeep({ diagnostics })
  }

  private recomputeRules(): readonly CoreDiagnostic[] {
    const seen = new Set<string>()
    const maximumSteps = Math.max(16, this.#questionsById.size * 8)
    for (let step = 0; step < maximumSteps; step += 1) {
      const before = this.runtimeSignature()
      if (seen.has(before)) {
        return [
          diagnostic('rule-cycle', 'rule evaluation did not converge', [
            'runtime',
            'rules',
          ]),
        ]
      }
      seen.add(before)

      const visibleQuestionIds = [...this.#questionsById.values()]
        .filter(({ question }) => question.visible)
        .map(({ question }) => question.id)
      const selectedOptionIds = [...this.#questionsById.values()].flatMap(
        ({ question }) => {
          const selected = question.selectedOptionId()
          return selected === undefined ? [] : [selected]
        },
      )
      const evaluation = this.#ruleEngine.evaluate({
        selectedOptionIds,
        activeSourceQuestionIds: visibleQuestionIds,
      })
      const visible = new Set(evaluation.visibleQuestionIds)
      const disabled = new Set<OptionId>(evaluation.disabledOptionIds)
      for (const { question } of this.#questionsById.values()) {
        question.applyRuleState(
          visible.has(question.id),
          disabled,
          this.#hiddenAnswerPolicy === 'clear',
        )
      }
      if (this.runtimeSignature() === before) return []
    }
    return [
      diagnostic('rule-cycle', 'rule evaluation exceeded its step limit', [
        'runtime',
        'rules',
      ]),
    ]
  }

  private runtimeSignature(): string {
    return JSON.stringify(
      [...this.#questionsById.values()].map(({ question }) => ({
        id: question.id,
        visible: question.visible,
        answer: question.getAnswer(),
        disabled: question.optionList
          .filter(({ disabled }) => disabled)
          .map(({ id }) => id),
      })),
    )
  }
}
