import type { CoreDiagnostic } from '../../diagnostics/types.js'
import {
    cloneDeep,
    freezeDeep,
    immutableClone,
} from '../../shared/immutable.js'
import { parseStemModel } from '../../stem/html/parse-stem-model.js'
import {
    validateBlankValue,
    type BlankValidationRule,
} from '../../stem/blank/validate.js'
import { normalizeLegacyBlankRelations } from '../../stem/relation/compatibility.js'
import {
    compileBlankRelations,
    evaluateBlankRelations,
} from '../../stem/relation/relations.js'
import type { StemModel } from '../../stem/types.js'
import type {
    OptionId,
    PageId,
    QuestionId,
    QuestionType,
} from '../../schema/types.js'
import { normalizeOptionRules } from '../../rules/compatibility.js'
import type { NormalizedOptionRules } from '../../rules/types.js'

export interface ChoiceOptionData {
    readonly id: OptionId
    readonly raw: Readonly<Record<string, unknown>>
    readonly isOther: boolean
    readonly stemModel: StemModel
    readonly rules?: NormalizedOptionRules
    readonly disabled?: boolean
}

export interface SingleChoiceQuestionData {
    readonly id: QuestionId
    readonly type: QuestionType
    readonly required: boolean
    readonly index?: string
    readonly isExample: boolean
    readonly raw: Readonly<Record<string, unknown>>
    readonly stemModel: StemModel
    readonly optionList: readonly ChoiceOptionData[]
    readonly answerable: boolean
}

export type AnswerValue = string | string[] | number | boolean | null
export type QuestionAnswer = Record<string, AnswerValue>

export interface AnswerCommandResult {
    readonly diagnostics: readonly CoreDiagnostic[]
}

export interface QuestionValidationIssue {
    readonly rule: string
    readonly questionId: QuestionId
    readonly pageId?: PageId
    readonly paths: readonly [
        readonly (string | number)[],
        ...(readonly (string | number)[])[],
    ]
    readonly message: string
}

export interface QuestionValidationResult {
    readonly valid: boolean
    readonly issues: readonly QuestionValidationIssue[]
}

const validationMessages: Record<BlankValidationRule, string> = {
    'required-blank': 'This field is required',
    'invalid-blank-value': 'Invalid value',
    'blank-max-length': 'Value is too long',
    'invalid-number': 'Enter a number',
    'invalid-integer': 'Enter an integer',
    'invalid-decimal-places': 'Invalid decimal places',
    'blank-minimum': 'Value is below the minimum',
    'blank-maximum': 'Value is above the maximum',
    'invalid-selection': 'Select a valid option',
}

export class SingleChoiceQuestion {
    readonly id: QuestionId
    readonly type: QuestionType
    readonly required: boolean
    readonly index?: string
    readonly isExample: boolean
    readonly raw: Readonly<Record<string, unknown>>
    readonly stemModel: StemModel
    readonly answerable: boolean
    readonly #optionIds: ReadonlySet<OptionId>
    #optionList: readonly ChoiceOptionData[]
    #otherOption: ChoiceOptionData | undefined
    #answer: QuestionAnswer | undefined
    #visible = true
    #disabledOptionIds: ReadonlySet<OptionId> = new Set()
    #runtimeCommand:
        | ((answer: QuestionAnswer | undefined) => AnswerCommandResult)
        | undefined
    #autoIndex: string | undefined

    constructor(data: SingleChoiceQuestionData) {
        this.id = data.id
        this.type = data.type
        this.required = data.required
        if (data.index !== undefined) this.index = data.index
        this.isExample = data.isExample
        this.raw = data.raw
        this.stemModel = data.stemModel
        this.#optionList = Object.freeze(
            data.optionList.map((option) => this.createRuntimeOption(option)),
        )
        this.answerable = data.answerable
        this.#optionIds = new Set(this.#optionList.map(({ id }) => id))
        this.#otherOption = this.#optionList.find(({ isOther }) => isOther)
        Object.freeze(this)
    }

    get visible(): boolean {
        return this.#visible
    }

    get optionList(): readonly ChoiceOptionData[] {
        return Object.freeze([...this.#optionList])
    }

    get autoIndex(): string | undefined {
        return this.#autoIndex
    }

    getAnswer(): QuestionAnswer | undefined {
        return this.#answer === undefined ? undefined : cloneDeep(this.#answer)
    }

    setAnswer(answer?: QuestionAnswer): AnswerCommandResult {
        if (this.#runtimeCommand !== undefined) {
            return this.#runtimeCommand(answer)
        }
        return this.applyAnswer(answer)
    }

    clearAnswer(): AnswerCommandResult {
        if (this.#runtimeCommand !== undefined) {
            return this.#runtimeCommand(undefined)
        }
        return this.clearAnswerLocally()
    }

    /** @internal */
    applyAnswer(answer?: QuestionAnswer): AnswerCommandResult {
        if (answer === undefined) return this.clearAnswerLocally()
        if (
            typeof answer !== 'object' ||
            answer === null ||
            Array.isArray(answer)
        ) {
            return this.commandResult([
                this.answerDiagnostic(
                    'invalid-answer',
                    'answer must be an object',
                    [],
                ),
            ])
        }

        const selection = answer.default
        if (
            !Array.isArray(selection) ||
            selection.length !== 1 ||
            typeof selection[0] !== 'string'
        ) {
            return this.commandResult([
                this.answerDiagnostic(
                    'invalid-selection',
                    'default must contain one option id',
                    ['default'],
                ),
            ])
        }
        const optionId = selection[0]
        if (!this.#optionIds.has(optionId)) {
            return this.commandResult([
                this.answerDiagnostic(
                    'unknown-option',
                    'selected option does not exist',
                    ['default', 0],
                ),
            ])
        }
        if (this.#disabledOptionIds.has(optionId)) {
            return this.commandResult([
                this.answerDiagnostic(
                    'disabled-option',
                    'selected option is disabled',
                    ['default', 0],
                ),
            ])
        }

        const diagnostics: CoreDiagnostic[] = []
        const next: QuestionAnswer = { default: [optionId] }
        const blankIds = new Set(
            optionId === this.#otherOption?.id
                ? this.#otherOption.stemModel.blanks.map(({ id }) => id)
                : [],
        )
        for (const key of Object.keys(answer)) {
            if (key === 'default') continue
            if (!blankIds.has(key)) {
                diagnostics.push(
                    this.answerDiagnostic(
                        'unknown-answer-key',
                        'answer key does not belong to the selected option',
                        [key],
                    ),
                )
                continue
            }
            const value = answer[key]
            if (typeof value !== 'string') {
                diagnostics.push(
                    this.answerDiagnostic(
                        'invalid-blank-value',
                        'blank answer must be a string',
                        [key],
                    ),
                )
                continue
            }
            next[key] = value
        }
        this.#answer = immutableClone(next) as QuestionAnswer
        return this.commandResult(diagnostics)
    }

    /** @internal */
    clearAnswerLocally(): AnswerCommandResult {
        this.#answer = undefined
        return this.commandResult([])
    }

    /** @internal */
    attachRuntime(
        command: (answer: QuestionAnswer | undefined) => AnswerCommandResult,
    ): void {
        this.#runtimeCommand = command
    }

    /** @internal */
    selectedOptionId(): OptionId | undefined {
        return (this.#answer?.default as string[] | undefined)?.[0]
    }

    /** @internal */
    applyRuleState(
        visible: boolean,
        disabledOptionIds: ReadonlySet<OptionId>,
        clearHiddenAnswer: boolean,
    ): void {
        this.#visible = visible
        this.#disabledOptionIds = new Set(disabledOptionIds)
        const selected = this.selectedOptionId()
        if (
            (selected !== undefined && disabledOptionIds.has(selected)) ||
            (!visible && clearHiddenAnswer)
        ) {
            this.#answer = undefined
        }
    }

    /** @internal */
    setAutoIndex(value: string | undefined): void {
        this.#autoIndex = value
    }

    /** @internal */
    reorderOptions(optionIds: readonly OptionId[]): void {
        const byId = new Map(
            this.#optionList.map((option) => [option.id, option]),
        )
        this.#optionList = Object.freeze(
            optionIds.map((id) => byId.get(id) as ChoiceOptionData),
        )
    }

    /** @internal */
    removeRules(): boolean {
        if (!this.#optionList.some(({ rules }) => rules !== undefined))
            return false
        this.#optionList = Object.freeze(
            this.#optionList.map((option) =>
                this.createRuntimeOption({
                    id: option.id,
                    raw: option.raw,
                    isOther: option.isOther,
                    stemModel: option.stemModel,
                }),
            ),
        )
        this.#otherOption = this.#optionList.find(({ isOther }) => isOther)
        return true
    }

    isAnswered(): boolean {
        return this.#answer !== undefined
    }

    isComplete(): boolean {
        const answer = this.#answer
        if (answer === undefined) return false
        const selected = (answer.default as string[])[0]
        const otherOption = this.#otherOption
        if (otherOption === undefined || selected !== otherOption.id)
            return true
        return otherOption.stemModel.blanks.every(
            (blank) =>
                blank.allowEmpty ||
                (typeof answer[blank.id] === 'string' &&
                    answer[blank.id] !== ''),
        )
    }

    validate(): QuestionValidationResult {
        if (this.#answer === undefined) {
            return freezeDeep({
                valid: false,
                issues: [
                    {
                        rule: 'required-selection',
                        questionId: this.id,
                        paths: [['default']],
                        message: 'Select an option',
                    },
                ],
            })
        }
        const answer = this.#answer
        const selected = (answer.default as string[])[0]
        const otherOption = this.#otherOption
        if (otherOption === undefined || selected !== otherOption.id) {
            return freezeDeep({ valid: true, issues: [] })
        }

        const atomicIssues = otherOption.stemModel.blanks.flatMap((blank) =>
            validateBlankValue(blank, answer[blank.id]).issues.map((item) => ({
                rule: item.rule,
                questionId: this.id,
                paths: [[blank.id]] as const,
                message: validationMessages[item.rule],
            })),
        )
        if (atomicIssues.length > 0) {
            return freezeDeep({ valid: false, issues: atomicIssues })
        }

        const values = new Map<string, number>()
        for (const blank of otherOption.stemModel.blanks) {
            const value = numericAnswerValue(answer[blank.id])
            if (value !== undefined) values.set(blank.id, value)
        }
        const relationIssues = evaluateBlankRelations(
            otherOption.stemModel.relations,
            values,
        ).failures.map((failure) => ({
            rule: 'blank-relation',
            questionId: this.id,
            paths: failure.blankIds.map((blankId) => [blankId]) as [
                string[],
                ...string[][],
            ],
            message: failure.message,
        }))
        const issues = [...atomicIssues, ...relationIssues]
        return freezeDeep({ valid: issues.length === 0, issues })
    }

    getLegalAnswer(): QuestionAnswer | undefined {
        if (this.#answer === undefined) return undefined
        const selected = (this.#answer.default as string[])[0] as string
        const legal: QuestionAnswer = { default: [selected] }
        if (selected === this.#otherOption?.id) {
            const values = new Map<string, number>()
            let atomicValid = true
            for (const blank of this.#otherOption.stemModel.blanks) {
                const value = this.#answer[blank.id]
                const validation = validateBlankValue(blank, value)
                if (validation.valid && value !== undefined) {
                    legal[blank.id] = value
                    const numeric = numericAnswerValue(value)
                    if (numeric !== undefined) values.set(blank.id, numeric)
                } else {
                    atomicValid = false
                }
            }
            if (atomicValid) {
                const failedBlankIds = new Set(
                    evaluateBlankRelations(
                        this.#otherOption.stemModel.relations,
                        values,
                    ).failures.flatMap(({ blankIds }) => blankIds),
                )
                for (const blankId of failedBlankIds) {
                    delete legal[blankId]
                }
            }
        }
        return cloneDeep(legal)
    }

    private answerDiagnostic(
        code: string,
        message: string,
        path: readonly (string | number)[],
    ): CoreDiagnostic {
        return {
            code,
            message,
            paths: [path],
            questionId: this.id,
        }
    }

    private commandResult(
        diagnostics: readonly CoreDiagnostic[],
    ): AnswerCommandResult {
        return freezeDeep({ diagnostics: [...diagnostics] })
    }

    private createRuntimeOption(option: ChoiceOptionData): ChoiceOptionData {
        const isDisabled = () => this.#disabledOptionIds.has(option.id)
        return Object.freeze({
            id: option.id,
            raw: option.raw,
            isOther: option.isOther,
            stemModel: option.stemModel,
            ...(option.rules === undefined ? {} : { rules: option.rules }),
            get disabled() {
                return isDisabled()
            },
        })
    }
}

function numericAnswerValue(
    value: AnswerValue | undefined,
): number | undefined {
    if (typeof value !== 'string') return undefined
    let normalized = ''
    for (const character of value) {
        const code = character.charCodeAt(0)
        normalized +=
            code === 12_288
                ? ' '
                : code >= 65_281 && code <= 65_374
                  ? String.fromCharCode(code - 65_248)
                  : character
    }
    const number = Number(normalized)
    return Number.isFinite(number) ? number : undefined
}

export interface NormalizeQuestionContext {
    readonly pageId: PageId
    readonly path: readonly (string | number)[]
    readonly diagnostics: CoreDiagnostic[]
    readonly claimQuestionId: (
        input: unknown,
        path: readonly (string | number)[],
    ) => string
    readonly claimOptionId: (
        input: unknown,
        path: readonly (string | number)[],
    ) => string
    readonly claimBlankId: (
        input: unknown,
        path: readonly (string | number)[],
    ) => string
}

function composeStemModel(
    raw: Record<string, unknown>,
    path: readonly (string | number)[],
    questionId: QuestionId,
    context: NormalizeQuestionContext,
): StemModel {
    const parsed = parseStemModel(raw)
    for (const item of parsed.diagnostics) {
        context.diagnostics.push({
            ...item,
            paths: item.paths.map((diagnosticPath) => [
                ...path,
                ...diagnosticPath,
            ]) as [
                readonly (string | number)[],
                ...(readonly (string | number)[][]),
            ],
            pageId: context.pageId,
            questionId,
        })
    }
    const blanks = parsed.model.blanks.map((blank, index) => ({
        ...blank,
        id: context.claimBlankId(blank.id, [
            ...path,
            'html',
            'blanks',
            index,
            'id',
        ]),
    }))
    const legacy = normalizeLegacyBlankRelations(raw, path)
    for (const item of legacy.diagnostics) {
        context.diagnostics.push({
            ...item,
            pageId: context.pageId,
            questionId,
        })
    }
    const compiled = compileBlankRelations(legacy.inputs, blanks, {
        questionId,
        sourcePath: [...path, 'strideList'],
    })
    for (const item of compiled.issues) {
        context.diagnostics.push({
            code: item.code,
            message: item.message,
            paths: [item.path],
            pageId: context.pageId,
            questionId,
        })
    }
    return freezeDeep({ blanks, relations: compiled.rules })
}

function normalizeOption(
    raw: Record<string, unknown>,
    path: readonly (string | number)[],
    questionId: QuestionId,
    isOther: boolean,
    context: NormalizeQuestionContext,
): ChoiceOptionData {
    const normalizedRules = normalizeOptionRules(raw.rules, [...path, 'rules'])
    for (const item of normalizedRules.diagnostics) {
        context.diagnostics.push({
            ...item,
            pageId: context.pageId,
            questionId,
        })
    }
    return {
        id: context.claimOptionId(raw.id, [...path, 'id']),
        raw: immutableClone(raw),
        isOther,
        stemModel: composeStemModel(raw, path, questionId, context),
        ...(normalizedRules.rules === undefined
            ? {}
            : { rules: normalizedRules.rules }),
    }
}

export function normalizeSingleChoice(
    input: Record<string, unknown>,
    context: NormalizeQuestionContext,
): SingleChoiceQuestionData {
    const id = context.claimQuestionId(input.id, [...context.path, 'id'])
    let title: Record<string, unknown> = {}
    if (input.title !== undefined) {
        if (
            typeof input.title === 'object' &&
            input.title !== null &&
            !Array.isArray(input.title)
        ) {
            title = input.title as Record<string, unknown>
        } else {
            context.diagnostics.push({
                code: 'invalid-rich-text',
                message: 'title must be a rich text object',
                paths: [[...context.path, 'title']],
                pageId: context.pageId,
                questionId: id,
            })
        }
    }
    const stemModel = composeStemModel(
        title,
        [...context.path, 'title'],
        id,
        context,
    )
    let required = true
    if (typeof input.isMustAnswer === 'boolean') required = input.isMustAnswer
    else if (input.isMustAnswer !== undefined) {
        context.diagnostics.push({
            code: 'invalid-required',
            message: 'isMustAnswer must be boolean',
            paths: [[...context.path, 'isMustAnswer']],
            questionId: id,
        })
    }

    const optionList: ChoiceOptionData[] = []
    let answerable = true
    if (!Array.isArray(input.optionList)) {
        answerable = false
        context.diagnostics.push({
            code: 'invalid-option-list',
            message: 'optionList must be an array',
            paths: [[...context.path, 'optionList']],
            questionId: id,
        })
    } else {
        for (let index = 0; index < input.optionList.length; index += 1) {
            const option = input.optionList[index]
            const path = [...context.path, 'optionList', index]
            if (
                typeof option !== 'object' ||
                option === null ||
                Array.isArray(option)
            ) {
                context.diagnostics.push({
                    code: 'invalid-option',
                    message: 'option must be an object',
                    paths: [path],
                    questionId: id,
                })
                continue
            }
            const raw = option as Record<string, unknown>
            optionList.push(
                normalizeOption(raw, path, id, raw.isOther === true, context),
            )
        }
    }

    if (input.isShowOtherOption === true) {
        const otherPath = [...context.path, 'otherOptionData']
        if (
            typeof input.otherOptionData !== 'object' ||
            input.otherOptionData === null ||
            Array.isArray(input.otherOptionData)
        ) {
            context.diagnostics.push({
                code: 'invalid-other-option',
                message: 'otherOptionData must be an object when enabled',
                paths: [otherPath],
                pageId: context.pageId,
                questionId: id,
            })
        } else {
            optionList.push(
                normalizeOption(
                    input.otherOptionData as Record<string, unknown>,
                    otherPath,
                    id,
                    true,
                    context,
                ),
            )
        }
    }

    return {
        id,
        type: 1,
        required,
        ...(typeof input.index === 'string' ? { index: input.index } : {}),
        isExample: input.isExample === true,
        raw: immutableClone(input),
        stemModel,
        optionList: Object.freeze(optionList),
        answerable,
    }
}
