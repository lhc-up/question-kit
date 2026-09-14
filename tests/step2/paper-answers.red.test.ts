import { describe, expect, it } from 'vitest'

type Answer = Record<string, unknown>
type Diagnostic = {
    readonly code: string
    readonly pageId?: string
    readonly questionId?: string
    readonly paths: readonly (readonly (string | number)[])[]
}
type Paper = {
    readonly pageList: readonly {
        readonly questionList: readonly {
            readonly id: string
            getAnswer(): Answer | undefined
            setAnswer(answer?: Answer): { diagnostics: readonly Diagnostic[] }
        }[]
    }[]
    getAnswers(options?: { includeHidden?: boolean }): Record<string, Answer>
    getLegalAnswers(options?: {
        includeHidden?: boolean
    }): Record<string, Answer>
    setAnswers(answers: Record<string, Answer>): {
        diagnostics: readonly Diagnostic[]
    }
    validate(): {
        readonly valid: boolean
        readonly issues: readonly {
            readonly rule: string
            readonly pageId?: string
            readonly questionId: string
            readonly paths: readonly (readonly (string | number)[])[]
        }[]
    }
}

async function createAnswerPaper(): Promise<Paper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    const createPaper = api.createPaper as (input: unknown) => Paper
    return createPaper({
        pageList: [
            {
                pageId: 'page-1',
                questionList: [
                    {
                        id: 'question-required',
                        type: 1,
                        isMustAnswer: true,
                        optionList: [
                            { id: 'required-a', text: 'A' },
                            { id: 'required-b', text: 'B' },
                        ],
                    },
                    {
                        id: 'question-optional',
                        type: 1,
                        isMustAnswer: false,
                        optionList: [
                            { id: 'optional-a', text: 'A' },
                            { id: 'optional-b', text: 'B' },
                        ],
                    },
                ],
            },
        ],
    })
}

describe('Paper answer aggregation RED', () => {
    it('P0S2-T020 aggregates only defined answers through question APIs', async () => {
        const paper = await createAnswerPaper()
        paper.pageList[0]?.questionList[0]?.setAnswer({
            default: ['required-a'],
        })

        expect(paper.getAnswers()).toEqual({
            'question-required': { default: ['required-a'] },
        })
        expect(paper.getLegalAnswers({ includeHidden: true })).toEqual({
            'question-required': { default: ['required-a'] },
        })
    })

    it('P0S2-T023 returns a fresh isolated answer map on every read', async () => {
        const paper = await createAnswerPaper()
        paper.setAnswers({
            'question-required': { default: ['required-a'] },
        })

        const answers = paper.getAnswers()
        ;(answers['question-required']?.default as string[])[0] = 'required-b'
        expect(paper.getAnswers()).toEqual({
            'question-required': { default: ['required-a'] },
        })
        expect(paper.getAnswers()).not.toBe(answers)
    })

    it('P0S2-T021 replaces the complete answer map', async () => {
        const paper = await createAnswerPaper()
        paper.setAnswers({
            'question-required': { default: ['required-a'] },
            'question-optional': { default: ['optional-a'] },
        })

        expect(
            paper.setAnswers({
                'question-optional': { default: ['optional-b'] },
            }).diagnostics,
        ).toEqual([])
        expect(paper.getAnswers()).toEqual({
            'question-optional': { default: ['optional-b'] },
        })
    })

    it('P0S2-T022 produces the same stable result for answer-map key order', async () => {
        const first = await createAnswerPaper()
        const second = await createAnswerPaper()

        first.setAnswers({
            'question-required': { default: ['required-b'] },
            'question-optional': { default: ['optional-a'] },
        })
        second.setAnswers({
            'question-optional': { default: ['optional-a'] },
            'question-required': { default: ['required-b'] },
        })

        expect(first.getAnswers()).toEqual(second.getAnswers())
    })

    it('P0S2-T060 aggregates readonly diagnostics and keeps valid answer parts', async () => {
        const paper = await createAnswerPaper()
        const result = paper.setAnswers({
            unknown: { default: ['missing'] },
            'question-required': {
                default: ['required-a'],
                unknown: 'ignored',
            },
        })

        expect(result.diagnostics).toMatchObject([
            {
                code: 'unknown-question',
                questionId: 'unknown',
                paths: [['unknown']],
            },
            {
                code: 'unknown-answer-key',
                pageId: 'page-1',
                questionId: 'question-required',
                paths: [['unknown']],
            },
        ])
        expect(() =>
            (result.diagnostics as Diagnostic[]).push({
                code: 'mutate',
                paths: [[]],
            }),
        ).toThrow()
        expect(paper.getAnswers()).toEqual({
            'question-required': { default: ['required-a'] },
        })
    })

    it('P0S2-T061 validates only participating questions without side effects', async () => {
        const paper = await createAnswerPaper()

        expect(paper.validate()).toMatchObject({
            valid: false,
            issues: [
                {
                    rule: 'required-selection',
                    pageId: 'page-1',
                    questionId: 'question-required',
                    paths: [['default']],
                },
            ],
        })
        paper.setAnswers({
            'question-required': { default: ['required-a'] },
        })
        const before = paper.getAnswers()
        expect(paper.validate()).toEqual({ valid: true, issues: [] })
        expect(paper.getAnswers()).toEqual(before)

        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.validatePaperAnswers).toBeUndefined()
    })
})
