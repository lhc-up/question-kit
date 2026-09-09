import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { QuestionShell } from '../src/shell.js'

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
      },
    })
    expect(wrapper.attributes('data-question-id')).toBe('q1')
    expect(wrapper.findComponent(QuestionShell).exists()).toBe(true)
  })
})
