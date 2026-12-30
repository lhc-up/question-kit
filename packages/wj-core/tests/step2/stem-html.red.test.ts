import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'

type Blank = {
    readonly id: string
    readonly kind: string
    readonly allowEmpty: boolean
    readonly maxLength?: number
    readonly min?: number
    readonly max?: number
    readonly maxDecimalPlaces?: number
    readonly options?: readonly string[]
}
type ParseResult = {
    readonly model: {
        readonly blanks: readonly Blank[]
        readonly relations: readonly unknown[]
    }
    readonly diagnostics: readonly {
        readonly code: string
        readonly paths: readonly (readonly (string | number)[])[]
    }[]
}

async function getParseStemModel(): Promise<
    (richText: Record<string, unknown>) => ParseResult
> {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.parseStemModel).toBeTypeOf('function')
    return api.parseStemModel as (
        richText: Record<string, unknown>,
    ) => ParseResult
}

describe('Stem HTML parser RED', () => {
    it('P0S2-T069 extracts legacy blank kinds and logical constraints', async () => {
        const parseStemModel = await getParseStemModel()
        const result = parseStemModel({
            html: [
                '<div class="inputFrameBoxElement" inputid="text-id"',
                ' data="{&quot;type&quot;:1,&quot;isNull&quot;:true,&quot;maxCharacter&quot;:&quot;20&quot;,&quot;width&quot;:120}">_</div>',
                '<div class="inputFrameBoxElement" inputid="number-id"',
                ' data="{&quot;type&quot;:2,&quot;minValue&quot;:&quot;10&quot;,&quot;maxValue&quot;:&quot;20&quot;,&quot;maxDecimalForNumber&quot;:2}">_</div>',
            ].join(''),
        })

        expect(result.model).toEqual({
            blanks: [
                {
                    id: 'text-id',
                    kind: 'text',
                    allowEmpty: true,
                    maxLength: 20,
                },
                {
                    id: 'number-id',
                    kind: 'number',
                    allowEmpty: false,
                    min: 10,
                    max: 20,
                    maxDecimalPlaces: 2,
                },
            ],
            relations: [],
        })
        expect(result.diagnostics).toEqual([])
    })

    it('P0S2-T069 returns an empty StemModel for presentation-only HTML', async () => {
        const parseStemModel = await getParseStemModel()

        expect(
            parseStemModel({ html: '<p><strong>plain</strong></p>' }),
        ).toEqual({
            model: { blanks: [], relations: [] },
            diagnostics: [],
        })
    })

    it('P0S2-T070 diagnoses malformed data and deterministic missing or duplicate ids', async () => {
        const parseStemModel = await getParseStemModel()
        const richText = {
            html: [
                '<div class="inputFrameBoxElement" inputid="same" data="not-json">_</div>',
                '<div class="inputFrameBoxElement" inputid="same">_</div>',
                '<div class="inputFrameBoxElement">_</div>',
            ].join(''),
        }

        const first = parseStemModel(richText)
        const second = parseStemModel(richText)

        expect(first.model.blanks.map(({ id }) => id)).toEqual(
            second.model.blanks.map(({ id }) => id),
        )
        expect(first.model.blanks[0]?.id).toBe('same')
        expect(new Set(first.model.blanks.map(({ id }) => id)).size).toBe(3)
        expect(first.diagnostics.map(({ code }) => code)).toEqual([
            'invalid-blank-data',
            'duplicate-id',
            'missing-id',
        ])
        expect(richText.html).toContain('not-json')
    })

    it('P0S2-T071 does not depend on browser DOM APIs', async () => {
        await getParseStemModel()
        const source = await readFile(
            new URL('../../src/stem/html/parse-stem-model.ts', import.meta.url),
            'utf8',
        )

        expect(source).not.toMatch(
            /\b(?:window|document|DOMParser|querySelector)\b/u,
        )
    })

    it('P0S2-T098 handles fragment wrappers, entities and attribute case', async () => {
        const parseStemModel = await getParseStemModel()
        const result = parseStemModel({
            html: '<section><DIV CLASS="before inputFrameBoxElement after" INPUTID="blank-1" DATA="{&quot;type&quot;:5,&quot;selectList&quot;:[&quot;A&quot;,&quot;B&quot;]}">_</DIV></section>',
        })

        expect(result.model.blanks).toEqual([
            {
                id: 'blank-1',
                kind: 'select',
                allowEmpty: false,
                options: ['A', 'B'],
            },
        ])
    })

    it('P0S2-T099 bounds HTML and data input without throwing', async () => {
        const parseStemModel = await getParseStemModel()
        const hugeHtml = `<p>${'x'.repeat(100_001)}</p>`
        const hugeData = JSON.stringify({ type: 1, value: 'x'.repeat(10_001) })

        expect(parseStemModel({ html: hugeHtml }).diagnostics[0]?.code).toBe(
            'html-limit-exceeded',
        )
        expect(
            parseStemModel({
                html: `<div class="inputFrameBoxElement" inputid="blank" data='${hugeData}'>_</div>`,
            }).diagnostics.map(({ code }) => code),
        ).toContain('blank-data-limit-exceeded')
    })

    it('P0S2-T100 never executes script or event attributes', async () => {
        const parseStemModel = await getParseStemModel()
        const marker = '__wjCoreStemParserExecuted'
        const globalRecord = globalThis as Record<string, unknown>
        delete globalRecord[marker]

        const result = parseStemModel({
            html: `<script>globalThis.${marker}=true</script><div class="inputFrameBoxElement" inputid="safe" onclick="globalThis.${marker}=true">_</div>`,
        })

        expect(globalRecord[marker]).toBeUndefined()
        expect(result.model.blanks.map(({ id }) => id)).toEqual(['safe'])
    })

    it('P0S2-T102 keeps HTML parsing independent from relation compilation', async () => {
        const parseStemModel = await getParseStemModel()
        const result = parseStemModel({
            html: '<div class="inputFrameBoxElement" inputid="blank">_</div>',
            isStrided: true,
            strideList: [{ value: '【1】>0', errorMessage: 'positive' }],
        })

        expect(result.model.blanks).toHaveLength(1)
        expect(result.model.relations).toEqual([])
    })
})
