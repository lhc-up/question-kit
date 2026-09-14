import { describe, expect, it } from 'vitest'

type Answer = Record<string, unknown>
type Question = {
    readonly id: string
    readonly visible: boolean
    getAnswer(): Answer | undefined
    getLegalAnswer(): Answer | undefined
    setAnswer(answer?: Answer): { diagnostics: readonly { code: string }[] }
    clearAnswer(): { diagnostics: readonly { code: string }[] }
    isAnswered(): boolean
    isComplete(): boolean
    validate(): {
        valid: boolean
        issues: readonly {
            rule: string
            questionId: string
            paths: readonly (readonly (string | number)[])[]
            message: string
        }[]
    }
}

async function createQuestion(overrides: Record<string, unknown> = {}) {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.createPaper).toBeTypeOf('function')
    const createPaper = api.createPaper as (input: unknown) => {
        pageList: readonly { questionList: readonly Question[] }[]
    }
    const paper = createPaper({
        pageList: [
            {
                pageId: 'page-1',
                questionList: [
                    {
                        id: 'question-1',
                        type: 1,
                        optionList: [
                            { id: 'option-1', text: 'One' },
                            { id: 'option-2', text: 'Two' },
                        ],
                        ...overrides,
                    },
                ],
            },
        ],
    })
    const question = paper.pageList[0]?.questionList[0]
    expect(question).toBeDefined()
    expect(question?.setAnswer).toBeTypeOf('function')
    return question as Question
}

const otherOption = {
    isShowOtherOption: true,
    otherOptionData: {
        id: 'option-other',
        html: [
            '<div class="inputFrameBoxElement" inputid="blank-text" data="{&quot;type&quot;:1,&quot;maxCharacter&quot;:3}">_</div>',
            '<div class="inputFrameBoxElement" inputid="blank-number" data="{&quot;type&quot;:2,&quot;minValue&quot;:1}">_</div>',
        ].join(''),
    },
}

const relatedOtherOption = {
    isShowOtherOption: true,
    otherOptionData: {
        id: 'option-other',
        html: [
            '<div class="inputFrameBoxElement" inputid="left" data="{&quot;type&quot;:2}">_</div>',
            '<div class="inputFrameBoxElement" inputid="right" data="{&quot;type&quot;:2}">_</div>',
            '<div class="inputFrameBoxElement" inputid="note" data="{&quot;type&quot;:1}">_</div>',
        ].join(''),
        isStrided: true,
        strideList: [
            {
                value: '\u30101\u3011 + \u30102\u3011 = 10',
                errorMessage: 'The sum must equal ten',
            },
        ],
    },
}

describe('SingleChoice answer lifecycle RED', () => {
    it('P0S2-T010 sets, reads and clears isolated answer values', async () => {
        const question = await createQuestion()
        const answer = { default: ['option-1'] }

        expect(question.setAnswer(answer).diagnostics).toEqual([])
        answer.default[0] = 'option-2'
        expect(question.getAnswer()).toEqual({ default: ['option-1'] })
        const read = question.getAnswer() as { default: string[] }
        read.default[0] = 'option-2'
        expect(question.getAnswer()).toEqual({ default: ['option-1'] })
        expect(question.clearAnswer()).toEqual({ diagnostics: [] })
        expect(question.getAnswer()).toBeUndefined()
        expect(question.setAnswer(undefined)).toEqual({ diagnostics: [] })
    })

    it('P0S2-T011 ignores unknown and multiple selections', async () => {
        const question = await createQuestion()

        expect(
            question.setAnswer({ default: ['unknown'] }).diagnostics[0]?.code,
        ).toBe('unknown-option')
        expect(question.getAnswer()).toBeUndefined()
        expect(
            question.setAnswer({ default: ['option-1', 'option-2'] })
                .diagnostics[0]?.code,
        ).toBe('invalid-selection')
        expect(question.getAnswer()).toBeUndefined()
    })

    it('P0S2-T012 distinguishes answered and complete for other blanks', async () => {
        const question = await createQuestion(otherOption)

        question.setAnswer({ default: ['option-other'] })
        expect(question.isAnswered()).toBe(true)
        expect(question.isComplete()).toBe(false)

        question.setAnswer({
            default: ['option-other'],
            'blank-text': 'abc',
            'blank-number': '2',
        })
        expect(question.isComplete()).toBe(true)
    })

    it('P0S2-T013 applies valid parts and diagnoses unknown keys or values', async () => {
        const question = await createQuestion(otherOption)
        const result = question.setAnswer({
            default: ['option-other'],
            'blank-text': 'abc',
            'blank-number': { invalid: true },
            unknown: 'value',
        })

        expect(result.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-blank-value',
            'unknown-answer-key',
        ])
        expect(question.getAnswer()).toEqual({
            default: ['option-other'],
            'blank-text': 'abc',
        })
    })

    it('P0S2-T014 keeps answered, complete, valid and legal states independent', async () => {
        const question = await createQuestion({
            ...otherOption,
            isMustAnswer: false,
        })

        expect(question.validate()).toMatchObject({
            valid: false,
            issues: [{ rule: 'required-selection', paths: [['default']] }],
        })
        expect(question.isAnswered()).toBe(false)
        expect(question.isComplete()).toBe(false)
        expect(question.getLegalAnswer()).toBeUndefined()

        question.setAnswer({ default: ['option-1'] })
        expect(question.isAnswered()).toBe(true)
        expect(question.isComplete()).toBe(true)
        expect(question.validate().valid).toBe(true)

        question.setAnswer({ default: ['option-other'] })
        expect(question.isAnswered()).toBe(true)
        expect(question.isComplete()).toBe(false)
        expect(question.validate().valid).toBe(false)
        expect(question.getLegalAnswer()).toEqual({ default: ['option-other'] })
    })

    it('P0S2-T015 returns every issue in stable order with isolated results', async () => {
        const question = await createQuestion(otherOption)
        question.setAnswer({
            default: ['option-other'],
            'blank-text': 'long',
        })

        const result = question.validate()
        expect(result.issues.map(({ rule }) => rule)).toEqual([
            'blank-max-length',
            'required-blank',
        ])
        expect(() =>
            (
                result.issues as unknown as {
                    paths: (string | number)[][]
                }[]
            )[0]?.paths.push(['changed']),
        ).toThrow()
        expect(question.validate().issues.map(({ rule }) => rule)).toEqual([
            'blank-max-length',
            'required-blank',
        ])
    })

    it('P0S2-T016 returns stable default and schema-provided messages', async () => {
        const question = await createQuestion(relatedOtherOption)

        expect(question.validate().issues[0]?.message).toBe('Select an option')
        question.setAnswer({
            default: ['option-other'],
            left: '2',
            right: '3',
            note: 'kept',
        })
        expect(question.validate().issues[0]?.message).toBe(
            'The sum must equal ten',
        )
    })

    it('P0S2-T017 returns every related answer path on one issue', async () => {
        const question = await createQuestion(relatedOtherOption)
        question.setAnswer({
            default: ['option-other'],
            left: '2',
            right: '3',
            note: 'kept',
        })

        expect(question.validate()).toEqual({
            valid: false,
            issues: [
                {
                    rule: 'blank-relation',
                    questionId: 'question-1',
                    paths: [['left'], ['right']],
                    message: 'The sum must equal ten',
                },
            ],
        })
    })

    it('P0S2-T018 keeps valid independent answer points in legal answer', async () => {
        const question = await createQuestion(otherOption)
        question.setAnswer({
            default: ['option-other'],
            'blank-text': 'abc',
            'blank-number': 'not-a-number',
        })

        expect(question.getAnswer()).toEqual({
            default: ['option-other'],
            'blank-text': 'abc',
            'blank-number': 'not-a-number',
        })
        expect(question.getLegalAnswer()).toEqual({
            default: ['option-other'],
            'blank-text': 'abc',
        })
        expect(question.isComplete()).toBe(true)
        expect(question.validate().valid).toBe(false)
    })

    it('P0S2-T019 keeps question validity independent from required participation', async () => {
        const required = await createQuestion({ isMustAnswer: true })
        const optional = await createQuestion({ isMustAnswer: false })

        expect(required.validate()).toEqual(optional.validate())
        expect(required.getLegalAnswer()).toBeUndefined()
        expect(optional.getLegalAnswer()).toBeUndefined()
    })

    it('P0S2-T091 gives atomic validation precedence over relations', async () => {
        const question = await createQuestion(relatedOtherOption)

        question.setAnswer({
            default: ['option-other'],
            left: 'not-a-number',
            right: '8',
            note: 'kept',
        })
        expect(question.validate().issues.map(({ rule }) => rule)).toEqual([
            'invalid-number',
        ])
    })

    it('P0S2-T092 removes all failed-relation points from the legal projection', async () => {
        const question = await createQuestion(relatedOtherOption)

        question.setAnswer({
            default: ['option-other'],
            left: '2',
            right: '3',
            note: 'kept',
        })
        expect(question.validate()).toMatchObject({
            valid: false,
            issues: [
                {
                    rule: 'blank-relation',
                    paths: [['left'], ['right']],
                    message: 'The sum must equal ten',
                },
            ],
        })
        expect(question.getLegalAnswer()).toEqual({
            default: ['option-other'],
            note: 'kept',
        })
    })
})
