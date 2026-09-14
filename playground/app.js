/* global document */
import { createEditor, createRichTextValue } from '../dist/index.js'
import { defaultMediaCapability } from '../dist/media.js'
import { tableCapability } from '../dist/table.js'
import { formulaCapability } from '../dist/formula.js'
import { fractionCapability } from '../dist/fraction.js'
import { blankCapability, createBlankNode } from '../dist/blank.js'
const $ = (id) => document.getElementById(id)
let runtime
const caps = [
    defaultMediaCapability,
    tableCapability,
    formulaCapability,
    fractionCapability,
    blankCapability,
]
function refresh() {
    const value = runtime.getValue()
    $('editor').innerHTML = value.html
    $('readonly').innerHTML = value.html
    $('value').textContent = JSON.stringify(value, null, 2)
    $('state').textContent = JSON.stringify(
        {
            mode: runtime.mode,
            capabilities: runtime.capabilities.map(
                (capability) => capability.id,
            ),
            interaction: runtime.getInteractionState(),
            diagnostics: runtime.getInteractionDiagnostics(),
        },
        null,
        2,
    )
}
function reset() {
    runtime?.dispose()
    runtime = createEditor({
        element: $('editor'),
        value: createRichTextValue({
            html: '<p>欢迎使用 RichText Playground</p>',
            resources: [],
            attachments: [],
        }),
        capabilities: caps,
        context: {
            upload: async () => ({
                id: 'demo-resource',
                type: 'image',
                url: 'https://example.invalid/demo',
            }),
        },
    })
    refresh()
}
$('reset').onclick = reset
$('bold').onclick = () => {
    runtime.toggleMark('bold')
    refresh()
}
$('list').onclick = () => {
    runtime.toggleOrderedList()
    refresh()
}
$('table').onclick = () => {
    runtime.insertHTML(
        '<table><tbody><tr><td><p></p></td><td><p></p></td></tr><tr><td><p></p></td><td><p></p></td></tr></tbody></table>',
    )
    refresh()
}
$('formula').onclick = () => {
    runtime.insertHTML(
        '<p><span data-formula="x^2+y^2=z^2">x² + y² = z²</span></p>',
    )
    refresh()
}
$('fraction').onclick = () => {
    runtime.insertHTML('<p><span data-fraction="1/2">½</span></p>')
    refresh()
}
$('blank').onclick = () => {
    runtime.insertHTML(
        `<p>${createBlankNode({ blankId: 'demo-blank', inputType: 'text', text: '请输入答案' }).text}</p>`,
    )
    refresh()
}
$('undo').onclick = () => {
    runtime.undo()
    refresh()
}
$('redo').onclick = () => {
    runtime.redo()
    refresh()
}
reset()
