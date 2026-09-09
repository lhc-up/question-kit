import { mergeAttributes, Node } from '@tiptap/core'

export const blankExtension = Node.create({
  name: 'blank',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      blankId: { default: null },
      inputType: { default: 'text' },
      allowEmpty: { default: false },
      min: { default: null },
      max: { default: null },
      maxDecimalPlaces: { default: null },
      placeholder: { default: '_________' },
      width: { default: null },
      displayStyle: { default: 'underline' },
    }
  },
  parseHTML() {
    return [{ tag: 'span[data-node="blank"]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes({ 'data-node': 'blank' }, HTMLAttributes),
      HTMLAttributes.placeholder ?? '_________',
    ]
  },
})
