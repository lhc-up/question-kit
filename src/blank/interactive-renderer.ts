import { mapCoreDiagnostic } from './index.js'
export interface BlankQuestion {
    getAnswer: () => Record<string, unknown> | undefined
    setAnswer: (answer: Record<string, unknown>) => unknown
    validate: () => {
        issues: readonly {
            code?: string
            rule?: string
            message: string
            paths?: readonly (readonly (string | number)[])[]
        }[]
    }
}
export function createInteractiveBlankRenderer(question: BlankQuestion) {
    return {
        input(id: string, value: string) {
            question.setAnswer({ ...(question.getAnswer() ?? {}), [id]: value })
        },
        diagnostics() {
            return question.validate().issues.map((issue) =>
                mapCoreDiagnostic({
                    code: issue.code ?? issue.rule ?? 'validation-error',
                    message: issue.message,
                    ...(issue.paths === undefined
                        ? {}
                        : { paths: issue.paths }),
                }),
            )
        },
    }
}
