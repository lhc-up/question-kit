export async function retryRegistryView(
    operation,
    {
        maxAttempts = 40,
        delayMs = 15_000,
        sleep = (delay) => new Promise((resolve) => setTimeout(resolve, delay)),
    } = {},
) {
    for (let attempt = 1; ; attempt += 1) {
        try {
            return await operation()
        } catch (error) {
            const output = `${error?.stdout ?? ''}\n${error?.stderr ?? ''}`
            if (!output.includes('E404') || attempt >= maxAttempts) throw error

            console.warn(
                `npm registry has not indexed the published version yet; retrying in ${delayMs}ms (${attempt}/${maxAttempts - 1}).`,
            )
            await sleep(delayMs)
        }
    }
}
