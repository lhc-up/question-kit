import { describe, expect, it } from 'vitest'
import { createRuleEngine } from '../../src/rules/engine.js'

const questions = [
    { id: 'question-1', optionIds: ['option-1', 'option-1-b'] },
    { id: 'question-2', optionIds: ['option-2'] },
    { id: 'question-3', optionIds: ['option-3'] },
    { id: 'question-4', optionIds: ['option-4'] },
    { id: 'question-5', optionIds: ['option-5-a', 'option-5-b'] },
] as const

describe('RuleEngine RED', () => {
    it('P0S2-T025 applies target over show over hide over initial state', () => {
        const visibilityEngine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1',
                    optionLogic: 'or',
                    rules: {
                        visible: [{ id: 'question-3', visible: true }],
                        relate: [],
                    },
                },
                {
                    sourceQuestionId: 'question-2',
                    sourceOptionId: 'option-2',
                    optionLogic: 'or',
                    rules: {
                        visible: [{ id: 'question-3', visible: false }],
                        relate: [],
                    },
                },
            ],
        })

        const initial = visibilityEngine.evaluate({ selectedOptionIds: [] })
        expect(initial.visibleQuestionIds).toEqual([
            'question-1',
            'question-2',
            'question-4',
            'question-5',
        ])

        const visibilityConflict = visibilityEngine.evaluate({
            selectedOptionIds: ['option-1', 'option-2'],
        })
        expect(visibilityConflict.visibleQuestionIds).toContain('question-3')

        const targetEngine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1',
                    optionLogic: 'or',
                    rules: { target: 'question-5', visible: [], relate: [] },
                },
            ],
        })
        const withTarget = targetEngine.evaluate({
            selectedOptionIds: ['option-1'],
        })
        expect(withTarget.visibleQuestionIds).toEqual([
            'question-1',
            'question-5',
        ])
    })

    it('P0S2-T063 activates and cancels relate rules by current facts', () => {
        const engine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1',
                    optionLogic: 'or',
                    rules: {
                        visible: [],
                        relate: [
                            {
                                id: 'question-5',
                                disabled: ['option-5-a', 'option-5-b'],
                            },
                        ],
                    },
                },
            ],
        })

        expect(
            engine.evaluate({ selectedOptionIds: ['option-1'] })
                .disabledOptionIds,
        ).toEqual(['option-5-a', 'option-5-b'])
        expect(
            engine.evaluate({ selectedOptionIds: ['option-1', 'option-2'] }),
        ).toEqual(
            engine.evaluate({ selectedOptionIds: ['option-2', 'option-1'] }),
        )
        expect(
            engine.evaluate({ selectedOptionIds: [] }).disabledOptionIds,
        ).toEqual([])
    })

    it('P0S2-T064 scopes optionLogic to same-source same-value visibility groups', () => {
        const engine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1',
                    optionLogic: 'and',
                    rules: {
                        visible: [{ id: 'question-3', visible: true }],
                        relate: [],
                    },
                },
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1-b',
                    optionLogic: 'and',
                    rules: {
                        visible: [
                            { id: 'question-3', visible: true },
                            { id: 'question-3', visible: false },
                        ],
                        relate: [],
                    },
                },
                {
                    sourceQuestionId: 'question-2',
                    sourceOptionId: 'option-2',
                    optionLogic: 'or',
                    rules: {
                        visible: [{ id: 'question-3', visible: true }],
                        relate: [],
                    },
                },
            ],
        })

        expect(
            engine.evaluate({ selectedOptionIds: ['option-1'] })
                .visibleQuestionIds,
        ).not.toContain('question-3')
        expect(
            engine.evaluate({ selectedOptionIds: ['option-1', 'option-1-b'] })
                .visibleQuestionIds,
        ).toContain('question-3')
        expect(
            engine.evaluate({
                selectedOptionIds: ['option-2'],
                activeSourceQuestionIds: ['question-2'],
            }).visibleQuestionIds,
        ).toContain('question-3')
    })

    it('P0S2-T065 diagnoses unknown references without retaining Question objects', () => {
        const engine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-1',
                    sourceOptionId: 'option-1',
                    optionLogic: 'or',
                    rules: {
                        target: 'missing-question',
                        visible: [{ id: 'missing-question', visible: true }],
                        relate: [
                            { id: 'question-5', disabled: ['missing-option'] },
                        ],
                    },
                },
            ],
        })

        expect(engine.diagnostics.map(({ code }) => code)).toEqual([
            'unknown-rule-question',
            'unknown-rule-question',
            'unknown-rule-option',
        ])
        expect(
            engine.evaluate({ selectedOptionIds: ['option-1'] }),
        ).toMatchObject({
            visibleQuestionIds: [
                'question-1',
                'question-2',
                'question-3',
                'question-4',
                'question-5',
            ],
            disabledOptionIds: [],
        })
        expect(JSON.stringify(engine)).not.toContain('questionList')
    })

    it('P0S2-T026 rejects backward edges before they can form a cycle', () => {
        const engine = createRuleEngine({
            questions,
            sources: [
                {
                    sourceQuestionId: 'question-2',
                    sourceOptionId: 'option-2',
                    optionLogic: 'or',
                    rules: {
                        target: 'question-1',
                        visible: [{ id: 'question-1', visible: false }],
                        relate: [{ id: 'question-1', disabled: ['option-1'] }],
                    },
                },
            ],
        })

        expect(engine.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-rule-direction',
            'invalid-rule-direction',
            'invalid-rule-direction',
        ])
        expect(
            engine.evaluate({ selectedOptionIds: ['option-2'] }),
        ).toMatchObject({
            disabledOptionIds: [],
        })
    })
})
