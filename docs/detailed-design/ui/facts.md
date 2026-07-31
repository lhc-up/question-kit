# UI 模块事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-029 编码手册

| # | 事实 | 锚 |
|---|---|---|
| a | 前 8 位规则：`if (blankItem != codeItem && blankItem.substr(0,8) == codeItem.substr(0,8))`。错误文案："填空题、简答题、各题型内插入的填空、单选题的'其他'选项：变量名的前8位不得与其他变量或变量前8位重复"。**全仓无任何注释/文档解释 8 的来源** | `admin codingManual.vue → checkAllCode()` |
| b | 前 8 位比对**范围不对称**：外层遍历全量编码 `allCodeListSort`，内层只遍历填空编码 `allBlankList` ⇒ 两个非填空编码之间前 8 位可以重复 | 同上 |
| c | `checkAllCode()` 保留约 20 行**注释掉的旧校验**：旧逻辑是排序后**相邻比较**（全量对全量），新逻辑是全量×填空双重循环——**两版规则判定集合不同** | 同上 |
| d | 全量去重发现第一个重复即 `break`（只报一个）；前 8 位检查收集全部但只展示 `repeatItem[0]` | 同上 |
| e | 单编码规则在 answer 端、跨编码规则在 admin 端——**两端各持一半编码规范**。`isIllegalCode = (code) => !code \|\| code.length > 30 \|\| /([^\w])/.test(code)`；`codeRuleMsg = "仅能输入字母、数字、下划线，最多30个字符"` | `answer/src/libs/js/questionUtil.js` |
| f | `paperCodeJson` 是 `paperJson` 的**带编码全量快照副本**：`if (paper.paperCodeJson) {…} else { paperCodeJson = paper.paperJson … }`；保存走 `updateCodePaper`。**试卷再被编辑后 paperCodeJson 不会同步，无任何处理** | `codingManual.vue → getPaper()` / `submitPaper()` |
| g | "其他选项"做 push/pop 对称改写，但**单选题(radio) 不回写 code**（多选/排序回写）——**校验它却不保存它** | `codingManual.vue → setExamData()/submitPaper()` 内 `handleOtherOption()` |
| h | Excel 导入硬编码中文列名 `"编码ID"` / `"编码顺序"`；`"编码顺序"` 存在两种格式（纯 `groupIndex` 与 `` `${groupIndex}-${optionIndex}` ``）；`"/"` 为占位符 | `uploadCodeModal.vue`；`questionUtil.js → replaceCode()` |
| i | `setDefaultCode()` 用 `a${index}` 填默认编码，且**绕过 Vue 直接操作 DOM**（`querySelectorAll(".codeInput")` → `setAttribute` → `dispatchEvent(new Event("input"))`，600ms setTimeout） | `codingManual.vue → setDefaultCode()` |
| j | eachina 有**独立的编码实现** `questionCodeUtil.js`(517 行) + `questionCodeUtil_historyData.js`；**admin 与 answer 均无 `questionCodeUtil*` 文件** | `eachina/src/plugins/eachinaQuestionCore/libs/js/` |

### F-079 编码手册叠加在 paperJson 上的字段（`paperCodeJson` diff 实测）

`paperCodeJson` 是 `paperJson` 的**同构副本 + 编码字段**（印证 F-029f）。差异实测：测试卷 38 处 / 11 种模式；问卷 25 处 / 10 种模式。

**编码字段（5 处位置，3 种形态——不一致）**：

| 路径 | 形态 | 样本 |
|---|---|---|
| `question.code` | 字符串 | `"a1"` |
| `question.optionList[].code` | 字符串 | `"a4"` |
| `question.otherOptionData.code` | 字符串 | `"a17"` |
| `question.groupList[].code` | 字符串 | `"a12"` |
| `question.blankCodeList` | 数组 `[{id, **value**}]` | `[{id:"24294237-…", value:"a3"}]` |
| `question.groupList[].optionList[].codeList` | 数组 `[{id, **code**}]` | `[{id:"18436a17-…", code:"a6"}]` |

> ⚠️ **三种形态不一致**：裸 `code` 字符串 / `blankCodeList` 用 **`value`** / `codeList` 用 **`code`**。core 的编码模型需统一或显式适配。

**编码手册的两处副作用（非编码字段也被改写）**：

| 路径 | 变化 | 对应 |
|---|---|---|
| `question.isMustAnswer` | **新增** `= true` | ✅ 印证 F-022f：`codingManual.vue` 的 `// 兼容历史数据，默认必填` 兜底**会写进 paperCodeJson** |
| `otherOptionData.isOther` | **新增** `= true` | ✅ 印证 F-029g：`handleOtherOption()` 的 push/pop 改写痕迹 |

**编码值实测全部为 `a1`…`a23`** ⇒ ✅ **印证 F-029i 的疑问，并给出答案：`setDefaultCode()` 用 `a${index}` 生成的默认编码是会真实入库的**（本样本即为默认编码，非人工录入）。

---
