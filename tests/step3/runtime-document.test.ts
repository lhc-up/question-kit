import { describe, expect, it } from 'vitest'
import { createEditor } from '../../src/index.js'
import { createRichTextValue } from '../../src/value/factory.js'

describe('runtime document value loop', () => {
  it('keeps a RichTextValue source and emits immutable updates without a DOM', () => {
    const initial = createRichTextValue({ html: '<p>before</p>' })
    const runtime = createEditor({ value: initial })

    expect(runtime.getValue()).toBe(initial)
    const next = runtime.setHtml('<p>after</p>')
    expect(next).not.toBe(initial)
    expect(next.html).toBe('<p>after</p>')
    expect(runtime.getValue()).toBe(next)
    expect(initial.html).toBe('<p>before</p>')
    runtime.dispose()
  })

  it('does not allow document edits in readonly and viewer modes', () => {
    const value = createRichTextValue({ html: '<p>read only</p>' })
    const readonly = createEditor({ mode: 'readonly', value })
    const viewer = createEditor({ mode: 'viewer', value })

    expect(() => readonly.setHtml('<p>blocked</p>')).toThrow(
      /read-only|readonly|edit/iu,
    )
    expect(() => viewer.setHtml('<p>blocked</p>')).toThrow(
      /read-only|readonly|edit/iu,
    )
    readonly.dispose()
    viewer.dispose()
  })
})
