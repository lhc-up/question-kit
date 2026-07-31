# 必答与完成状态事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-022 必答语义现状

| # | 事实 | 锚 |
|---|---|---|
| a | 必答判定实为 `isMustAnswer` × `isAllSetDataCanBeNull` × `isAnswer` **三元组**，同一逻辑在 5 处各自重写 | `navPanelUtil.js → isMark` / `flushAnswerStatus` / `getFirstUnCompleteQuestion`；`exam.vue`；`questionFrame.vue`；`combinationQuestion.vue` |
| b | **注释与代码相反**：`isMark()` 注释说"非必填题如果没有答则标红"，代码是 `if (!isAnswer) return false`（不标红） | `navPanelUtil.js → isMark` |
| c | **两个函数对"隐藏的必答题"给出相反答案**：`getFirstUnCompleteQuestion()` 内 `isUnComplete()` 明确 `if (isHide(id)) return false`；`isAllComplete()` 实现为 `Object.values(answerStatusMap).every(v=>v)`，**完全不看 isHide** | `navPanelUtil.js` |
| d | `isAllSetDataCanBeNull` 有同步/异步两条取值路径，把必答题降级为非必答（仅对填空类有意义，值来自 richHtml） | `completionQuestion.vue` → `isAllSetDataCanBeNullSync()` / `await isAllSetDataCanBeNull()` |
| e | 组合题子题隐藏判定**绕道父题**，试题组子题用自身 `isHide` | `navPanelUtil.js → getFirstUnCompleteQuestion` 内 `isHide()` |
| f | 历史数据 `isMustAnswer === undefined` **默认必答**的兜底**至少有两处**：`admin/codingManual.vue → setExamData()`（`// 兼容历史数据，默认必填`）与 **`answer/answer.vue → filterDefaultData()`**（同注释）。<br>但 `navPanelUtil._initSingleQuestionData()` 直接把 `isMustAnswer` 落入 `mustAnswerMap` **不做兜底** ⇒ 依赖调用顺序（须先经 `filterDefaultData`）<br>**修正记录（2026-07-17，B3 途中）**：初版记「只在编码手册一处，answer 端没有」——**错**，`filterDefaultData` 里有 | `admin codingManual.vue → setExamData()`；`answer/src/views/question/answer.vue → filterDefaultData()` |

### F-023 组合题完成状态：全仓最复杂的业务规则，只存在于一段注释

`navPanelUtil.js → flushAnswerStatus()` 注释原文：

> 父题目不可直接使用子题目的状态，否则会出现所有子题目都作答完成父题目才完成的情况。对于全都是非必填子题目的情况，全都未答时，父题目也是未答；有其中一个答了，则根据实际情况校验；未作答的子题目，不影响父题目的状态判断。所以在状态判断之前，先过滤：1、过滤非法题目 2、过滤非必填且未作答的题目。剩余数量为0时，表示未作答；大于0时正常校验

最终 `const isAllComplete = childIds.every(cId => this.answerStatusMap[cId])`。
