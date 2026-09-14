import { describe, expect, it } from 'vitest'

type Capability = {
    readonly id: string
    readonly protocolVersion: number
    readonly version: string
    readonly nodes: readonly string[]
}

type Editor = {
    readonly capabilities: readonly Capability[]
    readonly dispose: () => void
}

type CreateEditor = (options: {
    readonly capabilities?: readonly Capability[]
}) => Editor

const capability = (id: string): Capability => ({
    id,
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [`${id}.node`],
})

describe('static capability registry RED contract', () => {
    it('RT-S3-T003 accepts an explicit capability set at creation time', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.createEditor).toBeTypeOf('function')
        if (typeof api.createEditor !== 'function') return

        const createEditor = api.createEditor as CreateEditor
        const textCapability = capability('text')
        const editor = createEditor({ capabilities: [textCapability] })

        expect(editor.capabilities.map(({ id }) => id)).toEqual([
            'default-text',
            'media',
            textCapability.id,
        ])
        editor.dispose()
    })

    it('RT-S3-T004 rejects duplicate capability ids before runtime starts', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.createEditor).toBeTypeOf('function')
        if (typeof api.createEditor !== 'function') return

        const createEditor = api.createEditor as CreateEditor
        expect(() =>
            createEditor({
                capabilities: [
                    capability('duplicate'),
                    capability('duplicate'),
                ],
            }),
        ).toThrow(/duplicate|capability|id/iu)
    })

    it('RT-S3-T005 keeps capability registration static after creation', async () => {
        const api: Record<string, unknown> = await import('../../src/index.js')
        expect(api.createEditor).toBeTypeOf('function')
        if (typeof api.createEditor !== 'function') return

        const createEditor = api.createEditor as CreateEditor
        const editor = createEditor({ capabilities: [capability('text')] })
        expect(editor).not.toHaveProperty('registerCapability')
        editor.dispose()
    })
})
