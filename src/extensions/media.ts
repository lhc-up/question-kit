import type { CapabilityDescriptor } from '../capabilities/types.js'
import { mergeAttributes, Node } from '@tiptap/core'

function mediaNode(name: 'image' | 'audio' | 'video', tag: string) {
  return Node.create({
    name,
    group: 'inline',
    inline: true,
    atom: true,
    selectable: true,
    addAttributes() {
      return {
        resourceId: { default: null },
        name: { default: null },
        width: { default: null },
        height: { default: null },
        align: { default: null },
        hiddenName: { default: false },
      }
    },
    parseHTML() {
      return [{ tag: `${tag}[data-node="${name}"]` }]
    },
    renderHTML({ node, HTMLAttributes }) {
      const attrs = { ...HTMLAttributes }
      const resourceId = node.attrs.resourceId
      delete attrs.src
      delete attrs.poster
      if (resourceId) attrs['data-resource-id'] = resourceId
      delete attrs.resourceId
      return [tag, mergeAttributes({ 'data-node': name }, attrs)]
    },
  })
}

const mediaExtensions: readonly unknown[] = Object.freeze([
  mediaNode('image', 'img'),
  mediaNode('audio', 'audio'),
  mediaNode('video', 'video'),
])

export const defaultMediaCapability: CapabilityDescriptor = Object.freeze({
  id: 'media',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: ['image', 'audio', 'video'],
  modes: ['editor', 'readonly', 'interactive', 'viewer'] as const,
  extensions: mediaExtensions as readonly unknown[],
  media: Object.freeze({
    persistedAttributes: ['resourceId', 'name', 'width', 'height', 'align'],
    runtimeState: ['idle', 'ready', 'error', 'canceled'],
  }),
})
