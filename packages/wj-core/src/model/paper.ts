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
import { Clock } from '../runtime/clock.js'
import type {
    PaperEvent,
    PaperEventMap,
    PaperEventType,
    Unsubscribe,
} from '../runtime/events.js'
import type {
    PaperSnapshot,
    QuestionSnapshot,
    RestoreSnapshotResult,
} from '../runtime/snapshot.js'
import type {
    HiddenAnswerPolicy,
    OptionId,
    QuestionId,
} from '../schema/types.js'
import { freezeDeep } from '../shared/immutable.js'
import { cloneDeep } from '../shared/immutable.js'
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

type EventListener = (event: PaperEvent) => void

interface ObservableState {
    readonly pageOrder: readonly string[]
    readonly questionOrder: readonly string[]
    readonly questionsByPage: ReadonlyMap<string, string>
    readonly optionsByQuestion: ReadonlyMap<string, string>
    readonly pageByQuestion: ReadonlyMap<string, string>
    readonly answers: ReadonlyMap<string, string>
    readonly questionStates: ReadonlyMap<string, string>
    readonly progressByPage: ReadonlyMap<string, string>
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
    readonly #clock: Clock
    readonly #listeners = new Map<PaperEventType | '*', Set<EventListener>>()
    #disposed = false
    #notifying = false
    readonly #queuedCommands: (() => void)[] = []

    constructor(
        pageList: readonly Page[],
        diagnostics: readonly CoreDiagnostic[],
        hiddenAnswerPolicy: HiddenAnswerPolicy,
        initialTimestamp: number,
    ) {
        this.#pageList = Object.freeze([...pageList])
        this.#hiddenAnswerPolicy = hiddenAnswerPolicy
        this.#clock = new Clock(initialTimestamp)
        const questionsById = new Map<QuestionId, IndexedQuestion>()
        for (const page of this.#pageList) {
            for (const question of page.questionList) {
                questionsById.set(question.id, {
                    pageId: page.pageId,
                    question,
                })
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

    subscribe<K extends PaperEventType>(
        type: K,
        listener: (event: Readonly<PaperEventMap[K]>) => void,
    ): Unsubscribe
    subscribe(
        type: '*',
        listener: (event: Readonly<PaperEvent>) => void,
    ): Unsubscribe
    subscribe(
        type: PaperEventType | '*',
        listener: EventListener,
    ): Unsubscribe {
        const types: readonly (PaperEventType | '*')[] = [
            'answerChange',
            'questionStateChange',
            'progressChange',
            'structureChange',
            '*',
        ]
        if (!types.includes(type))
            throw new TypeError('unknown Paper event type')
        if (typeof listener !== 'function') {
            throw new TypeError('Paper event listener must be a function')
        }
        if (this.#disposed) return () => undefined
        let listeners = this.#listeners.get(type)
        if (listeners === undefined) {
            listeners = new Set()
            this.#listeners.set(type, listeners)
        }
        listeners.add(listener)
        let active = true
        return () => {
            if (!active) return
            active = false
            listeners?.delete(listener)
        }
    }

    createSnapshot(): PaperSnapshot {
        return cloneDeep({
            timestamp: this.#clock.now(),
            pageList: this.#pageList.map((page) => ({
                pageId: page.pageId,
                questionList: page.questionList.map((question) => {
                    const answer = question.getAnswer()
                    return {
                        id: question.id,
                        ...(answer === undefined ? {} : { answer }),
                        optionIdList: question.optionList.map(({ id }) => id),
                    }
                }),
            })),
        })
    }

    restoreSnapshot(snapshot: PaperSnapshot): RestoreSnapshotResult {
        if (!isRecord(snapshot) || !Array.isArray(snapshot.pageList)) {
            throw new TypeError('snapshot must contain a pageList array')
        }
        if (!Number.isFinite(snapshot.timestamp)) {
            throw new TypeError('snapshot timestamp must be finite')
        }
        if (this.#notifying) {
            const queuedSnapshot = cloneDeep(snapshot)
            this.#queuedCommands.push(() => {
                this.restoreSnapshot(queuedSnapshot)
            })
            return freezeDeep({ structureRestored: false, diagnostics: [] })
        }
        const before = this.captureObservableState()

        const diagnostics: CoreDiagnostic[] = []
        const snapshotPages = snapshot.pageList.filter(
            (page): page is PaperSnapshot['pageList'][number] =>
                isRecord(page) &&
                typeof page.pageId === 'string' &&
                Array.isArray(page.questionList),
        )
        const currentPagesById = new Map(
            this.#pageList.map((page) => [page.pageId, page]),
        )
        const snapshotPagesById = new Map(
            snapshotPages.map((page) => [page.pageId, page]),
        )
        const structureRestored =
            snapshotPages.length === this.#pageList.length &&
            snapshotPagesById.size === currentPagesById.size &&
            this.#pageList.every((page) => {
                const snapshotPage = snapshotPagesById.get(page.pageId)
                if (snapshotPage === undefined) return false
                return sameStringSet(
                    page.questionList.map(({ id }) => id),
                    snapshotPage.questionList
                        .filter(isQuestionSnapshot)
                        .map(({ id }) => id),
                )
            })

        if (structureRestored) {
            const nextPages = snapshotPages.map(
                ({ pageId }) => currentPagesById.get(pageId) as Page,
            )
            for (const snapshotPage of snapshotPages) {
                const page = currentPagesById.get(snapshotPage.pageId) as Page
                const byId = new Map(
                    page.questionList.map((question) => [
                        question.id,
                        question,
                    ]),
                )
                page.reorderQuestions(
                    snapshotPage.questionList
                        .filter(isQuestionSnapshot)
                        .map(
                            ({ id }) =>
                                byId.get(id) as Page['questionList'][number],
                        ),
                )
            }
            this.#pageList = Object.freeze(nextPages)
        } else {
            diagnostics.push(
                diagnostic(
                    'snapshot-structure-mismatch',
                    'snapshot page or question structure does not match',
                    ['pageList'],
                ),
            )
        }

        const snapshotQuestions = new Map<string, QuestionSnapshot>()
        for (const page of snapshotPages) {
            for (const question of page.questionList) {
                if (isQuestionSnapshot(question))
                    snapshotQuestions.set(question.id, question)
            }
        }
        for (const question of this.currentQuestions()) {
            const saved = snapshotQuestions.get(question.id)
            if (saved === undefined) continue
            if (saved.optionIdList !== undefined) {
                if (!Array.isArray(saved.optionIdList)) {
                    diagnostics.push(
                        diagnostic(
                            'invalid-snapshot-options',
                            'snapshot optionIdList must be an array',
                            ['questions', question.id, 'optionIdList'],
                            { questionId: question.id },
                        ),
                    )
                } else {
                    const currentIds = question.optionList.map(({ id }) => id)
                    const currentSet = new Set(currentIds)
                    const known: string[] = []
                    for (
                        let index = 0;
                        index < saved.optionIdList.length;
                        index += 1
                    ) {
                        const optionId = saved.optionIdList[index]
                        if (
                            typeof optionId !== 'string' ||
                            !currentSet.has(optionId)
                        ) {
                            diagnostics.push(
                                diagnostic(
                                    'unknown-snapshot-option',
                                    'snapshot option does not exist in the current question',
                                    [
                                        'questions',
                                        question.id,
                                        'optionIdList',
                                        index,
                                    ],
                                    { questionId: question.id },
                                ),
                            )
                            continue
                        }
                        if (!known.includes(optionId)) known.push(optionId)
                    }
                    question.reorderOptions([
                        ...known,
                        ...currentIds.filter((id) => !known.includes(id)),
                    ])
                }
            }
            if (saved.answer === undefined) question.clearAnswerLocally()
            else {
                const result = question.applyAnswer(saved.answer)
                const pageId = this.#questionsById.get(question.id)?.pageId
                for (const item of result.diagnostics) {
                    diagnostics.push(
                        freezeDeep({
                            ...item,
                            ...(pageId === undefined ? {} : { pageId }),
                            questionId: question.id,
                        }),
                    )
                }
            }
        }
        diagnostics.push(...this.recomputeRules())
        const result = freezeDeep({ structureRestored, diagnostics })
        this.emitChanges(before)
        return result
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
        if (this.#notifying) {
            this.#queuedCommands.push(() => {
                this.removeAllRules()
            })
            return freezeDeep({ changed: false })
        }
        if (!this.#hasRules) return freezeDeep({ changed: false })
        const before = this.captureObservableState()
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
        this.emitChanges(before)
        return freezeDeep({ changed: true })
    }

    shuffle(options: PaperShuffleOptions): StructureOperationResult {
        validateShuffleOptions(options)
        if (this.#notifying) {
            const queuedOptions: PaperShuffleOptions = {
                page: options.page,
                question: options.question,
                option: options.option,
                ...(options.random === undefined
                    ? {}
                    : { random: options.random }),
                ...(options.excludeQuestionIds === undefined
                    ? {}
                    : { excludeQuestionIds: [...options.excludeQuestionIds] }),
            }
            this.#queuedCommands.push(() => {
                this.shuffle(queuedOptions)
            })
            return freezeDeep({ changed: false })
        }
        const before = this.captureObservableState()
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
            optionIds.some(
                (id, index) => question.optionList[index]?.id !== id,
            ),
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
        this.emitChanges(before)
        return freezeDeep({ changed: true })
    }

    moveExamplesToFront(): StructureOperationResult {
        if (this.#notifying) {
            this.#queuedCommands.push(() => {
                this.moveExamplesToFront()
            })
            return freezeDeep({ changed: false })
        }
        const before = this.captureObservableState()
        const replacements = new Map<
            Page,
            readonly Page['questionList'][number][]
        >()
        for (const page of this.#pageList) {
            const examples = page.questionList.filter(
                ({ isExample }) => isExample,
            )
            const normal = page.questionList.filter(
                ({ isExample }) => !isExample,
            )
            const next = [...examples, ...normal]
            if (!sameOrder(page.questionList, next))
                replacements.set(page, next)
        }
        if (replacements.size === 0) return freezeDeep({ changed: false })
        for (const [page, questions] of replacements) {
            page.reorderQuestions(questions)
        }
        this.recomputeRules()
        this.emitChanges(before)
        return freezeDeep({ changed: true })
    }

    removeEmptyPages(): StructureOperationResult {
        if (this.#notifying) {
            this.#queuedCommands.push(() => {
                this.removeEmptyPages()
            })
            return freezeDeep({ changed: false })
        }
        const before = this.captureObservableState()
        const next = this.#pageList.filter(
            (page) => page.questionList.length > 0,
        )
        if (next.length === this.#pageList.length) {
            return freezeDeep({ changed: false })
        }
        this.#pageList = Object.freeze(next)
        this.recomputeRules()
        this.emitChanges(before)
        return freezeDeep({ changed: true })
    }

    setAnswers(answerMap: AnswerMap): AnswerCommandResult {
        if (this.#notifying) {
            const queuedAnswers = cloneDeep(answerMap)
            this.#queuedCommands.push(() => {
                this.setAnswers(queuedAnswers)
            })
            return freezeDeep({ diagnostics: [] })
        }
        const before = this.captureObservableState()
        for (const { question } of this.#questionsById.values()) {
            question.clearAnswerLocally()
        }

        const diagnostics: CoreDiagnostic[] = []
        if (!isRecord(answerMap)) {
            diagnostics.push(
                diagnostic(
                    'invalid-answer-map',
                    'answer map must be an object',
                    [],
                ),
            )
            diagnostics.push(...this.recomputeRules())
            const result = freezeDeep({ diagnostics })
            this.emitChanges(before)
            return result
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
        const result = freezeDeep({ diagnostics })
        this.emitChanges(before)
        return result
    }

    validate(): PaperValidationResult {
        const issues: QuestionValidationIssue[] = []
        for (const question of this.currentQuestions()) {
            const pageId = this.#questionsById.get(question.id)
                ?.pageId as string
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
        this.#disposed = true
        this.#listeners.clear()
        this.#queuedCommands.length = 0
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
            const answer = legal
                ? question.getLegalAnswer()
                : question.getAnswer()
            if (answer !== undefined) answers[question.id] = answer
        }
        return answers
    }

    private setQuestionAnswer(
        questionId: QuestionId,
        answer: QuestionAnswer | undefined,
    ): AnswerCommandResult {
        if (this.#notifying) {
            const queuedAnswer =
                answer === undefined ? undefined : cloneDeep(answer)
            this.#queuedCommands.push(() => {
                this.setQuestionAnswer(questionId, queuedAnswer)
            })
            return freezeDeep({ diagnostics: [] })
        }
        const before = this.captureObservableState()
        const indexed = this.#questionsById.get(questionId)
        if (indexed === undefined) {
            throw new Error('attached question is missing from its Paper')
        }
        const result = indexed.question.applyAnswer(answer)
        const diagnostics = [...result.diagnostics, ...this.recomputeRules()]
        const commandResult = freezeDeep({ diagnostics })
        this.emitChanges(before)
        return commandResult
    }

    private recomputeRules(): readonly CoreDiagnostic[] {
        const seen = new Set<string>()
        const maximumSteps = Math.max(16, this.#questionsById.size * 8)
        for (let step = 0; step < maximumSteps; step += 1) {
            const before = this.runtimeSignature()
            if (seen.has(before)) {
                this.recomputeAutoIndexes()
                return [
                    diagnostic(
                        'rule-cycle',
                        'rule evaluation did not converge',
                        ['runtime', 'rules'],
                    ),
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
            diagnostic(
                'rule-cycle',
                'rule evaluation exceeded its step limit',
                ['runtime', 'rules'],
            ),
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

    private captureObservableState(): ObservableState {
        const pageOrder = this.#pageList.map(({ pageId }) => pageId)
        const questionOrder: string[] = []
        const questionsByPage = new Map<string, string>()
        const optionsByQuestion = new Map<string, string>()
        const pageByQuestion = new Map<string, string>()
        const answers = new Map<string, string>()
        const questionStates = new Map<string, string>()
        const progressByPage = new Map<string, string>()
        for (const page of this.#pageList) {
            questionsByPage.set(
                page.pageId,
                JSON.stringify(page.questionList.map(({ id }) => id)),
            )
            progressByPage.set(page.pageId, JSON.stringify(page.getProgress()))
            for (const question of page.questionList) {
                questionOrder.push(question.id)
                pageByQuestion.set(question.id, page.pageId)
                optionsByQuestion.set(
                    question.id,
                    JSON.stringify(question.optionList.map(({ id }) => id)),
                )
                answers.set(question.id, JSON.stringify(question.getAnswer()))
                questionStates.set(
                    question.id,
                    JSON.stringify({
                        visible: question.visible,
                        disabled: question.optionList
                            .filter(({ disabled }) => disabled)
                            .map(({ id }) => id),
                        complete: question.isComplete(),
                        participating:
                            question.visible &&
                            question.answerable &&
                            !question.isExample &&
                            (question.required || question.isAnswered()),
                        autoIndex: question.autoIndex,
                    }),
                )
            }
        }
        return {
            pageOrder,
            questionOrder,
            questionsByPage,
            optionsByQuestion,
            pageByQuestion,
            answers,
            questionStates,
            progressByPage,
        }
    }

    private emitChanges(before: ObservableState): void {
        if (this.#disposed || this.#listeners.size === 0) return
        const after = this.captureObservableState()
        const stableQuestionIds = stableIds(
            after.questionOrder,
            before.questionOrder,
        )
        const stablePageIds = stableIds(after.pageOrder, before.pageOrder)
        const answerIds = stableQuestionIds.filter(
            (id) => before.answers.get(id) !== after.answers.get(id),
        )
        const questionStateIds = stableQuestionIds.filter(
            (id) =>
                before.questionStates.get(id) !== after.questionStates.get(id),
        )
        const progressPageIds = stablePageIds.filter(
            (id) =>
                before.progressByPage.get(id) !== after.progressByPage.get(id),
        )

        const pageOrderChanged =
            JSON.stringify(before.pageOrder) !== JSON.stringify(after.pageOrder)
        const structurePageIds = stablePageIds.filter(
            (id) =>
                pageOrderChanged ||
                before.questionsByPage.get(id) !==
                    after.questionsByPage.get(id),
        )
        const structureQuestionIds = stableQuestionIds.filter((id) => {
            const beforePage = before.pageByQuestion.get(id)
            const afterPage = after.pageByQuestion.get(id)
            return (
                pageOrderChanged ||
                beforePage !== afterPage ||
                before.questionsByPage.get(beforePage ?? '') !==
                    after.questionsByPage.get(afterPage ?? '') ||
                before.optionsByQuestion.get(id) !==
                    after.optionsByQuestion.get(id)
            )
        })
        for (const id of structureQuestionIds) {
            const pageId =
                after.pageByQuestion.get(id) ?? before.pageByQuestion.get(id)
            if (pageId !== undefined && !structurePageIds.includes(pageId)) {
                structurePageIds.push(pageId)
            }
        }

        const events: PaperEvent[] = []
        if (structurePageIds.length > 0 || structureQuestionIds.length > 0) {
            events.push(
                freezeDeep({
                    type: 'structureChange',
                    pageIds: structurePageIds,
                    questionIds: structureQuestionIds,
                }),
            )
        }
        if (answerIds.length > 0) {
            events.push(
                freezeDeep({ type: 'answerChange', questionIds: answerIds }),
            )
        }
        if (questionStateIds.length > 0) {
            events.push(
                freezeDeep({
                    type: 'questionStateChange',
                    questionIds: questionStateIds,
                }),
            )
        }
        if (progressPageIds.length > 0) {
            events.push(
                freezeDeep({
                    type: 'progressChange',
                    pageIds: progressPageIds,
                }),
            )
        }
        if (events.length === 0) return

        const snapshots = new Map<
            PaperEventType | '*',
            readonly EventListener[]
        >()
        for (const [type, listeners] of this.#listeners) {
            snapshots.set(type, [...listeners])
        }
        let firstError: unknown
        this.#notifying = true
        try {
            for (const event of events) {
                const listeners = [
                    ...(snapshots.get(event.type) ?? []),
                    ...(snapshots.get('*') ?? []),
                ]
                for (const listener of listeners) {
                    try {
                        listener(event)
                    } catch (error) {
                        firstError ??= error
                    }
                }
            }
        } finally {
            this.#notifying = false
        }
        while (this.#queuedCommands.length > 0 && !this.#disposed) {
            const command = this.#queuedCommands.shift() as () => void
            command()
        }
        if (firstError !== undefined) throw firstError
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
        ;[result[index], result[target]] = [
            result[target] as T,
            result[index] as T,
        ]
    }
    return result
}

function sameOrder<T>(left: readonly T[], right: readonly T[]): boolean {
    return (
        left.length === right.length &&
        left.every((item, index) => item === right[index])
    )
}

function isQuestionSnapshot(value: unknown): value is QuestionSnapshot {
    return isRecord(value) && typeof value.id === 'string'
}

function sameStringSet(
    left: readonly string[],
    right: readonly string[],
): boolean {
    return (
        left.length === right.length &&
        new Set(left).size === left.length &&
        new Set(right).size === right.length &&
        left.every((id) => right.includes(id))
    )
}

function stableIds(
    current: readonly string[],
    previous: readonly string[],
): string[] {
    return [...current, ...previous.filter((id) => !current.includes(id))]
}
