import { describe, expect, it } from 'vitest'
import { tableCapability } from '../../src/capabilities/table.js'
import { migrateTableFrame } from '../../src/migrations/table-frame.js'

describe('official table capability', () => {
    it('uses the official Tiptap table extension and exposes richer commands', () => {
        expect(tableCapability.id).toBe('table')
        expect(tableCapability.nodes).toEqual([
            'table',
            'tableRow',
            'tableCell',
            'tableHeader',
        ])
        const extensions = tableCapability.extensions as readonly {
            name?: string
        }[]
        expect(extensions.map((extension) => extension.name)).toEqual([
            'table',
            'tableRow',
            'tableCell',
            'tableHeader',
        ])
    })

    it('normalizes legacy tableFrameBoxElement attributes at the migration boundary', () => {
        expect(
            migrateTableFrame({
                class: 'tableFrameBoxElement',
                align: 'center',
                width: '80%',
                style: 'border-collapse: collapse; border: 1px solid #ddd;',
            }),
        ).toEqual({ align: 'center', width: '80%', borderCollapse: 'collapse' })
    })
})
