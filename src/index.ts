export {}
export { createPaper } from './normalization/paper.js'
export { QuestionType } from './schema/types.js'
export {
    parseLegacyBlankDefinition,
    parseStemModel,
} from './stem/html/parse-stem-model.js'
export type {
    LegacyBlankDefinitionInput,
    LegacyBlankDefinitionResult,
} from './stem/html/parse-stem-model.js'
export {
    compileBlankRelations,
    evaluateBlankRelations,
} from './stem/relation/relations.js'
export { removeQuestionsByType, visitQuestions } from './traversal/questions.js'

export type { CoreDiagnostic } from './diagnostics/types.js'
export type { Paper } from './model/paper.js'
export type {
    AnswerMap,
    GetAnswersOptions,
    PaperShuffleOptions,
    PaperValidationResult,
    RandomSource,
    StructureOperationResult,
} from './model/paper.js'
export type { Page } from './model/page.js'
export type { SingleChoiceQuestion as Question } from './questions/single-choice/model.js'
export type {
    AnswerCommandResult,
    AnswerValue,
    QuestionAnswer,
    QuestionValidationIssue,
    QuestionValidationResult,
} from './questions/single-choice/model.js'
export type {
    BlankId,
    ChoiceOptionInput,
    CreatePaperOptions,
    HiddenAnswerPolicy,
    OptionId,
    PageId,
    PageInput,
    PaperInput,
    PaperSchema,
    QuestionId,
    QuestionInput,
    QuestionSchema,
    QuestionTypeInput,
    RichTextLike,
    SingleChoiceQuestionInput,
} from './schema/types.js'
export type { QuestionPath, QuestionVisitor } from './traversal/questions.js'
export type { ProgressSnapshot } from './runtime/progress.js'
export type {
    AnswerChangeEvent,
    PaperEvent,
    PaperEventMap,
    PaperEventType,
    ProgressChangeEvent,
    QuestionStateChangeEvent,
    StructureChangeEvent,
    Unsubscribe,
} from './runtime/events.js'
export type {
    PageSnapshot,
    PaperSnapshot,
    QuestionSnapshot,
    RestoreSnapshotResult,
} from './runtime/snapshot.js'
export type {
    BlankArithmeticExpression,
    BlankArithmeticOperator,
    BlankComparisonExpression,
    BlankComparisonOperator,
    BlankDefinition,
    BlankDefinitionBase,
    BlankKind,
    BlankRelationFailure,
    BlankRelationInput,
    BlankRelationRule,
    BlankRuleCompileIssue,
    BlankRuleCompileIssueCode,
    CompileBlankRelationsContext,
    CompileBlankRelationsResult,
    DecimalBlankDefinition,
    EvaluateBlankRelationsResult,
    IntegerBlankDefinition,
    MatchBlankDefinition,
    NumberBlankDefinition,
    ParseStemModelResult,
    SelectBlankDefinition,
    StemModel,
    TextBlankDefinition,
} from './stem/types.js'
