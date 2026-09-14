import { diagnostic } from '../diagnostics/types.js'
import { QuestionType } from '../schema/types.js'
import {
    normalizeSingleChoice,
    SingleChoiceQuestion,
    type NormalizeQuestionContext,
} from './single-choice/model.js'

const knownTypes = new Set<number>(Object.values(QuestionType))

export function normalizeQuestion(
    input: Record<string, unknown>,
    context: NormalizeQuestionContext,
): SingleChoiceQuestion | undefined {
    const numericType =
        typeof input.type === 'string' && /^\d+$/u.test(input.type)
            ? Number(input.type)
            : input.type

    if (numericType !== QuestionType.SingleChoice) {
        context.diagnostics.push(
            diagnostic(
                knownTypes.has(numericType as number)
                    ? 'unsupported-question-type'
                    : 'unknown-question-type',
                'question type is not supported by this runtime',
                [...context.path, 'type'],
            ),
        )
        return undefined
    }

    return new SingleChoiceQuestion(normalizeSingleChoice(input, context))
}
