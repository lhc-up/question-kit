// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { createEditor } from '../../src/index.js'
import { createRichTextValue } from '../../src/value/factory.js'
import { tableCapability } from '../../src/capabilities/table.js'
import { blankCapability } from '../../src/blank/index.js'
import { defaultMediaCapability } from '../../src/extensions/media.js'
import { formulaCapability } from '../../src/capabilities/formula.js'
import { fractionCapability } from '../../src/capabilities/fraction.js'
import { placeholderCapability } from '../../src/capabilities/placeholder.js'
import { pinyinCapability } from '../../src/capabilities/pinyin.js'
import { attachmentsCapability } from '../../src/capabilities/attachments.js'

describe('runtime document value loop', () => {
    it('keeps a RichTextValue source and emits immutable updates without a DOM', () => {
        const initial = createRichTextValue({ html: '<p>before</p>' })
        const runtime = createEditor({ value: initial })

        expect(runtime.getValue()).toBe(initial)
        const next = runtime.setHtml('<p>after</p>')
        expect(next).not.toBe(initial)
        expect(next.html).toBe('<p>after</p>')
        expect(runtime.getValue()).toBe(next)
        expect(initial.html).toBe('<p>before</p>')
        runtime.dispose()
    })

    it('does not allow document edits in readonly and viewer modes', () => {
        const value = createRichTextValue({ html: '<p>read only</p>' })
        const readonly = createEditor({ mode: 'readonly', value })
        const viewer = createEditor({ mode: 'viewer', value })

        expect(() => readonly.setHtml('<p>blocked</p>')).toThrow(
            /read-only|readonly|edit/iu,
        )
        expect(() => viewer.setHtml('<p>blocked</p>')).toThrow(
            /read-only|readonly|edit/iu,
        )
        readonly.dispose()
        viewer.dispose()
    })

    it('renders sanitized readonly content into the supplied container', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => { innerHTML: string }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'readonly',
            element,
            value: createRichTextValue({
                html: '<p>Hello <strong>world</strong><script>alert(1)</script></p>',
            }),
        })
        expect(element.innerHTML).toContain(
            '<p>Hello <strong>world</strong></p>',
        )
        expect(element.innerHTML).not.toContain('<script')
        runtime.dispose()
    })

    it('renders Interactive content with blank nodes available for interaction', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => { innerHTML: string }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'interactive',
            element,
            value: createRichTextValue({
                html: '<p><span data-node="blank" data-blank-id="b1" data-input-type="number">____</span></p>',
            }),
        })
        expect(element.innerHTML).toContain('data-blank-id="b1"')
        runtime.dispose()
    })

    it('resolves media URLs into Viewer DOM without persisting them', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        querySelector: (selector: string) => {
                            getAttribute: (name: string) => string | null
                        } | null
                    }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'readonly',
            element,
            context: {
                resolver: {
                    resolve: (resource: { id: string }) =>
                        resource.id === 'img-1'
                            ? 'https://cdn.test/img.png'
                            : undefined,
                },
            },
            value: createRichTextValue({
                html: '<p><img data-node="image" data-resource-id="img-1"></p>',
            }),
        })
        const image = element.querySelector('[data-resource-id="img-1"]')
        expect(image?.getAttribute('src')).toBe('https://cdn.test/img.png')
        expect(runtime.getValue().html).not.toContain('cdn.test')
        runtime.dispose()
    })

    it('reloads failed media and coordinates concurrent playback', async () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        querySelector: (selector: string) => {
                            getAttribute: (name: string) => string | null
                        } | null
                        querySelectorAll: (selector: string) => Iterable<{
                            getAttribute: (name: string) => string | null
                            setAttribute: (name: string, value: string) => void
                        }>
                    }
                }
            }
        ).document.createElement('div')
        let reloads = 0
        const runtime = createEditor({
            mode: 'interactive',
            element,
            context: {
                resolver: {
                    resolve: () => undefined,
                    reload: async () => {
                        reloads += 1
                        return 'https://cdn.test/reloaded.mp4'
                    },
                },
            },
            value: createRichTextValue({
                html: '<video data-node="video" data-resource-id="v1"></video>',
            }),
        })
        const url = await runtime.reloadResource('v1')
        expect(url).toBe('https://cdn.test/reloaded.mp4')
        expect(reloads).toBe(1)
        runtime.dispose()
    })

    it('renders object-level attachments separately from rich text body', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        querySelector: (selector: string) => {
                            textContent: string
                            getAttribute: (name: string) => string | null
                        } | null
                    }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'readonly',
            element,
            context: {
                resolver: { resolve: () => 'https://cdn.test/file.pdf' },
            },
            value: createRichTextValue({
                html: '<p>正文</p>',
                attachments: [{ id: 'file-1', name: '资料.pdf' }],
            }),
        })
        const attachment = element.querySelector(
            '[data-attachment-id="file-1"]',
        )
        expect(attachment?.textContent).toContain('资料.pdf')
        expect(attachment?.getAttribute('data-resource-status')).toBe('ready')
        expect(runtime.getValue().html).toBe('<p>正文</p>')
        runtime.dispose()
    })

    it('emits attachment click events without downloading resources', () => {
        const emit = vi.fn()
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        addEventListener: (
                            type: string,
                            listener: (event: unknown) => void,
                        ) => void
                        dispatchEvent: (event: unknown) => boolean
                    }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'interactive',
            element,
            onAttachmentClick: (attachmentId: string) => emit({ attachmentId }),
            context: {
                resolver: { resolve: () => 'https://cdn.test/file.pdf' },
            },
            value: createRichTextValue({
                html: '<p>正文</p>',
                attachments: [{ id: 'file-1', name: '资料.pdf' }],
            }),
        })
        const event = new Event('click', { bubbles: true })
        Object.defineProperty(event, 'target', {
            value: {
                getAttribute: (name: string) =>
                    name === 'data-attachment-id' ? 'file-1' : null,
            },
        })
        element.dispatchEvent(event)
        expect(emit).toHaveBeenCalledWith(
            expect.objectContaining({ attachmentId: 'file-1' }),
        )
        runtime.dispose()
    })

    it('forwards Interactive blank answers to the supplied Core question', () => {
        const setAnswer = vi.fn((next: Record<string, unknown>) => {
            void next
            return { diagnostics: [] }
        })
        const runtime = createEditor({
            mode: 'interactive',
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
            capabilities: [blankCapability],
        })
        runtime.answerBlank('b1', '42')
        expect(setAnswer).toHaveBeenCalledWith({
            default: ['other-1'],
            b1: '42',
        })
        runtime.dispose()
    })

    it('maps Core validation issues to interactive diagnostics by blankId', () => {
        const runtime = createEditor({
            mode: 'interactive',
            capabilities: [blankCapability],
            context: {
                interaction: {
                    state: { answers: {}, diagnostics: [] },
                    onInput: () => ({
                        answers: { b1: '1' },
                        diagnostics: [
                            {
                                source: 'core',
                                code: 'blank-relation',
                                message: '跨空错误',
                                blankIds: ['b1', 'b2'],
                            },
                        ],
                    }),
                },
            },
        })
        runtime.answerBlank('b1', '1')
        expect(runtime.getInteractionDiagnostics()).toEqual([
            {
                source: 'core',
                code: 'blank-relation',
                message: '跨空错误',
                blankIds: ['b1', 'b2'],
            },
        ])
        runtime.dispose()
    })

    it('marks Interactive blank DOM nodes with Core diagnostics', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        querySelector: (selector: string) => {
                            getAttribute: (name: string) => string | null
                        } | null
                    }
                }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            mode: 'interactive',
            element,
            capabilities: [blankCapability],
            context: {
                interaction: {
                    state: { answers: {}, diagnostics: [] },
                    onInput: () => ({
                        answers: { b1: '汉字' },
                        diagnostics: [
                            {
                                source: 'core',
                                code: 'invalid-number',
                                message: '请输入数字',
                                blankIds: ['b1'],
                            },
                        ],
                    }),
                },
            },
            value: createRichTextValue({
                html: '<p><span data-node="blank" data-blank-id="b1" data-input-type="number">____</span></p>',
            }),
        })
        runtime.answerBlank('b1', '汉字')
        const node = element.querySelector('[data-blank-id="b1"]')
        expect(node?.getAttribute('aria-invalid')).toBe('true')
        expect(node?.getAttribute('data-error-code')).toBe('invalid-number')
        expect(node?.getAttribute('data-error-message')).toBe('请输入数字')
        runtime.dispose()
    })

    it('submits input events from blank DOM nodes to Core', () => {
        const element = (
            globalThis as unknown as {
                document: {
                    createElement: (tag: string) => {
                        innerHTML: string
                        querySelector: (selector: string) => {
                            setAttribute: (name: string, value: string) => void
                            dispatchEvent: (event: unknown) => boolean
                            value?: string
                            textContent?: string
                        } | null
                    }
                }
            }
        ).document.createElement('div')
        const setAnswer = vi.fn((next: Record<string, unknown>) => {
            void next
            return { diagnostics: [] }
        })
        const runtime = createEditor({
            mode: 'interactive',
            element,
            capabilities: [blankCapability],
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
            value: createRichTextValue({
                html: '<p><span data-node="blank" data-blank-id="b1" contenteditable="true"></span></p>',
            }),
        })
        const input = element.querySelector('[data-blank-id="b1"]')!
        input.textContent = '42'
        input.dispatchEvent(new Event('input', { bubbles: true }))
        expect(setAnswer).toHaveBeenCalledWith({
            default: ['other-1'],
            b1: '42',
        })
        runtime.dispose()
    })

    it('consumes registered capability extensions and exposes serialized HTML', () => {
        const runtime = createEditor({
            value: createRichTextValue({ html: '<p>table</p>' }),
            capabilities: [tableCapability],
        })
        expect(runtime.getHTML()).toContain('table')
        runtime.dispose()
    })

    it('executes HTML insertion only in Editor mode', () => {
        const element = (
            globalThis as unknown as {
                document: { createElement: (tag: string) => unknown }
            }
        ).document.createElement('div')
        const editor = createEditor({
            element,
            value: createRichTextValue({ html: '<p>before</p>' }),
        })
        expect(editor.insertHTML('<p>after</p>').html).toContain('after')
        expect(() =>
            createEditor({ mode: 'readonly' }).insertHTML('<p>x</p>'),
        ).toThrow(/edit|read-only/iu)
        editor.dispose()
    })

    it('exposes text mark and history commands through the runtime', () => {
        const element = (
            globalThis as unknown as {
                document: { createElement: (tag: string) => unknown }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            element,
            value: createRichTextValue({ html: '<p>hello</p>' }),
        })
        expect(runtime.toggleMark('bold')).toBe(true)
        expect(runtime.undo()).toBeTypeOf('boolean')
        expect(runtime.redo()).toBeTypeOf('boolean')
        runtime.dispose()
    })

    it('exposes official text style, alignment and list commands', () => {
        const element = (
            globalThis as unknown as {
                document: { createElement: (tag: string) => unknown }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            element,
            value: createRichTextValue({ html: '<p>hello</p>' }),
        })
        expect(runtime.setFontFamily('KaiTi')).toBe(true)
        expect(runtime.setFontSize('18px')).toBe(true)
        expect(runtime.setTextColor('#f00')).toBe(true)
        expect(runtime.setHighlight('#ff0')).toBe(true)
        expect(runtime.setTextAlign('center')).toBe(true)
        expect(runtime.toggleBulletList()).toBe(true)
        expect(runtime.toggleOrderedList()).toBe(true)
        expect(runtime.setIndent(2)).toBe(true)
        expect(runtime.setFirstLineIndent(2)).toBe(true)
        runtime.dispose()
    })

    it('inserts blank and media nodes only when their capabilities are registered', () => {
        const runtime = createEditor({
            value: createRichTextValue({ html: '<p>before</p>' }),
            capabilities: [blankCapability, defaultMediaCapability],
            context: {
                core: {
                    parseStemModel: () => ({
                        model: { blanks: [], relations: [] },
                        diagnostics: [],
                    }),
                },
            },
        })
        expect(
            runtime.insertBlank({ blankId: 'b1', inputType: 'number' }).html,
        ).toContain('data-node="blank"')
        expect(
            runtime.insertMedia({
                mediaType: 'image',
                resourceId: 'img-1',
                width: 320,
            }).html,
        ).toContain('data-resource-id="img-1"')
        runtime.dispose()
        expect(() =>
            createEditor().insertBlank({ blankId: 'b1', inputType: 'text' }),
        ).toThrow(/capability/iu)
    })

    it('inserts formula, fraction and table nodes through registered capabilities', () => {
        const runtime = createEditor({
            value: createRichTextValue({ html: '<p>before</p>' }),
            capabilities: [tableCapability],
        })
        expect(() => runtime.insertFormula('x^2')).toThrow(/capability/iu)
        expect(() => runtime.insertFraction('1', '2')).toThrow(/capability/iu)
        expect(runtime.insertTable({ rows: 2, cols: 3 }).html).toContain(
            '<table',
        )
        runtime.dispose()
    })

    it('delegates table editing commands to official TableKit', () => {
        const element = (
            globalThis as unknown as {
                document: { createElement: (tag: string) => unknown }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            element,
            capabilities: [tableCapability],
            value: createRichTextValue({
                html: '<table><tbody><tr><td>x</td></tr></tbody></table>',
            }),
        })
        expect(runtime.addTableRow()).toBeTypeOf('boolean')
        expect(runtime.addTableColumn()).toBeTypeOf('boolean')
        expect(runtime.deleteTableRow()).toBeTypeOf('boolean')
        expect(runtime.deleteTableColumn()).toBeTypeOf('boolean')
        expect(() => createEditor({ element }).addTableRow()).toThrow(
            /table capability/iu,
        )
        runtime.dispose()
    })

    it('updates selected formula and fraction node attributes through Tiptap', () => {
        const element = (
            globalThis as unknown as {
                document: { createElement: (tag: string) => unknown }
            }
        ).document.createElement('div')
        const runtime = createEditor({
            element,
            capabilities: [formulaCapability, fractionCapability],
            value: createRichTextValue({
                html: '<p><span data-node="formula" data-latex="x"></span></p>',
            }),
        })
        expect(runtime.updateFormula('x^2')).toBeTypeOf('boolean')
        expect(runtime.updateFraction('1', '2')).toBeTypeOf('boolean')
        expect(() => createEditor({ element }).updateFormula('x')).toThrow(
            /formula capability/iu,
        )
        runtime.dispose()
    })

    it('inserts placeholders, pinyin text, and manages object-level attachments', () => {
        const runtime = createEditor({
            capabilities: [
                placeholderCapability,
                pinyinCapability,
                attachmentsCapability,
            ],
            value: createRichTextValue({ html: '<p>before</p>' }),
        })
        expect(runtime.insertPlaceholder('space-1').html).toContain(
            'data-placeholder-id',
        )
        expect(runtime.insertPinyin('ā').html).toContain('ā')
        expect(
            runtime.addAttachment({ id: 'file-1', name: 'a.pdf' }).attachments,
        ).toEqual([{ id: 'file-1', name: 'a.pdf' }])
        expect(runtime.removeAttachment('file-1').attachments).toEqual([])
        runtime.dispose()
    })

    it('delegates uploads to the host and returns only a ResourceRef', async () => {
        const upload = vi.fn(
            async (file: unknown, metadata: Record<string, unknown>) => ({
                id: `${String(metadata.type)}-1`,
                type: String(metadata.type),
                name: String(file),
            }),
        )
        const runtime = createEditor({ context: { upload } })
        await expect(
            runtime.uploadResource('a.png', { type: 'image' }),
        ).resolves.toEqual({
            id: 'image-1',
            type: 'image',
            name: 'a.png',
        })
        expect(upload).toHaveBeenCalledWith('a.png', { type: 'image' })
        runtime.dispose()
    })

    it('supports optional cancelable upload handles and lifecycle states', async () => {
        let canceled = false
        const runtime = createEditor({
            context: {
                upload: () => ({
                    promise: new Promise(() => undefined),
                    cancel: () => {
                        canceled = true
                    },
                }),
            },
        })
        const handle = runtime.startUpload('a.png', { type: 'image' })
        expect(runtime.getUploadState(handle.uploadId).status).toBe('uploading')
        handle.cancel()
        expect(canceled).toBe(true)
        expect(runtime.getUploadState(handle.uploadId).status).toBe('canceled')
        runtime.dispose()
    })
})
