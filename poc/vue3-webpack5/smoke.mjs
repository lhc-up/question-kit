import { readFile } from 'node:fs/promises'
import { runInThisContext } from 'node:vm'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<div id="app"></div>', { url: 'http://localhost/' })
Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    Node: dom.window.Node,
    Element: dom.window.Element,
    HTMLElement: dom.window.HTMLElement,
    SVGElement: dom.window.SVGElement,
    MutationObserver: dom.window.MutationObserver,
    requestAnimationFrame: (callback) => setTimeout(callback, 0),
    cancelAnimationFrame: (handle) => clearTimeout(handle),
})
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator })

const bundle = await readFile(
    new URL('dist/bundle.js', import.meta.url),
    'utf8',
)
runInThisContext(bundle, { filename: 'dist/bundle.js' })
await new Promise((resolve) => setTimeout(resolve, 0))
const rendered = document.querySelector('[contenteditable="true"]')
if (!rendered || !rendered.innerHTML.includes('Hello from Tiptap')) {
    throw new Error('Vue 3 editor did not render Tiptap content')
}
console.log('vue3-webpack5 mount/render: pass')
