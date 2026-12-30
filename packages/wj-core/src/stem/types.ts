import type { CoreDiagnostic } from '../diagnostics/types.js'
import type { BlankId } from '../schema/types.js'

export type BlankKind =
    'text' | 'number' | 'integer' | 'decimal' | 'select' | 'match'

export interface BlankDefinitionBase<Kind extends BlankKind> {
    readonly id: BlankId
    readonly kind: Kind
    readonly allowEmpty: boolean
}

export interface TextBlankDefinition extends BlankDefinitionBase<'text'> {
    readonly maxLength?: number
}

export interface NumberBlankDefinition extends BlankDefinitionBase<'number'> {
    readonly min?: number
    readonly max?: number
    readonly maxDecimalPlaces?: number
}

export interface IntegerBlankDefinition extends BlankDefinitionBase<'integer'> {
    readonly min?: number
    readonly max?: number
}

export interface DecimalBlankDefinition extends BlankDefinitionBase<'decimal'> {
    readonly min?: number
    readonly max?: number
    readonly minDecimalPlaces?: number
    readonly maxDecimalPlaces?: number
}

export interface SelectBlankDefinition extends BlankDefinitionBase<'select'> {
    readonly options: readonly string[]
}

export type MatchBlankDefinition = BlankDefinitionBase<'match'>

export type BlankDefinition =
    | TextBlankDefinition
    | NumberBlankDefinition
    | IntegerBlankDefinition
    | DecimalBlankDefinition
    | SelectBlankDefinition
    | MatchBlankDefinition

export type BlankArithmeticOperator = 'add' | 'subtract' | 'multiply' | 'divide'
export type BlankComparisonOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte'

export type BlankArithmeticExpression =
    | { readonly kind: 'literal'; readonly value: number }
    | { readonly kind: 'blank'; readonly blankId: BlankId }
    | {
          readonly kind: 'unary'
          readonly operator: 'plus' | 'minus'
          readonly operand: BlankArithmeticExpression
      }
    | {
          readonly kind: 'arithmetic'
          readonly operator: BlankArithmeticOperator
          readonly left: BlankArithmeticExpression
          readonly right: BlankArithmeticExpression
      }

export interface BlankComparisonExpression {
    readonly kind: 'comparison'
    readonly operator: BlankComparisonOperator
    readonly left: BlankArithmeticExpression
    readonly right: BlankArithmeticExpression
}

export interface BlankRelationRule {
    readonly id: string
    readonly expression: BlankComparisonExpression
    readonly blankIds: readonly BlankId[]
    readonly message: string
}

export interface BlankRelationInput {
    readonly expression: string
    readonly message: string
}

export type BlankRuleCompileIssueCode =
    | 'empty-expression'
    | 'empty-message'
    | 'invalid-syntax'
    | 'expression-limit-exceeded'
    | 'invalid-comparison'
    | 'unknown-blank-reference'
    | 'unsupported-blank-kind'
    | 'unsupported-expression'
    | 'constant-division-by-zero'

export interface BlankRuleCompileIssue {
    readonly code: BlankRuleCompileIssueCode
    readonly relationIndex: number
    readonly path: readonly (string | number)[]
    readonly message: string
}

export interface CompileBlankRelationsContext {
    readonly questionId: string
    readonly sourcePath: readonly (string | number)[]
}

export interface CompileBlankRelationsResult {
    readonly ok: boolean
    readonly rules: readonly BlankRelationRule[]
    readonly issues: readonly BlankRuleCompileIssue[]
}

export interface BlankRelationFailure {
    readonly ruleId: string
    readonly blankIds: readonly BlankId[]
    readonly message: string
}

export interface EvaluateBlankRelationsResult {
    readonly valid: boolean
    readonly failures: readonly BlankRelationFailure[]
}

export interface StemModel {
    readonly blanks: readonly BlankDefinition[]
    readonly relations: readonly BlankRelationRule[]
}

export interface ParseStemModelResult {
    readonly model: StemModel
    readonly diagnostics: readonly CoreDiagnostic[]
}
