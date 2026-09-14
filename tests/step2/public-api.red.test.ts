import { describe, expect, it } from 'vitest'

describe('Step 2 public API RED baseline', () => {
    it('P0S2-T055 exports the frozen runtime and pure-tool entry points', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')

        expect(api.QuestionType).toBeTypeOf('object')
        expect(api.createPaper).toBeTypeOf('function')
    })

    it('P0S2-T057 exposes all 17 stable question type values', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')

        expect(api.QuestionType).toEqual({
            SingleChoice: 1,
            MultipleChoice: 2,
            Table: 3,
            Completion: 4,
            ShortAnswer: 5,
            Ranking: 6,
            Inventory: 7,
            Paragraph: 8,
            Combination: 9,
            QuestionGroup: 10,
            Record: 11,
            Painting: 13,
            Writing: 14,
            Composition: 15,
            Judge: 17,
            Match: 18,
            Interactive: 19,
        })
    })

    it('P0S2-T059 exposes an atomic createPaper function', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')

        expect(api.createPaper).toBeTypeOf('function')
    })
})
