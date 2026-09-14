import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'

type IdKind = 'page' | 'question' | 'option' | 'blank'

function hashPath(value: string): string {
    let hash = 0x811c9dc5
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index)
        hash = Math.imul(hash, 0x01000193)
    }
    return (hash >>> 0).toString(16).padStart(8, '0')
}

export function deterministicId(
    kind: string,
    path: readonly (string | number)[],
): string {
    return `core-${kind}-${hashPath(`${kind}:${path.join('.')}`)}`
}

export class IdRegistry {
    readonly #used = new Set<string>()

    constructor(private readonly kind: IdKind) {}

    claim(
        input: unknown,
        path: readonly (string | number)[],
        diagnostics: CoreDiagnostic[],
    ): string {
        if (
            typeof input === 'string' &&
            input.length > 0 &&
            !this.#used.has(input)
        ) {
            this.#used.add(input)
            return input
        }

        const reason =
            typeof input === 'string' && input.length > 0
                ? 'duplicate'
                : 'missing'
        diagnostics.push(
            diagnostic(`${reason}-id`, `${this.kind} id is ${reason}`, path),
        )

        let attempt = 0
        let generated = deterministicId(this.kind, [...path, attempt])
        while (this.#used.has(generated)) {
            attempt += 1
            generated = deterministicId(this.kind, [...path, attempt])
        }

        this.#used.add(generated)
        return generated
    }
}
