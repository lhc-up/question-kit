import { describe, expect, it } from 'vitest'
import { defaultMediaCapability } from '../../src/extensions/media.js'
import { renderMediaNode } from '../../src/renderers/media.js'
import { createResourceStateStore } from '../../src/resources/state.js'

describe('default media capability', () => {
    it('declares image, audio, and video nodes without Core dependency', () => {
        expect(defaultMediaCapability.id).toBe('media')
        expect(defaultMediaCapability.nodes).toEqual([
            'image',
            'audio',
            'video',
        ])
        expect(defaultMediaCapability.extensions).toBeDefined()
    })

    it('renders a media node through the host resolver and exposes failure state', () => {
        const state = createResourceStateStore({
            resolve: (resource) =>
                resource.id === 'image-1'
                    ? 'https://cdn.test/image.png'
                    : undefined,
        })
        const image = renderMediaNode(
            {
                type: 'image',
                attrs: { resourceId: 'image-1', width: 320, align: 'center' },
            },
            state,
        )
        const missing = renderMediaNode(
            { type: 'video', attrs: { resourceId: 'missing' } },
            state,
        )

        expect(image).toMatchObject({
            type: 'image',
            url: 'https://cdn.test/image.png',
            status: 'ready',
            attributes: { width: 320, align: 'center' },
        })
        expect(missing).toMatchObject({ type: 'video', status: 'error' })
        expect(missing.url).toBeUndefined()
    })

    it('serializes resource references without persisting temporary URLs', () => {
        const image = (
            defaultMediaCapability.extensions as readonly {
                config: { renderHTML?: unknown }
            }[]
        )[0]!
        const renderHTML = image.config.renderHTML as unknown as (input: {
            HTMLAttributes: Record<string, unknown>
            node: { attrs: Record<string, unknown> }
        }) => unknown
        const rendered = renderHTML({
            HTMLAttributes: { resourceId: 'img-1', width: 320 },
            node: { attrs: { resourceId: 'img-1', width: 320 } },
        })
        expect(rendered).toEqual([
            'img',
            expect.objectContaining({
                'data-node': 'image',
                'data-resource-id': 'img-1',
                width: 320,
            }),
        ])
        expect(JSON.stringify(rendered)).not.toContain('https://')
    })
})
