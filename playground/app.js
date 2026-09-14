/* global document */
import { createPaper } from '../dist/index.js'

const input = {
    pageList: [
        {
            pageId: 'demo-page',
            questionList: [
                {
                    id: 'q1',
                    type: 1,
                    title: '你更常用哪种设备？',
                    isMustAnswer: true,
                    optionList: [
                        {
                            id: 'q1-phone',
                            text: '手机',
                            rules: {
                                target: 'q2',
                                visible: [{ id: 'q2', visible: true }],
                            },
                        },
                        {
                            id: 'q1-desktop',
                            text: '电脑',
                            rules: {
                                target: 'q2',
                                visible: [{ id: 'q2', visible: false }],
                            },
                        },
                    ],
                },
                {
                    id: 'q2',
                    type: 1,
                    title: '是否需要移动端适配？',
                    isMustAnswer: true,
                    optionList: [
                        { id: 'q2-yes', text: '需要' },
                        { id: 'q2-no', text: '不需要' },
                    ],
                },
            ],
        },
    ],
}

const $ = (id) => document.getElementById(id)
let paper
let savedSnapshot
const events = []
function render() {
    $('paper').innerHTML = paper.pageList
        .flatMap((page) => page.questionList)
        .map(
            (question) => `
    <div class="question ${question.visible ? '' : 'hidden'}"><strong>${question.id} · ${question.title ?? ''}</strong><small> ${question.visible ? `可见 · 自动序号 ${question.autoIndex ?? '-'}` : '隐藏'}</small>
    ${question.optionList.map((option) => `<label><input type="radio" name="${question.id}" value="${option.id}" ${question.selectedOptionId?.() === option.id ? 'checked' : ''} ${option.disabled ? 'disabled' : ''}> ${option.text ?? option.id}</label>`).join('')}</div>`,
        )
        .join('')
    document.querySelectorAll('input[type=radio]').forEach((node) =>
        node.addEventListener('change', () => {
            const question = paper.pageList
                .flatMap((page) => page.questionList)
                .find((item) => item.id === node.name)
            question?.setAnswer({ default: [node.value] })
            render()
            showResult()
        }),
    )
    showResult()
}
function showResult() {
    $('result').textContent = JSON.stringify(
        {
            answers: paper.getAnswers(),
            legalAnswers: paper.getLegalAnswers(),
            progress: paper.getProgress(),
            validation: paper.validate(),
            normalizationDiagnostics: paper.normalizationDiagnostics,
        },
        null,
        2,
    )
    $('events').innerHTML = events
        .map(
            (event) =>
                `<li><code>${event.type}</code> ${JSON.stringify(event)}</li>`,
        )
        .join('')
}
function reset() {
    paper?.dispose()
    paper = createPaper(input)
    events.length = 0
    savedSnapshot = undefined
    paper.subscribe('*', (event) => {
        events.push(event)
        showResult()
    })
    render()
}
$('load').onclick = reset
$('shuffle').onclick = () => {
    paper.shuffle({ page: false, question: true, option: true })
    render()
}
$('snapshot').onclick = () => {
    savedSnapshot = paper.createSnapshot()
    showResult()
}
$('restore').onclick = () => {
    if (savedSnapshot) paper.restoreSnapshot(savedSnapshot)
    render()
}
$('clear').onclick = () => {
    events.length = 0
    showResult()
}
reset()
