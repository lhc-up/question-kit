function cloneObject(input: object, seen: WeakMap<object, unknown>): object {
    const existing = seen.get(input)
    if (existing !== undefined) return existing as object

    if (input instanceof Date) {
        const cloned = new Date(input.getTime())
        seen.set(input, cloned)
        return cloned
    }

    if (Array.isArray(input)) {
        const cloned: unknown[] = []
        seen.set(input, cloned)
        for (const value of input) cloned.push(cloneValue(value, seen))
        return cloned
    }

    const cloned: Record<string, unknown> = {}
    seen.set(input, cloned)
    for (const key of Object.keys(input)) {
        Object.defineProperty(cloned, key, {
            configurable: true,
            enumerable: true,
            value: cloneValue((input as Record<string, unknown>)[key], seen),
            writable: true,
        })
    }
    return cloned
}

function cloneValue(value: unknown, seen: WeakMap<object, unknown>): unknown {
    return typeof value === 'object' && value !== null
        ? cloneObject(value, seen)
        : value
}

export function cloneDeep<T>(input: T): T {
    return cloneValue(input, new WeakMap()) as T
}

export function freezeDeep<T>(input: T, seen = new WeakSet<object>()): T {
    if (typeof input !== 'object' || input === null || seen.has(input))
        return input
    seen.add(input)
    for (const value of Object.values(input)) freezeDeep(value, seen)
    return Object.freeze(input)
}

export function immutableClone<T>(input: T): Readonly<T> {
    return freezeDeep(cloneDeep(input))
}
