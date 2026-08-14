import { describe, expect, it } from 'vitest'

describe('@liyun-fe/editor Step 1 public API', () => {
  it('does not publish a placeholder editor kernel', async () => {
    const publicApi: object = await import('../src/index.js')

    expect(Object.keys(publicApi)).toEqual([])
  })
})
