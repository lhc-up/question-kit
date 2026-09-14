import { describe, expect, it } from 'vitest'

type RuntimeQuestion = {
    readonly id: string
    readonly isExample: boolean
    readonly raw: Readonly<Record<string, unknown>>
    readonly optionList: readonly { readonly id: string }[]
    getAnswer(): Record<string, unknown> | undefined
    setAnswer(answer: Record<string, unknown>): unknown
}
type RuntimePage = {
    readonly pageId: string
    readonly questionList: readonly RuntimeQuestion[]
}
type OperationResult = { readonly changed: boolean }
type RuntimePaper = {
    readonly pageList: readonly RuntimePage[]
    hasRules(): boolean
    removeAllRules(): OperationResult
    shuffle(options: {
        page: boolean
        question: boolean
        option: boolean
        random?: () => number
        excludeQuestionIds?: readonly string[]
    }): OperationResult
    moveExamplesToFront(): OperationResult
    removeEmptyPages(): OperationResult
}

async function createPaper(input: unknown): Promise<RuntimePaper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    return (api.createPaper as (value: unknown) => RuntimePaper)(input)
}

function choice(
    id: string,
    options = [`${id}-a`, `${id}-b`],
    extra: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        id,
        type: 1,
        optionList: options.map((optionId) => ({ id: optionId })),
        ...extra,
    }
}

function structure(paper: RuntimePaper) {
    return paper.pageList.map(({ pageId, questionList }) => ({
        pageId,
        questions: questionList.map(({ id, optionList }) => ({
            id,
            options: optionList.map((option) => option.id),
        })),
    }))
}

function seededRandom(seed: number): () => number {
    let state = seed >>> 0
    return () => {
        state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
        return state / 4_294_967_296
    }
}

describe('Paper structure commands RED', () => {
    it('P0S2-T034 shuffles every selected scope reproducibly without loss', async () => {
        const input = {
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
                {
                    pageId: 'page-2',
                    questionList: [choice('q3'), choice('q4')],
                },
            ],
        }
        const first = await createPaper(input)
        const second = await createPaper(input)
        const before = structure(first)

        expect(
            first.shuffle({
                page: true,
                question: true,
                option: true,
                random: seededRandom(42),
            }).changed,
        ).toBe(true)
        second.shuffle({
            page: true,
            question: true,
            option: true,
            random: seededRandom(42),
        })
        expect(structure(first)).toEqual(structure(second))
        expect(structure(first)).not.toEqual(before)
        expect(
            new Set(
                first.pageList.flatMap(({ questionList }) =>
                    questionList.map(({ id }) => id),
                ),
            ),
        ).toEqual(new Set(['q1', 'q2', 'q3', 'q4']))
    })

    it('P0S2-T035 keeps zero/one-node shuffle idempotent and preserves state', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    marker: 'raw-page',
                    questionList: [
                        choice('q1', ['q1-a'], { marker: 'raw-question' }),
                    ],
                },
            ],
        })
        const question = paper.pageList[0]?.questionList[0] as RuntimeQuestion
        question.setAnswer({ default: ['q1-a'] })
        const before = structure(paper)

        expect(
            paper.shuffle({ page: true, question: true, option: true }),
        ).toEqual({ changed: false })
        expect(structure(paper)).toEqual(before)
        expect(question.getAnswer()).toEqual({ default: ['q1-a'] })
        expect(question.raw.marker).toBe('raw-question')
    })

    it('P0S2-T036 moves examples stably and removes only empty pages explicitly', async () => {
        const paper = await createPaper({
            pageList: [
                { pageId: 'empty', questionList: [] },
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('normal-1'),
                        choice('example-1', undefined, { isExample: true }),
                        choice('normal-2'),
                        choice('example-2', undefined, { isExample: true }),
                    ],
                },
            ],
        })

        expect(paper.moveExamplesToFront()).toEqual({ changed: true })
        expect(paper.pageList[1]?.questionList.map(({ id }) => id)).toEqual([
            'example-1',
            'example-2',
            'normal-1',
            'normal-2',
        ])
        expect(paper.removeEmptyPages()).toEqual({ changed: true })
        expect(paper.pageList.map(({ pageId }) => pageId)).toEqual(['page-1'])
    })

    it('P0S2-T039 leaves Paper and arguments unchanged when random fails', async () => {
        const options = {
            page: true,
            question: true,
            option: true,
            random: () => 1,
        }
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
                {
                    pageId: 'page-2',
                    questionList: [choice('q3'), choice('q4')],
                },
            ],
        })
        const before = structure(paper)

        expect(() => paper.shuffle(options)).toThrow(RangeError)
        expect(structure(paper)).toEqual(before)
        expect(options.random()).toBe(1)
    })

    it('P0S2-T066 requires one shuffle API and keeps rule policy explicit', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('q1', undefined, {
                            optionList: [
                                { id: 'q1-a', rules: { show: ['q2'] } },
                                { id: 'q1-b' },
                            ],
                        }),
                        choice('q2'),
                    ],
                },
            ],
        })
        const excludedBefore =
            paper.pageList[0]?.questionList[0]?.optionList.map(({ id }) => id)

        expect(paper.hasRules()).toBe(true)
        paper.shuffle({
            page: false,
            question: true,
            option: true,
            excludeQuestionIds: ['q1'],
            random: () => 0,
        })
        expect(paper.hasRules()).toBe(true)
        expect(
            paper.pageList
                .flatMap(({ questionList }) => questionList)
                .find(({ id }) => id === 'q1')
                ?.optionList.map(({ id }) => id),
        ).toEqual(excludedBefore)
        expect(paper.removeAllRules()).toEqual({ changed: true })
        expect(paper.hasRules()).toBe(false)

        const record = paper as unknown as Record<string, unknown>
        expect(record.shufflePages).toBeUndefined()
        expect(record.shuffleQuestions).toBeUndefined()
        expect(record.shuffleOptions).toBeUndefined()
    })
})
