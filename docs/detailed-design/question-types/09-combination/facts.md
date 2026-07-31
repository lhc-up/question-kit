# 组合题事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-024 组合题 vs 试题组

| # | 事实 | 锚 |
|---|---|---|
| a | **试题组(10) 在整个 readme 中无任何需求记录**；只有组合题(9) 有四条 | `admin/src/views/question/readme.md` V4.1.2-2022.11.01 |
| b | 组合题四条：整体作为一题参与显隐/跳转；**父题不可作答**；**统计进度时各小题独立为一题**；**必填标志作用在小题上**；组合题本身及小题**不可设置逻辑** | 同上 |
| c | 题号生成**只对试题组展开子题发号**，组合题未特判 ⇒ 组合题父题占 1 个号、子题无号 | `paperShuffleUtil.js → genQuestionIndex()` |
| d | 嵌套禁用规则只在**运行时过滤器的注释**里；出题端 `makeQuestion/combinationQuestion.vue` 与 `questionGroup.vue` 中 grep `不允许\|禁止\|disabled` **无命中** | `navPanelUtil.js → flushAnswerStatus()` |
| e | 两容器答案回显结构假设不同：试题组 `Object.values(answerData).forEach(递归)`；组合题 `Object.keys(answerData).forEach(只取 complete，不递归)` | `navPanelUtil.js → _setDefaultData()` |
