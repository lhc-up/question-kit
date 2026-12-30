import QuestionShellComponent from './components/QuestionShell.vue'
export type { BlankInteractionBridge } from './blank.js'

export interface CompatibleComponent {
    readonly name?: string
    readonly [key: string]: unknown
}

export const QuestionShell: CompatibleComponent = QuestionShellComponent
