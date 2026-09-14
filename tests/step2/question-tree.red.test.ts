import { describe, expect, it } from 'vitest'

type QuestionNode = {
    id: string
    type: number
    questionList?: QuestionNode[]
    value?: string
}
type PaperTree = {
    pageList: { pageId: string; questionList: QuestionNode[] }[]
}
type Path = {
    readonly node: QuestionNode
    readonly parent: QuestionNode | undefined
    readonly page: PaperTree['pageList'][number]
    readonly pageIndex: number
    readonly questionIndexPath: readonly number[]
    remove(): void
    replaceWith(question: QuestionNode): void
    skipChildren(): void
    stop(): void
}
type Visitor = { enter?(path: Path): void; exit?(path: Path): void }

async function getTreeApi() {
    const api: Record<string, unknown> = await import('../../src/index.js')
    expect(api.visitQuestions).toBeTypeOf('function')
    expect(api.removeQuestionsByType).toBeTypeOf('function')
    return api as unknown as {
        visitQuestions(input: PaperTree, visitor: Visitor): PaperTree
        removeQuestionsByType(
            input: PaperTree,
            types: readonly number[],
        ): PaperTree
    }
}

function tree(): PaperTree {
    return {
        pageList: [
            {
                pageId: 'page-1',
                questionList: [
                    {
                        id: 'container',
                        type: 9,
                        questionList: [
                            { id: 'child-1', type: 1 },
                            {
                                id: 'child-container',
                                type: 10,
                                questionList: [{ id: 'deep-child', type: 8 }],
                            },
                        ],
                    },
                    { id: 'sibling', type: 1 },
                ],
            },
            {
                pageId: 'page-2',
                questionList: [{ id: 'last', type: 1 }],
            },
        ],
    }
}

describe('question tree schema tools RED', () => {
    it('P0S2-T067 visits depth-first with stable paths and enter/exit', async () => {
        const { visitQuestions } = await getTreeApi()
        const input = tree()
        const events: string[] = []

        const output = visitQuestions(input, {
            enter(path) {
                events.push(
                    `enter:${path.node.id}:${path.pageIndex}:${path.questionIndexPath.join('.')}:${path.parent?.id ?? '-'}`,
                )
            },
            exit(path) {
                events.push(`exit:${path.node.id}`)
            },
        })

        expect(events).toEqual([
            'enter:container:0:0:-',
            'enter:child-1:0:0.0:container',
            'exit:child-1',
            'enter:child-container:0:0.1:container',
            'enter:deep-child:0:0.1.0:child-container',
            'exit:deep-child',
            'exit:child-container',
            'exit:container',
            'enter:sibling:0:1:-',
            'exit:sibling',
            'enter:last:1:0:-',
            'exit:last',
        ])
        expect(output).toBe(input)
    })

    it('P0S2-T067 removes and replaces during the same traversal unwind', async () => {
        const { visitQuestions } = await getTreeApi()
        const input = tree()

        const output = visitQuestions(input, {
            enter(path) {
                if (path.node.id === 'child-1') path.remove()
                if (path.node.id === 'deep-child') {
                    path.replaceWith({ ...path.node, value: 'replacement' })
                }
            },
        })

        expect(output).not.toBe(input)
        expect(output.pageList[0]).not.toBe(input.pageList[0])
        expect(output.pageList[1]).toBe(input.pageList[1])
        expect(output.pageList[0]?.questionList[1]).toBe(
            input.pageList[0]?.questionList[1],
        )
        expect(
            output.pageList[0]?.questionList[0]?.questionList?.map(
                ({ id }) => id,
            ),
        ).toEqual(['child-container'])
        expect(
            output.pageList[0]?.questionList[0]?.questionList?.[0]
                ?.questionList?.[0]?.value,
        ).toBe('replacement')
    })

    it('P0S2-T067 supports skipChildren and stop without visiting later nodes', async () => {
        const { visitQuestions } = await getTreeApi()
        const visited: string[] = []

        visitQuestions(tree(), {
            enter(path) {
                visited.push(path.node.id)
                if (path.node.id === 'container') path.skipChildren()
                if (path.node.id === 'sibling') path.stop()
            },
        })

        expect(visited).toEqual(['container', 'sibling'])
    })

    it('P0S2-T067 traverses a deeply nested schema without changing it', async () => {
        const { visitQuestions } = await getTreeApi()
        let node: QuestionNode = { id: 'leaf', type: 1 }
        for (let depth = 0; depth < 2_000; depth += 1) {
            node = { id: `container-${depth}`, type: 9, questionList: [node] }
        }
        const input: PaperTree = {
            pageList: [{ pageId: 'deep-page', questionList: [node] }],
        }
        let count = 0

        const output = visitQuestions(input, {
            enter() {
                count += 1
            },
        })

        expect(count).toBe(2_001)
        expect(output).toBe(input)
    })

    it('P0S2-T068 removes matching subtrees and retains empty pages', async () => {
        const { removeQuestionsByType } = await getTreeApi()
        const input = tree()

        const output = removeQuestionsByType(input, [8, 9])

        expect(output.pageList).toHaveLength(2)
        expect(output.pageList[0]?.questionList.map(({ id }) => id)).toEqual([
            'sibling',
        ])
        expect(output.pageList[1]).toBe(input.pageList[1])
        expect(input.pageList[0]?.questionList[0]?.id).toBe('container')
    })
})
