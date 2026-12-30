import { describe, expect, it, vi } from 'vitest'
import { createRichTextValue } from '../../src/value/factory.js'
import {
    collectResourceIds,
    collectResourceRefs,
} from '../../src/resources/collect.js'
import { createResourceResolver } from '../../src/resources/resolver.js'
import { createResourceStateStore } from '../../src/resources/state.js'

describe('resource collection and resolver', () => {
    it('collects and deduplicates resource ids from content and attachments', () => {
        const value = createRichTextValue({
            html: '<p><img data-resource-id="img-1"><audio data-resource="{&quot;id&quot;:&quot;audio-1&quot;,&quot;type&quot;:&quot;audio&quot;}"></audio></p>',
            resources: [
                { id: 'img-1', type: 'image' },
                { id: 'img-2', type: 'image' },
            ],
            attachments: [
                { id: 'file-1', name: 'a.pdf' },
                { id: 'img-2', name: 'same-id' },
            ],
        })

        expect(collectResourceIds(value)).toEqual([
            'img-1',
            'img-2',
            'file-1',
            'audio-1',
        ])
        expect(collectResourceRefs(value).map((ref) => ref.id)).toEqual([
            'img-1',
            'img-2',
            'file-1',
            'audio-1',
        ])
    })

    it('uses preloaded urls without making network calls', () => {
        const hostResolve = vi.fn(() => undefined)
        const resolver = createResourceResolver({
            resolve: hostResolve,
            preloaded: { 'img-1': 'https://cdn.test/img-1.png' },
        })

        expect(resolver.resolve({ id: 'img-1', type: 'image' })).toBe(
            'https://cdn.test/img-1.png',
        )
        expect(hostResolve).not.toHaveBeenCalled()
    })

    it('tracks failure and reload transitions without storing urls in the value', async () => {
        const reload = vi.fn(async () => 'https://cdn.test/img-1.png')
        const resolver = createResourceResolver({
            resolve: () => undefined,
            reload,
        })
        const store = createResourceStateStore(resolver)
        const resource = { id: 'img-1', type: 'image' as const }

        expect(store.get(resource).status).toBe('idle')
        expect(store.resolve(resource).status).toBe('error')
        expect(store.get(resource).url).toBeUndefined()
        await expect(store.reload(resource)).resolves.toMatchObject({
            status: 'ready',
            url: 'https://cdn.test/img-1.png',
        })
        expect(reload).toHaveBeenCalledWith(resource)
    })

    it('can represent upload lifecycle and cancellation', () => {
        const store = createResourceStateStore({ resolve: () => undefined })
        const resource = { id: 'upload-1', type: 'image' as const }

        expect(store.markUploading(resource).status).toBe('uploading')
        expect(store.cancel(resource).status).toBe('canceled')
    })
})
