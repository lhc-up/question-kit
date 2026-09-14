import { describe, expect, it, vi } from 'vitest'

type Snapshot = {
    timestamp: number
    pageList: {
        pageId: string
        questionList: {
            id: string
            answer?: Record<string, unknown>
            optionIdList?: string[]
            visible?: boolean
            autoIndex?: string
        }[]
    }[]
}
type Paper = {
    readonly pageList: readonly {
        readonly pageId: string
        readonly questionList: readonly {
            readonly id: string
            readonly visible: boolean
            readonly autoIndex?: string
            readonly optionList: readonly { readonly id: string }[]
            getAnswer(): Record<string, unknown> | undefined
            setAnswer(answer: Record<string, unknown>): unknown
        }[]
    }[]
    createSnapshot(): Snapshot
    restoreSnapshot(snapshot: Snapshot): {
        structureRestored: boolean
        diagnostics: readonly { code: string }[]
    }
    shuffle(options: {
        page: boolean
        question: boolean
        option: boolean
        random: () => number
    }): unknown
}

async function createPaper(
    input: unknown,
    initialTimestamp?: number,
): Promise<Paper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    return (
        api.createPaper as (
            value: unknown,
            options?: { initialTimestamp?: number },
        ) => Paper
    )(input, initialTimestamp === undefined ? {} : { initialTimestamp })
}

function choice(id: string): Record<string, unknown> {
    return {
        id,
        type: 1,
        optionList: [{ id: `${id}-a` }, { id: `${id}-b` }],
    }
}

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

function shape(paper: Paper) {
    return paper.pageList.map(({ pageId, questionList }) => ({
        pageId,
        questions: questionList.map(({ id, optionList }) => ({
            id,
            options: optionList.map((option) => option.id),
        })),
    }))
}

function question(paper: Paper, id: string) {
    return paper.pageList
        .flatMap(({ questionList }) => questionList)
        .find(
            (item) => item.id === id,
        ) as Paper['pageList'][number]['questionList'][number]
}

describe('Paper snapshot and Clock RED', () => {
    it('P0S2-T040 creates one isolated tree containing structure and answers', async () => {
        const paper = await createPaper(input)
        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        const snapshot = paper.createSnapshot()

        expect(snapshot.pageList[0]?.questionList[0]).toMatchObject({
            id: 'q1',
            answer: { default: ['q1-a'] },
            optionIdList: ['q1-a', 'q1-b'],
        })
        expect(snapshot.pageList[0]?.questionList[0]?.visible).toBeUndefined()
        snapshot.pageList[0]?.questionList[0]?.optionIdList?.reverse()
        ;(
            snapshot.pageList[0]?.questionList[0]?.answer?.default as string[]
        )[0] = 'q1-b'
        expect(question(paper, 'q1').getAnswer()).toEqual({ default: ['q1-a'] })
        expect(question(paper, 'q1').optionList.map(({ id }) => id)).toEqual([
            'q1-a',
            'q1-b',
        ])
    })

    it('P0S2-T041 restores a same-Paper structure and answer round trip', async () => {
        const paper = await createPaper(input)
        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        const snapshot = paper.createSnapshot()
        paper.shuffle({
            page: true,
            question: true,
            option: true,
            random: () => 0,
        })
        question(paper, 'q1').setAnswer({ default: ['q1-b'] })

        expect(paper.restoreSnapshot(snapshot)).toEqual({
            structureRestored: true,
            diagnostics: [],
        })
        expect(shape(paper)).toEqual(shape(await createPaper(input)))
        expect(question(paper, 'q1').getAnswer()).toEqual({ default: ['q1-a'] })
    })

    it('P0S2-T042 restores page/question order despite option differences', async () => {
        const paper = await createPaper(input)
        const snapshot = paper.createSnapshot()
        snapshot.pageList.reverse()
        snapshot.pageList[0]?.questionList.reverse()
        snapshot.pageList[0]?.questionList[0]?.optionIdList?.push('unknown')

        const result = paper.restoreSnapshot(snapshot)
        expect(result.structureRestored).toBe(true)
        expect(paper.pageList.map(({ pageId }) => pageId)).toEqual([
            'page-2',
            'page-1',
        ])
        expect(paper.pageList[0]?.questionList.map(({ id }) => id)).toEqual([
            'q4',
            'q3',
        ])
        expect(result.diagnostics.map(({ code }) => code)).toContain(
            'unknown-snapshot-option',
        )
    })

    it('P0S2-T043 keeps structure unchanged when page or question sets differ', async () => {
        const paper = await createPaper(input)
        const snapshot = paper.createSnapshot()
        snapshot.pageList[0]?.questionList.pop()
        const before = shape(paper)

        const result = paper.restoreSnapshot(snapshot)
        expect(result.structureRestored).toBe(false)
        expect(shape(paper)).toEqual(before)
        expect(result.diagnostics.map(({ code }) => code)).toContain(
            'snapshot-structure-mismatch',
        )
    })

    it('P0S2-T044 restores valid option order and answers around local failures', async () => {
        const paper = await createPaper(input)
        const snapshot = paper.createSnapshot()
        const q1 = snapshot.pageList[0]?.questionList[0]
        const q2 = snapshot.pageList[0]?.questionList[1]
        if (q1) {
            q1.optionIdList = ['q1-b', 'missing', 'q1-a']
            q1.answer = { default: ['missing'] }
        }
        if (q2) q2.answer = { default: ['q2-b'] }

        const result = paper.restoreSnapshot(snapshot)
        expect(question(paper, 'q1').optionList.map(({ id }) => id)).toEqual([
            'q1-b',
            'q1-a',
        ])
        expect(question(paper, 'q1').getAnswer()).toBeUndefined()
        expect(question(paper, 'q2').getAnswer()).toEqual({ default: ['q2-b'] })
        expect(result.diagnostics.length).toBeGreaterThanOrEqual(2)
    })

    it('P0S2-T045 ignores stale derived fields and recomputes rules', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        {
                            ...choice('q1'),
                            optionList: [
                                {
                                    id: 'q1-a',
                                    rules: { show: ['q2'] },
                                },
                            ],
                        },
                        choice('q2'),
                    ],
                },
            ],
        })
        const snapshot = paper.createSnapshot()
        const q1 = snapshot.pageList[0]?.questionList[0]
        const q2 = snapshot.pageList[0]?.questionList[1]
        if (q1) q1.answer = { default: ['q1-a'] }
        if (q2) {
            q2.visible = false
            q2.autoIndex = '99'
        }

        paper.restoreSnapshot(snapshot)
        expect(question(paper, 'q2').visible).toBe(true)
        expect(question(paper, 'q2').autoIndex).toBe('2')
    })

    it('P0S2-T046 never interprets a snapshot as a deletion policy', async () => {
        const paper = await createPaper(input)
        const snapshot = paper.createSnapshot() as Snapshot & {
            removeQuestionIds?: string[]
        }
        snapshot.removeQuestionIds = ['q2']

        paper.restoreSnapshot(snapshot)
        expect(question(paper, 'q2')).toBeDefined()
    })

    it('P0S2-T047 keeps one monotonic absolute Clock across restoration', async () => {
        const now = vi.spyOn(Date, 'now')
        now.mockReturnValue(10_000)
        const paper = await createPaper(input, 50_000)
        now.mockReturnValue(10_100)
        const first = paper.createSnapshot()
        const old = structuredClone(first)
        old.timestamp = 1
        paper.restoreSnapshot(old)
        now.mockReturnValue(9_000)
        const second = paper.createSnapshot()

        expect(first.timestamp).toBe(50_100)
        expect(second.timestamp).toBeGreaterThanOrEqual(first.timestamp)
        now.mockRestore()
    })

    it('P0S2-T048 cross-restores only matching non-structural state', async () => {
        const first = await createPaper(input, 100)
        const second = await createPaper(
            {
                pageList: [
                    {
                        pageId: 'different-page',
                        questionList: [choice('q1'), choice('other')],
                    },
                ],
            },
            10_000,
        )
        question(first, 'q1').setAnswer({ default: ['q1-a'] })
        const result = second.restoreSnapshot(first.createSnapshot())

        expect(result.structureRestored).toBe(false)
        expect(question(second, 'q1').getAnswer()).toEqual({
            default: ['q1-a'],
        })
        expect(second.pageList.map(({ pageId }) => pageId)).toEqual([
            'different-page',
        ])
        expect(second.createSnapshot().timestamp).toBeGreaterThanOrEqual(10_000)
    })
})
