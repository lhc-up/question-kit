import { describe, expect, it } from 'vitest'

describe('@liyun-fe/editor Step 3 public API RED baseline', () => {
    it('RT-S3-T006 publishes the foundation entry points', async () => {
        const publicApi: Record<string, unknown> =
            await import('../src/index.js')

        expect(publicApi.createEditor).toBeTypeOf('function')
        expect(publicApi.createRichTextValue).toBeTypeOf('function')
    })
})
