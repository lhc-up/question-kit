import { describe, expect, it } from 'vitest'

type RichTextValue = {
    readonly html: string
    readonly text: string
    readonly resources: readonly {
        readonly id: string
        readonly type: string
    }[]
    readonly attachments: readonly {
        readonly id: string
        readonly name: string
    }[]
    readonly [key: string]: unknown
}

type CreateRichTextValue = (input: {
    readonly html: string
    readonly resources?: readonly {
        readonly id: string
        readonly type: string
    }[]
    readonly attachments?: readonly {
        readonly id: string
        readonly name: string
    }[]
}) => RichTextValue

describe('RichTextValue foundation RED contract', () => {
    it('RT-S3-T001 derives text and preserves object-level resources and attachments', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.createRichTextValue).toBeTypeOf('function')
        if (typeof api.createRichTextValue !== 'function') return

        const createRichTextValue =
            api.createRichTextValue as CreateRichTextValue
        const sourceAttachments = [{ id: 'file-1', name: 'worksheet.pdf' }]
        const sourceResources = [{ id: 'image-1', type: 'image' }]
        const value = createRichTextValue({
            html: '<p>Hello <strong>world</strong></p>',
            resources: sourceResources,
            attachments: sourceAttachments,
        })

        expect(value).toMatchObject({
            html: '<p>Hello <strong>world</strong></p>',
            text: 'Hello world',
            resources: sourceResources,
            attachments: sourceAttachments,
        })
        expect(value).not.toHaveProperty('doc')
        expect(value).not.toHaveProperty('json')
        expect(value).not.toHaveProperty('pmDoc')
        expect(value).not.toHaveProperty('editor')
        expect(value).not.toHaveProperty('answer')
        expect(value).not.toHaveProperty('resourceUrls')
        expect(value).not.toHaveProperty('token')
    })

    it('RT-S3-T002 clones and freezes the persisted value boundary', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.createRichTextValue).toBeTypeOf('function')
        if (typeof api.createRichTextValue !== 'function') return

        const createRichTextValue =
            api.createRichTextValue as CreateRichTextValue
        const sourceAttachments = [{ id: 'file-1', name: 'worksheet.pdf' }]
        const value = createRichTextValue({
            html: '<p>Immutable</p>',
            attachments: sourceAttachments,
        })

        sourceAttachments[0]!.name = 'mutated.pdf'
        expect(value.attachments[0]?.name).toBe('worksheet.pdf')
        expect(Object.isFrozen(value)).toBe(true)
        expect(Object.isFrozen(value.attachments)).toBe(true)
    })
})
