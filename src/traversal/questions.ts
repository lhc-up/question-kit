import type {
    PageInput,
    PageSchema,
    PaperInput,
    PaperSchema,
    QuestionInput,
    QuestionSchema,
    QuestionType,
} from '../schema/types.js'

type QuestionNode = QuestionInput | QuestionSchema
type PageNode = PageInput | PageSchema
type PaperNode = PaperInput | PaperSchema

export interface QuestionPath<Q extends QuestionNode, P extends PageNode> {
    readonly node: Q
    readonly parent: Q | undefined
    readonly page: P
    readonly pageIndex: number
    readonly questionIndexPath: readonly number[]
    remove(): void
    replaceWith(question: Q): void
    skipChildren(): void
    stop(): void
}

export interface QuestionVisitor<Q extends QuestionNode, P extends PageNode> {
    enter?(path: QuestionPath<Q, P>): void
    exit?(path: QuestionPath<Q, P>): void
}

interface Frame<Q extends QuestionNode, P extends PageNode> {
    readonly original: Q
    readonly parent: Frame<Q, P> | undefined
    readonly indexPath: readonly number[]
    path: QuestionPath<Q, P>
    current: Q
    stage: 'enter' | 'children' | 'exit'
    sourceChildren: readonly Q[]
    childResults: Q[]
    childIndex: number
    removed: boolean
    skipChildren: boolean
}

function isQuestionNode(value: unknown): value is QuestionNode {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function childList<Q extends QuestionNode>(node: Q): readonly Q[] {
    return Array.isArray(node.questionList) ? (node.questionList as Q[]) : []
}

function visitPage<Q extends QuestionNode, P extends PageNode>(
    page: P,
    pageIndex: number,
    visitor: QuestionVisitor<Q, P>,
    control: { stopped: boolean },
): readonly Q[] {
    const roots = page.questionList as Q[]
    const rootResults: Q[] = []
    let rootIndex = 0
    let frame: Frame<Q, P> | undefined

    const createFrame = (
        node: Q,
        parent: Frame<Q, P> | undefined,
        indexPath: readonly number[],
    ): Frame<Q, P> => {
        const created: Frame<Q, P> = {
            original: node,
            current: node,
            parent,
            indexPath,
            path: undefined as unknown as QuestionPath<Q, P>,
            stage: 'enter',
            sourceChildren: [],
            childResults: [],
            childIndex: 0,
            removed: false,
            skipChildren: false,
        }
        const path: QuestionPath<Q, P> = {
            get node() {
                return created.current
            },
            get parent() {
                return created.parent?.current
            },
            page,
            pageIndex,
            questionIndexPath: Object.freeze([...indexPath]),
            remove() {
                created.removed = true
            },
            replaceWith(question) {
                if (!isQuestionNode(question)) {
                    throw new TypeError(
                        'replacement question must be an object',
                    )
                }
                created.current = question
            },
            skipChildren() {
                created.skipChildren = true
            },
            stop() {
                control.stopped = true
            },
        }
        created.path = path
        return created
    }

    const finishFrame = (completed: Frame<Q, P>): Frame<Q, P> | undefined => {
        let result: Q | undefined
        if (!completed.removed) {
            const childrenChanged =
                completed.childResults.length !==
                    completed.sourceChildren.length ||
                completed.childResults.some(
                    (child, index) => child !== completed.sourceChildren[index],
                )
            result = childrenChanged
                ? ({
                      ...completed.current,
                      questionList: completed.childResults,
                  } as Q)
                : completed.current
        }

        if (completed.parent === undefined) {
            if (result !== undefined) rootResults.push(result)
        } else if (result !== undefined) {
            completed.parent.childResults.push(result)
        }
        return completed.parent
    }

    while (frame !== undefined || rootIndex < roots.length) {
        if (frame === undefined) {
            if (control.stopped) {
                rootResults.push(...roots.slice(rootIndex))
                break
            }
            frame = createFrame(roots[rootIndex] as Q, undefined, [rootIndex])
            rootIndex += 1
        }

        if (control.stopped) {
            if (!frame.removed) {
                if (frame.sourceChildren.length === 0) {
                    frame.sourceChildren = childList(frame.current)
                }
                frame.childResults.push(
                    ...frame.sourceChildren.slice(frame.childIndex),
                )
            }
            frame = finishFrame(frame)
            continue
        }

        if (frame.stage === 'enter') {
            visitor.enter?.(frame.path)
            frame.sourceChildren = childList(frame.current)
            if (frame.removed) {
                frame = finishFrame(frame)
            } else if (control.stopped) {
                continue
            } else if (
                frame.skipChildren ||
                frame.sourceChildren.length === 0
            ) {
                frame.childResults = [...frame.sourceChildren]
                frame.stage = 'exit'
            } else {
                frame.stage = 'children'
            }
            continue
        }

        if (frame.stage === 'children') {
            if (frame.childIndex < frame.sourceChildren.length) {
                const childIndex = frame.childIndex
                const child = frame.sourceChildren[childIndex] as Q
                frame.childIndex += 1
                frame = createFrame(child, frame, [
                    ...frame.indexPath,
                    childIndex,
                ])
            } else {
                frame.stage = 'exit'
            }
            continue
        }

        visitor.exit?.(frame.path)
        frame = finishFrame(frame)
    }

    return rootResults.length === roots.length &&
        rootResults.every((node, index) => node === roots[index])
        ? roots
        : rootResults
}

function visitPaper<
    T extends PaperNode,
    Q extends QuestionNode,
    P extends PageNode,
>(paper: T, visitor: QuestionVisitor<Q, P>): T {
    const pages = paper.pageList as P[]
    const nextPages: P[] = []
    const control = { stopped: false }

    for (let pageIndex = 0; pageIndex < pages.length; pageIndex += 1) {
        const page = pages[pageIndex] as P
        if (control.stopped) {
            nextPages.push(...pages.slice(pageIndex))
            break
        }
        if (!Array.isArray(page.questionList)) {
            throw new TypeError('page.questionList must be an array')
        }
        const questionList = visitPage<Q, P>(page, pageIndex, visitor, control)
        nextPages.push(
            questionList === (page.questionList as unknown as readonly Q[])
                ? page
                : ({ ...page, questionList } as P),
        )
    }

    return nextPages.length === pages.length &&
        nextPages.every((page, index) => page === pages[index])
        ? paper
        : ({ ...paper, pageList: nextPages } as T)
}

export function visitQuestions(
    input: PaperInput,
    visitor: QuestionVisitor<QuestionInput, PageInput>,
): PaperInput
export function visitQuestions(
    input: PaperSchema,
    visitor: QuestionVisitor<QuestionSchema, PageSchema>,
): PaperSchema
export function visitQuestions(
    input: PaperNode,
    visitor: QuestionVisitor<QuestionNode, PageNode>,
): PaperNode {
    return visitPaper(input, visitor)
}

export function removeQuestionsByType(
    input: PaperInput,
    types: readonly QuestionType[],
): PaperInput
export function removeQuestionsByType(
    input: PaperSchema,
    types: readonly QuestionType[],
): PaperSchema
export function removeQuestionsByType(
    input: PaperNode,
    types: readonly QuestionType[],
): PaperNode {
    const removedTypes = new Set<number>(types)
    return visitPaper(input, {
        enter(path) {
            const type =
                typeof path.node.type === 'string'
                    ? Number(path.node.type)
                    : path.node.type
            if (removedTypes.has(type as number)) path.remove()
        },
    })
}
