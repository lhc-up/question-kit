import { describe, expect, it } from 'vitest'

type RuntimeOption = {
    readonly id: string
    readonly rules?: {
        readonly target?: string
        readonly visible: readonly {
            readonly id: string
            readonly visible: boolean
        }[]
        readonly relate: readonly {
            readonly id: string
            readonly disabled: readonly string[]
        }[]
    }
    readonly raw: Readonly<Record<string, unknown>>
    readonly disabled?: boolean
}
type RuntimeQuestion = {
    readonly id: string
    readonly raw: Readonly<Record<string, unknown>>
    readonly optionList: readonly RuntimeOption[]
    readonly visible: boolean
    getAnswer(): Record<string, unknown> | undefined
    setAnswer(answer?: Record<string, unknown>): {
        readonly diagnostics: readonly { readonly code: string }[]
    }
    clearAnswer(): {
        readonly diagnostics: readonly { readonly code: string }[]
    }
}
type RuntimePaper = {
    readonly pageList: readonly {
        readonly questionList: readonly RuntimeQuestion[]
    }[]
    readonly normalizationDiagnostics: readonly { readonly code: string }[]
    getAnswers(): Record<string, Record<string, unknown>>
    setAnswers(answers: Record<string, Record<string, unknown>>): {
        readonly diagnostics: readonly { readonly code: string }[]
    }
}

async function createPaper(input: unknown): Promise<RuntimePaper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    return (api.createPaper as (value: unknown) => RuntimePaper)(input)
}

function question(
    id: string,
    options: readonly Record<string, unknown>[],
): Record<string, unknown> {
    return { id, type: 1, optionList: options }
}

function getQuestion(paper: RuntimePaper, id: string): RuntimeQuestion {
    const found = paper.pageList
        .flatMap(({ questionList }) => questionList)
        .find((item) => item.id === id)
    expect(found).toBeDefined()
    return found as RuntimeQuestion
}

describe('cross-question rule compatibility RED', () => {
    it('P0S2-T062 maps show and visiable to normalized visible rules', async () => {
        const optionRules = {
            target: 'question-5',
            show: ['question-2', 'question-3'],
            visiable: [
                { id: 'question-2', visiable: false },
                { id: 'question-4', visiable: true },
            ],
            relate: [{ id: 'question-5', disabled: ['option-5-a'] }],
        }
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        {
                            id: 'question-1',
                            type: 1,
                            ruleList: [{ legacy: true }],
                            isMutualRule: true,
                            optionList: [
                                { id: 'option-1', rules: optionRules },
                            ],
                        },
                    ],
                },
            ],
        })

        const question = paper.pageList[0]?.questionList[0]
        const option = question?.optionList[0]
        expect(option?.rules).toEqual({
            target: 'question-5',
            visible: [
                { id: 'question-2', visible: false },
                { id: 'question-4', visible: true },
                { id: 'question-3', visible: true },
            ],
            relate: [{ id: 'question-5', disabled: ['option-5-a'] }],
        })
        expect(JSON.stringify(option?.rules)).not.toMatch(/show|visiable/u)
        expect(option?.raw.rules).toBeDefined()
        expect(question?.raw.ruleList).toEqual([{ legacy: true }])
        expect(question?.raw.isMutualRule).toBe(true)
        expect(JSON.stringify(optionRules)).toContain('visiable')
    })

    it('P0S2-T062 includes rules from enabled otherOptionData only', async () => {
        const base = {
            id: 'question-1',
            type: 1,
            optionList: [{ id: 'option-1' }],
            otherOptionData: {
                id: 'option-other',
                rules: { show: ['question-2'] },
            },
        }
        const disabled = await createPaper({
            pageList: [{ pageId: 'page-1', questionList: [base] }],
        })
        const enabled = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [{ ...base, isShowOtherOption: true }],
                },
            ],
        })

        expect(disabled.pageList[0]?.questionList[0]?.optionList).toHaveLength(
            1,
        )
        expect(
            enabled.pageList[0]?.questionList[0]?.optionList[1]?.rules?.visible,
        ).toEqual([{ id: 'question-2', visible: true }])
    })

    it('P0S2-T026 closes a visibility cascade after a public question command', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: {
                                    visiable: [
                                        { id: 'question-2', visiable: true },
                                    ],
                                },
                            },
                        ]),
                        question('question-2', [
                            {
                                id: 'option-2',
                                rules: {
                                    visiable: [
                                        { id: 'question-3', visiable: true },
                                    ],
                                },
                            },
                        ]),
                        question('question-3', [{ id: 'option-3' }]),
                    ],
                },
            ],
        })
        const first = getQuestion(paper, 'question-1')
        const second = getQuestion(paper, 'question-2')
        const third = getQuestion(paper, 'question-3')

        expect([first.visible, second.visible, third.visible]).toEqual([
            true,
            false,
            false,
        ])
        first.setAnswer({ default: ['option-1'] })
        second.setAnswer({ default: ['option-2'] })
        expect([first.visible, second.visible, third.visible]).toEqual([
            true,
            true,
            true,
        ])

        first.clearAnswer()
        expect([first.visible, second.visible, third.visible]).toEqual([
            true,
            false,
            false,
        ])
        expect(second.getAnswer()).toBeUndefined()
    })

    it('P0S2-T027 clears a selected option disabled by relate and feeds back', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: {
                                    relate: [
                                        {
                                            id: 'question-2',
                                            disabled: ['option-2-a'],
                                        },
                                    ],
                                },
                            },
                        ]),
                        question('question-2', [
                            {
                                id: 'option-2-a',
                                rules: {
                                    visiable: [
                                        { id: 'question-3', visiable: true },
                                    ],
                                },
                            },
                            { id: 'option-2-b' },
                        ]),
                        question('question-3', [{ id: 'option-3' }]),
                    ],
                },
            ],
        })
        const first = getQuestion(paper, 'question-1')
        const second = getQuestion(paper, 'question-2')
        const third = getQuestion(paper, 'question-3')
        second.setAnswer({ default: ['option-2-a'] })
        expect(third.visible).toBe(true)

        first.setAnswer({ default: ['option-1'] })
        expect(second.optionList[0]?.disabled).toBe(true)
        expect(second.getAnswer()).toBeUndefined()
        expect(third.visible).toBe(false)
        expect(
            second.setAnswer({ default: ['option-2-a'] }).diagnostics[0]?.code,
        ).toBe('disabled-option')

        first.clearAnswer()
        expect(second.optionList[0]?.disabled).toBe(false)
    })

    it('P0S2-T028 applies clear and keep only to hidden answers', async () => {
        const input = {
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: {
                                    visiable: [
                                        { id: 'question-2', visiable: false },
                                    ],
                                },
                            },
                        ]),
                        question('question-2', [{ id: 'option-2' }]),
                    ],
                },
            ],
        }
        const api: Record<string, unknown> = await import('../../src/index.js')
        const factory = api.createPaper as (
            value: unknown,
            options: { hiddenAnswerPolicy: 'clear' | 'keep' },
        ) => RuntimePaper
        const clearPaper = factory(input, { hiddenAnswerPolicy: 'clear' })
        const keepPaper = factory(input, { hiddenAnswerPolicy: 'keep' })

        for (const paper of [clearPaper, keepPaper]) {
            getQuestion(paper, 'question-2').setAnswer({
                default: ['option-2'],
            })
            getQuestion(paper, 'question-1').setAnswer({
                default: ['option-1'],
            })
            expect(getQuestion(paper, 'question-2').visible).toBe(false)
        }
        expect(
            getQuestion(clearPaper, 'question-2').getAnswer(),
        ).toBeUndefined()
        expect(getQuestion(keepPaper, 'question-2').getAnswer()).toEqual({
            default: ['option-2'],
        })

        getQuestion(keepPaper, 'question-1').clearAnswer()
        expect(getQuestion(keepPaper, 'question-2').visible).toBe(true)
        expect(getQuestion(keepPaper, 'question-2').getAnswer()).toEqual({
            default: ['option-2'],
        })
    })

    it('P0S2-T029 converges setAnswers and sequential commands to one result', async () => {
        const input = {
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: {
                                    visiable: [
                                        { id: 'question-2', visiable: true },
                                    ],
                                },
                            },
                        ]),
                        question('question-2', [
                            {
                                id: 'option-2',
                                rules: {
                                    visiable: [
                                        { id: 'question-3', visiable: false },
                                    ],
                                },
                            },
                        ]),
                        question('question-3', [{ id: 'option-3' }]),
                    ],
                },
            ],
        }
        const batch = await createPaper(input)
        const sequential = await createPaper(input)
        batch.setAnswers({
            'question-1': { default: ['option-1'] },
            'question-2': { default: ['option-2'] },
        })
        getQuestion(sequential, 'question-1').setAnswer({
            default: ['option-1'],
        })
        getQuestion(sequential, 'question-2').setAnswer({
            default: ['option-2'],
        })

        expect(batch.getAnswers()).toEqual(sequential.getAnswers())
        expect(
            batch.pageList[0]?.questionList.map(({ visible }) => visible),
        ).toEqual(
            sequential.pageList[0]?.questionList.map(({ visible }) => visible),
        )
        expect(
            batch.pageList[0]?.questionList.map(({ visible }) => visible),
        ).toEqual([true, true, false])
    })

    it('P0S2-T065 isolates rule state between Paper instances', async () => {
        const input = {
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: { show: ['question-2'] },
                            },
                        ]),
                        question('question-2', [{ id: 'option-2' }]),
                    ],
                },
            ],
        }
        const first = await createPaper(input)
        const second = await createPaper(input)

        getQuestion(first, 'question-1').setAnswer({ default: ['option-1'] })
        expect(getQuestion(first, 'question-2').visible).toBe(true)
        expect(getQuestion(second, 'question-2').visible).toBe(false)
        expect(getQuestion(second, 'question-1').getAnswer()).toBeUndefined()
    })

    it('P0S2-T060 recomputes rules after an invalid full replacement', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        question('question-1', [
                            {
                                id: 'option-1',
                                rules: {
                                    visiable: [
                                        { id: 'question-2', visiable: false },
                                    ],
                                },
                            },
                        ]),
                        question('question-2', [{ id: 'option-2' }]),
                    ],
                },
            ],
        })
        getQuestion(paper, 'question-1').setAnswer({ default: ['option-1'] })
        expect(getQuestion(paper, 'question-2').visible).toBe(false)

        const result = (
            paper.setAnswers as unknown as (answerMap: unknown) => {
                diagnostics: readonly { code: string }[]
            }
        )(null)
        expect(result.diagnostics[0]?.code).toBe('invalid-answer-map')
        expect(getQuestion(paper, 'question-1').getAnswer()).toBeUndefined()
        expect(getQuestion(paper, 'question-2').visible).toBe(true)
    })
})
