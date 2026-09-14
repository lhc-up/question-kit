import { describe, expect, it } from 'vitest'
import { attachmentsCapability } from '../../src/capabilities/attachments.js'
import { renderAttachment } from '../../src/renderers/attachments.js'
import { createResourceStateStore } from '../../src/resources/state.js'

describe('attachment capability', () => {
    it('keeps attachments at the RichTextValue object layer', () => {
        expect(attachmentsCapability.nodes).toEqual([])
        expect(attachmentsCapability.persistedAt).toBe('value.attachments')
    })

    it('renders attachment metadata through the host resolver', () => {
        const state = createResourceStateStore({
            resolve: () => 'https://cdn.test/file.pdf',
        })
        expect(
            renderAttachment({ id: 'file-1', name: 'file.pdf' }, state),
        ).toMatchObject({
            id: 'file-1',
            name: 'file.pdf',
            url: 'https://cdn.test/file.pdf',
            status: 'ready',
        })
    })
})
