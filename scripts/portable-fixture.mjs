export function runPortableFixture(api) {
    const richText = {
        html: '<div class="inputFrameBoxElement" inputid="blank-a" data="{&quot;type&quot;:2,&quot;minValue&quot;:0}">_</div>',
    }
    const parsed = api.parseStemModel(richText)
    const compiled = api.compileBlankRelations(
        [{ expression: '\u30101\u3011 > 0', message: 'positive' }],
        parsed.model.blanks,
        { questionId: 'question-1', sourcePath: ['strideList'] },
    )
    const relation = api.evaluateBlankRelations(
        compiled.rules,
        new Map([['blank-a', 1]]),
    )
    const paper = api.createPaper({
        pageList: [
            {
                pageId: 'page-1',
                questionList: [
                    {
                        id: 'question-1',
                        type: 1,
                        optionList: [{ id: 'option-1' }],
                    },
                ],
            },
        ],
    })
    paper.setAnswers({ 'question-1': { default: ['option-1'] } })
    const snapshot = paper.createSnapshot()
    const result = {
        parsed,
        compiled,
        relation,
        answers: paper.getAnswers(),
        validation: paper.validate(),
        snapshot: { pageList: snapshot.pageList },
    }
    paper.dispose()
    return result
}
