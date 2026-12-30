import { describe, expect, it } from 'vitest'
import { createPaper } from '../../src/index.js'

function input(overrides: Record<string, unknown> = {}) {
    return {
        pageList: [
            {
                pageId: 'page-1',
                questionList: [
                    {
                        id: 'question-1',
                        type: 1,
                        optionList: [{ id: 'option-1' }],
                        ...overrides,
                    },
                ],
            },
        ],
    }
}

describe('failure channel contracts', () => {
    it('P0S2-T049 keeps validation, diagnostics and exceptions distinct', () => {
        const paper = createPaper(input({ isMustAnswer: 'dirty' }))
        const validation = paper.validate()
        const diagnostic = paper.normalizationDiagnostics[0]

        expect(validation.issues[0]).toMatchObject({
            rule: 'required-selection',
            questionId: 'question-1',
        })
        expect(diagnostic).toMatchObject({ code: 'invalid-required' })
        expect(diagnostic).not.toHaveProperty('rule')
        expect(() => createPaper(null as never)).toThrow(TypeError)
    })

    it('P0S2-T050 gives every diagnostic stable nonempty paths and only contracted fields', () => {
        const paper = createPaper(input({ optionList: 'dirty' }))
        const result = paper.setAnswers({ unknown: { default: ['missing'] } })
        for (const diagnostic of [
            ...paper.normalizationDiagnostics,
            ...result.diagnostics,
        ]) {
            expect(diagnostic.code.length).toBeGreaterThan(0)
            expect(diagnostic.paths.length).toBeGreaterThan(0)
            expect(diagnostic.paths.every((path) => path.length > 0)).toBe(true)
            expect(Object.keys(diagnostic).sort()).toEqual(
                Object.keys(diagnostic)
                    .filter((key) =>
                        [
                            'code',
                            'message',
                            'paths',
                            'pageId',
                            'questionId',
                        ].includes(key),
                    )
                    .sort(),
            )
        }
    })

    it('P0S2-T051 exposes diagnostics per call without an accumulated pool', () => {
        const paper = createPaper(input({ isMustAnswer: 'dirty' }))
        const initial = [...paper.normalizationDiagnostics]
        const question = paper.pageList[0]?.questionList[0]
        const command = question?.setAnswer({ default: ['missing'] })
        const snapshot = paper.createSnapshot()
        snapshot.pageList[0]?.questionList[0]?.optionIdList?.concat('missing')
        const restore = paper.restoreSnapshot(snapshot)

        expect(command?.diagnostics.map(({ code }) => code)).toEqual([
            'unknown-option',
        ])
        expect(restore.diagnostics).toEqual([])
        expect(paper.normalizationDiagnostics).toEqual(initial)
    })

    it('P0S2-T052 throws for contract misuse and preserves pre-command state', () => {
        const paper = createPaper(
            input({ optionList: [{ id: 'option-1' }, { id: 'option-2' }] }),
        )
        const before = paper.createSnapshot()
        expect(() =>
            paper.shuffle({
                page: true,
                question: true,
                option: true,
                random: () => Number.NaN,
            }),
        ).toThrow(RangeError)
        expect(paper.createSnapshot().pageList).toEqual(before.pageList)
    })

    it('P0S2-T053 localizes dirty nodes and unknown rules without blocking Paper', () => {
        const paper = createPaper({
            pageList: [
                null,
                {
                    pageId: 'page-1',
                    questionList: [
                        {
                            id: 'question-1',
                            type: 1,
                            optionList: [
                                {
                                    id: 'option-1',
                                    rules: { show: ['missing-question'] },
                                },
                            ],
                        },
                    ],
                },
            ],
        } as never)
        expect(paper.pageList).toHaveLength(1)
        expect(paper.pageList[0]?.questionList).toHaveLength(1)
        expect(paper.normalizationDiagnostics.map(({ code }) => code)).toEqual([
            'invalid-page',
            'unknown-rule-question',
        ])
    })
})
