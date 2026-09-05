import type { CoreDiagnostic } from '../diagnostics/types.js'
import type { Page } from './page.js'

export class Paper {
  readonly pageList: readonly Page[]
  readonly normalizationDiagnostics: readonly CoreDiagnostic[]

  constructor(
    pageList: readonly Page[],
    diagnostics: readonly CoreDiagnostic[],
  ) {
    this.pageList = Object.freeze([...pageList])
    this.normalizationDiagnostics = Object.freeze([...diagnostics])
  }

  dispose(): void {
    // Runtime-owned resources are added by their feature slices.
  }
}
