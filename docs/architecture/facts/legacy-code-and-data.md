# 历史代码与数据事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

## A. 代码分布与漂移

### F-001 题型组件副本：12 个目录 / 213 个 vue / 70,335 行

实测（`find <dir> -maxdepth 1 -name '*.vue' | wc -l`；行数为目录下所有 `.vue` 拼接后 `wc -l`）：

| # | 目录 | 用途 | .vue | 行数 |
|---|---|---|---|---|
| 1 | `admin/src/views/question/makeQuestion` | admin 出题编辑 | 18 | 6,320 |
| 2 | `admin/src/views/question/previewQuestion` | admin 预览 | 20 | 3,893 |
| 3 | `admin/src/views/question/answerPreview` | **admin 编码手册**（非"答题预览"） | 18 | 4,570 |
| 4 | `admin/src/views/question/answerQuestion` | admin 问卷答题 | 16 | 5,952 |
| 5 | `admin/src/views/examination/answerQuestion` | admin 考试答题 | 18 | 6,914 |
| 6 | `eachina/src/plugins/eachinaQuestionCore/views/makeQuestion` | 题库 出题 | 19 | 7,241 |
| 7 | `eachina/…/views/previewQuestion` | 题库 预览 | 22 | 5,356 |
| 8 | `eachina/…/views/codingManual` | 题库 编码手册 | 13 | 2,647 |
| 9 | `eachina/…/views/answerQuestion` | 题库 问卷答题 | 16 | 6,357 |
| 10 | `eachina/…/views/examination/answerQuestion` | 题库 考试答题 | 19 | 7,886 |
| 11 | `answer/src/views/question/answerQuestion` | 答题端 问卷 | 16 | 6,427 |
| 12 | `answer/src/views/examination/answerQuestion` | 答题端 考试 | 18 | 6,772 |
| | **合计** | | **213** | **70,335** |

仓库全量 vue：admin 250 / eachina 368 / answer 106 = 724。

> **修正前期数据**：早期文档称「~205 个题型 vue / 12 个目录」——目录数准确，文件数实测 **213**。

### F-002 漂移矩阵：139 对可比文件，仅 5 对字节相同（96.4% 已漂移）

差异行数口径 `diff | grep -c '^[<>]'`：

| 对比对 | 可比 | **完全相同** | 有差异 | 一方缺失 |
|---|---|---|---|---|
| admin·question/answerQuestion ↔ answer·question/answerQuestion | 18 | **0** | 18 | 0 |
| answer·question/answerQuestion ↔ eachina·answerQuestion | 17 | **0** | 17 | `recordQuestion.vue`(eachina 无) |
| admin·examination ↔ answer·examination | 20 | **2** | 18 | 0 |
| answer·examination ↔ eachina·examination | 18 | **0** | 18 | 0 |
| **answer 仓库内部两套树互比** | 17 | **3** | 14 | 0 |
| admin·makeQuestion ↔ eachina·makeQuestion | 18 | **0** | 18 | eachina 多 `multiTableQuestion.vue` |
| admin·previewQuestion ↔ eachina·previewQuestion | 20 | **0** | 20 | eachina 多 `multiTable.vue` / `singleQuestionFrame.vue` |
| admin·answerPreview ↔ eachina·codingManual | 11 | **0** | 11 | **eachina 缺 7 个** |
| **合计** | ~139 | **5** | **≈134** | ≥10 |

**推论**：≈134 个文件对需人工逐一判断保留哪个版本。

### F-003 漂移是持续行为，不是拷贝造成的

`answer` **同一仓库内**两棵 answerQuestion 树互比：仅 `answerLib.js` / `matchQuestion.vue` / `rankingQuestion.vue` 相同；`judgeQuestion.vue` 差 **771 行**、`tableQuestion.vue` 差 **507 行**、`questionFrame.vue` 差 120 行。

**推论**：同仓库、同团队、同题型都无法保持一致 ⇒ 漂移不是"跨仓库拷贝"的后果，是日常开发行为。

### F-004 差异归并的 5 个正交判断维度

| 维度 | 事实 | 锚 |
|---|---|---|
| ① 格式噪声 | eachina 副本被 prettier 全量重排，但**三个业务仓库都没有 prettier 配置**（仅 `wj-core` 有 `.prettierrc.js`）。`diff` vs `diff -w -B` 实测：`rankingQuestion.vue` 762→**236**（69% 是噪声）、`multipleQuestion.vue` 643→413、`completionQuestion.vue` 398→252；但 `tableQuestion.vue` 146→146（零噪声）。**噪声占比 0–69% 不等，无法统一折算** | eachina 无 `.eslintrc`（admin/answer 有，4 空格） |
| ② UI 框架组件选型 | 错误提示 **Alert vs Icon 成建制分裂**：admin 12 文件 + eachina 12 文件用 `<Alert>`；answer **13 文件**用 `<Icon>`。边界干净 ⇒ 答题端整体换过一次错误提示 UI | `grep -rlE '<Alert'` / `'<Icon'` on answerQuestion 树 |
| ③ 隐式全局指令覆盖率 | `v-scoped` 在各目录使用文件数 8~16 不等（makeQuestion 15/16、previewQuestion 8/8、answerPreview 12、codingManual 8…）⇒ 同一题型某些副本用了、某些没用 | `libs/js/vueExtend/scoped.js` → `Vue.directive('scoped')` |
| ④ 函数签名/事件载荷契约 | `updateCompleteNum` 三端**三种契约**：answer `updateCompleteNum(isUserTrigger=false)` + `dispatchEvent("updateCompleteNum", {…})`；eachina **无参** + **无载荷**；admin 无参 + **带载荷**。调用点数量也不同（answer 4 / eachina 5 / admin 5）。全项目 392 处调用 | 三端 `answerQuestion/singleQuestion.vue` → `updateCompleteNum` |
| ⑤ 功能集分叉 | eachina `makeQuestion` 多 `multiTableQuestion.vue`；`previewQuestion` 多 `multiTable.vue`/`singleQuestionFrame.vue`；`answerQuestion` **缺** `recordQuestion.vue`；`codingManual`(13) 相对 admin `answerPreview`(18) **缺 7 个**：composition / interactive / judge / painting / questionGroup / record / writing | 见 F-002 |

### F-005 连"公共库"本身也在漂移

- `answerLib.js`：admin·question ↔ answer·question 差 20 行（差异为 `logBlank(inputDom)` 函数及导出——**admin 的题目预览端不记录填空作答日志**）；admin·exam ↔ answer·exam **完全相同**
- `question.event.class.js`：admin↔answer 差 2 行、answer↔eachina 差 2 行（question 树）；exam 树差 3 行

**推论**：事件总线基类差 2–3 行，差异小反而更危险——极易在合并时被当作噪声忽略，而它是显隐规则的地基。

### F-006 权威码表的两处差异（性质不同，勿混为一谈）

> **修正记录（2026-07-17 拿到 git 后复验）**：初版把两处差异都记作"三端漂移"，其中第 2 条实为**分支差异**。

`diff admin(liyun/develop分支)/questionConst.js answer/questionConst.js` 实测两处：

**① admin 的 `QUESTION_MAP` 缺 `19: "交互题"` —— 真·端差异，但含义与初判不同**

⚠️ **注意区分两个常量**（同一文件内）：

| 常量 | 作用 | admin | answer |
|---|---|---|---|
| `QUESTION_TYPE`（`interactive: 19`） | 类型常量 | ✅ **所有分支都有**（除 guangxi） | ✅ 有 |
| `QUESTION_MAP`（`19: "交互题"`） | 题型名**展示映射** | ❌ **缺** | ✅ 有 |

⇒ **admin 能出交互题**（`QUESTION_TYPE` 有 + 出题入口启用，见 F-020e），但 `QUESTION_MAP` 缺 19 ⇒ **凡是靠 `QUESTION_MAP[type]` 取题型名展示的地方，交互题会取到 undefined**。**疑似真 bug，待确认。**

> **修正记录（2026-07-17）**：初版记为"admin 所有分支都缺 19"——该结论源自只 grep 了 `QUESTION_MAP` 的格式（`19: "交互题"`），漏掉了 `QUESTION_TYPE` 的格式（`interactive: 19`）。

**② `DELETE_OPTION_HEADER_A_Z` 差一个 `+` —— 分支差异，且是主线的 bug 修复**

| 位置 | 值 |
|---|---|
| admin `liyun/develop` | `^[a-zA-Z0-9]+[.．、]?` ← **有 `+`** |
| admin `support/bnu-area-2025` | `^[a-zA-Z0-9][.．、]?` |
| answer `liyun/develop` | `^[a-zA-Z0-9][.．、]?` |

blame 定责：该 `+` 由 **haoluo2 于 2026-06-10 提交 `fd39476a`「fix：批量导入试题bug修复。」** 加入。

⇒ **不是"漂移"，是主线的 bug 修复没有同步出去**。可观测影响：粘贴 `AB、选项` 时，修复后删成 `选项`，未修复的删成 `B、选项`。

### F-006b `VERSION` 常量已失效

admin 的 `develop` / `liyun/develop` / `support/bnu-area-2025` / `support/…-guangxi` **所有分支的 `VERSION` 都是 `"V4.1.2-2024.11.04"`** ⇒ 版本号没有在维护，不能用于判断新旧。

eachina 版更远：`VERSION = 'core-0.0.1'`（上游 `V4.1.2-2024.11.04`）；`QUESTION_MAP` 在 eachina 名为 **`QUESTION_TYPE_OBJ`**；map 里 `19:"交互题"` 排在 `181` 之后（上游在 `18` 之后）。

**推论**：「answer 端 questionConst.js 是权威码表」这个说法需要重新定义。

### F-007 工具库行数差异

`questionUtil.js`：eachina 1070 / admin 932 / answer 937（admin↔answer 只差 9 行，eachina 多 130 行独有功能）。
`answerUtil.js`：eachina 367 / admin 385 / answer 420。
`interactive.sdk.js`：admin 与 answer **md5 完全一致**（`eaf39c38…`），eachina **不同**（`59f5d7d7…`）。

### F-008 admin 的 5 套目录归属（易误读，需明确）

| 目录 | 真实用途 |
|---|---|
| `makeQuestion/` | 出题表单 |
| `previewQuestion/` | 出题界面内嵌预览（≈答题组件 + readonly） |
| `answerQuestion/` + `examination/answerQuestion/` | **都是答题**（问卷 vs 试卷的历史拷贝） |
| `answerPreview/` | **编码手册专用题型**——**不是"答题预览"** |
| `codingManual.vue` | 编码手册页面壳（引用 `answerPreview/questionFrame`） |

### F-009 admin 的 `examination/answerQuestion` 零外部引用

外部引用实测：`makeQuestion` 21 处 / `previewQuestion` 4 处 / `answerPreview` 1 处 / `question/answerQuestion` 1 处 / `examination/answerQuestion` **0 处**。但该目录有 18 文件 6,914 行。

**未定论**：可能是动态 import / 路由懒加载导致 grep 抓不到（则统计口径不可信），也可能是死代码。**未排查 `require.context` 与动态 import。**

---

## E. 历史尝试

### F-060 `eachinaQuestionCore`：不是 prior art，是一份专属副本

**事实**：
- 以 **git submodule** 形式分发：`eachina/.gitmodules` → `path = src/plugins/eachinaQuestionCore`，`url = https://code.iflytek.com/EPD_EBG_GJJC/LIYUN_BNU_PRO/WEB/eachinaQuestionCore.git`，pin `67e18bd`
- `git submodule status` 显示 `-67e18bd…`（**未初始化**），但目录内有内容且 `.git` 是完整 git dir ⇒ 本地状态与索引不一致，有人手工摆弄过
- 自带 `context.js` / `theme.less` / `logUtil.js` / `interactive.sdk.js` / `questionCodeUtil.js`(517行) / `formula`
- **submodule 边界已经漏了**：其内部组件使用宿主 `src/libs/js/vueExtend/scoped.js` 的全局指令

**定性（用户确认）**：**它没有进行任何抽取和设计，现已沦为 eachina-question-web 的专属代码，无复用性可言。**

早期文档记录的失败原因（仍有效，作为反面教材）：
- `context.js` 硬编码题库项目的 API 前缀 `/tk/api`
- 内部仍依赖宿主项目的 `@/libs`
- 没有 `package.json`、没有构建产物、没有版本号
- 结论：「它是代码备份，不是可复用产品」

### F-061 `wj-core`：唯一真正的先驱尝试（有设计）

- 位置：`sources/wj-core/`，框架无关 TS + rollup + mitt
- 设计文档**确实存在**：`sources/wj-core/doc/rule/{DESIGN.md(434行), FLOWCHART.md(212行), REQUIREMENTS.md(98行)}` = **744 行**
- 已实现：Paper→Page→Question + RuleEngine（显隐/跳转/禁选/级联）
- 缺陷：仅注册 1/20 题型、零测试、`paper.ts` 的 `setStatus` 空实现、`factory.ts` 静默返回空对象、mitt 是单例
- 另有 `sources/wj-core/src/todo.md`

**定性（用户确认）**：它是提取核心引擎的尝试，**是本次重构的先驱**。一部分细节逻辑在业务代码中没有文档且实现很糟糕，所以才有了 wj-core。

> **✅ 对账已完成**（B3，2026-07-17）：见 **F-090**。结论——语义一致，可复用。

### F-062 wj-core 目标态 vs 现状答题端（对照表，打捞自 2026-07-14）

> 此表是**早期分析的结论**，非本轮实测。使用前需复验。

| wj-core 已设计（目标态） | 现状答题端 | 差距 |
|---|---|---|
| `Paper` 类（pure TS） | `data` 是 plain JSON | **缺失** |
| `Page` 类 | 没有抽象 | **缺失** |
| `BaseQuestion`（`visible` / `initialVisible` / `resetAnswer`） | 6 份字段散布（F-011 P1-3） | **缺失** |
| `ChoiceQuestion`（`optionList` / `disabledOptions`） | `optionList` 在 data，disabled 临时加 | 部分 |
| `SingleChoice` / `MultipleChoice` | 完整题型实现 | **现状更丰富** |
| `RuleEngine`（trigger / untrigger / cascade + AND/OR + 链式影响） | **3 份散弹式实现**（F-011 P1-1） | 本次要替换为这一份 |
| mitt 事件总线 | `document.dispatchEvent`（F-011 P0-1） | 待替换 |
| `Clock` / `Mark` / `Time` / `AnswerLog` | 全散在 vuex 和 `answer.vue` 的 data | **缺失** |
| `getStatus` / `setStatus` 状态恢复 | `getAnswerRecord` / `initAnswerRecord` 时间戳合并（F-011 P3-3） | **缺失**（且 `setStatus` 在 wj-core 里是空实现） |
| 填空 / 富文本 / 跨空 | `richHtmlShow.vue` 的 setTimeout（F-011 P0-5） | 部分，痛点多 |

---
