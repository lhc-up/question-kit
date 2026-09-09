import type { CapabilityDescriptor } from '../capabilities/types.js'

export const defaultMediaCapability: CapabilityDescriptor = Object.freeze({
  id: 'media',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['image', 'audio', 'video'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  media: Object.freeze({
    persistedAttributes: ['resourceId', 'name', 'width', 'height', 'align'],
    runtimeState: ['idle', 'ready', 'error', 'canceled'],
  }),
})
