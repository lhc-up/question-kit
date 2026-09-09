import StarterKit from '@tiptap/starter-kit'
import type { CapabilityDescriptor } from '../capabilities/types.js'

export const defaultTextExtensions = Object.freeze([StarterKit])

export const defaultTextCapability: CapabilityDescriptor = Object.freeze({
  id: 'default-text',
  protocolVersion: 1,
  version: '1.0.0',
  nodes: [
    'doc',
    'paragraph',
    'text',
    'heading',
    'blockquote',
    'bulletList',
    'orderedList',
    'listItem',
    'hardBreak',
    'horizontalRule',
  ],
  extensions: defaultTextExtensions,
})
