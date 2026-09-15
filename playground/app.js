/* global document, window */
import { createEditor, createRichTextValue } from '../dist/index.js'
import { defaultMediaCapability } from '../dist/media.js'
import { tableCapability } from '../dist/table.js'
import { formulaCapability } from '../dist/formula.js'
import { fractionCapability } from '../dist/fraction.js'
import { blankCapability, createBlankNode } from '../dist/blank.js'
import { featureGroups } from './features.js'

const $ = (id) => document.getElementById(id)
const capabilities = [
    defaultMediaCapability,
    tableCapability,
    formulaCapability,
    fractionCapability,
    blankCapability,
]
let runtime
let lastFocusedTool
let activeFeatureGroup = featureGroups[0].id

function initialValue() {
    return createRichTextValue({
        html: '<p>欢迎使用 RichText Playground</p><p>选中文字后，可以直接使用上方工具栏。</p>',
        resources: [],
        attachments: [],
    })
}

function refresh() {
    $('editor').innerHTML = runtime.getValue().html
}

function renderFeatureInventory() {
    const total = featureGroups.reduce(
        (count, group) => count + group.items.length,
        0,
    )
    const completed = featureGroups.reduce(
        (count, group) =>
            count + group.items.filter((item) => item.done).length,
        0,
    )
    $('feature-tabs').innerHTML = featureGroups
        .map((group) => {
            const done = group.items.filter((item) => item.done).length
            return `<button class="feature-tab" type="button" data-feature-group="${group.id}" aria-selected="${group.id === activeFeatureGroup}">${group.label} <span>${done}/${group.items.length}</span></button>`
        })
        .join('')
    const group = featureGroups.find((item) => item.id === activeFeatureGroup)
    if (!group) return
    $('feature-summary').textContent =
        `${group.label} · ${group.items.filter((item) => item.done).length}/${group.items.length} 已完成 · 全部清单 ${completed}/${total}`
    $('feature-list').innerHTML = group.items
        .map(
            (item) =>
                `<div class="feature-item"><input type="checkbox" disabled ${item.done ? 'checked' : ''} aria-label="${item.label}"><label><span class="feature-id">${item.id}</span>${item.label}</label></div>`,
        )
        .join('')
    document.querySelectorAll('[data-feature-group]').forEach((button) => {
        button.addEventListener('click', () => {
            activeFeatureGroup = button.dataset.featureGroup
            renderFeatureInventory()
        })
    })
}

function reset() {
    runtime?.dispose()
    runtime = createEditor({
        element: $('editor'),
        value: initialValue(),
        capabilities,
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

function runCommand(command) {
    if (command === 'undo') runtime.undo()
    else if (command === 'redo') runtime.redo()
    else if (command === 'ordered-list') runtime.toggleOrderedList()
    else if (command === 'indent') runtime.setIndent(1)
    else if (command === 'outdent') runtime.setIndent(0)
    else if (command === 'table')
        runtime.insertHTML(
            '<table><tbody><tr><td><p></p></td><td><p></p></td></tr><tr><td><p></p></td><td><p></p></td></tr></tbody></table>',
        )
    else if (command === 'formula')
        runtime.insertHTML(
            '<p><span data-formula="x^2+y^2=z^2">x² + y² = z²</span></p>',
        )
    else if (command === 'fraction')
        runtime.insertHTML('<p><span data-fraction="1/2">½</span></p>')
    else if (command === 'blank')
        runtime.insertHTML(
            `<p>${createBlankNode({ blankId: 'demo-blank', inputType: 'text', text: '请输入答案' }).text}</p>`,
        )
    else runtime.toggleMark(command)
    refresh()
    $('editor').focus()
}

function openModal(kind) {
    const value = runtime.getValue()
    $('modal-kicker').textContent =
        kind === 'preview' ? 'Readonly view' : 'Persisted contract'
    $('modal-title').textContent =
        kind === 'preview' ? '预览' : 'RichTextValue 数据结构'
    $('modal-body').innerHTML =
        kind === 'preview'
            ? `<div class="preview-content">${value.html}</div>`
            : `<pre class="data-content">${JSON.stringify(value, null, 4)}</pre>`
    $('modal').hidden = false
    $('close-modal').focus()
}

document.querySelectorAll('[data-command]').forEach((button) => {
    button.addEventListener('mousedown', (event) => event.preventDefault())
    button.addEventListener('click', () => {
        lastFocusedTool = button
        runCommand(button.dataset.command)
    })
})
$('reset').onclick = reset
$('preview').onclick = () => openModal('preview')
$('show-data').onclick = () => openModal('data')
$('close-modal').onclick = () => {
    $('modal').hidden = true
    lastFocusedTool?.focus()
}
$('modal').addEventListener('click', (event) => {
    if (event.target === $('modal')) $('close-modal').click()
})
window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('modal').hidden) $('close-modal').click()
})
reset()
renderFeatureInventory()
