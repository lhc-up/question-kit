import { describe, expect, it, vi } from 'vitest'

import {
    createEditor,
    createInteractive,
    createReadonly,
    createViewer,
    type CapabilityDescriptor,
} from '../../src/index.js'
import { defaultMediaCapability } from '../../src/extensions/media.js'
import { defaultTextCapability } from '../../src/extensions/default.js'

const capability = (id: string): CapabilityDescriptor => ({
    id,
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [`${id}.node`],
})

describe('framework-neutral editor runtime', () => {
    it('creates each supported mode with an immutable capability snapshot', () => {
        const descriptor = capability('text')
        const factories = [
            [createEditor, 'editor'],
            [createViewer, 'viewer'],
            [createReadonly, 'readonly'],
            [createInteractive, 'interactive'],
        ] as const

        for (const [factory, mode] of factories) {
            const runtime = factory({ capabilities: [descriptor] })
            expect(runtime.mode).toBe(mode)
            expect(runtime.capabilities.map(({ id }) => id)).toEqual([
                'default-text',
                'media',
                descriptor.id,
            ])
            expect(Object.isFrozen(runtime.capabilities)).toBe(true)
            expect(Object.isFrozen(runtime.capabilities[0])).toBe(true)
            runtime.dispose()
        }
    })

    it('always includes default text and media capabilities before explicit extensions', () => {
        const runtime = createEditor({ capabilities: [] })
        expect(runtime.capabilities.map(({ id }) => id)).toEqual([
            defaultTextCapability.id,
            defaultMediaCapability.id,
        ])
        runtime.dispose()
    })

    it('does not duplicate defaults when callers explicitly include them', () => {
        const runtime = createEditor({
            capabilities: [defaultTextCapability, defaultMediaCapability],
        })
        expect(runtime.capabilities.map(({ id }) => id)).toEqual([
            defaultTextCapability.id,
            defaultMediaCapability.id,
        ])
        runtime.dispose()
    })

    it('runs capability setup before exposing the created runtime and disposes it once', () => {
        const dispose = vi.fn()
        const setup = vi.fn((context: unknown) => {
            void context
            return { dispose }
        })
        const descriptor = { ...capability('lifecycle'), setup }

        const runtime = createEditor({ capabilities: [descriptor] })
        expect(setup).toHaveBeenCalledOnce()
        expect(setup.mock.calls[0]?.[0]).toMatchObject({ mode: 'editor' })
        expect(runtime.isDisposed).toBe(false)

        runtime.dispose()
        runtime.dispose()
        expect(dispose).toHaveBeenCalledOnce()
        expect(runtime.isDisposed).toBe(true)
    })

    it('rejects unsupported editor modes at the creation boundary', () => {
        expect(() =>
            createEditor({ mode: 'unsupported' as never, capabilities: [] }),
        ).toThrow(/mode/iu)
    })
})
