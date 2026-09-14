import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { QuestionShell } from '../src/shell.js'
import {
    createBlankInteractionAdapter,
    createBlankInteractionBridge,
} from '../src/blank.js'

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
        expect(bridge.diagnostics()).toEqual([
            { source: 'core', blankIds: ['b1'] },
        ])
    })

    it('connects the blank adapter to interaction state and input events', () => {
        const onInput = vi.fn(() => ({
            answers: { b1: '42' },
            diagnostics: [],
        }))
        const wrapper = mount(QuestionShell, {
            propsData: {
                blankAdapter: {
                    getState: () => ({ answers: {}, diagnostics: [] }),
                    onInput,
                },
            },
        })
        const result = (
            wrapper.vm as unknown as {
                handleBlankInput: (event: unknown) => unknown
            }
        ).handleBlankInput({ blankId: 'b1', value: '42' })
        expect(onInput).toHaveBeenCalledWith({ blankId: 'b1', value: '42' })
        expect(result).toEqual({ answers: { b1: '42' }, diagnostics: [] })
        expect(wrapper.emitted('interaction-state')?.[0]).toEqual([
            { answers: { b1: '42' }, diagnostics: [] },
        ])
    })

    it('adapts Core Question answers and diagnostics to the generic blank protocol', () => {
        let answer: Record<string, unknown> = { default: ['other-1'] }
        const question = {
            getAnswer: () => answer,
            setAnswer: (next: Record<string, unknown>) => {
                answer = next
            },
            validate: () => ({
                issues:
                    answer.b1 === 'bad'
                        ? [
                              {
                                  rule: 'invalid-number',
                                  message: '请输入数字',
                                  paths: [['b1']],
                              },
                          ]
                        : [],
            }),
        }
        const adapter = createBlankInteractionAdapter(question)
        expect(adapter.getState().answers).toEqual({})
        const next = adapter.onInput({ blankId: 'b1', value: 'bad' })
        expect(next.answers).toEqual({ b1: 'bad' })
        expect(next.diagnostics[0]).toMatchObject({
            code: 'invalid-number',
            blankIds: ['b1'],
        })
    })
})
