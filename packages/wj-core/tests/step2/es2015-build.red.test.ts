import { describe, expect, it } from 'vitest'

describe('ES2015 bundle gate RED', () => {
    it('P0S2-T103 accepts ES2015 ESM and rejects a missing-transform fixture', async () => {
        const verificationScript = '../../scripts/check-es2015.mjs'
        const gate: Record<string, unknown> = await import(
            verificationScript
        ).catch(() => ({}))
        expect(gate.assertEs2015Module).toBeTypeOf('function')
        expect(gate.assertNoCommonJs).toBeTypeOf('function')
        const assertEs2015Module = gate.assertEs2015Module as (
            source: string,
            label: string,
        ) => void

        expect(() =>
            assertEs2015Module(
                'export const value = (source) => source.value',
                'ok',
            ),
        ).not.toThrow()
        expect(() =>
            assertEs2015Module(
                'export const value = source?.value',
                'missing-output-transform',
            ),
        ).toThrow(/ES2015/u)
        expect(() =>
            (gate.assertNoCommonJs as (source: string) => void)(
                "export const note = \"require('not-a-call')\" // require('comment')",
            ),
        ).not.toThrow()
    })
})
