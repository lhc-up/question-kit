import { describe, expect, it } from 'vitest'

type Blank = {
    readonly id: string
    readonly kind: string
    readonly allowEmpty: boolean
    readonly maxLength?: number
    readonly min?: number
    readonly max?: number
    readonly maxDecimalPlaces?: number
    readonly minDecimalPlaces?: number
    readonly options?: readonly string[]
}
type ParseResult = {
    readonly model: { readonly blanks: readonly Blank[] }
    readonly diagnostics: readonly { readonly code: string }[]
}
type BlankValidationResult = {
    readonly valid: boolean
    readonly issues: readonly {
        readonly rule: string
        readonly blankId: string
    }[]
}

async function parser(): Promise<(input: { html: string }) => ParseResult> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.parseStemModel).toBeTypeOf('function')
    return api.parseStemModel as (input: { html: string }) => ParseResult
}

async function validator(): Promise<
    (blank: Blank, value: unknown) => BlankValidationResult
> {
    const module: Record<string, unknown> =
        await import('../../src/stem/blank/validate.js').catch(() => ({}))
    expect(module.validateBlankValue).toBeTypeOf('function')
    return module.validateBlankValue as (
        blank: Blank,
        value: unknown,
    ) => BlankValidationResult
}

function element(id: string, data: Record<string, unknown>): string {
    const encoded = JSON.stringify(data).replaceAll('"', '&quot;')
    return `<div class="inputFrameBoxElement" inputid="${id}" data="${encoded}">_</div>`
}

describe('Blank compatibility and atomic rules RED', () => {
    it('P0S2-T081 maps all six historical blank kinds', async () => {
        const parseStemModel = await parser()
        const result = parseStemModel({
            html: [1, 2, 3, 4, 5, 6]
                .map((type) => element(`blank-${type}`, { type }))
                .join(''),
        })

        expect(result.model.blanks.map(({ kind }) => kind)).toEqual([
            'text',
            'number',
            'integer',
            'decimal',
            'select',
            'match',
        ])
    })

    it('P0S2-T081 diagnoses unknown kinds and defaults missing kinds to text', async () => {
        const parseStemModel = await parser()
        const result = parseStemModel({
            html: `${element('missing', {})}${element('unknown', { type: 999 })}`,
        })

        expect(result.model.blanks.map(({ kind }) => kind)).toEqual([
            'text',
            'text',
        ])
        expect(result.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-blank-kind',
        ])
    })

    it('P0S2-T082 prefers allowEmpty and never emits isNull', async () => {
        const parseStemModel = await parser()
        const result = parseStemModel({
            html: [
                element('new-wins', {
                    type: 1,
                    allowEmpty: false,
                    isNull: true,
                }),
                element('legacy', { type: 1, isNull: true }),
                element('default', { type: 1 }),
            ].join(''),
        })

        expect(result.model.blanks.map(({ allowEmpty }) => allowEmpty)).toEqual(
            [false, true, false],
        )
        expect(JSON.stringify(result.model)).not.toContain('isNull')
    })

    it('P0S2-T083 maps logical fields and drops presentation fields', async () => {
        const parseStemModel = await parser()
        const result = parseStemModel({
            html: [
                element('text', {
                    type: 1,
                    maxCharacter: '25',
                    width: 120,
                    style: 2,
                }),
                element('number', {
                    type: 2,
                    minValue: '-1.5',
                    maxValue: '9',
                    maxDecimalForNumber: false,
                }),
                element('decimal', {
                    type: 4,
                    decimalNum: 3,
                    minDecimalForFloat: 2,
                }),
                element('select', {
                    type: 5,
                    selectList: ['A', 'B'],
                    selectValueStr: 'A\nB',
                }),
            ].join(''),
        })

        expect(result.model.blanks).toEqual([
            { id: 'text', kind: 'text', allowEmpty: false, maxLength: 25 },
            {
                id: 'number',
                kind: 'number',
                allowEmpty: false,
                min: -1.5,
                max: 9,
            },
            {
                id: 'decimal',
                kind: 'decimal',
                allowEmpty: false,
                minDecimalPlaces: 2,
                maxDecimalPlaces: 3,
            },
            {
                id: 'select',
                kind: 'select',
                allowEmpty: false,
                options: ['A', 'B'],
            },
        ])
        expect(JSON.stringify(result.model)).not.toMatch(
            /width|style|selectValueStr|maxDecimalForNumber|decimalNum/u,
        )
    })

    it('P0S2-T083 diagnoses dirty constraints and keeps a safe subset', async () => {
        const parseStemModel = await parser()
        const result = parseStemModel({
            html: [
                element('range', { type: 2, minValue: 'bad', maxValue: '10' }),
                element('decimal', {
                    type: 4,
                    minDecimalForFloat: 4,
                    maxDecimalForFloat: 2,
                }),
                element('select', { type: 5, selectList: [] }),
            ].join(''),
        })

        expect(result.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-blank-constraint',
            'invalid-blank-constraint',
            'invalid-blank-constraint',
        ])
        expect(result.model.blanks[0]).not.toHaveProperty('min')
        expect(result.model.blanks[0]).toHaveProperty('max', 10)
        expect(result.model.blanks[1]).not.toHaveProperty('minDecimalPlaces')
        expect(result.model.blanks[1]).not.toHaveProperty('maxDecimalPlaces')
        expect(result.model.blanks[2]).toHaveProperty('options', [])
    })

    it('P0S2-T084 validates empty, text, numeric, select and match values', async () => {
        const validateBlankValue = await validator()
        const requiredText: Blank = {
            id: 'text',
            kind: 'text',
            allowEmpty: false,
            maxLength: 3,
        }

        expect(validateBlankValue(requiredText, '').issues[0]?.rule).toBe(
            'required-blank',
        )
        expect(validateBlankValue(requiredText, 'four').issues[0]?.rule).toBe(
            'blank-max-length',
        )
        expect(
            validateBlankValue({ ...requiredText, allowEmpty: true }, ''),
        ).toEqual({ valid: true, issues: [] })
        expect(
            validateBlankValue(
                {
                    id: 'number',
                    kind: 'number',
                    allowEmpty: false,
                    min: 10,
                    max: 20,
                    maxDecimalPlaces: 1,
                },
                '１２.５',
            ),
        ).toEqual({ valid: true, issues: [] })
        expect(
            validateBlankValue(
                { id: 'integer', kind: 'integer', allowEmpty: false },
                '1.5',
            ).issues[0]?.rule,
        ).toBe('invalid-integer')
        expect(
            validateBlankValue(
                {
                    id: 'decimal',
                    kind: 'decimal',
                    allowEmpty: false,
                    minDecimalPlaces: 2,
                    maxDecimalPlaces: 3,
                },
                '1.2',
            ).issues[0]?.rule,
        ).toBe('invalid-decimal-places')
        expect(
            validateBlankValue(
                {
                    id: 'select',
                    kind: 'select',
                    allowEmpty: false,
                    options: ['A'],
                },
                'B',
            ).issues[0]?.rule,
        ).toBe('invalid-selection')
        expect(
            validateBlankValue(
                { id: 'match', kind: 'match', allowEmpty: false },
                'option-id',
            ),
        ).toEqual({ valid: true, issues: [] })
    })
})
