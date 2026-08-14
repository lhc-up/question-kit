import QuestionShellComponent from './components/QuestionShell.vue'

export interface CompatibleComponent {
  readonly name?: string
  readonly [key: string]: unknown
}

export const QuestionShell: CompatibleComponent = QuestionShellComponent
