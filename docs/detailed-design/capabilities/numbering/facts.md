# 题号事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-025 题号体系

| # | 事实 | 锚 |
|---|---|---|
| a | 展示端一律 `{{ item.autoIndex \|\| item.index }}`；`genQuestionIndex()` 注释"不修改原始序号"，只 `Vue.set(question,'autoIndex',…)` ⇒ **未调用该函数的链路回落到 index，同一题在不同入口可显示不同题号** | `paperShuffleUtil.js`；`questionFrame.vue` / `combinationQuestion.vue` / `navPanel.vue` / `mobileNavPanel.vue` |
| b | 题号生成埋了 4 条业务规则，来源仅为内联注释：`分页题号不重置` / `段落说明、样题不占题号` / **`隐藏的题目不占题号`**（⇒ 题号随规则触发动态跳变）/ `试题组本身不占题号，子题占题号且题号跟随试题组前一题` | `paperShuffleUtil.js → genQuestionIndex()` |

### F-073b ⚠️ `index` 会重复，且 `autoIndex` 不入库（印证 F-025a，且是实锤）

带规则的问卷样本实测：

```
id=8049714e 单选  index=""   isExample=true   ← 样题，不占题号（印证 F-026b）
id=57316cbf 单选  index="1"  ┐
id=c11fb07e 多选  index="2"  ├ 两组题号【完全重复】
id=389949be 表格  index="3"  ┘
id=4dbf3656 单选  index="1"  ┐
id=f84cabd7 多选  index="2"  ├
id=c4675bea 表格  index="3"  ┘
id=63c4d8fd 段落说明 index=""  ← 段落说明不占题号（印证 F-025b）
id=d85eac96 组合题 index="8"
  ├ id=a9503018 单选 index="1"  isChildQuestion=true  parentId=d85eac96
  └ id=593378ab 多选 index="2"  isChildQuestion=true  parentId=d85eac96   ← 子题题号独立重编
```

**两条硬结论**：
1. **`index` 是出题时的原始序号，会重复**，不能作为题目标识或展示题号。
2. **`paperJson` 里根本没有 `autoIndex` 字段** —— 它是运行时由 `genQuestionIndex()` 通过 `Vue.set` 加上的，**不入库**。

⇒ 真实题号**必须运行时计算**。core 的题号模型不能依赖 `index`。这也解释了 F-025a 说的"同一道题在不同入口显示不同题号"——凡是没调 `genQuestionIndex()` 的链路，`{{ item.autoIndex || item.index }}` 就回落到这个会重复的 `index`。
