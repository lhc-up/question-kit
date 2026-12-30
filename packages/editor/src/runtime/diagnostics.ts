import type { RichTextDiagnostic } from '../value/types.js'

export class EditorRuntimeError extends Error {
    readonly diagnostic: RichTextDiagnostic

    constructor(diagnostic: RichTextDiagnostic) {
        super(diagnostic.message)
        this.name = 'EditorRuntimeError'
        this.diagnostic = diagnostic
    }
}

export function runtimeDiagnostic(
    code: string,
    message: string,
    details?: Readonly<Record<string, unknown>>,
): RichTextDiagnostic {
    const diagnostic: RichTextDiagnostic = {
        code,
        message,
        severity: 'error',
        ...(details === undefined ? {} : { details }),
    }
    return Object.freeze(diagnostic)
}

export function runtimeError(
    code: string,
    message: string,
    details?: Readonly<Record<string, unknown>>,
): EditorRuntimeError {
    return new EditorRuntimeError(runtimeDiagnostic(code, message, details))
}
