import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
    migrateLegacyRichTextValue,
    migrateLegacyChannels,
} from '../../src/migrations/richtext-value.js'
const fixture = JSON.parse(
    readFileSync(
        new URL('./fixtures/legacy-richtext-value.json', import.meta.url),
        'utf8',
    ),
)

describe('legacy rich text migration', () => {
    it('maps old text/html/resourceList/imgList/isHtml fields to RichTextValue', () => {
        const migrated = migrateLegacyRichTextValue({
            text: '图片',
            html: '<p><img data-resource-id="img-1"></p>',
            resourceList: [{ id: 'img-1', type: 'image' }],
            imgList: [{ id: 'img-2', name: '附件图片' }],
            isHtml: true,
        })

        expect(migrated.value).toMatchObject({
            html: '<p><img data-resource-id="img-1"></p>',
            resources: [
                { id: 'img-1', type: 'image' },
                { id: 'img-2', type: 'image' },
            ],
        })
        expect(migrated.value).not.toHaveProperty('resourceList')
        expect(migrated.value).not.toHaveProperty('imgList')
        expect(migrated.diagnostics).toEqual([])
    })

    it('migrates four historical rich text channels without changing channel ownership', () => {
        const result = migrateLegacyChannels({
            title: { text: '题干', html: '<p>题干</p>', resourceList: [] },
            tips: { text: '提示', html: '<p>提示</p>', imgList: [] },
            optionList: [{ text: '选项', html: '<p>选项</p>', isHtml: true }],
            otherOptionData: {
                text: '其他',
                html: '<p>其他</p>',
                isHtml: true,
            },
        })

        expect(result.title?.text).toBe('题干')
        expect(result.tips?.html).toBe('<p>提示</p>')
        expect(result.optionList?.[0]?.html).toBe('<p>选项</p>')
        expect(result.otherOptionData?.html).toBe('<p>其他</p>')
    })

    it('replays the legacy fixture without exporting old fields', () => {
        const result = migrateLegacyChannels(fixture)
        expect(result.title?.resources).toEqual([
            { id: 'img-1', type: 'image' },
        ])
        expect(result.title?.html).toContain('inputFrameBoxElement')
        expect(result).not.toHaveProperty('resourceList')
        expect(result).not.toHaveProperty('imgList')
    })
})
