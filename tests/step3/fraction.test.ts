import { describe, expect, it } from 'vitest'
import {
    fractionCapability,
    createFraction,
} from '../../src/capabilities/fraction.js'

describe('fraction capability', () => {
    it('provides a simple numerator/line/denominator structure', () => {
        expect(fractionCapability.id).toBe('fraction')
        expect(fractionCapability.nodes).toEqual(['fraction'])
        expect(createFraction('1', '3')).toEqual({
            type: 'fraction',
            numerator: '1',
            denominator: '3',
        })
        const extension = (
            fractionCapability.extensions as readonly { name?: string }[]
        )[0]
        expect(extension?.name).toBe('fraction')
    })
})
