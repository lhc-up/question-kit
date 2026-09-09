import { describe, expect, it } from 'vitest'
import {
  formulaCapability,
  normalizeFormula,
} from '../../src/capabilities/formula.js'

describe('formula capability', () => {
  it('declares a LaTeX formula node without prescribing a math font', () => {
    expect(formulaCapability.id).toBe('formula')
    expect(formulaCapability.nodes).toEqual(['formula'])
    expect(formulaCapability.fontPolicy).toBe('editor-style')
  })

  it('normalizes legacy latex attributes into the value contract', () => {
    expect(
      normalizeFormula({ value: '\\frac{1}{3}', fontsize: '26px' }),
    ).toEqual({
      latex: '\\frac{1}{3}',
    })
  })
})
