/* global document */
import {
    createBlankInteractionAdapter,
    createBlankInteractionBridge,
} from '../dist/blank.js'
const $ = (id) => document.getElementById(id)
const question = {
    answer: undefined,
    getAnswer() {
        return this.answer
    },
    setAnswer(answer) {
        this.answer = answer
    },
    validate() {
        const value = this.answer?.['demo-blank']
        return {
            issues: value
                ? []
                : [
                      {
                          code: 'required-blank',
                          message: '请填写答案',
                          paths: [['demo-blank']],
                      },
                  ],
        }
    },
}
const adapter = createBlankInteractionAdapter(question)
const bridge = createBlankInteractionBridge({
    input: (id, value) => {
        question.setAnswer({ ...(question.getAnswer() ?? {}), [id]: value })
    },
    diagnostics: () => adapter.getState().diagnostics,
})
function render(message = '') {
    const state = adapter.getState()
    $('state').textContent = JSON.stringify(
        {
            bridgeReady: typeof bridge.input === 'function',
            answers: state.answers,
            diagnostics: state.diagnostics,
        },
        null,
        2,
    )
    $('feedback').textContent = message
}
$('answer').oninput = (event) => {
    adapter.onInput({ blankId: 'demo-blank', value: event.target.value })
    render('已写入交互状态')
}
$('submit').onclick = () => {
    const diagnostics = adapter.getState().diagnostics
    render(diagnostics.length ? diagnostics[0].message : '答案有效，可以继续')
}
$('reset').onclick = () => {
    question.answer = undefined
    $('answer').value = ''
    render('已重置')
}
render()
