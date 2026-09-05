import type { CoreDiagnostic } from '../../diagnostics/types.js'
import { freezeDeep, immutableClone } from '../../shared/immutable.js'
import { parseStemModel } from '../../stem/html/parse-stem-model.js'
import type { StemModel } from '../../stem/types.js'
import type {
  OptionId,
  PageId,
  QuestionId,
  QuestionType,
} from '../../schema/types.js'

export interface ChoiceOptionData {
  readonly id: OptionId
  readonly raw: Readonly<Record<string, unknown>>
  readonly isOther: boolean
  readonly stemModel: StemModel
}

export interface SingleChoiceQuestionData {
  readonly id: QuestionId
  readonly type: QuestionType
  readonly required: boolean
  readonly raw: Readonly<Record<string, unknown>>
  readonly optionList: readonly ChoiceOptionData[]
  readonly answerable: boolean
}

export class SingleChoiceQuestion {
  readonly id: QuestionId
  readonly type: QuestionType
  readonly required: boolean
  readonly raw: Readonly<Record<string, unknown>>
  readonly optionList: readonly ChoiceOptionData[]
  readonly answerable: boolean

  constructor(data: SingleChoiceQuestionData) {
    this.id = data.id
    this.type = data.type
    this.required = data.required
    this.raw = data.raw
    this.optionList = Object.freeze(
      data.optionList.map((option) =>
        Object.freeze({
          id: option.id,
          raw: option.raw,
          isOther: option.isOther,
          stemModel: option.stemModel,
        }),
      ),
    )
    this.answerable = data.answerable
    Object.freeze(this)
  }
}

export interface NormalizeQuestionContext {
  readonly pageId: PageId
  readonly path: readonly (string | number)[]
  readonly diagnostics: CoreDiagnostic[]
  readonly claimQuestionId: (
    input: unknown,
    path: readonly (string | number)[],
  ) => string
  readonly claimOptionId: (
    input: unknown,
    path: readonly (string | number)[],
  ) => string
  readonly claimBlankId: (
    input: unknown,
    path: readonly (string | number)[],
  ) => string
}

function normalizeOption(
  raw: Record<string, unknown>,
  path: readonly (string | number)[],
  questionId: QuestionId,
  isOther: boolean,
  context: NormalizeQuestionContext,
): ChoiceOptionData {
  const parsed = parseStemModel(raw)
  for (const item of parsed.diagnostics) {
    context.diagnostics.push({
      ...item,
      paths: item.paths.map((diagnosticPath) => [
        ...path,
        ...diagnosticPath,
      ]) as [readonly (string | number)[], ...(readonly (string | number)[][])],
      pageId: context.pageId,
      questionId,
    })
  }
  const blanks = parsed.model.blanks.map((blank, index) => ({
    ...blank,
    id: context.claimBlankId(blank.id, [
      ...path,
      'html',
      'blanks',
      index,
      'id',
    ]),
  }))
  return {
    id: context.claimOptionId(raw.id, [...path, 'id']),
    raw: immutableClone(raw),
    isOther,
    stemModel: freezeDeep({ blanks, relations: [] }),
  }
}

export function normalizeSingleChoice(
  input: Record<string, unknown>,
  context: NormalizeQuestionContext,
): SingleChoiceQuestionData {
  const id = context.claimQuestionId(input.id, [...context.path, 'id'])
  let required = true
  if (typeof input.isMustAnswer === 'boolean') required = input.isMustAnswer
  else if (input.isMustAnswer !== undefined) {
    context.diagnostics.push({
      code: 'invalid-required',
      message: 'isMustAnswer must be boolean',
      paths: [[...context.path, 'isMustAnswer']],
      questionId: id,
    })
  }

  const optionList: ChoiceOptionData[] = []
  let answerable = true
  if (!Array.isArray(input.optionList)) {
    answerable = false
    context.diagnostics.push({
      code: 'invalid-option-list',
      message: 'optionList must be an array',
      paths: [[...context.path, 'optionList']],
      questionId: id,
    })
  } else {
    for (let index = 0; index < input.optionList.length; index += 1) {
      const option = input.optionList[index]
      const path = [...context.path, 'optionList', index]
      if (
        typeof option !== 'object' ||
        option === null ||
        Array.isArray(option)
      ) {
        context.diagnostics.push({
          code: 'invalid-option',
          message: 'option must be an object',
          paths: [path],
          questionId: id,
        })
        continue
      }
      const raw = option as Record<string, unknown>
      optionList.push(
        normalizeOption(raw, path, id, raw.isOther === true, context),
      )
    }
  }

  if (input.isShowOtherOption === true) {
    const otherPath = [...context.path, 'otherOptionData']
    if (
      typeof input.otherOptionData !== 'object' ||
      input.otherOptionData === null ||
      Array.isArray(input.otherOptionData)
    ) {
      context.diagnostics.push({
        code: 'invalid-other-option',
        message: 'otherOptionData must be an object when enabled',
        paths: [otherPath],
        pageId: context.pageId,
        questionId: id,
      })
    } else {
      optionList.push(
        normalizeOption(
          input.otherOptionData as Record<string, unknown>,
          otherPath,
          id,
          true,
          context,
        ),
      )
    }
  }

  return {
    id,
    type: 1,
    required,
    raw: immutableClone(input),
    optionList: Object.freeze(optionList),
    answerable,
  }
}
