import jsep from 'jsep'
import { deterministicId } from '../../normalization/id-registry.js'
import { freezeDeep } from '../../shared/immutable.js'
import type {
    BlankArithmeticExpression,
    BlankArithmeticOperator,
    BlankComparisonExpression,
    BlankComparisonOperator,
    BlankDefinition,
    BlankRelationInput,
    BlankRelationRule,
    BlankRuleCompileIssue,
    BlankRuleCompileIssueCode,
    CompileBlankRelationsContext,
    CompileBlankRelationsResult,
    EvaluateBlankRelationsResult,
} from '../types.js'

const MAX_EXPRESSION_LENGTH = 2_000
const MAX_AST_DEPTH = 64
const MAX_AST_NODES = 256
const MAX_BLANK_REFERENCES = 64

interface ParserNode {
    readonly type: string
    readonly operator?: unknown
    readonly value?: unknown
    readonly name?: unknown
    readonly argument?: ParserNode
    readonly left?: ParserNode
    readonly right?: ParserNode
    readonly [key: string]: unknown
}

interface BoundExpression {
    readonly expression: string
    readonly identifiers: ReadonlyMap<string, BlankDefinition>
    readonly referencedIds: ReadonlySet<string>
}

function halfWidth(value: string): string {
    let normalized = ''
    for (const character of value) {
        if (character === '×') normalized += '*'
        else if (character === '÷') normalized += '/'
        else if (character === '≥') normalized += '>='
        else if (character === '≤') normalized += '<='
        else {
            const code = character.charCodeAt(0)
            normalized +=
                code === 12_288
                    ? ' '
                    : code >= 65_281 && code <= 65_374
                      ? String.fromCharCode(code - 65_248)
                      : character
        }
    }
    return normalized
}

function normalizeEquals(value: string): string {
    let normalized = ''
    for (let index = 0; index < value.length; index += 1) {
        const character = value[index]
        if (character !== '=') {
            normalized += character
            continue
        }
        const previous = value[index - 1]
        const next = value[index + 1]
        normalized +=
            previous === '!' ||
            previous === '<' ||
            previous === '>' ||
            previous === '=' ||
            next === '='
                ? '='
                : '=='
    }
    return normalized
}

function compileIssue(
    code: BlankRuleCompileIssueCode,
    relationIndex: number,
    context: CompileBlankRelationsContext,
    message: string,
): BlankRuleCompileIssue {
    return {
        code,
        relationIndex,
        path: [...context.sourcePath, relationIndex],
        message,
    }
}

function bindBlankReferences(
    source: string,
    blanks: readonly BlankDefinition[],
    relationIndex: number,
    context: CompileBlankRelationsContext,
    issues: BlankRuleCompileIssue[],
): BoundExpression {
    const identifiers = new Map<string, BlankDefinition>()
    const referencedIds = new Set<string>()
    let invalidReference = false
    const expression = halfWidth(source).replace(
        /【(\d+)】/gu,
        (_, rawIndex) => {
            const index = Number(rawIndex) - 1
            const blank = blanks[index]
            if (blank === undefined) {
                issues.push(
                    compileIssue(
                        'unknown-blank-reference',
                        relationIndex,
                        context,
                        `blank reference ${rawIndex} does not exist`,
                    ),
                )
                invalidReference = true
                return '0'
            }
            if (!['number', 'integer', 'decimal'].includes(blank.kind)) {
                issues.push(
                    compileIssue(
                        'unsupported-blank-kind',
                        relationIndex,
                        context,
                        `blank ${blank.id} is not numeric`,
                    ),
                )
                invalidReference = true
                return '0'
            }
            const identifier = `_b${index}`
            identifiers.set(identifier, blank)
            referencedIds.add(blank.id)
            return identifier
        },
    )
    return {
        expression: invalidReference ? '' : normalizeEquals(expression),
        identifiers,
        referencedIds,
    }
}

function parserTreeWithinLimits(root: ParserNode): boolean {
    const stack = [{ node: root, depth: 1 }]
    let count = 0
    while (stack.length > 0) {
        const { node, depth } = stack.pop() as {
            node: ParserNode
            depth: number
        }
        count += 1
        if (count > MAX_AST_NODES || depth > MAX_AST_DEPTH) return false
        for (const child of [node.argument, node.left, node.right]) {
            if (child !== undefined)
                stack.push({ node: child, depth: depth + 1 })
        }
    }
    return true
}

function arithmeticOperator(
    value: unknown,
): BlankArithmeticOperator | undefined {
    return { '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide' }[
        String(value)
    ] as BlankArithmeticOperator | undefined
}

function comparisonOperator(
    value: unknown,
): BlankComparisonOperator | undefined {
    return {
        '==': 'eq',
        '===': 'eq',
        '!=': 'neq',
        '!==': 'neq',
        '>': 'gt',
        '>=': 'gte',
        '<': 'lt',
        '<=': 'lte',
    }[String(value)] as BlankComparisonOperator | undefined
}

function compileArithmetic(
    node: ParserNode,
    identifiers: ReadonlyMap<string, BlankDefinition>,
): BlankArithmeticExpression | undefined {
    if (node.type === 'Literal') {
        return typeof node.value === 'number' && Number.isFinite(node.value)
            ? { kind: 'literal', value: node.value }
            : undefined
    }
    if (node.type === 'Identifier' && typeof node.name === 'string') {
        const blank = identifiers.get(node.name)
        return blank === undefined
            ? undefined
            : { kind: 'blank', blankId: blank.id }
    }
    if (node.type === 'UnaryExpression' && node.argument !== undefined) {
        const operand = compileArithmetic(node.argument, identifiers)
        if (
            operand === undefined ||
            (node.operator !== '+' && node.operator !== '-')
        ) {
            return undefined
        }
        return {
            kind: 'unary',
            operator: node.operator === '+' ? 'plus' : 'minus',
            operand,
        }
    }
    if (node.type === 'BinaryExpression' && node.left && node.right) {
        const operator = arithmeticOperator(node.operator)
        const left = compileArithmetic(node.left, identifiers)
        const right = compileArithmetic(node.right, identifiers)
        if (
            operator === undefined ||
            left === undefined ||
            right === undefined
        ) {
            return undefined
        }
        if (
            operator === 'divide' &&
            right.kind === 'literal' &&
            right.value === 0
        ) {
            throw new RangeError('constant-division-by-zero')
        }
        return { kind: 'arithmetic', operator, left, right }
    }
    return undefined
}

function compileComparison(
    node: ParserNode,
    identifiers: ReadonlyMap<string, BlankDefinition>,
): BlankComparisonExpression | undefined {
    if (node.type !== 'BinaryExpression' || !node.left || !node.right) {
        return undefined
    }
    const operator = comparisonOperator(node.operator)
    if (operator === undefined) return undefined
    const left = compileArithmetic(node.left, identifiers)
    const right = compileArithmetic(node.right, identifiers)
    return left === undefined || right === undefined
        ? undefined
        : { kind: 'comparison', operator, left, right }
}

export function compileBlankRelations(
    inputs: readonly BlankRelationInput[],
    blanks: readonly BlankDefinition[],
    context: CompileBlankRelationsContext,
): CompileBlankRelationsResult {
    const rules: BlankRelationRule[] = []
    const issues: BlankRuleCompileIssue[] = []

    for (let index = 0; index < inputs.length; index += 1) {
        const input = inputs[index] as BlankRelationInput
        if (input.expression.length === 0) {
            issues.push(
                compileIssue(
                    'empty-expression',
                    index,
                    context,
                    'expression is required',
                ),
            )
            continue
        }
        if (input.message.length === 0) {
            issues.push(
                compileIssue(
                    'empty-message',
                    index,
                    context,
                    'message is required',
                ),
            )
            continue
        }
        if (input.expression.length > MAX_EXPRESSION_LENGTH) {
            issues.push(
                compileIssue(
                    'expression-limit-exceeded',
                    index,
                    context,
                    'expression is too long',
                ),
            )
            continue
        }
        const bound = bindBlankReferences(
            input.expression,
            blanks,
            index,
            context,
            issues,
        )
        if (bound.expression === '') continue
        if (bound.referencedIds.size > MAX_BLANK_REFERENCES) {
            issues.push(
                compileIssue(
                    'expression-limit-exceeded',
                    index,
                    context,
                    'expression contains too many blank references',
                ),
            )
            continue
        }

        let ast: ParserNode
        try {
            ast = jsep(bound.expression) as unknown as ParserNode
        } catch {
            issues.push(
                compileIssue(
                    'invalid-syntax',
                    index,
                    context,
                    'expression is invalid',
                ),
            )
            continue
        }
        if (!parserTreeWithinLimits(ast)) {
            issues.push(
                compileIssue(
                    'expression-limit-exceeded',
                    index,
                    context,
                    'expression tree is too large',
                ),
            )
            continue
        }

        try {
            const expression = compileComparison(ast, bound.identifiers)
            if (expression === undefined) {
                issues.push(
                    compileIssue(
                        comparisonOperator(ast.operator) === undefined
                            ? 'invalid-comparison'
                            : 'unsupported-expression',
                        index,
                        context,
                        'expression is outside the supported grammar',
                    ),
                )
                continue
            }
            rules.push({
                id: deterministicId('blank-relation', [
                    context.questionId,
                    ...context.sourcePath,
                    index,
                ]),
                expression,
                blankIds: blanks
                    .map(({ id }) => id)
                    .filter((id) => bound.referencedIds.has(id)),
                message: input.message,
            })
        } catch (error) {
            if (
                error instanceof RangeError &&
                error.message === 'constant-division-by-zero'
            ) {
                issues.push(
                    compileIssue(
                        'constant-division-by-zero',
                        index,
                        context,
                        'constant division by zero is not allowed',
                    ),
                )
                continue
            }
            throw error
        }
    }

    return freezeDeep({ ok: issues.length === 0, rules, issues })
}

function evaluateArithmetic(
    expression: BlankArithmeticExpression,
    values: ReadonlyMap<string, number>,
): number | undefined {
    if (expression.kind === 'literal') return expression.value
    if (expression.kind === 'blank') {
        const value = values.get(expression.blankId)
        return value !== undefined && Number.isFinite(value) ? value : undefined
    }
    if (expression.kind === 'unary') {
        const operand = evaluateArithmetic(expression.operand, values)
        if (operand === undefined) return undefined
        return expression.operator === 'minus' ? -operand : operand
    }
    const left = evaluateArithmetic(expression.left, values)
    const right = evaluateArithmetic(expression.right, values)
    if (left === undefined || right === undefined) return undefined
    let result: number
    if (expression.operator === 'add') result = left + right
    else if (expression.operator === 'subtract') result = left - right
    else if (expression.operator === 'multiply') result = left * right
    else {
        if (right === 0) return undefined
        result = left / right
    }
    return Number.isFinite(result) ? result : undefined
}

function evaluateComparison(
    expression: BlankComparisonExpression,
    values: ReadonlyMap<string, number>,
): boolean {
    const left = evaluateArithmetic(expression.left, values)
    const right = evaluateArithmetic(expression.right, values)
    if (left === undefined || right === undefined) return false
    if (expression.operator === 'eq') return left === right
    if (expression.operator === 'neq') return left !== right
    if (expression.operator === 'gt') return left > right
    if (expression.operator === 'gte') return left >= right
    if (expression.operator === 'lt') return left < right
    return left <= right
}

export function evaluateBlankRelations(
    rules: readonly BlankRelationRule[],
    values: ReadonlyMap<string, number>,
): EvaluateBlankRelationsResult {
    const failures = rules
        .filter((rule) => !evaluateComparison(rule.expression, values))
        .map((rule) => ({
            ruleId: rule.id,
            blankIds: [...rule.blankIds],
            message: rule.message,
        }))
    return freezeDeep({ valid: failures.length === 0, failures })
}
