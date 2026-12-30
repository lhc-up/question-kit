import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import {
    compileBlankRelations,
    createPaper,
    evaluateBlankRelations,
    parseStemModel,
} from '../../src/index.js'

const blanks = [
    { id: 'a', kind: 'number', allowEmpty: false },
    { id: 'b', kind: 'number', allowEmpty: false },
] as const
const context = { questionId: 'q1', sourcePath: ['strideList'] } as const

function seeded(seed: number): () => number {
    let state = seed >>> 0
    return () => {
        state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0
        return state / 4_294_967_296
    }
}

describe('parser hardening and portability', () => {
    it('P0S2-T072 keeps HTML knowledge out of Paper and runtime orchestration', async () => {
        const paperSource = await readFile(
            new URL('../../src/normalization/paper.ts', import.meta.url),
            'utf8',
        )
        const runtimeSource = await readFile(
            new URL('../../src/model/paper.ts', import.meta.url),
            'utf8',
        )
        expect(paperSource).not.toContain('parseStemModel')
        expect(runtimeSource).not.toContain('parseStemModel')
    })

    it('P0S2-T073 P0S2-T093 matches pure tools with QuestionDefinition output', () => {
        const richText = {
            html: '<div class="inputFrameBoxElement" inputid="a" data="{&quot;type&quot;:2}">_</div>',
        }
        const direct = parseStemModel(richText)
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'p1',
                    questionList: [
                        {
                            id: 'q1',
                            type: 1,
                            title: richText,
                            optionList: [{ id: 'o1' }],
                        },
                    ],
                },
            ],
        })
        expect(paper.pageList[0]?.questionList[0]?.stemModel).toEqual(
            direct.model,
        )

        const compiled = compileBlankRelations(
            [{ expression: '\u30101\u3011 > 0', message: 'positive' }],
            direct.model.blanks,
            context,
        )
        expect(
            evaluateBlankRelations(compiled.rules, new Map([['a', 1]])).valid,
        ).toBe(true)
    })

    it('P0S2-T089 rejects authoring input whenever the public compiler reports issues', () => {
        const compileForSave = (expression: string) => {
            const result = compileBlankRelations(
                [{ expression, message: 'invalid' }],
                blanks,
                context,
            )
            return { saved: result.ok, issues: result.issues }
        }
        expect(compileForSave('Math.max(\u30101\u3011, 0) > 1').saved).toBe(
            false,
        )
        expect(compileForSave('\u30101\u3011 > 0').saved).toBe(true)
    })

    it('P0S2-T090 degrades one dirty runtime relation without blocking valid rules', () => {
        const paper = createPaper({
            pageList: [
                {
                    pageId: 'p1',
                    questionList: [
                        {
                            id: 'q1',
                            type: 1,
                            optionList: [{ id: 'o1' }],
                            isShowOtherOption: true,
                            otherOptionData: {
                                id: 'other',
                                html: '<div class="inputFrameBoxElement" inputid="a" data="{&quot;type&quot;:2}">_</div>',
                                isStrided: true,
                                strideList: [
                                    {
                                        value: '\u30101\u3011 > 0',
                                        errorMessage: 'positive',
                                    },
                                    {
                                        value: 'alert(1)',
                                        errorMessage: 'dirty',
                                    },
                                ],
                            },
                        },
                    ],
                },
            ],
        })
        const other = paper.pageList[0]?.questionList[0]?.optionList.at(-1)
        expect(other?.stemModel.relations).toHaveLength(1)
        expect(
            paper.normalizationDiagnostics.map(({ code }) => code),
        ).toContain('invalid-comparison')
    })

    it('P0S2-T094 P0S2-T095 fuzzes expressions deterministically without execution', () => {
        const random = seeded(0x5eed)
        const tokens = [
            '\u30101\u3011',
            '\u30102\u3011',
            '+',
            '-',
            '*',
            '/',
            '(',
            ')',
            '>',
            '<',
            '=',
            '.',
            '[',
            ']',
            'x',
        ]
        const marker = '__wjRelationFuzzExecuted'
        delete (globalThis as Record<string, unknown>)[marker]
        const corpus = [
            `globalThis.${marker}=true`,
            `globalThis.${marker}()`,
            ...Array.from({ length: 300 }, () =>
                Array.from(
                    { length: 1 + Math.floor(random() * 80) },
                    () => tokens[Math.floor(random() * tokens.length)],
                ).join(''),
            ),
        ]
        for (const expression of corpus) {
            const first = compileBlankRelations(
                [{ expression, message: 'fuzz' }],
                blanks,
                context,
            )
            const second = compileBlankRelations(
                [{ expression, message: 'fuzz' }],
                blanks,
                context,
            )
            expect(first).toEqual(second)
        }
        expect((globalThis as Record<string, unknown>)[marker]).toBeUndefined()
    })

    it('P0S2-T094 kills precedence and whitelist mutants with observable results', async () => {
        const compiled = compileBlankRelations(
            [
                {
                    expression: '\u30101\u3011 + \u30102\u3011 * 2 = 5',
                    message: 'precedence',
                },
            ],
            blanks,
            context,
        )
        expect(
            evaluateBlankRelations(
                compiled.rules,
                new Map([
                    ['a', 1],
                    ['b', 2],
                ]),
            ).valid,
        ).toBe(true)
        const source = await readFile(
            new URL('../../src/stem/relation/relations.ts', import.meta.url),
            'utf8',
        )
        expect(source).not.toMatch(/\beval\s*\(|new Function|from ['"]mathjs/gu)
    })

    it('P0S2-T097 keeps parser AST and dependencies outside public declarations', async () => {
        const publicEntry = await readFile(
            new URL('../../src/index.ts', import.meta.url),
            'utf8',
        )
        const manifest = JSON.parse(
            await readFile(
                new URL('../../package.json', import.meta.url),
                'utf8',
            ),
        ) as Record<string, unknown>
        expect(publicEntry).not.toMatch(/parse5|DefaultTreeAdapter|\bjsep\b/u)
        expect(manifest.dependencies).toBeUndefined()
    })

    it('P0S2-T101 fuzzes malformed HTML with stable bounded results', () => {
        const random = seeded(0xc0ffee)
        const pieces = [
            '<div>',
            '</span>',
            '&quot;',
            '<script>globalThis.__wjHtmlFuzzExecuted=true</script>',
            '<div CLASS="inputFrameBoxElement" INPUTID="x">',
            'data="{&quot;__proto__&quot;:{&quot;polluted&quot;:true}}"',
            '<!--',
            '<',
            '>',
        ]
        const marker = '__wjHtmlFuzzExecuted'
        delete (globalThis as Record<string, unknown>)[marker]
        for (let seed = 0; seed < 250; seed += 1) {
            const html = Array.from(
                { length: 1 + Math.floor(random() * 40) },
                () => pieces[Math.floor(random() * pieces.length)],
            ).join('')
            expect(parseStemModel({ html })).toEqual(parseStemModel({ html }))
        }
        expect((globalThis as Record<string, unknown>)[marker]).toBeUndefined()
        expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    })
})
