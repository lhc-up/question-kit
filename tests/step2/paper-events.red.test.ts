import { describe, expect, it } from 'vitest'

type EventType =
    | 'answerChange'
    | 'questionStateChange'
    | 'progressChange'
    | 'structureChange'
type PaperEvent = {
    readonly type: EventType
    readonly questionIds?: readonly string[]
    readonly pageIds?: readonly string[]
}
type Question = {
    readonly id: string
    readonly visible: boolean
    setAnswer(answer?: Record<string, unknown>): unknown
    clearAnswer(): unknown
}
type Paper = {
    readonly pageList: readonly {
        readonly pageId: string
        readonly questionList: readonly Question[]
    }[]
    subscribe(
        type: EventType | '*',
        listener: (event: PaperEvent) => void,
    ): () => void
    setAnswers(answers: Record<string, Record<string, unknown>>): unknown
    getAnswers(): Record<string, Record<string, unknown>>
    getProgress(): unknown
    validate(): unknown
    createSnapshot(): unknown
    shuffle(options: {
        page: boolean
        question: boolean
        option: boolean
        random?: () => number
    }): unknown
    moveExamplesToFront(): unknown
    dispose(): void
}

async function createPaper(input: unknown): Promise<Paper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    return (api.createPaper as (value: unknown) => Paper)(input)
}

function choice(
    id: string,
    extra: Record<string, unknown> = {},
): Record<string, unknown> {
    return {
        id,
        type: 1,
        optionList: [{ id: `${id}-a` }, { id: `${id}-b` }],
        ...extra,
    }
}

function question(paper: Paper, id: string): Question {
    return paper.pageList
        .flatMap(({ questionList }) => questionList)
        .find((item) => item.id === id) as Question
}

describe('Paper result events RED', () => {
    it('P0S2-T074 supports four typed events and wildcard without immediate calls', async () => {
        const paper = await createPaper({
            pageList: [{ pageId: 'page-1', questionList: [choice('q1')] }],
        })
        const typed: PaperEvent[] = []
        const wildcard: PaperEvent[] = []
        paper.subscribe('answerChange', (event) => typed.push(event))
        paper.subscribe('*', (event) => wildcard.push(event))
        expect(typed).toEqual([])
        expect(wildcard).toEqual([])

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(typed.map(({ type }) => type)).toEqual(['answerChange'])
        expect(wildcard.map(({ type }) => type)).toEqual([
            'answerChange',
            'questionStateChange',
            'progressChange',
        ])
    })

    it('P0S2-T075 emits one stable answer event and skips unchanged answers', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
            ],
        })
        const events: PaperEvent[] = []
        paper.subscribe('answerChange', (event) => events.push(event))

        paper.setAnswers({
            q2: { default: ['q2-a'] },
            q1: { default: ['q1-a'] },
        })
        expect(events).toEqual([
            { type: 'answerChange', questionIds: ['q1', 'q2'] },
        ])
        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(events).toHaveLength(1)
        question(paper, 'q1').clearAnswer()
        expect(events[1]).toEqual({ type: 'answerChange', questionIds: ['q1'] })
    })

    it('P0S2-T076 merges visibility, disabled, completion and autoIndex state', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        choice('q1', {
                            optionList: [
                                {
                                    id: 'q1-a',
                                    rules: {
                                        visiable: [
                                            { id: 'q2', visiable: false },
                                        ],
                                    },
                                },
                            ],
                        }),
                        choice('q2'),
                    ],
                },
            ],
        })
        const events: PaperEvent[] = []
        paper.subscribe('questionStateChange', (event) => events.push(event))

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(events).toEqual([
            { type: 'questionStateChange', questionIds: ['q1', 'q2'] },
        ])
        expect(question(paper, 'q2').visible).toBe(false)
    })

    it('P0S2-T077 emits changed page progress only and never emits for reads', async () => {
        const paper = await createPaper({
            pageList: [
                { pageId: 'page-1', questionList: [choice('q1')] },
                { pageId: 'page-2', questionList: [choice('q2')] },
            ],
        })
        const events: PaperEvent[] = []
        paper.subscribe('progressChange', (event) => events.push(event))
        paper.getProgress()
        paper.validate()
        paper.createSnapshot()
        expect(events).toEqual([])

        question(paper, 'q2').setAnswer({ default: ['q2-a'] })
        expect(events).toEqual([
            { type: 'progressChange', pageIds: ['page-2'] },
        ])
    })

    it('P0S2-T078 emits one structure event only for actual changes', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
            ],
        })
        const events: PaperEvent[] = []
        paper.subscribe('structureChange', (event) => events.push(event))

        paper.shuffle({
            page: false,
            question: true,
            option: false,
            random: () => 0,
        })
        expect(events).toEqual([
            {
                type: 'structureChange',
                pageIds: ['page-1'],
                questionIds: ['q2', 'q1'],
            },
        ])
        paper.moveExamplesToFront()
        expect(events).toHaveLength(1)
    })

    it('P0S2-T079 orders events, snapshots listeners and disposes instance subscriptions', async () => {
        const paper = await createPaper({
            pageList: [{ pageId: 'page-1', questionList: [choice('q1')] }],
        })
        const calls: string[] = []
        let unsubscribe: () => void = () => undefined
        unsubscribe = paper.subscribe('*', (event) => {
            calls.push(event.type)
            unsubscribe()
            paper.subscribe('*', () => calls.push('late'))
        })

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(calls).toEqual([
            'answerChange',
            'questionStateChange',
            'progressChange',
        ])
        unsubscribe()
        question(paper, 'q1').clearAnswer()
        expect(calls.filter((item) => item === 'late').length).toBeGreaterThan(
            0,
        )
        const beforeDispose = calls.length
        paper.dispose()
        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(calls).toHaveLength(beforeDispose)
    })

    it('P0S2-T080 treats direct Question and setAnswers as one transaction each', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
            ],
        })
        const events: PaperEvent[] = []
        paper.subscribe('answerChange', (event) => events.push(event))

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        paper.setAnswers({
            q1: { default: ['q1-b'] },
            q2: { default: ['q2-a'] },
        })
        expect(events).toEqual([
            { type: 'answerChange', questionIds: ['q1'] },
            { type: 'answerChange', questionIds: ['q1', 'q2'] },
        ])
    })

    it('P0S2-T079 queues callback writes until the current notification completes', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
            ],
        })
        const calls: string[] = []
        paper.subscribe('*', (event) => {
            calls.push(`${event.type}:${event.questionIds?.join(',') ?? ''}`)
            if (
                event.type === 'answerChange' &&
                event.questionIds?.[0] === 'q1'
            ) {
                question(paper, 'q2').setAnswer({ default: ['q2-a'] })
            }
        })

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(calls).toEqual([
            'answerChange:q1',
            'questionStateChange:q1',
            'progressChange:',
            'answerChange:q2',
            'questionStateChange:q2',
            'progressChange:',
        ])
        expect(paper.getAnswers()).toEqual({
            q1: { default: ['q1-a'] },
            q2: { default: ['q2-a'] },
        })
    })

    it('P0S2-T079 queues Paper write commands raised by listeners', async () => {
        const paper = await createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [choice('q1'), choice('q2')],
                },
            ],
        })
        const calls: string[] = []
        let queued = false
        paper.subscribe('*', (event) => {
            calls.push(`${event.type}:${event.questionIds?.join(',') ?? ''}`)
            if (!queued && event.type === 'answerChange') {
                queued = true
                paper.setAnswers({
                    q1: { default: ['q1-a'] },
                    q2: { default: ['q2-a'] },
                })
            }
        })

        question(paper, 'q1').setAnswer({ default: ['q1-a'] })
        expect(calls).toEqual([
            'answerChange:q1',
            'questionStateChange:q1',
            'progressChange:',
            'answerChange:q2',
            'questionStateChange:q2',
            'progressChange:',
        ])
    })
})
