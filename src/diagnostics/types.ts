import type { PageId, QuestionId } from '../schema/types.js'

export type DiagnosticPath = readonly (string | number)[]
export type DiagnosticPaths = readonly [DiagnosticPath, ...DiagnosticPath[]]

export interface CoreDiagnostic {
    readonly code: string
    readonly message: string
    readonly paths: DiagnosticPaths
    readonly pageId?: PageId
    readonly questionId?: QuestionId
}

export function diagnostic(
    code: string,
    message: string,
    path: DiagnosticPath,
    location: { pageId?: PageId; questionId?: QuestionId } = {},
): CoreDiagnostic {
    return Object.freeze({
        code,
        message,
        paths: Object.freeze([Object.freeze([...path])]) as DiagnosticPaths,
        ...location,
    })
}
