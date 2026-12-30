import type { CoreDiagnostic } from '../diagnostics/types.js'
import { diagnostic } from '../diagnostics/types.js'
import { freezeDeep } from '../shared/immutable.js'
import type { NormalizedOptionRules } from './types.js'

export interface RuleQuestionDefinition {
    readonly id: string
    readonly optionIds: readonly string[]
}

export interface RuleSourceDefinition {
    readonly sourceQuestionId: string
    readonly sourceOptionId: string
    readonly optionLogic: 'and' | 'or'
    readonly rules: NormalizedOptionRules
}

export interface CreateRuleEngineInput {
    readonly questions: readonly RuleQuestionDefinition[]
    readonly sources: readonly RuleSourceDefinition[]
}

export interface RuleFacts {
    readonly selectedOptionIds: readonly string[]
    readonly activeSourceQuestionIds?: readonly string[]
    readonly questionOrderIds?: readonly string[]
}

export interface RuleEvaluation {
    readonly visibleQuestionIds: readonly string[]
    readonly disabledOptionIds: readonly string[]
}

export interface RuleEngine {
    readonly diagnostics: readonly CoreDiagnostic[]
    evaluate(facts: RuleFacts): RuleEvaluation
}

interface CompiledSource extends RuleSourceDefinition {
    readonly sourceIndex: number
    readonly sourceQuestionIndex: number
}

interface VisibilityGroup {
    readonly sourceQuestionId: string
    readonly targetQuestionId: string
    readonly visible: boolean
    readonly optionLogic: 'and' | 'or'
    readonly sourceOptionIds: readonly string[]
}

export function createRuleEngine(input: CreateRuleEngineInput): RuleEngine {
    const diagnostics: CoreDiagnostic[] = []
    const questionIndex = new Map(
        input.questions.map((question, index) => [question.id, index]),
    )
    const optionQuestion = new Map<string, string>()
    for (const question of input.questions) {
        for (const optionId of question.optionIds) {
            optionQuestion.set(optionId, question.id)
        }
    }

    const sources: CompiledSource[] = []
    for (
        let sourceIndex = 0;
        sourceIndex < input.sources.length;
        sourceIndex += 1
    ) {
        const source = input.sources[sourceIndex] as RuleSourceDefinition
        const sourceQuestionIndex = questionIndex.get(source.sourceQuestionId)
        if (
            sourceQuestionIndex === undefined ||
            optionQuestion.get(source.sourceOptionId) !==
                source.sourceQuestionId
        ) {
            diagnostics.push(
                diagnostic(
                    'unknown-rule-source',
                    'rule source question or option does not exist',
                    ['sources', sourceIndex],
                ),
            )
            continue
        }

        let target: string | undefined
        if (source.rules.target !== undefined) {
            const targetIndex = questionIndex.get(source.rules.target)
            if (targetIndex === undefined) {
                diagnostics.push(
                    diagnostic(
                        'unknown-rule-question',
                        'target rule references an unknown question',
                        ['sources', sourceIndex, 'rules', 'target'],
                    ),
                )
            } else if (targetIndex <= sourceQuestionIndex) {
                diagnostics.push(
                    diagnostic(
                        'invalid-rule-direction',
                        'target rule must reference a later question',
                        ['sources', sourceIndex, 'rules', 'target'],
                    ),
                )
            } else {
                target = source.rules.target
            }
        }

        const visible = source.rules.visible.filter((rule, ruleIndex) => {
            const targetIndex = questionIndex.get(rule.id)
            if (targetIndex === undefined) {
                diagnostics.push(
                    diagnostic(
                        'unknown-rule-question',
                        'visible rule references an unknown question',
                        ['sources', sourceIndex, 'rules', 'visible', ruleIndex],
                    ),
                )
                return false
            }
            if (targetIndex <= sourceQuestionIndex) {
                diagnostics.push(
                    diagnostic(
                        'invalid-rule-direction',
                        'visible rule must reference a later question',
                        ['sources', sourceIndex, 'rules', 'visible', ruleIndex],
                    ),
                )
                return false
            }
            return true
        })

        const relate = source.rules.relate.flatMap((rule, ruleIndex) => {
            const targetIndex = questionIndex.get(rule.id)
            if (targetIndex === undefined) {
                diagnostics.push(
                    diagnostic(
                        'unknown-rule-question',
                        'relate rule references an unknown question',
                        ['sources', sourceIndex, 'rules', 'relate', ruleIndex],
                    ),
                )
                return []
            }
            if (targetIndex <= sourceQuestionIndex) {
                diagnostics.push(
                    diagnostic(
                        'invalid-rule-direction',
                        'relate rule must reference a later question',
                        ['sources', sourceIndex, 'rules', 'relate', ruleIndex],
                    ),
                )
                return []
            }
            const disabled = rule.disabled.filter((optionId, optionIndex) => {
                if (optionQuestion.get(optionId) === rule.id) return true
                diagnostics.push(
                    diagnostic(
                        'unknown-rule-option',
                        'relate rule references an unknown target option',
                        [
                            'sources',
                            sourceIndex,
                            'rules',
                            'relate',
                            ruleIndex,
                            'disabled',
                            optionIndex,
                        ],
                    ),
                )
                return false
            })
            return disabled.length === 0 ? [] : [{ ...rule, disabled }]
        })

        sources.push({
            ...source,
            sourceIndex,
            sourceQuestionIndex,
            rules: {
                ...(target === undefined ? {} : { target }),
                visible,
                relate,
            },
        })
    }

    const groupsByKey = new Map<
        string,
        Omit<VisibilityGroup, 'sourceOptionIds'> & { sourceOptionIds: string[] }
    >()
    for (const source of sources) {
        for (const rule of source.rules.visible) {
            const key = `${source.sourceQuestionId}\u0000${rule.id}\u0000${String(rule.visible)}`
            let group = groupsByKey.get(key)
            if (group === undefined) {
                group = {
                    sourceQuestionId: source.sourceQuestionId,
                    targetQuestionId: rule.id,
                    visible: rule.visible,
                    optionLogic: source.optionLogic,
                    sourceOptionIds: [],
                }
                groupsByKey.set(key, group)
            }
            if (!group.sourceOptionIds.includes(source.sourceOptionId)) {
                group.sourceOptionIds.push(source.sourceOptionId)
            }
        }
    }
    const visibilityGroups = [...groupsByKey.values()]
    const initiallyHiddenQuestionIds = new Set(
        sources.flatMap((source) =>
            source.rules.visible
                .filter(({ visible }) => visible)
                .map(({ id }) => id),
        ),
    )

    const evaluate = (facts: RuleFacts): RuleEvaluation => {
        const questionById = new Map(
            input.questions.map((question) => [question.id, question]),
        )
        const orderedQuestions = (
            facts.questionOrderIds ?? input.questions.map(({ id }) => id)
        )
            .map((id) => questionById.get(id))
            .filter(
                (question): question is RuleQuestionDefinition =>
                    question !== undefined,
            )
        const currentQuestionIndex = new Map(
            orderedQuestions.map(({ id }, index) => [id, index]),
        )
        const selected = new Set(facts.selectedOptionIds)
        const activeSources =
            facts.activeSourceQuestionIds === undefined
                ? undefined
                : new Set(facts.activeSourceQuestionIds)
        const sourceIsActive = (sourceQuestionId: string, optionId: string) =>
            selected.has(optionId) &&
            (activeSources === undefined || activeSources.has(sourceQuestionId))

        const activeShow = new Set<string>()
        const activeHide = new Set<string>()
        for (const group of visibilityGroups) {
            if (
                activeSources !== undefined &&
                !activeSources.has(group.sourceQuestionId)
            ) {
                continue
            }
            const active =
                group.optionLogic === 'and'
                    ? group.sourceOptionIds.every((id) => selected.has(id))
                    : group.sourceOptionIds.some((id) => selected.has(id))
            if (!active) continue
            ;(group.visible ? activeShow : activeHide).add(
                group.targetQuestionId,
            )
        }

        const jumped = new Set<string>()
        const disabled = new Set<string>()
        for (const source of sources) {
            if (
                !sourceIsActive(source.sourceQuestionId, source.sourceOptionId)
            ) {
                continue
            }
            const targetId = source.rules.target
            if (targetId !== undefined) {
                const targetIndex = currentQuestionIndex.get(targetId) as number
                const sourceIndex = currentQuestionIndex.get(
                    source.sourceQuestionId,
                ) as number
                if (targetIndex > sourceIndex) {
                    for (
                        let index = sourceIndex + 1;
                        index < targetIndex;
                        index += 1
                    ) {
                        jumped.add(
                            (orderedQuestions[index] as RuleQuestionDefinition)
                                .id,
                        )
                    }
                }
            }
            for (const relate of source.rules.relate) {
                for (const optionId of relate.disabled) disabled.add(optionId)
            }
        }

        const visibleQuestionIds = orderedQuestions
            .filter(({ id }) => {
                if (jumped.has(id)) return false
                if (activeShow.has(id)) return true
                if (activeHide.has(id)) return false
                return !initiallyHiddenQuestionIds.has(id)
            })
            .map(({ id }) => id)
        const disabledOptionIds = orderedQuestions.flatMap(({ optionIds }) =>
            optionIds.filter((id) => disabled.has(id)),
        )
        return freezeDeep({ visibleQuestionIds, disabledOptionIds })
    }

    return freezeDeep({ diagnostics, evaluate })
}
