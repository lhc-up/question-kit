export class Clock {
    readonly #baseline: number
    readonly #wallStart: number
    #last: number

    constructor(initialTimestamp: number) {
        this.#baseline = initialTimestamp
        this.#wallStart = Date.now()
        this.#last = initialTimestamp
    }

    now(): number {
        const elapsed = Math.max(0, Date.now() - this.#wallStart)
        this.#last = Math.max(this.#last, this.#baseline + elapsed)
        return this.#last
    }
}
