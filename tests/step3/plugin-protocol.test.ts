import { describe, expect, it } from 'vitest'

import { createEditor, type CapabilityDescriptor } from '../../src/index.js'

const capability = (
    id: string,
    overrides: Partial<CapabilityDescriptor> = {},
): CapabilityDescriptor => ({
    id,
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [`${id}.node`],
    ...overrides,
})

describe('static capability plugin protocol', () => {
    it('rejects duplicate ids, node ownership conflicts, and protocol conflicts before setup', () => {
        expect(() =>
            createEditor({
                capabilities: [capability('one'), capability('one')],
            }),
        ).toThrow(/duplicate|capability|id/iu)

        expect(() =>
            createEditor({
                capabilities: [
                    capability('one', { nodes: ['shared'] }),
                    capability('two', { nodes: ['shared'] }),
                ],
            }),
        ).toThrow(/node|conflict/iu)

        expect(() =>
            createEditor({
                capabilities: [capability('future', { protocolVersion: 2 })],
            }),
        ).toThrow(/protocol|version/iu)
    })

    it('does not expose runtime registration and rejects invalid descriptors', () => {
        const runtime = createEditor({ capabilities: [capability('text')] })
        expect(runtime).not.toHaveProperty('registerCapability')
        expect(() =>
            createEditor({
                capabilities: [capability('', { nodes: [] })],
            }),
        ).toThrow(/id|node/iu)
        runtime.dispose()
    })

    it('does not call capability setup when validation fails', () => {
        let setupCalls = 0
        const setup = () => {
            setupCalls += 1
        }

        expect(() =>
            createEditor({
                capabilities: [
                    capability('first', { setup }),
                    capability('second', { setup, nodes: ['first.node'] }),
                ],
            }),
        ).toThrow(/node|conflict/iu)
        expect(setupCalls).toBe(0)
    })

    it('rejects missing capability dependencies and incompatible dependency versions', () => {
        expect(() =>
            createEditor({
                capabilities: [
                    capability('dependent', {
                        dependencies: [{ id: 'missing', range: '^1.0.0' }],
                    }),
                ],
            }),
        ).toThrow(/dependenc|missing/iu)

        expect(() =>
            createEditor({
                capabilities: [
                    capability('base', { version: '2.0.0' }),
                    capability('dependent', {
                        dependencies: [{ id: 'base', range: '^1.0.0' }],
                    }),
                ],
            }),
        ).toThrow(/dependenc|version/iu)
    })
})
