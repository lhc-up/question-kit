# 题型体系事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-020 题型体系疑点

| # | 事实 | 锚 |
|---|---|---|
| a | `multiTable`(12) 多表格题：**全仓无任何实现**，只在 `questionConst.js` 有码表条目 | `grep -rn "multiTable"` 仅命中码表 |
| b | `tableChild`(31) 表格子题：**从不被创建，只被过滤**。`makeQuestion/tableQuestion.vue` 中无任何 `type: QUESTION_TYPE.tableChild` 赋值；对照 `matchChild` 则在 `makeQuestion/matchQuestion.vue` 被明确构造 | `navPanelUtil.js → _isIndepentQuestion` / `exam.vue` 等处 `if (type == QUESTION_TYPE.tableChild) return false` |
| c | 题型编号 **16 空缺**（`composition:15` → `judge:17`） | `questionConst.js → QUESTION_TYPE` |
| d | 子题编号规则不可解析：`match:18` / `matchChild:181`，`table:3` / `tableChild:31` —— 无法从 181 反推父类型 18 | 同上 |
| e | **交互题(19) 出题入口的状态因分支而异**（`questionType.vue → checkPaperType()` 第 ~88 行）：<br>· `develop` / `master` / `support/bnu-area-2025` → **启用**<br>· **`liyun/develop` → 已注释**<br>⇒ **admin 能出交互题**，用户提供的测试卷样本（F-078）即为实证 | `questionType.vue → checkPaperType()` |
| f | `testPaper` 开关把题型切成 10+6 两档：`defaultMenuList` 恒定 10 种；仅 `testPaper` 为真才追加 `groupMenu`（匹配/写作/编创/绘画/试题组/录音） | `questionType.vue → checkPaperType()` |

### F-071 题型并集（实测）

```
测试卷: 1,2,3,4,5,6,7,8,9,10,11,13,14,15,17,18,19,181
问卷:   1,2,3,4,5,6,7,8,9,17
并集:   1,2,3,4,5,6,7,8,9,10,11,13,14,15,17,18,19,181  （18 种）
```

**三条对既有记录的验证**：

| 结论 | 验证 |
|---|---|
| F-020a `multiTable`(12) 是死类型 | ✅ **印证**——两卷都没有 |
| F-020b `tableChild`(31) 从不被创建 | ✅ **印证**——两卷都没有（表格题的子结构在 `groupList`，不是 31 类型的题） |
| F-020e admin 出题端注释掉了交互题入口 | ❌ **已推翻**（见 F-020e 修正版 / F-043e）——只有 `liyun/develop` 注释；`develop`/`master`/`support/*` 均启用。**admin 能出交互题**，本样本即实证 |

**类型 16 仍未出现**（F-020c 的空缺未解）。

### F-072 匹配子题(181) 根本不是"题"

实测其字段：`text, html, resourceList, imgList, isHtml, id, type`

⇒ 它 = **富文本结构（`getRichHtmlStructure()` 的形状）+ id + type**，没有 `isMustAnswer` / `index` / `optionList` 等任何题目属性。**它是"条目"，不是"题"**。这解释了 F-021 为何只能用一个否定式函数（`_isIndepentQuestion`）来定义它。

### F-073 各题型字段集（实测并集）

**全题型共有**：`id, type, index, isChildQuestion, title, listeningScript, version, updateVersion, insertParentType`
（`listeningScript` **听力脚本**每个题型都有；`version`/`updateVersion` 样本值均为 `"V4.1.2-2024.11.04"`——与 F-006b 的失效版本号一致）

| 题型 | 特有字段 |
|---|---|
| 1 单选 | `showColNum, isMustAnswer, tips, optionList, isAssist, isShowOtherOption, otherOptionData, showLetterIndex, isExample, exampleAnswer, cantDrag, parentId` |
| 2 多选 | 单选的 + `maximumCheck, minimumCheck, isMutualRule, ruleList, stemSuffix, optionLogic` |
| 3 表格 | `colWidth, isShowTitle, questionTableH, questionGroupTableH, maximumCheck, minimumCheck, optionList, groupList` |
| 4 填空 | **`isStrided, strideList`**（跨空校验） |
| 5 简答 | `maxLength, answerType` |
| 6 排序 | `showColNum, maximumCheck, minimumCheck, tips, optionList, isAssist, isShowOtherOption, otherOptionData` |
| 7 量表 | `colWidth, choiceType, optionList, groupList` |
| 8 段落说明 | `showInNavPanel, oneByOneDisplayRule`（无 `isMustAnswer`） |
| 9 组合题 / 10 试题组 | `questionList`（10 无 `index`/`isMustAnswer`） |
| 11 录音 | `timeLength` |
| 13 写作 / 14 绘画 / 15 编创 | `maxLength, answerType` |
| 17 判断 | `showColNum, tips, optionList, showLetterIndex` |
| 18 匹配 | `example, questionList, answerStyle, optionRepeat, showColNum, tips, optionList, showLetterIndex` |
| 19 交互 | `interactiveName, interactiveContent, interactiveCover, interactivePackage, interactiveTimeLimit, interactiveTimeLimitType` |

> **注**：`isExample`/`exampleAnswer`（F-026b 提到的"样题"）确实存在于单选题字段中。
