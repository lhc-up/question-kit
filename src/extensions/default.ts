import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextStyle from '@tiptap/extension-text-style'
import Color from '@tiptap/extension-color'
import Highlight from '@tiptap/extension-highlight'
import FontFamily from '@tiptap/extension-font-family'
import TextAlign from '@tiptap/extension-text-align'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { Extension } from '@tiptap/core'

const ParagraphIndent = Extension.create({
    name: 'paragraphIndent',
    addGlobalAttributes() {
        return [
            {
                types: ['paragraph', 'heading'],
                attributes: {
                    indent: {
                        default: 0,
                        parseHTML: (element) =>
                            Number(element.getAttribute('data-indent') ?? 0),
                        renderHTML: (attributes) =>
                            attributes.indent
                                ? {
                                      'data-indent': attributes.indent,
                                      style: `margin-left: ${Number(attributes.indent) * 2}em`,
                                  }
                                : {},
                    },
                    firstLineIndent: {
                        default: 0,
                        parseHTML: (element) =>
                            Number(
                                element.getAttribute(
                                    'data-first-line-indent',
                                ) ?? 0,
                            ),
                        renderHTML: (attributes) =>
                            attributes.firstLineIndent
                                ? {
                                      'data-first-line-indent':
                                          attributes.firstLineIndent,
                                      style: `text-indent: ${Number(attributes.firstLineIndent)}em`,
                                  }
                                : {},
                    },
                },
            },
        ]
    },
})
import type { CapabilityDescriptor } from '../capabilities/types.js'

export const defaultTextExtensions = Object.freeze([
    StarterKit,
    Underline,
    TextStyle,
    Color,
    Highlight,
    FontFamily,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Subscript,
    Superscript,
    ParagraphIndent,
])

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
