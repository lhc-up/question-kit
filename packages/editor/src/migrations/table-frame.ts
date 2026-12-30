export interface LegacyTableFrame {
    readonly class?: string
    readonly align?: string
    readonly width?: string | number
    readonly style?: string
}

export interface TableAttributes {
    readonly align?: 'left' | 'center' | 'right'
    readonly width?: string | number
    readonly borderCollapse?: string
}

export function migrateTableFrame(input: LegacyTableFrame): TableAttributes {
    const output: {
        align?: 'left' | 'center' | 'right'
        width?: string | number
        borderCollapse?: string
    } = {}
    const align = input.align?.toLowerCase()
    if (align === 'left' || align === 'center' || align === 'right')
        output.align = align
    if (input.width !== undefined && input.width !== '')
        output.width = input.width
    const borderCollapse = input.style
        ?.split(';')
        .map((declaration) => declaration.trim())
        .find((declaration) =>
            declaration.toLowerCase().startsWith('border-collapse:'),
        )
        ?.split(':')[1]
        ?.trim()
    if (borderCollapse) output.borderCollapse = borderCollapse
    return Object.freeze(output)
}
