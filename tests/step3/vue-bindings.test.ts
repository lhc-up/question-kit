import { describe, expect, it, vi } from 'vitest'
import { createRichTextValue } from '../../src/value/factory.js'
import { createVue2Binding, createVue2ReadonlyBinding } from '../../src/vue2.js'
import {
    createVue3Binding,
    createVue3InteractiveBinding,
} from '../../src/vue3.js'

const value = () => createRichTextValue({ html: '<p>Hello</p>' })

describe('Vue bindings', () => {
    it('maps Vue 2 value/input and emits a fresh RichTextValue', () => {
        const emit = vi.fn()
        const initial = value()
        const binding = createVue2Binding({ value: initial, emit })

        const next = binding.update({ html: '<p>Changed</p>' })

        expect(emit).toHaveBeenCalledWith('input', next)
        expect(next).not.toBe(initial)
        expect(next?.html).toBe('<p>Changed</p>')
        expect(initial.html).toBe('<p>Hello</p>')
        expect(binding.runtime.mode).toBe('editor')
    })

    it('maps Vue 3 modelValue/update:modelValue', () => {
        const emit = vi.fn()
        const binding = createVue3Binding({ value: value(), emit })

        const next = binding.update({ html: '<p>Vue 3</p>' })

        expect(emit).toHaveBeenCalledWith('update:modelValue', next)
        expect(binding.runtime.mode).toBe('editor')
    })

    it('exposes the shared safe insertion command', () => {
        const binding = createVue3Binding({ value: value(), emit: vi.fn() })
        expect(binding.insertHTML('<p>inserted</p>').html).toContain('inserted')
    })

    it('does not emit model updates from Readonly', () => {
        const emit = vi.fn()
        const binding = createVue2ReadonlyBinding({ value: value(), emit })

        expect(binding.update({ html: '<p>ignored</p>' })).toBeUndefined()
        expect(emit).not.toHaveBeenCalled()
        expect(binding.runtime.mode).toBe('readonly')
    })

    it('keeps Interactive answers outside the RichTextValue model channel', () => {
        const emit = vi.fn()
        const binding = createVue3InteractiveBinding({ value: value(), emit })

        binding.answer({ blankId: 'blank-1', value: '42' })

        expect(emit).toHaveBeenCalledWith('answer', {
            blankId: 'blank-1',
            value: '42',
        })
        expect(emit).not.toHaveBeenCalledWith(
            'update:modelValue',
            expect.anything(),
        )
        expect(binding.runtime.mode).toBe('interactive')
    })

    it('forwards Interactive blank answers to the shared runtime', () => {
        const setAnswer = vi.fn((next: Record<string, unknown>) => {
            void next
            return { diagnostics: [] }
        })
        const binding = createVue3InteractiveBinding({
            value: value(),
            emit: vi.fn(),
            capabilities: [
                {
                    id: 'blank',
                    protocolVersion: 1,
                    version: '1.0.0',
                    nodes: ['blank'],
                    setup: () => undefined,
                },
            ],
            context: {
                interaction: {
                    state: { answers: {}, diagnostics: [] },
                    onInput: (event: { blankId: string; value: string }) => {
                        setAnswer({
                            default: ['other-1'],
                            [event.blankId]: event.value,
                        })
                        return {
                            answers: { [event.blankId]: event.value },
                            diagnostics: [],
                        }
                    },
                },
            },
        })
        binding.answerBlank('b1', '42')
        expect(setAnswer).toHaveBeenCalledWith({
            default: ['other-1'],
            b1: '42',
        })
    })
})
