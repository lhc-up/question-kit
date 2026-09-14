import { describe, expect, it } from 'vitest'

describe('@liyun-fe/wj-core Step 1 public API', () => {
    it('does not publish placeholder domain capabilities', async () => {
        const publicApi: object = await import('../src/index.js')

        expect(Object.keys(publicApi)).not.toContain('placeholder')
    })
})
