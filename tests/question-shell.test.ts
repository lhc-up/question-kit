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
})
