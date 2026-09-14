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
        return [
            {
                tag: 'span[data-node="blank"]',
                getAttrs: (element: unknown) => {
                    const target = element as {
                        getAttribute?: (name: string) => string | null
                    }
                    return {
                        blankId:
                            target.getAttribute?.('data-blank-id') ??
                            target.getAttribute?.('blankid'),
                        inputType:
                            target.getAttribute?.('data-input-type') ??
                            target.getAttribute?.('inputtype') ??
                            'text',
                        allowEmpty:
                            target.getAttribute?.('data-allow-empty') ===
                            'true',
                        placeholder:
                            target.getAttribute?.('data-placeholder') ??
                            undefined,
                    }
                },
            },
        ]
    },
    renderHTML({ HTMLAttributes }) {
        return [
            'span',
            mergeAttributes({ 'data-node': 'blank' }, HTMLAttributes),
            HTMLAttributes.placeholder ?? '_________',
        ]
    },
})
