export type PageId = string
export type QuestionId = string
export type OptionId = string
export type BlankId = string

export const QuestionType = Object.freeze({
    SingleChoice: 1,
    MultipleChoice: 2,
    Table: 3,
    Completion: 4,
    ShortAnswer: 5,
    Ranking: 6,
    Inventory: 7,
    Paragraph: 8,
    Combination: 9,
    QuestionGroup: 10,
    Record: 11,
    Painting: 13,
    Writing: 14,
    Composition: 15,
    Judge: 17,
    Match: 18,
    Interactive: 19,
} as const)

export type QuestionType = (typeof QuestionType)[keyof typeof QuestionType]
export type QuestionTypeInput = QuestionType | number | string

export interface RichTextLike {
    text?: string
    html?: string
    resourceList?: unknown[]
    imgList?: unknown[]
    isHtml?: boolean
    [key: string]: unknown
}

export interface ChoiceOptionInput {
    id?: string
    text?: string
    html?: string
    imgList?: unknown[]
    resourceList?: unknown[]
    isHtml?: boolean
    rules?: unknown
    isOther?: boolean
    code?: string
    [key: string]: unknown
}

export interface QuestionInput {
    id?: string
    type?: QuestionTypeInput
    questionList?: QuestionInput[]
    [key: string]: unknown
}

export interface SingleChoiceQuestionInput extends QuestionInput {
    type: QuestionTypeInput
    isMustAnswer?: boolean
    title?: RichTextLike
    tips?: RichTextLike
    optionList?: ChoiceOptionInput[]
    isShowOtherOption?: boolean
    otherOptionData?: ChoiceOptionInput
}

export interface PageInput {
    pageId?: string
    questionList?: QuestionInput[]
    [key: string]: unknown
}

export interface PaperInput {
    pageList: PageInput[]
}

export interface QuestionSchema extends QuestionInput {
    id: QuestionId
    type: QuestionType
    questionList?: QuestionSchema[]
}

export interface PageSchema extends PageInput {
    pageId: PageId
    questionList: QuestionSchema[]
}

export interface PaperSchema {
    pageList: PageSchema[]
}

export type HiddenAnswerPolicy = 'clear' | 'keep'

export interface CreatePaperOptions {
    hiddenAnswerPolicy?: HiddenAnswerPolicy
    initialTimestamp?: number
}
