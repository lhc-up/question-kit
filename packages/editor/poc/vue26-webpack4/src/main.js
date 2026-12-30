import Vue from 'vue'
import { Editor } from '@tiptap/core'
import { EditorContent } from '@tiptap/vue-2'
import StarterKit from '@tiptap/starter-kit'

export const editor = new Editor({
    extensions: [StarterKit],
    content: '<p>Hello from Tiptap</p>',
})

export function mountEditor(target = document.getElementById('app')) {
    if (!target) throw new Error('missing mount target')
    return new Vue({
        render: (h) => h(EditorContent, { props: { editor } }),
    }).$mount(target)
}

if (typeof document !== 'undefined') mountEditor()
