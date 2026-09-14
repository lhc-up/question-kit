import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { parse } from 'acorn'

export function assertEs2015Module(source, label = 'JavaScript output') {
    try {
        parse(source, { ecmaVersion: 2015, sourceType: 'module' })
    } catch (error) {
        throw new SyntaxError(
            `${label} is not valid ES2015 ESM: ${error.message}`,
            {
                cause: error,
            },
        )
    }
}

export function assertNoCommonJs(source, label = 'JavaScript output') {
    const ast = parse(source, { ecmaVersion: 'latest', sourceType: 'module' })
    const stack = [ast]
    while (stack.length > 0) {
        const node = stack.pop()
        if (
            node?.type === 'CallExpression' &&
            node.callee?.name === 'require'
        ) {
            throw new SyntaxError(`${label} contains a CommonJS require call`)
        }
        if (
            node?.type === 'AssignmentExpression' &&
            node.left?.type === 'MemberExpression' &&
            ((node.left.object?.name === 'module' &&
                node.left.property?.name === 'exports') ||
                node.left.object?.name === 'exports')
        ) {
            throw new SyntaxError(
                `${label} contains a CommonJS export assignment`,
            )
        }
        if (typeof node !== 'object' || node === null) continue
        for (const value of Object.values(node)) {
            if (Array.isArray(value)) {
                for (const child of value) {
                    if (typeof child === 'object' && child !== null)
                        stack.push(child)
                }
            } else if (typeof value === 'object' && value !== null) {
                stack.push(value)
            }
        }
    }
}

if (
    process.argv[1] !== undefined &&
    import.meta.url === pathToFileURL(process.argv[1]).href
) {
    const path = process.argv[2] ?? new URL('../dist/index.js', import.meta.url)
    assertEs2015Module(await readFile(path, 'utf8'), String(path))
}
