import { describe, expect, it } from 'vitest'
import {
    pinyinCapability,
    insertPinyin,
} from '../../src/capabilities/pinyin.js'
import {
    placeholderCapability,
    createPlaceholder,
} from '../../src/capabilities/placeholder.js'

describe('placeholder and pinyin capabilities', () => {
    it('creates a non-editable placeholder node', () => {
        expect(placeholderCapability.nodes).toEqual(['placeholder'])
        expect(createPlaceholder('space-1')).toEqual({
            type: 'placeholder',
            id: 'space-1',
        })
    })

    it('inserts a selected pinyin character into text', () => {
        expect(pinyinCapability.nodes).toEqual([])
        expect(insertPinyin('拼音：', 'ā')).toBe('拼音：ā')
    })
})
