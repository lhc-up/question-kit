import { describe, expect, it } from 'vitest'

import {
  createRichTextValue,
  isRichTextValue,
} from '../../src/value/factory.js'
import type {
  Attachment,
  EditorValue,
} from '../../src/value/types.js'
import type { ResourceRef } from '../../src/resources/types.js'
import type { CapabilityDescriptor, EditorMode } from '../../src/capabilities/types.js'

describe('RichTextValue contracts', () => {
  it('derives plain text and deep-clones persisted collections', () => {
    const resources: ResourceRef[] = [{ id: 'image-1', type: 'image', meta: { width: 20 } }]
    const attachments: Attachment[] = [{ id: 'file-1', name: 'worksheet.pdf', meta: { size: 42 } }]
    const value = createRichTextValue({
      html: '<p>Hello <strong>world</strong><br>next &amp; last</p>',
      resources,
      attachments,
    })

    expect(value).toMatchObject({
      html: '<p>Hello <strong>world</strong><br>next &amp; last</p>',
      text: 'Hello world\nnext & last',
      resources,
      attachments,
    })
    ;(resources[0]!.meta as Record<string, unknown>).width = 99
    ;(attachments[0] as { name: string }).name = 'mutated.pdf'
    expect(value.resources[0]!.meta!.width).toBe(20)
    expect(value.attachments[0]!.name).toBe('worksheet.pdf')
    expect(Object.isFrozen(value)).toBe(true)
    expect(Object.isFrozen(value.resources)).toBe(true)
    expect(Object.isFrozen(value.resources[0])).toBe(true)
    expect(Object.isFrozen(value.attachments[0])).toBe(true)
  })

  it('retains object-level resources and attachments without runtime fields', () => {
    const value = createRichTextValue({
      html: '<p>content</p>',
      resources: [{ id: 'audio-1', type: 'audio', attributes: { align: 'center' } }],
      attachments: [{ id: 'file-1', name: 'a.txt' }],
      version: 2,
      extensions: { legacy: { source: 'v1' } },
    })

    expect(value.version).toBe(2)
    expect(value.extensions).toEqual({ legacy: { source: 'v1' } })
    for (const forbidden of ['doc', 'json', 'pmDoc', 'editor', 'answer', 'resourceUrls', 'token', 'runtime']) {
      expect(value).not.toHaveProperty(forbidden)
    }
    expect(isRichTextValue(value)).toBe(true)
    expect(isRichTextValue({ html: '<p>x</p>' })).toBe(false)
    expect(
      isRichTextValue({
        html: '<p>x</p>',
        text: 'x',
        resources: [],
        attachments: [],
        answer: { value: 'secret' },
      }),
    ).toBe(false)
  })

  it('describes runtime values, diagnostics, resources, capabilities, and modes', () => {
    const runtime: EditorValue = {
      richText: createRichTextValue({ html: '<p>x</p>' }),
      text: 'x',
      diagnostics: [],
      mode: 'editor',
    }
    const capability: CapabilityDescriptor = {
      id: 'table',
      protocolVersion: 1,
      version: '1.0.0',
      nodes: ['table', 'tableRow'],
    }
    const modes: EditorMode[] = ['editor', 'readonly', 'interactive', 'viewer']
    expect(runtime.mode).toBe('editor')
    expect(capability.nodes).toContain('table')
    expect(modes).toHaveLength(4)
  })
})
