# ADR-003 数据与答案契约

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：architecture/data-and-answer
>
> 来源：`docs/archive/legacy-documents/02-重构决策.md`

## 原文条目

前人提出过同样的方案，只是没做。同一个 TODO 区还挂着一个至今未修的 bug（见 D-014）。
### 3.0 库的数据输入边界（D-010b）
> 1. **输入边界**（D-010b）：库只接收宿主选择的一份完整试卷载荷，不区分它来自 `paperJson` 还是 `paperCodeJson`；`paperEntity` 的其余 24 个业务字段库不读。
| **D-014** | **schema 单一真源在 core**；填空**数据模型 + 校验在 core**，富文本**渲染在 ui** | ✅ 已定 | F-031、F-076 | 填空约束字段实测为 `type/style/width/isNull/maxDecimalForNumber/minValue/maxValue`，序列化在题干 HTML 的 `data` 属性里；跨空校验为 `strideList:[{value:"【1】≥【2】", select, errorMessage}]` |
**D-010b / D-011 / D-098 / D-101 / D-105 冻结修订（2026-07-30）**：用户明确授权同步一致性复核结论。原因是 `paperJson` 与 `paperCodeJson` 都是完整试卷结构且选择权属于宿主，webpack4 不能只依赖 exports，公开 Coding.vue 的 change 不能被误写为包内协议，校验计算也不应绑定异步定位。影响范围为卷级输入、两包发布产物、Coding 组件与公共命令。迁移方式：PaperInput 改为单载荷联合类型；两包只发 ESM 并从 `dist` 根打包；Coding.vue 保留公共 props/change；validate 同步并新增独立异步 revealFirstIssue。
| **D-023** | **`show → visiable` = core 内建归一 + 同时推动后端做数据迁移** | ✅ 已定，⚠️ **前提修正** | F-035、**F-075b** | `visiable → visible` 更名在 core 内部做（inbound 单向归一，无反向还原——见 D-095）。**待外部**：存量规模。<br>**F-075b 的发现 + 用户裁决**：实测**出题端至今仍在写 `show` 字段**（新出的卷子里 12 个含 rules 的对象有 10 个带 `show: []`）⇒ `show` 不是老数据专属，数据迁移只解决存量。**用户已裁决：出题端【停写】`show`** ⇒ 三管齐下（core 归一兜底 + 后端迁移存量 + 出题端停写），**归一逻辑因此有真正的下车日期**。「出题端停写 `show`」加进 admin 接入范围 |
| **D-030** | **隐藏 → 自动退出必答集，不拦交卷**。现状两函数矛盾是历史局限：`navPanelUtil` 最初只服务测试卷，而**测试卷在业务中不支持显隐逻辑**，所以矛盾从未暴露 | ✅ 已定 | F-022c | `isAllComplete()` 不看 `isHide` 是**遗留 bug**。此事在 Paper（至少 Page）层做，见 D-020 |
| **D-032** | **静默丢数据不归组件库管**：<br>· 填空答案：core **不主动清理，只提供题型自己的合法答案能力**，由业务决定是否调用<br>· 交互题答案：过程数据上传是**业务侧的问题**，组件库照常做题即可 | ✅ 已定 | F-036b；F-037b | **`getLegalAnswer` 契约定死 = 题型出合法答案能力、Paper/Paper API 出统一收集入口、业务出调用策略**。题型 API 只返回答案或 `undefined`，不返回空对象表达无答案。 |
| **D-034** | **组合题：题号 ≠ 进度单元，本就是两套口径** | ✅ 已定 | F-024b/c | core 分两套建模。"第 5 题"在进度条里对应 N 个统计单元 |
| **D-107** | **答案顶层统一为 `questionId -> QuestionAnswer`** | ✅ 已冻结 | 单题答案体内不再放 `questionId`；未答题不出现在结果中 |
| **D-108** | **普通题答案统一为 `answerKey -> value`，组合题为 `childQuestionId -> answerKey -> value`** | ✅ 已冻结 | `answerKey` 由题型基于现有 schema 自己确定；不新增强制 `answerSlots`；不为了答案契约修改源 schema |
| **D-109** | **答案不自说明，解释权归题型** | ✅ 已冻结 | 不使用 `kind + slots`；答案不携带题干、选项文案、富文本、资源列表、显隐状态、完成状态 |
| **D-110** | **`selectAnswer/inputAnswer` 不作为 core V0 长期答案契约** | ✅ 已冻结 | 它可作为历史结构参考，但不继续扩展为 `assetAnswer/payloadAnswer/...` |
| **D-111** | **隐藏题答案策略只管隐藏瞬间是否清空答案** | ✅ 已冻结 | `HiddenAnswerPolicy = clear | keep`，默认 `clear`；是否收集隐藏题由 `paper.getAnswers/getLegalAnswers({ includeHidden })` 决定 |
| **D-112** | **`paper.setAnswers(answerMap)` 只做全量设置/替换** | ✅ 已冻结 | 用于编辑回显、草稿回填、继续答题；不设计合并答案场景；加载后重新执行规则并应用隐藏策略 |
| **D-095** | ✅ **已定**（2026-07-22；2026-07-24 修正 adapter 边界）：core 内部统一用正确拼写 **`visible`**（不复刻拼写错误 `visiable`）；`show`/`visiable` 是**只读试卷输入**，**仅 inbound 单向归一为 `visible`，无反向还原**（core 不回写 paperJson，D-101）。详见 `03-架构设计-core.md` §5.1 | D-023 已定 core 内建归一 ⇒ 更名在 core 内部做 |
| 1 业务语义 | 69 | D-030~036 关 12 条；D-020 关 3 条 | — | ~54（多为待外部/待登记） |
| 2 数据与契约 | 含上 | D-023 关 1 条 | 后端 API / context 移除 | 待存量数据 |
| ~~**B2**~~ | ~~**`getLegalAnswer()` 语义登记**~~ | ✅ **2026-07-17 完成**（F-036a~d）。**结论与初判相反**：不是"40+ 份语义各不相同"，而是**一个统一契约 + 5 类多态实现**——初版的"净化 vs 过滤"是抽样 2 份得出的误判。<br>**产出**：① 契约已成体系（`getAnswer()`/`getLegalAnswer()` + `ignoreIllegalAnswer` 开关，一路贯穿到 `richHtmlShow`）——**D-032 与现状代码完全吻合**；② `questionFrame` 的 `isHide → continue` **实证了 D-020/D-030**；③ 契约**必须是异步**（`interactive`/`combination` 为 `async`）；④ 覆盖度极不对等：answer 16 / admin·exam 13 / **admin·question 仅 2** / **eachina 0**；⑤ 🔴 **新发现组合题 3 个 bug**（`return` 应为 `continue` ×2；`getLegalAnswer` 收集的 `answerData` 从未使用 ⇒ 清理模式下返回未清理的旧答案） | — |
| **后端** | `show → visiable` **存量数据迁移** | 归一逻辑下车（D-023） | 可与 Phase 0 并行 |
| **出题端（我）** | **停写 `show` 字段** | 归一逻辑下车（D-023） | Phase 0 |
- **2026-07-30**：经用户明确授权修订 D-010b/D-011/D-098/D-101/D-105：PaperInput 改为宿主选择的单份完整原始载荷；两包只发布 ESM 并从 `dist` 根打包；明确 Coding.vue 公共 change、同步 validate 与异步 revealFirstIssue。原因、影响范围和迁移方式见 §4.2。
  - **新增 D-010b「库的数据输入边界」**（§3.0）：**从 `paperJson` 开始才到 UI/引擎层**，`paperEntity` 的其余 24 个业务字段（`crossPage`/`showPanel`/`extraConfig`/`resourceJson`…）**都是业务方的，库不读**；库若需要则由业务方 props 传入。**修正**了前一条变更记录里"卷级配置是摸底漏掉的一层"的定性——它确实漏了，但**它不在库的范围内**。
  - 🔴 **新增 F-075b，修正 D-023 的前提**：**出题端现在仍在写 `show` 字段**（新出的卷子里 12 个含 rules 的对象有 10 个带 `show: []`）⇒ `show` **不是老数据专属**，"数据迁移后兼容分支即可下车"这个推论**不成立**；要真正下车，**出题端必须一并停写 `show`**。
  - ✅ **D-032 得到现状实证**：契约已成体系——`getAnswer()`（mutate prop、不 clone）/ `getLegalAnswer()`（cloneDeep、清理、不污染原对象），由容器的 `ignoreIllegalAnswer` 开关选择，且该开关**一路贯穿到 `richHtmlShow.getAnswer(ignoreIllegalAnswer)`**。
  - **4 条裁决**（用户）：① **组合题 3 个 bug → 修**（怎么修留详细设计）；② **`show` 字段 → 出题端停写**（⇒ D-023 的归一逻辑因此有了真正的下车日期）；③ **`QUESTION_MAP` 缺 19 → 修**（留详细设计）；④ **交互题入口被删是 liyun 的业务**（产品线差异，尊重）；**而 `tips` 富文本提示属于题型内部**（⇒ 归组件库能力范围，留实现时讨论）。
