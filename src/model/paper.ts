import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import type {
  AnswerCommandResult,
  QuestionAnswer,
  QuestionValidationIssue,
} from '../questions/single-choice/model.js'
import { createRuleEngine, type RuleEngine } from '../rules/engine.js'
import {
  calculateProgress,
  type ProgressSnapshot,
} from '../runtime/progress.js'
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

export type RandomSource = () => number

export interface PaperShuffleOptions {
  readonly page: boolean
  readonly question: boolean
  readonly option: boolean
  readonly random?: RandomSource
  readonly excludeQuestionIds?: readonly QuestionId[]
}

export interface StructureOperationResult {
  readonly changed: boolean
}

interface IndexedQuestion {
  readonly pageId: string
  readonly question: Page['questionList'][number]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export class Paper {
  readonly normalizationDiagnostics: readonly CoreDiagnostic[]
  #pageList: readonly Page[]
  readonly #questionsById: ReadonlyMap<QuestionId, IndexedQuestion>
  #ruleEngine: RuleEngine
  readonly #hiddenAnswerPolicy: HiddenAnswerPolicy
  #hasRules: boolean

  constructor(
    pageList: readonly Page[],
    diagnostics: readonly CoreDiagnostic[],
    hiddenAnswerPolicy: HiddenAnswerPolicy,
  ) {
    this.#pageList = Object.freeze([...pageList])
    this.#hiddenAnswerPolicy = hiddenAnswerPolicy
    const questionsById = new Map<QuestionId, IndexedQuestion>()
    for (const page of this.#pageList) {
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
    this.#hasRules = sources.length > 0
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

  get pageList(): readonly Page[] {
    return Object.freeze([...this.#pageList])
  }

  getAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, false)
  }

  getLegalAnswers(options: GetAnswersOptions = {}): AnswerMap {
    return this.collectAnswers(options, true)
  }

  getProgress(): ProgressSnapshot {
    return calculateProgress(this.currentQuestions())
  }

  hasRules(): boolean {
    return this.#hasRules
  }

  removeAllRules(): StructureOperationResult {
    if (!this.#hasRules) return freezeDeep({ changed: false })
    for (const question of this.currentQuestions()) question.removeRules()
    this.#hasRules = false
    this.#ruleEngine = createRuleEngine({
      questions: this.currentQuestions().map((question) => ({
        id: question.id,
        optionIds: question.optionList.map(({ id }) => id),
      })),
      sources: [],
    })
    this.recomputeRules()
    return freezeDeep({ changed: true })
  }

  shuffle(options: PaperShuffleOptions): StructureOperationResult {
    validateShuffleOptions(options)
    const random = options.random ?? Math.random
    const excluded = new Set(options.excludeQuestionIds ?? [])
    const nextPages = options.page
      ? shuffledCopy(this.#pageList, random)
      : [...this.#pageList]
    const nextQuestions = new Map<
      Page,
      readonly Page['questionList'][number][]
    >()
    const nextOptions = new Map<
      Page['questionList'][number],
      readonly OptionId[]
    >()

    for (const page of nextPages) {
      const questions = options.question
        ? shuffledCopy(page.questionList, random)
        : [...page.questionList]
      nextQuestions.set(page, questions)
      if (!options.option) continue
      for (const question of questions) {
        if (excluded.has(question.id)) continue
        nextOptions.set(
          question,
          shuffledCopy(
            question.optionList.map(({ id }) => id),
            random,
          ),
        )
      }
    }

    const pageChanged = !sameOrder(this.#pageList, nextPages)
    const questionChanged = [...nextQuestions].some(
      ([page, questions]) => !sameOrder(page.questionList, questions),
    )
    const optionChanged = [...nextOptions].some(([question, optionIds]) =>
      optionIds.some((id, index) => question.optionList[index]?.id !== id),
    )
    if (!pageChanged && !questionChanged && !optionChanged) {
      return freezeDeep({ changed: false })
    }

    for (const [question, optionIds] of nextOptions) {
      question.reorderOptions(optionIds)
    }
    for (const [page, questions] of nextQuestions) {
      page.reorderQuestions(questions)
    }
    this.#pageList = Object.freeze(nextPages)
    this.recomputeRules()
    return freezeDeep({ changed: true })
  }

  moveExamplesToFront(): StructureOperationResult {
    const replacements = new Map<
      Page,
      readonly Page['questionList'][number][]
    >()
    for (const page of this.#pageList) {
      const examples = page.questionList.filter(({ isExample }) => isExample)
      const normal = page.questionList.filter(({ isExample }) => !isExample)
      const next = [...examples, ...normal]
      if (!sameOrder(page.questionList, next)) replacements.set(page, next)
    }
    if (replacements.size === 0) return freezeDeep({ changed: false })
    for (const [page, questions] of replacements) {
      page.reorderQuestions(questions)
    }
    this.recomputeRules()
    return freezeDeep({ changed: true })
  }

  removeEmptyPages(): StructureOperationResult {
    const next = this.#pageList.filter((page) => page.questionList.length > 0)
    if (next.length === this.#pageList.length) {
      return freezeDeep({ changed: false })
    }
    this.#pageList = Object.freeze(next)
    this.recomputeRules()
    return freezeDeep({ changed: true })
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
    for (const question of this.currentQuestions()) {
      const pageId = this.#questionsById.get(question.id)?.pageId as string
      if (
        !question.visible ||
        !question.answerable ||
        question.isExample ||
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
    for (const question of this.currentQuestions()) {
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
        this.recomputeAutoIndexes()
        return [
          diagnostic('rule-cycle', 'rule evaluation did not converge', [
            'runtime',
            'rules',
          ]),
        ]
      }
      seen.add(before)

      const questions = this.currentQuestions()
      const visibleQuestionIds = questions
        .filter((question) => question.visible)
        .map((question) => question.id)
      const selectedOptionIds = questions.flatMap((question) => {
        const selected = question.selectedOptionId()
        return selected === undefined ? [] : [selected]
      })
      const evaluation = this.#ruleEngine.evaluate({
        selectedOptionIds,
        activeSourceQuestionIds: visibleQuestionIds,
        questionOrderIds: questions.map(({ id }) => id),
      })
      const visible = new Set(evaluation.visibleQuestionIds)
      const disabled = new Set<OptionId>(evaluation.disabledOptionIds)
      for (const question of questions) {
        question.applyRuleState(
          visible.has(question.id),
          disabled,
          this.#hiddenAnswerPolicy === 'clear',
        )
      }
      if (this.runtimeSignature() === before) {
        this.recomputeAutoIndexes()
        return []
      }
    }
    this.recomputeAutoIndexes()
    return [
      diagnostic('rule-cycle', 'rule evaluation exceeded its step limit', [
        'runtime',
        'rules',
      ]),
    ]
  }

  private runtimeSignature(): string {
    return JSON.stringify(
      this.currentQuestions().map((question) => ({
        id: question.id,
        visible: question.visible,
        answer: question.getAnswer(),
        disabled: question.optionList
          .filter(({ disabled }) => disabled)
          .map(({ id }) => id),
      })),
    )
  }

  private recomputeAutoIndexes(): void {
    let index = 0
    for (const question of this.currentQuestions()) {
      const numbered =
        question.visible && question.answerable && !question.isExample
      if (numbered) index += 1
      question.setAutoIndex(numbered ? String(index) : undefined)
    }
  }

  private currentQuestions(): Page['questionList'][number][] {
    return this.#pageList.flatMap((page) => [...page.questionList])
  }
}

function validateShuffleOptions(options: PaperShuffleOptions): void {
  if (!isRecord(options))
    throw new TypeError('shuffle options must be an object')
  for (const key of ['page', 'question', 'option'] as const) {
    if (typeof options[key] !== 'boolean') {
      throw new TypeError(`shuffle ${key} must be boolean`)
    }
  }
  if (options.random !== undefined && typeof options.random !== 'function') {
    throw new TypeError('shuffle random must be a function')
  }
  if (
    options.excludeQuestionIds !== undefined &&
    (!Array.isArray(options.excludeQuestionIds) ||
      options.excludeQuestionIds.some((id) => typeof id !== 'string'))
  ) {
    throw new TypeError('excludeQuestionIds must be an array of strings')
  }
}

function shuffledCopy<T>(input: readonly T[], random: RandomSource): T[] {
  const result = [...input]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const value = random()
    if (!Number.isFinite(value) || value < 0 || value >= 1) {
      throw new RangeError('random source must return a number in [0, 1)')
    }
    const target = Math.floor(value * (index + 1))
    ;[result[index], result[target]] = [result[target] as T, result[index] as T]
  }
  return result
}

function sameOrder<T>(left: readonly T[], right: readonly T[]): boolean {
  return (
    left.length === right.length &&
    left.every((item, index) => item === right[index])
  )
}
