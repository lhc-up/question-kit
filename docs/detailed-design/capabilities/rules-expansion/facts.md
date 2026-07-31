# 规则与扩展事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-027 规则（readme 是唯一来源）

`admin/src/views/question/readme.md` V2020.12.15 节：

- 两个逻辑冲突时以**【显示】优先**
- 多题触发关系为**【或】**
- 多选题题内选项可选**【或】/【且】**（`optionLogic` 字段）
- 跳转与显隐叠加时以**跳转优先**
- **规则仅允许作用于当前题目之后的题目，且设置规则后关联的题目相对顺序不可调整**
- 表格题**最多可选一项时**才允许设置显隐逻辑；触发规则是"该项对应的子项全部选中"（**硬编码为【且】**，与多选题可选或/且不一致）
- 「最多项为 1 时是单选题」（⇒ type 3 在特定配置下 ≡ type 1 的隐含等价关系）

同节有 **8 条被 `~~删除线~~` 标记的需求**，含"填空题可设置填空内值【等于/不等于】指定值时触发显隐逻辑"（出现 2 次）、"设有校验关系的填空题之间的先后顺序不能改变"。**状态未知**（取消？实现后废弃？延期？）。

### F-028 readme 的 TODO && BUG 区

`admin/src/views/question/readme.md` 顶部：

> - 常量提取，Map维护规范
> - **校验规则提取，国测相关系统共用，发布至NPM私服**
> - bug **多道单选题对同一道选择题进行选项关联设置，可将该选择题的答案全部禁用，导致该题无法作答**

**两点推论**：① 前人已提出过"抽取 + 发 NPM 私服"，只是没做；② "国测相关系统共用"证实存在**国家级测评**背景。

### F-075 规则的真实形态（2026-07-17 用户补充带规则的问卷样本）

**用户声明的规则能力边界**：
> 单选题可以设置**显隐、跳转、选项关联**逻辑；多选可以设置**显隐**逻辑；表格（**单选表格**）可以设置**显隐**逻辑。

**规则挂载点**：`question.optionList[].rules`（**规则挂在选项上，不是题上**）——印证 wj-core 的 triggerId 设计（`${questionId}:option:${optionId}`）。

**`rules` 的完整结构**：

```js
rules = {
  target:   "" | "questionId",                    // 跳转（空串 = 无）
  show:     [],                                   // ⚠️ 旧字段，见下
  relate:   [{ id: "questionId", disabled: ["optionId", …] }],  // 选项关联：禁用目标题的指定选项
  visiable: [{ id: "questionId", visiable: true|false }]        // 显隐（true=显示 / false=隐藏）
}
```

**真实样本**（Q1 单选一题用全了四种）：

| 触发 | 规则 | 指向 |
|---|---|---|
| `Q1.option[0]` | `visiable` | Q7排序 = **true**、Q8组合题 = **false** |
| `Q1.option[1]` | `visiable` | Q8组合题 = **true**、Q9判断 = **false** |
| `Q1.option[2]` | `target` | **跳转到 Q6量表** |
| `Q1.option[3]` | `relate` | Q9判断 `.disabled = ["ac8c21f7-…"]` |
| `Q2.option[0]` | `visiable` | Q4填空 = false、Q5简答 = true |
| `Q3表格.option[0]` | `visiable` | Q4填空 = true、Q5简答 = false |

⇒ 所有规则均指向**后面的题**（Q1 → Q6/Q7/Q8/Q9），印证 F-027 的「单向影响」。

**多选题的另一套规则（与显隐无关）**：

```js
optionLogic  = "and"        // ⚠️ 字符串，非布尔。印证 F-027「多选题内选项可选或/且」
isMutualRule = false
ruleList = [                // 【选项互斥规则】，链式：选了1则2/3/4不可选；选了2则3/4不可选…
  { id:"…1", index:1, optionList:[{id:"…2",index:2,check:false},{id:"…3",index:3,check:false},{id:"…4",index:4,check:false}] },
  { id:"…2", index:2, optionList:[{id:"…3",index:3,check:false},{id:"…4",index:4,check:false}] },
  { id:"…3", index:3, optionList:[{id:"…4",index:4,check:false}] }
]
```

> **注意**：`ruleList`（互斥）与 `optionList[].rules`（显隐/跳转/关联）是**两套独立的规则体系**，都要被 core 支持。

**表格题的规则条件被实测证实**（印证 F-027）：

| 表格 | `maximumCheck` | 是否有 rules |
|---|---|---|
| `389949be` | **1**（单选表格） | ✅ 有 `visiable` |
| `c4675bea` | **2** | ❌ 无 |

⇒ 「表格题最多可选一项时，才允许设置显隐逻辑」**在数据层严格成立**。

### F-075b ⚠️ `show` 字段仍在被写入（推翻"它是老数据字段"的判断）

实测本样本（**用户刚出的新卷子**）：**12 个含 `rules` 的对象中，10 个都带 `show` 字段，且全部为空数组 `[]`。**

⇒ **`show` 不是"只有老数据才有的遗留字段"——出题端现在仍在写它。**

**对 D-023 的影响**：原判断是"core 内建归一 + 推动后端做一次数据迁移，兼容分支即可下车"。但**只要出题端还在写 `show`，归一逻辑就永远下不了车**——迁移只能解决存量。⇒ **真要下车，出题端必须一并停写 `show`。**

### F-075c 补充样本后的剩余缺口

- **已补齐**：`富文本全格式.json` 已覆盖 `scoreFrameBoxElement`（数学分数）、`tableFrameBoxElement`（富文本内嵌表格）和 `<latex>`（公式）（F-077）。
- **线上存量老数据**：`show` 非空的真实老卷、无 `minimumCheck` 的老题（F-034）——本样本均为新出卷子，不含历史脏数据

### F-090 对账表

**现状三处实现的分工**：

| 处 | 职责 | 锚 |
|---|---|---|
| ① | **判定算法**——给定规则反馈，算出最终显隐 | `answerLib.js → getIsHide(showData, question)` |
| ② | **初始状态 + 数据清洗**——归一 `show→visiable`、算 `originIsHide`、删除被显示逻辑覆盖的隐藏逻辑 | `answer.vue → filterDefaultData()` |
| ③ | **拉模式的收集与应答**——广播询问 / 应答 / 触发清答案 | `singleQuestion.vue → updateSelf()` / `checkQuestionShowStatusEvent()` |

**逐条对账（26 条）**：

| # | REQUIREMENTS 断言 | 现状 | 结论 |
|---|---|---|---|
| 1 | 未被任何规则关联 → 默认显示 | ② 默认全显示 | ✅ 沿用 |
| 2 | 仅被**显示**规则关联 → 默认**隐藏** | ② 收集 `hideIdList` → 设初始隐藏 | ✅ 沿用 |
| 3 | 仅被隐藏规则关联 → 默认显示 | ② 注释明示 | ✅ 沿用 |
| 4 | **显示优先** | ① `hasShowRule → isHide=false` | ✅ 沿用 |
| 5 | 无显示规则时检查隐藏规则 | ① else 分支 | ✅ 沿用 |
| 6 | 无任何规则影响 → 保持初始状态 | ① `return question.originIsHide` | ✅ 沿用 |
| 7 | 规则取消 → 恢复初始状态 | ③ 每次全量重算，`selected=false` 不计入 | ✅ 等价 |
| 8 | 题目隐藏 → 答案重置 | ③ `if (isHide && userAnswer) clearAnswer()` | ✅ 沿用 |
| 9 | 跳转 → 中间题目全部隐藏 | ③ `$parent.hasRect(id, target)` 取区间 → `visiable:false, type:'target'` | ✅ 沿用 |
| 10 | **跳转 > 显隐** | ① `hasTargetRule` 是第一分支 | ✅ 沿用 |
| 11 | 取消跳转 → 被跳过题恢复显示 | 全量重算隐含 | ✅ 等价 |
| 12 | 被跳过题答案重置 | 经 `isHide` 触发 `clearAnswer` | ✅ 等价 |
| 13 | 禁用目标题的指定选项 | ③ `eventData.disableData` | ✅ 沿用 |
| 14 | **已选中的选项自动取消选择** | 代码中未见明确实现 | 🔵 **目标态**（D-026 已定：要自动取消） |
| 15 | 取消触发后选项恢复可用 | ③ `filterData()` 每次重置 `disabled=false` | ✅ 沿用 |
| 16 | 单选：选中新选项自动取消旧选项的规则 | `userAnswer.id` 单值隐含 | ✅ 沿用 |
| 17 | 多选 **OR**（默认）：任一选中即触发 | 直接 `push(...ruleList)` | ✅ 沿用 |
| 18 | 多选 **AND**：全选才触发，按「目标题+逻辑」分组 | `isSameRule && optionLogic==='and'` → `existUnSelected` 则 `ruleList=[]` | ✅ **等价**（`isSameRule` ≡ `ruleKey=${targetId}:${visiable}` 分组） |
| 19 | 跨页生效（Paper 层管理） | 全局 `document` 事件，跨页天然生效 | ✅ 等价 |
| 20 | **单向影响**（只能从前往后） | 样本证实；代码无强制校验 | 🔵 **公理**（D-025：库与业务侧共识，无需引擎强制） |
| 21 | 链式影响 A→B→C | ③ `broadcastStatus` 触发链式 | ✅ 沿用 |
| 22 | `triggerId` 格式 | 现状**无此概念** | 🆕 **推模式的产物**，非语义改变 |
| 23 | 循环依赖：单向天然避免 | 依赖 #20 | ✅ 成立（D-025） |
| 24 | 可见→不可见：立即重置答案 | ③ `clearAnswer` | ✅ 沿用 |
| 25 | 选项禁用且已选中：立即取消 | 同 #14 | 🔵 目标态（D-026） |
| 26 | **不可见→可见：不恢复答案** | 代码无恢复逻辑 | ✅ 沿用 |

**统计**：21 沿用 / 3 等价 / 2 目标态（已由 D-025/D-026 定案）/ 1 新增（架构产物）/ **0 冲突**。

### F-091 架构差异：拉模式 → 推模式

```
现状（拉模式）
  题目 mounted → addEventListener('checkQuestionShowStatusEvent')
  答案变化 → broadcastStatus → 每道题各自 updateSelf()
           → dispatchEvent 广播「我该不该显示」→ 全场应答填 showData
           → getIsHide(showData) 裁决 → $set(data,'isHide') → clearAnswer
  ⇒ O(n²) 询问 · 逻辑散在 3 处 · 依赖 $parent.hasRect · 题目层在做跨题逻辑（违反 D-020）

wj-core（推模式）
  RuleEngine 集中管理 activeTriggers: Map<triggerId, IRulesTrigger>
  答案变化 → updateFromQuestion → 命中触发器 → 直接更新目标题状态
  ⇒ triggerId 是推模式的产物；题目层不知道规则存在（符合 D-020）
```

**这是本次重构的目的之一（把"涌现的规则"变成"引擎"），不是偏离。**

### F-092 ⚠️ 数据清洗：REQUIREMENTS 未记载的一条

`filterDefaultData` 的第 3 步：**「题目一旦被显示逻辑关联，则所有隐藏逻辑都失效，删除所有关联的隐藏逻辑」**——这是**数据层的清洗**（真的从 `option.rules.visiable` 里删条目）。

而 REQUIREMENTS 只表述了「显示优先」这个**运行时策略**。两者结果一致，但**一个改数据、一个改判定**。详细设计时需明确 core 取哪种（改数据会污染原始 paperJson）。

---
