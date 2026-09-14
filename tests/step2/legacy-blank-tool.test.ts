import { describe, expect, it } from 'vitest'
import { parseLegacyBlankDefinition } from '../../src/index.js'

describe('public legacy blank semantic tool', () => {
    it('normalizes legacy attributes into one Core BlankDefinition', () => {
        const result = parseLegacyBlankDefinition({
            id: 'b1',
            data: JSON.stringify({ type: 2, minValue: '1', maxValue: '20' }),
        })
        expect(result.definition).toMatchObject({
            id: 'b1',
            kind: 'number',
            min: 1,
            max: 20,
        })
        expect(result.diagnostics).toEqual([])
    })
})
