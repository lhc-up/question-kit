import { describe, expect, it, vi } from 'vitest'
import {
    createEditor,
    createInteractive,
    createReadonly,
} from '../../src/index.js'
import {
    blankCapability,
    createBlankNode,
    mapCoreDiagnostic,
} from '../../src/blank/index.js'
import { migrateLegacyBlank } from '../../src/blank/migration.js'
import { updateBlankNode } from '../../src/blank/editor-renderer.js'
import { renderReadonlyBlank } from '../../src/blank/readonly-renderer.js'
import { createInteractiveBlankRenderer } from '../../src/blank/interactive-renderer.js'
import { blankExtension } from '../../src/blank/tiptap.js'

const core = {
    parseLegacyBlankDefinition: vi.fn(() => ({
        definition: {
            id: 'b1',
            kind: 'number',
            allowEmpty: false,
            min: 1,
            max: 20,
            maxDecimalPlaces: 1,
        },
        diagnostics: [],
    })),
}

describe('blank capability contract', () => {
    it('separates the document node type from attrs.inputType', () => {
        expect(blankCapability.nodes).toEqual(['blank'])
        expect(createBlankNode({ blankId: 'b1', inputType: 'number' })).toEqual(
            {
                type: 'blank',
                attrs: { blankId: 'b1', inputType: 'number' },
            },
        )
        expect(blankExtension.name).toBe('blank')
        expect(blankExtension.config.inline).toBe(true)
        expect(blankExtension.config.atom).toBe(true)
    })

    it('allows protocol registration without a direct Core Question context', () => {
        const runtimes = [
            createEditor({ capabilities: [blankCapability] }),
            createReadonly({ capabilities: [blankCapability] }),
            createInteractive({ capabilities: [blankCapability] }),
        ]
        for (const runtime of runtimes) runtime.dispose()
    })

    it('uses Core semantic normalization while migrating legacy nodes', () => {
        expect(
            migrateLegacyBlank(
                {
                    inputid: 'b1',
                    data: JSON.stringify({
                        type: 2,
                        minValue: '1',
                        maxValue: '20',
                    }),
                    width: 120,
                },
                core,
            ),
        ).toEqual({
            node: {
                type: 'blank',
                attrs: {
                    blankId: 'b1',
                    inputType: 'number',
                    allowEmpty: false,
                    min: 1,
                    max: 20,
                    maxDecimalPlaces: 1,
                    width: 120,
                },
            },
            diagnostics: [],
        })
    })

    it('supports immutable Editor updates and Readonly output', () => {
        const node = createBlankNode({ blankId: 'b1', inputType: 'text' })
        const updated = updateBlankNode(node, {
            inputType: 'number',
            placeholder: '请输入数字',
        })
        expect(updated).not.toBe(node)
        expect(node.attrs.inputType).toBe('text')
        expect(renderReadonlyBlank(updated)).toEqual({
            blankId: 'b1',
            inputType: 'number',
            text: '请输入数字',
            interactive: false,
        })
    })

    it('submits answers to Core and maps validation paths', () => {
        let answer: Record<string, unknown> = { default: ['other-1'] }
        const question = {
            getAnswer: () => answer,
            setAnswer: vi.fn((next: Record<string, unknown>) => {
                answer = next
                return { diagnostics: [] }
            }),
            validate: () => ({
                valid: false,
                issues: [
                    {
                        rule: 'invalid-number',
                        message: '请输入数字',
                        paths: [['b1']],
                    },
                ],
            }),
        }
        const renderer = createInteractiveBlankRenderer(question)
        renderer.input('b1', '汉字')
        expect(question.setAnswer).toHaveBeenCalledWith({
            default: ['other-1'],
            b1: '汉字',
        })
        expect(renderer.diagnostics()).toEqual([
            {
                source: 'core',
                code: 'invalid-number',
                message: '请输入数字',
                blankIds: ['b1'],
            },
        ])
    })

    it('maps every unique Core blank path', () => {
        expect(
            mapCoreDiagnostic({
                code: 'blank-relation',
                message: '跨空错误',
                paths: [['b1'], ['b2'], ['b1']],
            }),
        ).toEqual({
            source: 'core',
            code: 'blank-relation',
            message: '跨空错误',
            blankIds: ['b1', 'b2'],
        })
    })
})
