// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createInteractive } from '../../src/runtime/viewer.js'
import { blankCapability } from '../../src/blank/index.js'

describe('blank interaction protocol', () => {
    it('uses generic state and input events without a Core Question context', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        textContent: string
                        querySelectorAll: (selector: string) => unknown[]
                    }
                }
            }
        ).document.createElement('div')
        const onInput = vi.fn(() => ({
            answers: { b1: '42' },
            diagnostics: [],
        }))
        const runtime = createInteractive({
            capabilities: [blankCapability],
            context: {
                interaction: {
                    state: { answers: { b1: '41' }, diagnostics: [] },
                    onInput,
                },
            },
            element,
        })

        element.innerHTML =
            '<span data-node="blank" data-blank-id="b1">_________</span>'
        runtime.refreshInteractionState()
        expect(element.textContent).toContain('41')
        runtime.answerBlank('b1', '42')
        expect(onInput).toHaveBeenCalledWith({ blankId: 'b1', value: '42' })
        expect(runtime.getInteractionState().answers.b1).toBe('42')
        runtime.dispose()
    })
})
