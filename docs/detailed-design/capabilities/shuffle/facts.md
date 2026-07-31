# 乱序事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-026 乱序

| # | 事实 | 锚 |
|---|---|---|
| a | **题目乱序时物理删除所有段落说明**，且 `removeQuestionByType()` 是递归的（连组合题/试题组内的也删） | `paperShuffleUtil.js → shufflePaper()` |
| b | 样题(`isExample`)提取置顶且选项不乱序；但 `questionConst.js` 里没有 `isExample`，出题端如何设置未见入口 | `shuffleQuestionList()` / `shuffleOption()` |
| c | 选项乱序**仅限单选/多选/排序** | `shuffleOption()` → `[QUESTION_TYPE.radio, check, rank]` |
| d | `oneByOne` 逐题作答时把题目乱序**强制升级为页码乱序**，但 `shuffleConfig.question` 仍为 true，后续仍进 `shuffleInSinglePage`；注释断言"一页一题"但代码无校验 | `paperShuffleUtil.js` |
| e | `shuffle` 配置有 boolean / object 两种历史格式，boolean **只映射到 page** | `shufflePaper()` → `if (typeof config?.shuffle === 'boolean')` |
| f | `paperStructure` 复原路径在 `return` 之前**已执行段落说明删除** ⇒ 复原后段落说明的存废取决于**当前** config 而非存档时的 config | `shufflePaper()` 执行顺序 |
| g | `extractPaperStructure` 用魔法数字 `9 \|\| 10` 而非 `QUESTION_TYPE`，且**不含匹配题(18)** —— 匹配子题顺序不会被记录/复原 | `extractQuestionStructure()` / `reorderQuestionList()` |
| h | **乱序代码完全没有排除"带规则的题"** | `shuffleQuestionList()` / `shufflePaper()` 无相关分支 |
