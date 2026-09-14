import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import { Page } from '../model/page.js'
import { Paper } from '../model/paper.js'
import { normalizeQuestion } from '../questions/factory.js'
import type { CreatePaperOptions, PaperInput } from '../schema/types.js'
import { IdRegistry } from './id-registry.js'

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function normalizeOptions(
    options: CreatePaperOptions | undefined,
): Required<CreatePaperOptions> {
    if (
        options !== undefined &&
        (typeof options !== 'object' ||
            options === null ||
            Array.isArray(options))
    ) {
        throw new TypeError('createPaper options must be an object')
    }
    const hiddenAnswerPolicy = options?.hiddenAnswerPolicy ?? 'clear'
    if (hiddenAnswerPolicy !== 'clear' && hiddenAnswerPolicy !== 'keep') {
        throw new TypeError('hiddenAnswerPolicy must be clear or keep')
    }
    const initialTimestamp = options?.initialTimestamp ?? Date.now()
    if (!Number.isFinite(initialTimestamp)) {
        throw new TypeError('initialTimestamp must be a finite number')
    }
    return { hiddenAnswerPolicy, initialTimestamp }
}

export function createPaper(
    input: PaperInput,
    options?: CreatePaperOptions,
): Paper {
    if (!isRecord(input) || !Array.isArray(input.pageList)) {
        throw new TypeError('PaperInput.pageList must be an array')
    }

    const normalizedOptions = normalizeOptions(options)
    const diagnostics: CoreDiagnostic[] = []
    const pageIds = new IdRegistry('page')
    const questionIds = new IdRegistry('question')
    const optionIds = new IdRegistry('option')
    const blankIds = new IdRegistry('blank')
    const pages: Page[] = []

    for (let pageIndex = 0; pageIndex < input.pageList.length; pageIndex += 1) {
        const pageInput = input.pageList[pageIndex]
        const pagePath = ['pageList', pageIndex] as const
        if (!isRecord(pageInput)) {
            diagnostics.push(
                diagnostic('invalid-page', 'page must be an object', pagePath),
            )
            continue
        }

        const pageId = pageIds.claim(
            pageInput.pageId,
            [...pagePath, 'pageId'],
            diagnostics,
        )
        const questions = []
        if (!Array.isArray(pageInput.questionList)) {
            diagnostics.push(
                diagnostic(
                    'invalid-question-list',
                    'questionList must be an array',
                    [...pagePath, 'questionList'],
                    { pageId },
                ),
            )
        } else {
            for (
                let questionIndex = 0;
                questionIndex < pageInput.questionList.length;
                questionIndex += 1
            ) {
                const questionInput = pageInput.questionList[questionIndex]
                const questionPath = [
                    ...pagePath,
                    'questionList',
                    questionIndex,
                ]
                if (!isRecord(questionInput)) {
                    diagnostics.push(
                        diagnostic(
                            'invalid-question',
                            'question must be an object',
                            questionPath,
                            {
                                pageId,
                            },
                        ),
                    )
                    continue
                }
                const question = normalizeQuestion(questionInput, {
                    pageId,
                    path: questionPath,
                    diagnostics,
                    claimQuestionId: (value, path) =>
                        questionIds.claim(value, path, diagnostics),
                    claimOptionId: (value, path) =>
                        optionIds.claim(value, path, diagnostics),
                    claimBlankId: (value, path) =>
                        blankIds.claim(value, path, diagnostics),
                })
                if (question !== undefined) questions.push(question)
            }
        }
        pages.push(new Page(pageId, questions))
    }

    return new Paper(
        pages,
        diagnostics,
        normalizedOptions.hiddenAnswerPolicy,
        normalizedOptions.initialTimestamp,
    )
}
