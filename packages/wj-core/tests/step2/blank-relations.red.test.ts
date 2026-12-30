import { describe, expect, it } from 'vitest'

type Blank = {
    readonly id: string
    readonly kind: string
    readonly allowEmpty: boolean
}
type RelationInput = { readonly expression: string; readonly message: string }
type CompileResult = {
    readonly ok: boolean
    readonly rules: readonly {
        readonly id: string
        readonly expression: unknown
        readonly blankIds: readonly string[]
        readonly message: string
    }[]
    readonly issues: readonly {
        readonly code: string
        readonly relationIndex: number
    }[]
}
type EvaluateResult = {
    readonly valid: boolean
    readonly failures: readonly {
        readonly ruleId: string
        readonly blankIds: readonly string[]
        readonly message: string
    }[]
}

async function relationApi() {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.compileBlankRelations).toBeTypeOf('function')
    expect(api.evaluateBlankRelations).toBeTypeOf('function')
    return api as unknown as {
        compileBlankRelations(
            inputs: readonly RelationInput[],
            blanks: readonly Blank[],
            context: {
                questionId: string
                sourcePath: readonly (string | number)[]
            },
        ): CompileResult
        evaluateBlankRelations(
            rules: CompileResult['rules'],
            values: ReadonlyMap<string, number>,
        ): EvaluateResult
    }
}

const numericBlanks: Blank[] = [
    { id: 'blank-a', kind: 'number', allowEmpty: false },
    { id: 'blank-b', kind: 'integer', allowEmpty: false },
    { id: 'blank-c', kind: 'decimal', allowEmpty: false },
]
const context = {
    questionId: 'question-1',
    sourcePath: ['pageList', 0, 'questionList', 0, 'strideList'],
} as const

describe('cross-blank relation compiler RED', () => {
    it('P0S2-T085 normalizes legacy stride fields without retaining select', async () => {
        const module: Record<string, unknown> =
            await import('../../src/stem/relation/compatibility.js').catch(
                () => ({}),
            )
        expect(module.normalizeLegacyBlankRelations).toBeTypeOf('function')
        const normalize = module.normalizeLegacyBlankRelations as (
            input: Record<string, unknown>,
            path: readonly (string | number)[],
        ) => {
            inputs: readonly RelationInput[]
            diagnostics: readonly { code: string }[]
        }

        expect(
            normalize(
                {
                    isStrided: false,
                    strideList: [
                        {
                            value: '【1】>0',
                            select: '【1】',
                            errorMessage: 'positive',
                        },
                    ],
                },
                ['question'],
            ),
        ).toEqual({ inputs: [], diagnostics: [] })

        const enabled = normalize(
            {
                isStrided: true,
                strideList: [
                    {
                        value: '【1】>0',
                        select: '【1】',
                        errorMessage: 'positive',
                    },
                    null,
                ],
            },
            ['question'],
        )
        expect(enabled.inputs).toEqual([
            { expression: '【1】>0', message: 'positive' },
        ])
        expect(JSON.stringify(enabled.inputs)).not.toContain('select')
        expect(enabled.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-blank-relation',
        ])

        expect(
            normalize({ isStrided: true, strideList: 'invalid' }, ['question'])
                .diagnostics[0]?.code,
        ).toBe('invalid-blank-relations')
    })

    it('P0S2-T085 normalizes historical operators and binds positions to blank ids', async () => {
        const { compileBlankRelations } = await relationApi()
        const result = compileBlankRelations(
            [
                {
                    expression: '（【１】＋2）×3≥【２】÷2',
                    message: 'invalid relation',
                },
            ],
            numericBlanks,
            context,
        )

        expect(result.ok).toBe(true)
        expect(result.issues).toEqual([])
        expect(result.rules).toHaveLength(1)
        expect(result.rules[0]?.blankIds).toEqual(['blank-a', 'blank-b'])
        expect(JSON.stringify(result.rules[0]?.expression)).toContain('blank-a')
        expect(JSON.stringify(result.rules[0]?.expression)).not.toContain('【')
    })

    it('P0S2-T087 accepts only the frozen expression whitelist', async () => {
        const { compileBlankRelations } = await relationApi()
        const valid = [
            '【1】+2>【2】',
            '-【1】<=+【2】',
            '【1】=【2】',
            '【1】!=【2】',
        ]

        for (const expression of valid) {
            expect(
                compileBlankRelations(
                    [{ expression, message: expression }],
                    numericBlanks,
                    context,
                ).ok,
            ).toBe(true)
        }

        for (const expression of [
            'sqrt(【1】)>0',
            'obj.value>0',
            '[1]>【1】',
            'x=1',
            '【1】>0&&【2】>0',
            '"1">0',
            '【1】<【2】<【3】',
        ]) {
            expect(
                compileBlankRelations(
                    [{ expression, message: expression }],
                    numericBlanks,
                    context,
                ).ok,
            ).toBe(false)
        }
    })

    it('P0S2-T087 rejects unknown and non-numeric blank references', async () => {
        const { compileBlankRelations } = await relationApi()
        const blanks = [
            ...numericBlanks,
            { id: 'text', kind: 'text', allowEmpty: false },
        ]

        expect(
            compileBlankRelations(
                [{ expression: '【4】>0', message: 'text' }],
                blanks,
                context,
            ).issues[0]?.code,
        ).toBe('unsupported-blank-kind')
        expect(
            compileBlankRelations(
                [{ expression: '【9】>0', message: 'unknown' }],
                blanks,
                context,
            ).issues[0]?.code,
        ).toBe('unknown-blank-reference')
    })

    it('P0S2-T088 enforces fixed expression limits and constant division by zero', async () => {
        const { compileBlankRelations } = await relationApi()

        expect(
            compileBlankRelations(
                [{ expression: `${'1+'.repeat(1_100)}1>0`, message: 'long' }],
                numericBlanks,
                context,
            ).issues[0]?.code,
        ).toBe('expression-limit-exceeded')
        expect(
            compileBlankRelations(
                [{ expression: '【1】/0>1', message: 'zero' }],
                numericBlanks,
                context,
            ).issues[0]?.code,
        ).toBe('constant-division-by-zero')
    })

    it('P0S2-T096 returns a deterministic legal subset and all issues', async () => {
        const { compileBlankRelations } = await relationApi()
        const inputs = [
            { expression: '【1】>=【2】', message: 'first' },
            { expression: '', message: 'empty' },
            { expression: '【1】<【2】', message: '' },
        ]

        const first = compileBlankRelations(inputs, numericBlanks, context)
        const second = compileBlankRelations(inputs, numericBlanks, context)

        expect(first.ok).toBe(false)
        expect(first.ok).toBe(first.issues.length === 0)
        expect(first.rules).toHaveLength(1)
        expect(first.issues.map(({ code }) => code)).toEqual([
            'empty-expression',
            'empty-message',
        ])
        expect(first).toEqual(second)
        expect(first.rules[0]?.id).not.toContain('first')
    })

    it('P0S2-T086 exposes only Core expression nodes', async () => {
        const { compileBlankRelations } = await relationApi()
        const result = compileBlankRelations(
            [{ expression: '【1】+1>【2】', message: 'core ast' }],
            numericBlanks,
            context,
        )
        const serialized = JSON.stringify(result.rules)

        expect(serialized).toContain('arithmetic')
        expect(serialized).toContain('comparison')
        expect(serialized).not.toMatch(/BinaryExpression|Identifier|Literal/u)
    })
})

describe('cross-blank relation evaluator RED', () => {
    it('P0S2-T091 evaluates valid relations and treats missing or division by zero as failure', async () => {
        const { compileBlankRelations, evaluateBlankRelations } =
            await relationApi()
        const compiled = compileBlankRelations(
            [
                { expression: '【1】>=【2】', message: 'ordered' },
                { expression: '【1】/【3】>1', message: 'ratio' },
            ],
            numericBlanks,
            context,
        )

        expect(
            evaluateBlankRelations(
                compiled.rules,
                new Map([
                    ['blank-a', 10],
                    ['blank-b', 5],
                    ['blank-c', 2],
                ]),
            ),
        ).toEqual({ valid: true, failures: [] })
        expect(
            evaluateBlankRelations(
                compiled.rules,
                new Map([
                    ['blank-a', 10],
                    ['blank-b', 5],
                    ['blank-c', 0],
                ]),
            ).failures.map(({ message }) => message),
        ).toEqual(['ratio'])
        expect(
            evaluateBlankRelations(compiled.rules, new Map()).failures,
        ).toHaveLength(2)
    })

    it('P0S2-T092 returns every failed rule with stable referenced blank ids', async () => {
        const { compileBlankRelations, evaluateBlankRelations } =
            await relationApi()
        const compiled = compileBlankRelations(
            [
                { expression: '【1】<【2】', message: 'first failure' },
                { expression: '【2】<【3】', message: 'second failure' },
            ],
            numericBlanks,
            context,
        )
        const result = evaluateBlankRelations(
            compiled.rules,
            new Map([
                ['blank-a', 3],
                ['blank-b', 2],
                ['blank-c', 1],
            ]),
        )

        expect(result.valid).toBe(false)
        expect(result.failures.map(({ blankIds }) => blankIds)).toEqual([
            ['blank-a', 'blank-b'],
            ['blank-b', 'blank-c'],
        ])
    })
})
