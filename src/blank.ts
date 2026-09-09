export interface BlankInteractiveRenderer {
  readonly input: (blankId: string, value: string) => void
  readonly diagnostics: () => readonly unknown[]
}

export interface BlankInteractionBridge {
  readonly input: (blankId: string, value: string) => void
  readonly diagnostics: () => readonly unknown[]
}

export function createBlankInteractionBridge(
  renderer: BlankInteractiveRenderer,
): BlankInteractionBridge {
  return Object.freeze({
    input: renderer.input,
    diagnostics: renderer.diagnostics,
  })
}
