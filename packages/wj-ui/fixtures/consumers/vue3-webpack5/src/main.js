import * as core from '@liyun-fe/wj-core'
import * as editor from '@liyun-fe/editor'
import { QuestionShell } from '@liyun-fe/wj-ui'
import { QuestionShell as QuestionShellFromSubpath } from '@liyun-fe/wj-ui/shell'
import '@liyun-fe/wj-ui/style.css'
import { createApp, h } from 'vue'

if (
    typeof core.createPaper !== 'function' ||
    typeof editor.createEditor !== 'function'
) {
    throw new Error('Core and Editor public APIs are unavailable')
}
if (QuestionShell !== QuestionShellFromSubpath) {
    throw new Error('UI root and shell subpath must expose the same component')
}

window.__WJ_FIXTURE_READY__ = false

createApp({
    mounted() {
        window.__WJ_FIXTURE_READY__ = true
    },
    render() {
        return h(QuestionShell, null, {
            default: () =>
                h('span', { id: 'fixture-content' }, 'Vue 3.5.41 + webpack 5'),
        })
    },
}).mount('#app')
