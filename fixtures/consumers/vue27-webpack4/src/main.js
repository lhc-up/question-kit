import * as core from '@liyun-fe/wj-core'
import * as editor from '@liyun-fe/editor'
import { QuestionShell } from '@liyun-fe/wj-ui'
import { QuestionShell as QuestionShellFromSubpath } from '@liyun-fe/wj-ui/shell'
import '@liyun-fe/wj-ui/style.css'
import Vue from 'vue'

if (Object.keys(core).length !== 0 || Object.keys(editor).length !== 0) {
  throw new Error('Foundation packages must not expose placeholder APIs')
}
if (QuestionShell !== QuestionShellFromSubpath) {
  throw new Error('UI root and shell subpath must expose the same component')
}

window.__WJ_FIXTURE_READY__ = false

new Vue({
  mounted() {
    window.__WJ_FIXTURE_READY__ = true
  },
  render(createElement) {
    return createElement(QuestionShell, [
      createElement('span', { attrs: { id: 'fixture-content' } }, [
        'Vue 2.7.16 + webpack 4',
      ]),
    ])
  },
}).$mount('#app')
