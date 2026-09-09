import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { QuestionShell } from '../src/shell.js'
import { createBlankInteractionBridge } from '../src/blank.js'

describe('QuestionShell engineering boundary', () => {
  it('renders a stable shell without questionnaire behavior', () => {
    const wrapper = mount(QuestionShell, {
      slots: {
        default: 'package boundary',
      },
    })

    expect(wrapper.classes()).toContain('wj-shell')
    expect(wrapper.text()).toBe('package boundary')
  })

  it('accepts Core/editor contexts without implementing a second blank runtime', () => {
    const wrapper = mount(QuestionShell, {
      propsData: {
        questionId: 'q1',
        editorContext: { blank: true },
        coreContext: { question: true },
        diagnostics: [{ source: 'core', blankIds: ['b1'] }],
        blankBridge: createBlankInteractionBridge({
          input: () => undefined,
          diagnostics: () => [],
        }),
      },
    })
    expect(wrapper.attributes('data-question-id')).toBe('q1')
    expect(wrapper.attributes('data-blank-ready')).toBe('true')
    expect(wrapper.findComponent(QuestionShell).exists()).toBe(true)
  })

  it('reuses the Editor blank renderer through a thin interaction bridge', () => {
    const input = vi.fn()
    const diagnostics = vi.fn(() => [{ source: 'core', blankIds: ['b1'] }])
    const bridge = createBlankInteractionBridge({ input, diagnostics })
    bridge.input('b1', '42')
    expect(input).toHaveBeenCalledWith('b1', '42')
    expect(bridge.diagnostics()).toEqual([{ source: 'core', blankIds: ['b1'] }])
  })
})
