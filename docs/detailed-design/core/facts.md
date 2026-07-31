# Core 模块事实

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/01-现状事实.md`

### F-010 答题端完整数据流

```
URL → answer.vue / exam.vue
  → getPaper() 拉接口拿 paperJson
  → setExamData() 解析：
       乱序(shufflePaper) + 题号(genQuestionIndex)
       + 初始化其他选项 + 初始化导航(NavPanelUtil.init)
  → filterDefaultData() 解析规则（合并 show/visiable → 默认隐藏）
  → vuex + provide/inject 把上下文传给子组件
  → 一页 = <questionFrame>
      → 循环题型 <components :is=getQuestionComponent(type)>
          → single/multiple/... 各题型组件
            → mounted 时 addEventListener 全局事件
            → 答案改动 → broadcastStatus → dispatchEvent 全局
                        → 其他题型 updateQuestionStatusEvent
            → getIsHide(answerLib.js) 算自己显隐 → 触发链式更新
            → updateCompleteNum → 全局事件 → answer.vue 调 updateProgress
  → addAnswerRecord → 本地缓存 / API 保存
  → submitHand → 强制/手动提交 → _submitPaper → answerUtil API
```

### F-011 根因清单（按架构层分组）

**第 0 层 · 基础设施**

| # | 事实 | 锚 |
|---|---|---|
| P0-1 | 全局事件总线 = `document.addEventListener` | `answer/src/libs/js/event.js` → `dispatchEvent` |
| P0-2 | 基于 Vue 实例的全局状态总线，870+ 行 | `navPanelUtil.js` → `NavPanelUtil = new Vue({data, methods})` |
| P0-3 | 跨空校验的 mathjs 表达式求值写在 Vue 组件内 | `completionQuestion.vue` → `evaluate(str)` |
| P0-4 | 强制提交链路 8 道 Promise + setTimeout 拼接 | `answer.vue` → `submitHand` / `_submitPaper` |
| P0-5 | setTimeout 模拟异步（200ms / 1500ms） | `richHtmlShow.vue` → `isAllSetDataCanBeNull`(200ms) / `isAnswer`(1500ms) |
| P0-6 | provide/inject 注入业务上下文 | `getCountDownInfo` / `savePaperAnswer` / `anonymousProject` / `taskInfo` |
| P0-7 | DOM 驱动的答案读写 | `richHtmlShow.vue` → 通过 `input.value` / `input.setAttribute` 回写 |

**第 1 层 · 核心引擎**

| # | 事实 | 锚 |
|---|---|---|
| P1-1 | **显隐规则有 3 份散落实现** | `answerLib.js → getIsHide` + `answer.vue → filterDefaultData` + `singleQuestion.vue → updateSelf` / `checkQuestionShowStatusEvent` |
| P1-2 | Paper/Page/Question 无 TS 抽象，`dataList` 是 plain JSON | — |
| P1-3 | 答案语义散落 6 处 | `data.isHide` / `answer.complete` / `answer.answerData` / `NavPanelUtil.answerStatusMap` / 数据上的 flag / `mustAnswer` |
| P1-4 | 数据源 4 份 | `dataList` + `answerList` + `NavPanelUtil.answerStatusMap` + `getPageAnswerData` |
| P1-5 | 强制提交时"清理非法答案"策略未定 | `sources/wj-core/src/todo.md` |
| P1-6 | 设置题号 vs 原始题号冲突 | `data.index`（原始） + `data.autoIndex`（自动生成）共存 |

**第 2 层 · 题型实现**

| # | 事实 | 锚 |
|---|---|---|
| P2-1 | 同一题型在 3–4 个目录各有一份 | 见 F-001 |
| P2-2 | 题型 props 受控/非受控混用 | `singleQuestion.vue` → `computed set/get userAnswer` 直接写 `props.answer` |
| P2-3 | `answer: { type: Array, default: () => ({}) }` 类型错配 | `combinationQuestion.vue` |
| P2-4 | **每个题型都 register 规则相关事件** | `single` / `multiple` / `table` / `combination` / `completion` 都 `addEventListener` |
| P2-5 | 题型内拼装 mathjs 表达式求值 | `evaluate(str)` 跨空规则 |
| P2-6 | 录音题/画图题的二进制数据存于 paperJson | `interactive.js` / `mediaManager` |

**第 3 层 · 业务壳**

| # | 事实 | 锚 |
|---|---|---|
| P3-1 | `answer.vue` ↔ `exam.vue` 同源 ~99%，diff 仅在 InteractiveUtil 部分 | — |
| P3-2 | 5 套 setTimeout/Promise 路径交织 | `answer.vue` → `submitHand` / `_submitPaper` / `saveAnswer` / `onCountDownFinish` / `canGoNextPage` |
| P3-3 | 本地缓存 vs 服务器答案双源合并（时间戳比较） | `initAnswerRecord` |
| P3-4 | Vuex + Event + provide/inject + 全局 Vue 实例 **4 套状态机制并存** | — |
| P3-5 | richHtml 渲染每题都 new 一遍 popper 实例 | `richHtmlShow.vue` → `import popperjs/core` |

---

### F-021 子题"不是独立题目"只由一个否定式函数定义

`navPanelUtil.js → _isIndepentQuestion()`：`return type != QUESTION_TYPE.tableChild && type != QUESTION_TYPE.matchChild`
注释原文：「例如：表格题子题、匹配题子题不是独立题目，不能单独展示，只能依赖表格题或匹配题展示」

子题因此不进入 `questionInfoMap` / `mustAnswerMap` / `answerStatusMap`，但 `_initChildMap()` 会把它们收进 `childMap`。**代码只表达了"不进面板"**——是否不占题号/不计进度/不能必答/不能被规则命中，均未表达。

### F-030 计分：前端完全没有

三端 `grep -rni "score"` 共 250 处命中，**逐一检视后全部属于富文本数学分数**（分子/分母/分数线）：`defaultHtml.js` 的 `.scoreFrameBoxElement .scoreBox .upDom/.downDom/.lineDom`；`richHtml.vue` 的 `onScoreEvent()` / `scoreClickEvents()` / 工具栏 `title="分数"`。

`answer/src/libs/js/` 下 `score|fraction|scoreValue` **零命中**。

量表题(7) 唯一的结构性代码是 `questionUtil.js → coverOldData.inventory(data)`：处理 `optionList[].value`、`groupList[].leftValue`/`rightValue`（两端锚点）、`data.colWidth = colWidth || {level:50, range:50}`。**没有任何 scale value / point / 权重字段** ⇒ 语义差异量表(SD)，选项不携带数值。

### F-036 `getLegalAnswer()` 语义登记（B2 · 2026-07-17 完成，基线 `develop`）

> **重要纠正**：初版记「40+ 份实现语义各不相同（净化 vs 过滤）」——该结论源自只抽样 2 份。**逐份读完后推翻**：它们是**一个统一契约 + 各题型的多态实现**，不是语义分歧。各题型"非法"的定义本就不同，这是正常多态。

#### F-036a 契约（现状已成体系）

```js
// questionFrame（容器，调用方）
// ignoreIllegalAnswer: 忽略非法答案（校验不通过的答案）   ← 原注释
async getUserAnswer(ignoreIllegalAnswer = false) {
    for (const questionCom of questionList) {
        const { type, isHide } = questionCom.data;
        if (type == paragraph || type == questionGroup || isHide) continue;   // ★ 跳过隐藏题
        answer = ignoreIllegalAnswer ? await questionCom.getLegalAnswer()     // 清理版
                                     : await questionCom.getAnswer();          // 原始版
    }
}
```

**两个方法的实质差异**（以 `singleQuestion` 为例）：

| | `getAnswer()` | `getLegalAnswer()` |
|---|---|---|
| 副作用 | **直接 mutate prop**（`this.userAnswer.richHtml = …`），返回 `this.answer` 原对象 | **cloneDeep** 后处理，返回副本 —— **不污染原对象** |
| 富文本取值 | `otherRichHtml.getAnswer()`（= `ignoreIllegalAnswer` 默认 false） | `otherRichHtml.getAnswer(true)` |
| 清理 | 无 | 有（各题型自定义） |

⇒ **同一开关一路贯穿到富文本层**：`richHtmlShow.getAnswer(ignoreIllegalAnswer = false)`。

**三条印证**：
- ✅ **印证 D-032**（core 出能力、业务出策略）——**现状代码已经是这个设计**：两个方法 + 一个业务开关。
- ✅ **印证 D-020 / D-030**（题目层照常给答案，容器层按 `isHide` 决定取不取）——`questionFrame` 的 `isHide → continue` 就是实证。
- ⚠️ **契约是异步的**：`interactiveQuestion` / `combinationQuestion` 的 `getLegalAnswer` 是 `async`（前者内部 `await this.collectAnswer()`）⇒ **core 的接口必须返回 Promise**。

#### F-036b 各题型语义（5 类，`answer/develop/examination` 16 份逐份登记）

| 类别 | 题型 | 语义 |
|---|---|---|
| **① 补全 + 空值归一** | `single` / `judge` | 补"其他"选项富文本；`if (!answerData.id) answerData = {}`（单值题） |
| **② 补全（无归一）** | `multiple` / `ranking` | 补"其他"选项富文本；数组型，不归一 |
| **③ 过滤非法** | `completion` | 从 `$refs.richHtml.getAnswer(true)` 取；**过滤跨空校验不通过的填空**（`getAllIllegalInputIds()`）——**唯一真正"过滤"的题型** |
| **④ 答案重组/收集**<br>（**这类是唯一的答案收集入口，没有它答案拿不到**） | `table` | 从**题目数据对象**收集：`groupList.map(g => g.optionList.map(o => o.answer))` + `titleAnswer` |
| | `inventory`（量表） | 从**题目数据对象**收集：`groupList.map(g => g.answer)` + `titleAnswer` |
| | `match` | 从 `$refs.childRichHtml` 逐个收集（"单个题目答案类似一道填空题"） |
| | `shortAnswer` / `writing` / `painting` / `composition` | clone + `titleAnswer = $refs.richHtml.getAnswer(true)`（题干内填空） |
| **⑤ 纯透传 / 异步收集** | `record` | 纯 cloneDeep，无任何处理 |
| | `interactive` | `async` + `await this.collectAnswer()` 后再 clone |
| **容器** | `combination` | 遍历子题递归调用（**有 bug，见 F-036d**） |

**两条根因在此得到实证**：
- `table` / `inventory` 的答案**存在题目数据对象上**（`group.answer` / `option.answer`）⇒ 实证 F-011 P1-3「答案语义散落」与「运行时 mutate 后端对象」
- `completion` / `match` 的答案**从 DOM/ref 取**（`richHtml.getAnswer()`）⇒ 实证 F-011 P0-7「DOM 驱动的答案读写」

#### F-036c 覆盖度：三端严重不对等

| 位置（`develop` 基线） | 实现数 |
|---|---|
| `answer/src/views/examination/answerQuestion/` | **16**（最全，本次登记基准） |
| `answer/src/views/question/answerQuestion/` | 15 |
| `admin/src/views/examination/answerQuestion/` | 13 |
| `admin/src/views/question/answerQuestion/` | **2**（仅 `ranking` / `record`） |
| **`eachina`** | **0（一个都没有）** |

⇒ 比初版记的"不对等"更极端：**eachina 完全没有清理能力**；admin 的问卷答题树几乎没有。同一份答案在不同入口产生的数据不同。

#### F-036d 🔴 组合题的三个 bug（本次新发现）

`answer/develop/examination/answerQuestion/combinationQuestion.vue`：

```js
async getAnswer() {
    const answerData = this.answer.answerData || {};      // ← 【引用】，写入能生效
    for (…) {
        if (question.type == QUESTION_TYPE.paragraph)   return;   // ← ❶ BUG: 应为 continue
        if (question.type == QUESTION_TYPE.combination) return;   // ← ❷ BUG: 应为 continue
        answerData[question.id] = await questionCom.getAnswer();
    }
    return this.answer;                                    // ✓ 靠引用生效
}

async getLegalAnswer() {
    const answerData = {};                                 // ← 【新对象】，不是引用！
    for (…) {
        if (question.type == QUESTION_TYPE.paragraph)   return;   // ← 同 ❶
        if (question.type == QUESTION_TYPE.combination) return;   // ← 同 ❷
        answerData[question.id] = await questionCom.getLegalAnswer();
    }
    return this.answer;                                    // ← ❸ BUG: answerData 收集后【从未使用】
}
```

| # | Bug | 后果 |
|---|---|---|
| ❶❷ | `return` 应为 `continue` | 组合题内只要有一个**段落说明**，遍历即整体中断 ⇒ **其后所有子题答案全部丢失** |
| ❸ | `getLegalAnswer` 的 `answerData` 是新对象，收集完**直接丢弃** | **在 `ignoreIllegalAnswer=true` 路径下（清理非法答案模式），组合题返回的是未经清理的旧答案** |

> ⚠️ 这是**新发现的线上 bug**（区别于 F-028 readme 里已登记的那个）。重构时需业务方裁决：修复（改变现有行为）还是复刻。
>
> 另注：`getAnswer` 用引用、`getLegalAnswer` 用新对象——**这个不一致本身就是 ❸ 的成因**，也印证 F-024e「两容器答案回显结构假设不同」。

### F-038 其他语义事实

| # | 事实 | 锚 |
|---|---|---|
| a | 试题 id 重复**只报错不阻断**，报错后继续覆盖写入。注释："导航面板中的试题id单个试卷内必须唯一，否则会造成状态混乱" ⇒ **该不变量被违反过** | `navPanelUtil.js → _initSingleQuestionData()` |
| b | `markForNotAnswer` 是标红功能的总开关，但**持久化在答案里**（`answer.markForNotAnswer`）而非试卷配置 | `navPanelUtil.js` |
| c | `flagMap`（小旗子标记）持久化在答案中 | `navPanelUtil.js → flag/unFlag/toggleFlag/isFlag` |
| d | `ONE_BY_ONE_DISPLAY_RULE = { FOLLOW_NEXT:'1', FOLLOW_PREV:'2', ALONE:'3' }`（**字符串值**，而 `QUESTION_TYPE` 是数字）。"跟随上/下题"意味着两题同屏，与 F-026d 的"一页一题"前提矛盾 | `questionConst.js`；`questionUtil.js → setOneByOneDisplayRule()` |
| e | `ANSWER_TYPE = { online:1, paper:2 }`。**纸笔模式下必答题渲染 `checkBar`**（疑似"已在纸上作答"确认），但只有 3 个题型有此分支（shortAnswer / painting / composition） | `questionConst.js`；三题型 `v-if="isPaperPen && data.isMustAnswer"` |
| f | `MultyChoiceSuffix = { MULTIPLE:{code:'1',desc:'多选题'}, ALLOW:{code:'2',desc:'可多选'} }` 在 eachina 的 enum 里；admin 有自己的一份（`batchImportParser.js` 从 `@/enum/index.js` 引） | `eachina/…/libs/enum/question.js` |
| g | 批量导入只识别 `【多选题】` / `【单选题】` 两种，**未匹配默认单选**（注释 `// 未匹配时默认单选（需求 #6）`）；题号正则 `/^(\d+)[、.](.*)$/` **不识别中文句号"。"** | `admin/src/views/question/modules/batchImportParser.js` |
| h | 表格题答案格式有一条**明确因后端契约放弃的重构**，同一条 TODO 出现在 **6 份副本**：`// TODO：每行答案格式统一改为数组，目前涉及地方较多，后端解析等，暂时不便改动` | 三端两树 `tableQuestion.vue` |
| i | **至少 7 个题型的规则是空的/没接**：`// TODO: 本体不存在规则` ×5（composition/painting/record/shortAnswer/writing）、`// TODO: 此题无规则` ×2（completion/paragraph） | 各题型 vue |
| j | 量表题 `colWidth = {level, range}` 与表格题 `colWidth = {question, groupTitle, optionTotal}` **同名字段两套不兼容 schema**；后者隐含"三者和为 100"的不变量 | `questionUtil.js → coverOldData.inventory()/table()` |

---

### F-070 卷级结构 —— 及**库的输入边界**（用户澄清）

> **用户澄清（2026-07-17）**：样本为图省事直接给了后端返回的原始数据，但**外层数据并不是 ui 库和引擎需要的**。
> **从 `paperJson` 开始才到 UI / 引擎层**（前提是 UI、引擎提供 Paper、Page 层）；**其余都是业务方的**。

```
后端响应                                        ← 业务方的（库不碰）
  data.paperEntity {
    id, code, name, guideLanguage, profile, content,
    paperType, phase, role, subject, state, isCopy, createId, createTime,
    gradePhase, eachFlag, useYear, createdDeptId,
    crossPage, showPanel, panelNum, guideReadTime, extraConfig, resourceJson,

    paperJson      ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┐
    paperCodeJson  ┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈┤ ← 库的输入从这里开始
  }                                          │
                                             ▼
paperJson = [ { page, pageId, questionList[] } ]    ← 页级仅 3 个字段
paperCodeJson = 同构副本 + 编码字段（见 F-079）
```

**含义**：
- 库的输入 = **`paperJson`（页数组）**，不是 `paperEntity`。
- `paperEntity` 的其余 24 个字段**全部属于业务层**——库**不去读它**。
- 若库需要其中某些配置（如导航面板的 `showPanel`/`panelNum`、跨页 `crossPage`、指导语时长 `guideReadTime`），应由**业务方作为 props/options 传入**，而非库自行解析 `paperEntity`。
- 前提条件：**UI/引擎是否提供 Paper、Page 层**（→ D-090 待决策）。若不提供，则连页数组的编排都是业务方的事。

**业务层字段登记**（供参考，**不在库范围内**）：

| 字段 | 样本值 | 说明 |
|---|---|---|
| `paperType` | `1` | 卷类型（关联 F-020f 的 `testPaper` 开关） |
| `crossPage` | `1` | 跨页作答 |
| `showPanel` / `panelNum` | `1` / `0` | 导航面板显示与列数 |
| `guideReadTime` | `-1` | 指导语阅读时间（-1 = 不限？） |
| `extraConfig` | `"{}"` | 扩展配置——**业务侧已存在的扩展点** |
| `resourceJson` | `["2078019782493286401", …]` | 卷级资源 id 清单 |
| `guideLanguage` | JSON 字符串（富文本结构） | 指导语 |
| `phase` / `role` / `subject` / `gradePhase` / `useYear` / `eachFlag` / `state` | `0` / `4` / `"4"` / `""` / `"2022"` / `0` / `1` | 业务属性 |

### F-074 `optionList` 有两套不兼容结构（印证 F-034）

| 题型 | optionList 元素字段 |
|---|---|
| 1 单选 / 2 多选 / 6 排序 / 17 判断 | `{id, text, html, imgList, isHtml}` ← 富文本**平铺**，且**无 `resourceList`** |
| 3 表格 | `{id, value, colWidth, rules}` ← 富文本裹在 **`value`** 里 |
| 7 量表 | `{id, value, colWidth}` ← 同上 |
| 18 匹配 | `{id, text, html, resourceList, imgList, isHtml}` ← **唯一带 `resourceList`** |

⇒ 印证 F-034：`coverOldData.getValue()` 只在 `table()` / `inventory()` 里被调用——因为只有这两类的选项把富文本裹在 `value` 里。
