export interface BlankInteractiveRenderer {
    readonly input: (blankId: string, value: string) => void
    readonly diagnostics: () => readonly unknown[]
}

export interface BlankInteractionBridge {
    readonly input: (blankId: string, value: string) => void
    readonly diagnostics: () => readonly unknown[]
}

export interface BlankQuestionLike {
    readonly getAnswer: () => Record<string, unknown> | undefined
    readonly setAnswer: (answer: Record<string, unknown>) => unknown
    readonly validate: () => {
        readonly issues: readonly {
            readonly code?: string
            readonly rule?: string
            readonly message: string
            readonly paths?: readonly (readonly (string | number)[])[]
        }[]
    }
}

export interface BlankInteractionState {
    readonly answers: Readonly<Record<string, string | undefined>>
    readonly diagnostics: readonly {
        readonly source: 'core'
        readonly code: string
        readonly message: string
        readonly blankIds: readonly string[]
    }[]
}

function state(question: BlankQuestionLike): BlankInteractionState {
    const answer = question.getAnswer() ?? {}
    const validation = question.validate()
    return Object.freeze({
        answers: Object.freeze(
            Object.fromEntries(
                Object.entries(answer)
                    .filter(
                        ([key, value]) =>
                            key !== 'default' && typeof value === 'string',
                    )
                    .map(([key, value]) => [key, value as string]),
            ),
        ),
        diagnostics: Object.freeze(
            validation.issues.map((issue) =>
                Object.freeze({
                    source: 'core' as const,
                    code: issue.code ?? issue.rule ?? 'validation-error',
                    message: issue.message,
                    blankIds: Object.freeze([
                        ...new Set(
                            (issue.paths ?? []).flatMap((path) =>
                                typeof path[0] === 'string' ? [path[0]] : [],
                            ),
                        ),
                    ]),
                }),
            ),
        ),
    })
}

export function createBlankInteractionAdapter(question: BlankQuestionLike) {
    let current = state(question)
    return Object.freeze({
        getState: () => current,
        onInput(event: { readonly blankId: string; readonly value: string }) {
            question.setAnswer({
                ...(question.getAnswer() ?? {}),
                [event.blankId]: event.value,
            })
            current = state(question)
            return current
        },
    })
}

export function createBlankInteractionBridge(
    renderer: BlankInteractiveRenderer,
): BlankInteractionBridge {
    return Object.freeze({
        input: renderer.input,
        diagnostics: renderer.diagnostics,
    })
}
