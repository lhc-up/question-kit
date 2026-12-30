import { describe, expect, it } from 'vitest'

type Diagnostic = {
    readonly code: string
    readonly paths: readonly (readonly (string | number)[])[]
}

type RuntimeOption = {
    readonly id: string
    readonly stemModel?: { readonly blanks: readonly { readonly id: string }[] }
}
type RuntimeQuestion = {
    readonly id: string
    readonly type: number
    readonly required: boolean
    readonly raw: Readonly<Record<string, unknown>>
    readonly optionList: readonly RuntimeOption[]
    readonly stemModel?: {
        readonly blanks: readonly { readonly id: string }[]
        readonly relations: readonly unknown[]
    }
}
type RuntimePage = {
    readonly pageId: string
    readonly questionList: readonly RuntimeQuestion[]
}
type RuntimePaper = {
    readonly pageList: readonly RuntimePage[]
    readonly normalizationDiagnostics: readonly Diagnostic[]
    dispose(): void
}
type CreatePaper = (
    input: unknown,
    options?: {
        hiddenAnswerPolicy?: 'clear' | 'keep'
        initialTimestamp?: number
    },
) => RuntimePaper

async function getCreatePaper(): Promise<CreatePaper> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.createPaper).toBeTypeOf('function')
    return api.createPaper as CreatePaper
}

const singleChoice = (
    overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
    id: 'question-1',
    type: 1,
    optionList: [
        { id: 'option-1', text: 'One' },
        { id: 'option-2', text: 'Two' },
    ],
    ...overrides,
})

describe('Paper schema ingestion RED', () => {
    it('P0S2-T001 rejects invalid roots without returning a Paper', async () => {
        const createPaper = await getCreatePaper()

        expect(() => createPaper(null)).toThrow(TypeError)
        expect(() => createPaper({})).toThrow(TypeError)
        expect(() => createPaper({ pageList: {} })).toThrow(TypeError)
    })

    it('P0S2-T002 skips invalid nodes and localizes diagnostics', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                null,
                { pageId: 'page-empty', questionList: 'invalid' },
                {
                    pageId: 'page-valid',
                    questionList: [null, singleChoice()],
                },
            ],
        })

        expect(paper.pageList).toHaveLength(2)
        expect(paper.pageList[0]?.questionList).toEqual([])
        expect(paper.pageList[1]?.questionList.map(({ id }) => id)).toEqual([
            'question-1',
        ])
        expect(paper.normalizationDiagnostics.map(({ code }) => code)).toEqual([
            'invalid-page',
            'invalid-question-list',
            'invalid-question',
        ])
        expect(paper.normalizationDiagnostics[0]?.paths).toEqual([
            ['pageList', 0],
        ])
    })

    it('P0S2-T004 generates stable ids from original paths', async () => {
        const createPaper = await getCreatePaper()
        const input = {
            pageList: [
                {
                    questionList: [
                        singleChoice({
                            id: undefined,
                            optionList: [{ text: 'One' }, { text: 'Two' }],
                        }),
                    ],
                },
            ],
        }

        const first = createPaper(input)
        const second = createPaper(input)
        const firstQuestion = first.pageList[0]?.questionList[0]
        const secondQuestion = second.pageList[0]?.questionList[0]

        expect(first.pageList[0]?.pageId).toBe(second.pageList[0]?.pageId)
        expect(firstQuestion?.id).toBe(secondQuestion?.id)
        expect(firstQuestion?.optionList.map(({ id }) => id)).toEqual(
            secondQuestion?.optionList.map(({ id }) => id),
        )
        expect(
            new Set(firstQuestion?.optionList.map(({ id }) => id)).size,
        ).toBe(2)
    })

    it('P0S2-T005 preserves first duplicate ids and replaces later ids', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                { pageId: 'same-page', questionList: [singleChoice()] },
                {
                    pageId: 'same-page',
                    questionList: [
                        singleChoice({
                            optionList: [
                                { id: 'same-option' },
                                { id: 'same-option' },
                            ],
                        }),
                    ],
                },
            ],
        })

        expect(paper.pageList[0]?.pageId).toBe('same-page')
        expect(paper.pageList[1]?.pageId).not.toBe('same-page')
        expect(paper.pageList[0]?.questionList[0]?.id).toBe('question-1')
        expect(paper.pageList[1]?.questionList[0]?.id).not.toBe('question-1')
        expect(paper.pageList[1]?.questionList[0]?.optionList[0]?.id).toBe(
            'same-option',
        )
        expect(paper.pageList[1]?.questionList[0]?.optionList[1]?.id).not.toBe(
            'same-option',
        )
        expect(
            paper.normalizationDiagnostics.filter(
                ({ code }) => code === 'duplicate-id',
            ),
        ).toHaveLength(3)
    })

    it('P0S2-T006 preserves unknown raw data without retaining input references', async () => {
        const createPaper = await getCreatePaper()
        const marker = { nested: ['original'] }
        const input = {
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [singleChoice({ customMarker: marker })],
                },
            ],
        }
        const paper = createPaper(input)

        marker.nested[0] = 'changed'
        expect(paper.pageList[0]?.questionList[0]?.raw.customMarker).toEqual({
            nested: ['original'],
        })
        expect(input.pageList[0]?.questionList[0]?.customMarker).toBe(marker)
    })

    it('P0S2-T007 keeps an invalid-option-list question non-answerable with diagnostics', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [singleChoice({ optionList: 'invalid' })],
                },
            ],
        })

        expect(paper.pageList[0]?.questionList[0]?.optionList).toEqual([])
        expect(
            paper.normalizationDiagnostics.map(({ code }) => code),
        ).toContain('invalid-option-list')
    })

    it('P0S2-T008 normalizes required defaults and invalid values', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        singleChoice({ id: 'missing-required' }),
                        singleChoice({ id: 'required', isMustAnswer: true }),
                        singleChoice({ id: 'optional', isMustAnswer: false }),
                        singleChoice({
                            id: 'invalid-required',
                            isMustAnswer: 'yes',
                        }),
                    ],
                },
            ],
        })

        expect(
            paper.pageList[0]?.questionList.map(({ required }) => required),
        ).toEqual([true, true, false, true])
        expect(
            paper.normalizationDiagnostics.filter(
                ({ code }) => code === 'invalid-required',
            ),
        ).toHaveLength(1)
    })

    it('P0S2-T009 isolates diagnostics and disposal between Paper instances', async () => {
        const createPaper = await getCreatePaper()
        const input = { pageList: [{ questionList: [singleChoice()] }] }
        const first = createPaper(input)
        const second = createPaper(input)

        expect(first).not.toBe(second)
        expect(first.normalizationDiagnostics).not.toBe(
            second.normalizationDiagnostics,
        )
        expect(() => first.dispose()).not.toThrow()
        expect(second.pageList).toHaveLength(1)
    })

    it('P0S2-T058 enforces each whole-Paper id namespace independently', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'shared',
                    questionList: [
                        singleChoice({
                            id: 'shared',
                            optionList: [{ id: 'shared' }, { id: 'option-2' }],
                            isShowOtherOption: true,
                            otherOptionData: {
                                id: 'other-1',
                                html: '<div class="inputFrameBoxElement" inputid="shared">_</div>',
                            },
                        }),
                        singleChoice({
                            id: 'question-2',
                            optionList: [{ id: 'shared' }],
                            isShowOtherOption: true,
                            otherOptionData: {
                                id: 'other-2',
                                html: '<div class="inputFrameBoxElement" inputid="shared">_</div>',
                            },
                        }),
                    ],
                },
            ],
        })

        expect(paper.pageList[0]?.pageId).toBe('shared')
        expect(paper.pageList[0]?.questionList[0]?.id).toBe('shared')
        expect(paper.pageList[0]?.questionList[0]?.optionList[0]?.id).toBe(
            'shared',
        )
        expect(paper.pageList[0]?.questionList[1]?.optionList[0]?.id).not.toBe(
            'shared',
        )
        const firstBlank =
            paper.pageList[0]?.questionList[0]?.optionList.at(-1)?.stemModel
                ?.blanks[0]?.id
        const secondBlank =
            paper.pageList[0]?.questionList[1]?.optionList.at(-1)?.stemModel
                ?.blanks[0]?.id
        expect(firstBlank).toBe('shared')
        expect(secondBlank).toBeTypeOf('string')
        expect(secondBlank).not.toBe('shared')
    })

    it('P0S2-T059 accepts only the frozen creation options at runtime', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper(
            {
                pageList: [
                    { pageId: 'page-1', questionList: [singleChoice()] },
                ],
            },
            { hiddenAnswerPolicy: 'keep', initialTimestamp: 1_700_000_000_000 },
        )

        expect(paper.pageList).toHaveLength(1)
        expect(paper.normalizationDiagnostics).toEqual([])
    })

    it('P0S2-T102 composes a parsed title StemModel in the question definition', async () => {
        const createPaper = await getCreatePaper()
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'page-1',
                    questionList: [
                        singleChoice({
                            title: {
                                html: '<p>Title <span class="inputFrameBoxElement" inputid="title-blank">_</span></p>',
                            },
                        }),
                    ],
                },
            ],
        })

        expect(paper.pageList[0]?.questionList[0]?.stemModel).toEqual({
            blanks: [
                {
                    id: 'title-blank',
                    kind: 'text',
                    allowEmpty: false,
                },
            ],
            relations: [],
        })
    })
})
