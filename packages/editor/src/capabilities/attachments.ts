import type { CapabilityDescriptor } from './types.js'

export const attachmentsCapability: CapabilityDescriptor = Object.freeze({
    id: 'attachments',
    protocolVersion: 1,
    version: '1.0.0',
    nodes: [],
    modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
    persistedAt: 'value.attachments',
})
