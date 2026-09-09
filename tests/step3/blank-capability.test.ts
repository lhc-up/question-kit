import { describe, expect, it } from 'vitest'
import {
  blankCapability,
  createBlankNode,
  mapCoreDiagnostic,
} from '../../src/blank/index.js'

describe('blank capability contract', () => {
  it('separates node type from business inputType', () => {
    expect(blankCapability.nodes).toEqual(['blank'])
    expect(createBlankNode({ blankId: 'b1', inputType: 'number' })).toEqual({
      type: 'blank',
      attrs: { blankId: 'b1', inputType: 'number' },
    })
  })

  it('maps Core validation paths to interactive blank diagnostics', () => {
    expect(
      mapCoreDiagnostic({
        code: 'invalid-number',
        message: '请输入数字',
        paths: [['b1']],
      }),
    ).toEqual({
      source: 'core',
      code: 'invalid-number',
      message: '请输入数字',
      blankIds: ['b1'],
    })
  })
})
