import type { SingleChoiceQuestion } from '../questions/single-choice/model.js'
import { freezeDeep } from '../shared/immutable.js'

export interface ProgressSnapshot {
    readonly completed: number
    readonly total: number
    readonly ratio: number
}

export function participatesInProgress(
    question: SingleChoiceQuestion,
): boolean {
    return (
        question.visible &&
        question.answerable &&
        !question.isExample &&
        (question.required || question.isAnswered())
    )
}

export function calculateProgress(
    questions: Iterable<SingleChoiceQuestion>,
): ProgressSnapshot {
    let completed = 0
    let total = 0
    for (const question of questions) {
        if (!participatesInProgress(question)) continue
        total += 1
        if (question.isComplete()) completed += 1
    }
    return freezeDeep({
        completed,
        total,
        ratio: total === 0 ? 0 : completed / total,
    })
}
