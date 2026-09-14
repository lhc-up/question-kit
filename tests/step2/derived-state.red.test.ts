import { describe, expect, it } from 'vitest'

type Progress = { completed: number; total: number; ratio: number }
type RuntimeQuestion = {
    readonly id: string
    readonly index?: string
    readonly autoIndex?: string
    readonly visible: boolean
    setAnswer(answer?: Record<string, unknown>): unknown
    clearAnswer(): unknown
}
type RuntimePage = {
    readonly pageId: string
    readonly questionList: readonly RuntimeQuestion[]
    getProgress(): Progress
}
type RuntimePaper = {
    readonly pageList: readonly RuntimePage[]
    getProgress(): Progress
    validate(): { valid: boolean; issues: readonly { questionId: string }[] }
}

async function createPaper(input: unknown): Promise<RuntimePaper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    return (api.createPaper as (value: unknown) => RuntimePaper)(input)
}

function choice(
    id: string,
    overrides: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        id,
        type: 1,
        optionList: [{ id: `${id}-option` }],
        ...overrides,
    }
}

function findQuestion(paper: RuntimePaper, id: string): RuntimeQuestion {
    return paper.pageList
        .flatMap(({ questionList }) => questionList)
        .find((question) => question.id === id) as RuntimeQuestion
}

describe('Paper derived state RED', () => {
    it('P0S2-T030 adds and removes optional started questions from progress', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('required', { isMustAnswer: true }),
                        choice('optional', { isMustAnswer: false }),
                    ],
                },
            ],
        })
        const optional = findQuestion(paper, 'optional')

        expect(paper.getProgress()).toEqual({
            completed: 0,
            total: 1,
            ratio: 0,
        })
        optional.setAnswer({ default: ['optional-option'] })
        expect(paper.getProgress()).toEqual({
            completed: 1,
            total: 2,
            ratio: 0.5,
        })
        optional.clearAnswer()
        expect(paper.getProgress()).toEqual({
            completed: 0,
            total: 1,
            ratio: 0,
        })
    })

    it('P0S2-T031 excludes hidden, example and non-answerable nodes', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('required'),
                        choice('example', { isExample: true }),
                        choice('broken', { optionList: 'invalid' }),
                        choice('controller', {
                            isMustAnswer: false,
                            optionList: [
                                {
                                    id: 'controller-option',
                                    rules: { show: ['hidden'] },
                                },
                            ],
                        }),
                        choice('hidden'),
                    ],
                },
            ],
        })

        expect(paper.getProgress()).toEqual({
            completed: 0,
            total: 1,
            ratio: 0,
        })
        expect(
            paper.validate().issues.map(({ questionId }) => questionId),
        ).toEqual(['required'])
        expect(
            paper.pageList[0]?.questionList.map(({ id, autoIndex }) => [
                id,
                autoIndex,
            ]),
        ).toEqual([
            ['required', '1'],
            ['example', undefined],
            ['broken', undefined],
            ['controller', '2'],
            ['hidden', undefined],
        ])
    })

    it('P0S2-T032 keeps Page and Paper progress consistent including zero totals', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('required')],
                },
                {
                    pageId: 'page-2',
                    questionList: [choice('optional', { isMustAnswer: false })],
                },
            ],
        })
        findQuestion(paper, 'required').setAnswer({
            default: ['required-option'],
        })

        expect(paper.pageList[0]?.getProgress()).toEqual({
            completed: 1,
            total: 1,
            ratio: 1,
        })
        expect(paper.pageList[1]?.getProgress()).toEqual({
            completed: 0,
            total: 0,
            ratio: 0,
        })
        expect(paper.getProgress()).toEqual({
            completed: 1,
            total: 1,
            ratio: 1,
        })
    })

    it('P0S2-T033 preserves author index and recomputes cross-page autoIndex', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('controller', {
                            index: '',
                            optionList: [
                                {
                                    id: 'controller-option',
                                    rules: {
                                        visiable: [
                                            { id: 'middle', visiable: false },
                                        ],
                                    },
                                },
                            ],
                        }),
                        choice('middle', { index: 'A' }),
                    ],
                },
                {
                    pageId: 'page-2',
                    questionList: [choice('last', { index: 'A' })],
                },
            ],
        })
        const controller = findQuestion(paper, 'controller')

        expect(
            paper.pageList.flatMap(({ questionList }) =>
                questionList.map(({ index, autoIndex }) => [index, autoIndex]),
            ),
        ).toEqual([
            ['', '1'],
            ['A', '2'],
            ['A', '3'],
        ])
        controller.setAnswer({ default: ['controller-option'] })
        expect(findQuestion(paper, 'middle').autoIndex).toBeUndefined()
        expect(findQuestion(paper, 'last').autoIndex).toBe('2')
        expect(findQuestion(paper, 'middle').index).toBe('A')
    })
})
