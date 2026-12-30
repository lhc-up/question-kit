export interface RichTextInteractionDiagnostic {
    readonly source: 'core' | 'editor' | 'resource'
    readonly code: string
    readonly message: string
    readonly blankIds: readonly string[]
}

export interface BlankInteractionState {
    readonly answers: Readonly<Record<string, string | undefined>>
    readonly diagnostics: readonly RichTextInteractionDiagnostic[]
}

export interface BlankInputEvent {
    readonly blankId: string
    readonly value: string
}

export interface BlankInteractionContext {
    readonly state?: BlankInteractionState
    readonly onInput: (event: BlankInputEvent) => BlankInteractionState | void
}
