# 03 Core 单选题测试设计

> 状态：Step 2 测试设计已确认，等待与详细设计、追踪矩阵一并完成复检和冻结。

本文定义 Step 2 Core（单选题）的可执行测试范围、测试来源、用例目录、真实样本策略和持续回归机制。测试代码在 OpenSpec 保真评审通过后按 TDD RED、GREEN、REFACTOR 落地；本文不以测试数量或单一覆盖率代替需求覆盖。

## 1. 测试目标

Step 2 必须证明：

- `PaperInput -> normalize -> Paper/Page/SingleChoiceQuestion` 在零 DOM、Node 环境中稳定运行。
- 单选题答案、校验、规则、可见性、进度、自动编号、结构操作和快照恢复符合已确认契约。
- 局部脏数据可以降级，根契约错误和内部不变量失败保持原子性。
- 不同 Paper 实例无进程级共享状态。
- 公共 API、类型声明和真实 npm tarball 与源码测试结果一致。
- 真实业务样本用于证明兼容范围，但旧缺陷不会被误固化为 Core 目标行为。

## 2. 范围边界

### 2.1 本阶段覆盖

- Paper、Page、Question 输入与规范化。
- 单选题和“其他”选项内稳定作答点。
- AnswerMap 全量读取、合法读取和全量替换。
- QuestionValidationIssue、CoreDiagnostic 和异常边界。
- 单选题涉及的显隐、跳转优先级和选项禁用规则。
- 必答范围、动态进度、`index` 与 `autoIndex`。
- 页面、题目、选项乱序，例题前置和显式按类型删除。
- PaperSnapshot、结构恢复门槛、尽力恢复和内部 Clock。
- 公共导出、声明、包产物和 Node 消费。

### 2.2 不进入 Core 测试

以下能力属于宿主、UI、设备或后续题型专项：

- HTTP、CDN、缓存、localStorage、重试、验证码和服务端提交。
- 页面滚动、错误标红、导航面板、移动端跳转和响应式布局。
- 音视频播放门禁、录音、文件上传、OSS、Electron 解密和监管。
- iframe 交互安全、过程数据压缩上传和设备权限。
- 倒计时、最短作答时长、强制提交和业务统计上报。
- 正确答案核对、评分、判卷和成绩统计。
- 其他 16 种题型的具体答案合法性；其公共扩展契约只保留测试模板。

## 3. 测试来源与元数据

每个用例必须标记一种主来源，可以附加多个证据：

| 来源 | 标识 | 含义 |
|---|---|---|
| 设计推导 | `design` | 从当前总体架构、详细设计或公共契约直接推导 |
| 业务特征 | `legacy` | 从 `sources/`、真实数据或新旧行为分析提取 |
| 缺陷回归 | `regression` | 对开发、测试、接入或发布后发现的失败场景建立防回归用例 |

业务特征用例还必须标记：

| 结论 | 含义 |
|---|---|
| `keep` | 旧语义符合新设计，作为兼容目标 |
| `correct` | 旧实现存在缺陷，测试断言已确认的新语义 |
| `discard` | 明确不进入 Core 的业务或实现行为 |
| `pending` | 尚未确认，不得进入冻结测试和实现门禁 |

可执行测试或其相邻元数据至少记录：测试编号、来源、设计/需求引用、fixture、旧行为结论；回归用例另记录发现渠道、最小复现、首次失败版本和修复版本。

## 4. 测试层次

| 层次 | 主要对象 | 允许依赖 | 目标 |
|---|---|---|---|
| L1 纯逻辑单元 | normalizer、ID、随机排列、Clock 辅助 | 纯 TypeScript | 边界值、等价类、属性和异常 |
| L2 Question 领域 | SingleChoiceQuestion、题型 Definition | Schema 与公共值对象 | 作答生命周期和题型校验 |
| L3 Paper 集成 | Paper、Page、RuleEngine、Snapshot | Core 内部模块 | 跨题顺序、原子性和派生状态 |
| L4 公共契约 | 包根导出和公开子路径 | 实际构建产物 | API、类型、引用隔离和 SemVer 行为基线 |
| L5 样本回放 | 脱敏真实卷、答案和故障 fixture | 公共 API | 兼容、纠正和规模验证 |
| L6 包消费 | `npm pack` 后的临时 Node 消费者 | 真实 tarball | 无源码穿透、无 DOM、声明可用 |

Vitest 执行 L1-L5。L6 使用从空目录构建并生成的真实 tarball，在隔离临时消费者中安装、导入和运行最小作答流程。测试默认使用假 Clock 和确定性随机源，不依赖真实时间、执行顺序或 `Math.random()`。

## 5. Fixture 策略

测试 fixture 分四类维护：

```text
test/fixtures/
  design/       # 为单条设计契约构造的最小数据
  legacy/       # 从 source 和真实样本脱敏、裁剪的数据
  regressions/  # 开发、接入和发布后失败场景的最小复现
  generated/    # 属性测试按固定 seed 生成，不提交随机结果
```

- 原始业务数组只在 fixture 准备层包装成 `{ pageList }`，Core 测试不要求 Core 识别 `paperJson`。
- 真实样本必须删除用户身份、地址、令牌、资源密钥和无关大字段；脱敏后保留能触发行为的结构和来源说明。
- 完整样本用于回放入口，单元测试使用最小裁剪样本，避免一个巨大 fixture 同时承担多条语义断言。
- fixture 不作为期望结果本身；期望必须由已确认契约明确表达。
- 样本更新必须说明结构变化和受影响测试，不允许无解释覆盖 golden 文件。

## 6. 规范化与对象模型用例

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T001 | 非对象输入、`pageList` 缺失或非数组时抛异常；不返回半成品 Paper | design |
| P0S2-T002 | 非对象 page/question 被局部跳过，非法 `questionList` 降级为空并产生稳定诊断 | design |
| P0S2-T003 | 数字和数字字符串题型归一为枚举；未知题型保留 raw 但不创建可作答题 | design + legacy/keep |
| P0S2-T004 | 缺失 ID 按原始路径确定性生成；不同实例、进程和随机操作前结果一致 | design |
| P0S2-T005 | 重复 ID 首项保留、后项按路径生成；保留前缀冲突不覆盖 questionMap | design |
| P0S2-T006 | 未知字段完整进入只读 raw，不影响 Core 行为；任何归一化均不修改输入 | design |
| P0S2-T007 | `optionList` 缺失、非法、空数组及非法 option 节点按约定降级并产生诊断 | design + legacy |
| P0S2-T008 | `required` 缺失、true、false、非法值的默认和诊断完全符合兼容表 | design + legacy/keep |
| P0S2-T009 | Paper 创建、销毁和重复创建不残留订阅；两个 Paper 的规则、Clock、答案和诊断隔离 | design |

## 7. 作答生命周期与校验用例

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T010 | `setAnswer`、`getAnswer`、`clearAnswer` 和 `setAnswer(undefined)` 引用隔离且不修改参数 | design |
| P0S2-T011 | 未选、普通有效选项、未知选项和多选值分别得到正确过程态 | design |
| P0S2-T012 | 选择“其他”选项后，内部空未答、非法、合法时的 answered/complete 状态正确 | design + legacy/keep |
| P0S2-T013 | 未知 answer key、未知 option ID 和非法值不进入状态，并返回当前调用诊断 | design |
| P0S2-T014 | 未选、普通选项、“其他”空缺失/格式非法/合法分别覆盖 answered、complete、validate、legal answer 状态矩阵；格式非法但已填写时 complete=true、validate=false | design + legacy/keep |
| P0S2-T015 | `validate()` 一次返回全部 issue，顺序和 paths 稳定，结果与内部引用隔离 | design |
| P0S2-T016 | 必选、内部必填和内部格式错误使用对应联合成员及默认/自定义 message | design |
| P0S2-T017 | 一条跨作答点规则可以返回多个 paths；Paper 只补 pageId，不改写题型路径 | design |
| P0S2-T018 | legal answer 只排除自身非法作答点及失败跨点规则涉及的作答点，保留无关合法作答；无合法作答点时返回 undefined | design + legacy/keep |
| P0S2-T019 | Question 不因自身 required/visible 改变题型合法性；参与范围由 Paper 决定 | design |

## 8. Paper 答案、规则与派生状态用例

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T020 | `getAnswers/getLegalAnswers` 过滤 undefined，默认排除隐藏题，`includeHidden` 行为正确 | design |
| P0S2-T021 | `setAnswers` 全量替换：先清空后设置，未出现题目为空，调用过程不暴露中间状态 | design |
| P0S2-T022 | 批量设置完成后只统一执行一次规则闭包和派生重算，输入顺序不改变结果 | design |
| P0S2-T023 | 每次答案聚合返回新 AnswerMap，题目和 Paper 层均无调用方引用泄漏 | design |
| P0S2-T024 | 归一化后的两类历史规则入口产生相同规范语义，不依赖旧事件总线顺序 | design + legacy/keep |
| P0S2-T025 | 目标/跳转、显示、隐藏和初始状态冲突时使用固定优先级 | legacy/keep |
| P0S2-T026 | 多级规则级联原子完成；未知引用局部跳过；循环不无限执行并产生诊断 | design |
| P0S2-T027 | 选项变为禁用时清理非法选中态，再继续规则和派生状态计算 | legacy/keep |
| P0S2-T028 | `HiddenAnswerPolicy.clear/keep` 只处理可见到隐藏的边沿，状态不变时无重复副作用 | design |
| P0S2-T029 | setAnswers 和 restoreSnapshot 后重新计算规则，结果与逐题正常作答的稳定终态一致 | design |
| P0S2-T030 | 必答题始终进入统计；非必答未答不进入、开始后进入、清空后退出 | design + legacy/keep |
| P0S2-T031 | 隐藏、例题、说明和不可作答节点退出必答、校验、进度和自动编号范围 | design + legacy/keep |
| P0S2-T032 | Page/Paper 进度口径一致；零分母为 0；始终满足完成数和 ratio 不变量 | design |
| P0S2-T033 | `index` 原样保留且允许空/重复；`autoIndex` 跨页连续并在显隐或结构变化后重算 | design |

## 9. 结构操作与快照用例

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T034 | 页面、题目和选项乱序在固定随机源下确定，节点不丢失、不重复 | design + legacy/keep |
| P0S2-T035 | 0/1 个节点乱序幂等；乱序不改变 ID、答案和 raw | design |
| P0S2-T036 | 例题稳定移动到页面首部，例题间和普通题间相对顺序不变 | design + legacy/keep |
| P0S2-T037 | `shuffleOptions` 默认处理适用题，通过 excludeQuestionIds 保持指定题选项顺序 | design |
| P0S2-T038 | 乱序不会自动删除说明题；只有显式 remove API 删除，语法糖与通用 API 结果一致 | design + legacy/correct |
| P0S2-T039 | 每个结构命令在副本上原子执行，失败时 Paper、参数和宿主输入均保持原状 | design |
| P0S2-T040 | 快照使用一棵树同时表达结构、答案和运行时状态，结果完整且引用隔离 | design |
| P0S2-T041 | 同一 Paper 创建快照再恢复，结构、可匹配答案和派生终态一致 | design |
| P0S2-T042 | 全部 page/question ID 一一对应时恢复结构顺序；选项差异不阻断结构恢复 | design |
| P0S2-T043 | page 或 question 集合不一致时 structureRestored=false 且当前结构完全不变 | design |
| P0S2-T044 | 选项顺序、答案和其他题内状态按 ID 尽力恢复，单项失败不影响其他匹配项 | design |
| P0S2-T045 | 恢复顺序固定，规则、可见性、进度和 autoIndex 不使用快照中的陈旧派生值 | design |
| P0S2-T046 | 快照不保存或执行删除策略；调用方未主动删除时恢复不得擅自删除节点 | design |
| P0S2-T047 | 外部绝对时间基准驱动 timestamp；恢复旧快照和运行环境时钟波动不使 Clock 回退 | design |
| P0S2-T048 | 不同 Paper 的快照交叉恢复只应用可匹配非结构状态，不污染身份和内部时钟 | design |

## 10. 诊断、异常与架构用例

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T049 | ValidationIssue、CoreDiagnostic 和异常三类通道互不混用 | design |
| P0S2-T050 | 所有 diagnostic 均有稳定 code、非空 paths 和可选定位字段；无未约定通用字段 | design |
| P0S2-T051 | normalization、setAnswers、restoreSnapshot 只暴露各自诊断，不累计、不发全局事件 | design |
| P0S2-T052 | 根契约错误、调用误用和内部不变量失败抛异常且命令原子 | design |
| P0S2-T053 | 局部脏题、未知规则引用和局部快照不匹配只诊断，不使整个 Paper 崩溃 | design |
| P0S2-T054 | Core 源码和发布包在无 window/document/Vue 环境运行，依赖方向扫描不出现 UI/RichText/DOM | design |
| P0S2-T055 | 公共导出、声明、参数和返回类型从包根可用；内部 RuleEngine 编译结构不被意外导出 | design |
| P0S2-T056 | 实际 tarball 在空 Node 消费者中安装并完成 normalize、作答、校验、快照最小流程 | design |

## 11. 通用能力与后续题型测试模板

### 11.1 QuestionDefinition 一致性套件

Step 2 为 SingleChoiceDefinition 建立参数化契约套件，后续每个题型 Definition 必须复用，并追加题型专属用例：

- normalize/create 不修改输入，raw 与规范字段分权正确。
- 答案 set/get/clear、引用隔离和未知数据诊断。
- answered/complete/validate/legal answer 的独立状态矩阵及合法答案投影规则。
- Paper 聚合、隐藏过滤、全量替换和快照恢复。
- 多 Paper 实例隔离、稳定 paths 和确定性结果。

后续填空题增加原子空约束和跨空规则；选择类增加数量、互斥和“其他”空；表格/量表增加行列聚合；容器题增加递归答案聚合；交互题只在 Core 保存不透明答案，异步采集与上传在宿主边界测试。当前不得为这些题型发布 Stub 或无行为占位测试。

### 11.2 题树遍历测试预留

源码复核已证明资源、规则、进度、答案和快照对题树存在重复遍历。公共遍历工具的 API、访问顺序、路径对象和提前终止语义需要单独完成详细设计；确定后至少覆盖任意深度、稳定顺序、路径、空容器、未知节点、不修改输入，以及 Core 内外使用同一遍历结果。

该项是已登记的公共能力测试域，但在 API 未确认前不编写会反向冻结接口的可执行测试，也不作为 Step 2 单选题实现的虚假完成项。

## 12. 属性、变异与故障注入

- 对 ID 生成、乱序、进度、AnswerMap 和快照恢复使用固定 seed 的生成式测试。
- 属性至少包含身份唯一、集合守恒、进度边界、引用隔离、相同输入确定、快照往返和命令原子。
- 对规则优先级、必答范围、`getLegalAnswer` 投影边界、结构恢复门槛和诊断分流执行变异测试。
- 对根输入错误、运行时命令中途失败、Clock 回退和规则循环执行故障注入，证明测试能阻断错误实现。
- 变异存活项必须归因：补测试、证明等价或登记不适用，不以整体覆盖率数字掩盖核心分支缺口。

## 13. 真实业务行为处理清单

| 旧行为 | 新测试结论 | 处理 |
|---|---|---|
| 规则冲突优先级和隐藏后答案策略 | 保留语义，替换事件机制 | keep |
| 必答、非必答、隐藏、例题的进度范围 | 保留可观察语义，统一由 Paper 派生 | keep |
| 非法填空按空过滤后返回部分 legal answer | 保留合法投影语义；跨空规则失败时过滤该规则涉及的全部空 | keep |
| 查找失败返回 `Array.push()` 的数字结果 | Core 查找和设置使用明确结果，不保留该返回值 | correct |
| 组合题 legal answer 构造后返回旧对象 | 后续组合题按统一合法答案契约实现 | correct |
| 题目乱序时自动删除段落说明 | 删除必须由业务显式调用 | correct |
| 旧四层 Map 恢复时静默丢失不匹配节点 | 整树结构严格门槛，其他状态按 ID 诊断式恢复 | correct |
| 不同工具只遍历一层或各自递归 | 后续统一到公共遍历能力 | correct |
| CDN、缓存、提交、音频、上传和设备逻辑 | 保留在宿主或 UI 测试 | discard |

## 14. 持续回归用例机制

初始版本发布不是测试设计终点。开发、联调、真实宿主试点、线上使用、数据回放和后续题型扩展中发现的每个失败场景，按以下流程处理：

1. **捕获证据**：保存脱敏输入、调用序列、预期、实际、包版本和运行环境。
2. **归因分类**：区分 Core 缺陷、宿主误用、UI/RichText/设备问题、旧实现差异、未支持需求或错误数据。
3. **确认契约**：已有契约直接进入回归；新语义先更新详细设计和追踪矩阵并确认，不能由失败样本自行定义 API。
4. **最小化复现**：从完整业务数据裁剪为只保留触发条件的 fixture，同时保留原始事件引用或脱敏样本哈希。
5. **分配稳定编号**：回归既有 Step 2 契约时使用下一个未占用的 `P0S2-Txxx`；后续题型或新能力使用其所属阶段编号。来源标记为 `regression`，记录首次失败版本和修复版本。
6. **先验证 RED**：修复前确认测试因目标缺陷失败，而不是因环境、配置或语法错误失败。
7. **修复并全量回归**：相关测试、Core 全量测试、变异测试和包消费门禁全部通过后才可关闭。
8. **永久纳入门禁**：后续版本默认执行全部历史回归；不得为发布方便删除、跳过或放宽断言。

持续积累不等于无限复制：相同根因的场景应参数化或合并 fixture，但必须保留各失败事件到测试编号的映射。测试仅在经过确认的契约变更中更新预期；被替代用例保留变更依据和替代测试，不能静默删除。

Core 仓库的缺陷修复 PR 必须关联回归测试编号，并说明失败如何被复现、哪项断言证明修复。属于宿主或其他包的问题进入对应仓库的回归库，只在 Core 侧保留必要的边界契约测试。

## 15. 进入与退出门禁

进入实现前：

- 详细设计、本文和追踪矩阵均已确认。
- 所有 Step 2 需求都有测试编号；待定或后置项未伪装为当前测试。
- 首批可执行测试已进入 TDD RED，并确认失败原因是能力尚未实现。

Step 2 完成时：

- 追踪矩阵中全部适用测试均通过，需求到测试追踪率为 100%。
- 核心规则、恢复和合法答案逻辑的变异结果已处理。
- 脱敏真实单选样本回放通过，全部新旧差异已有 keep/correct/discard 结论。
- `npm pack`、公共 API 和隔离 Node 消费验证通过。
- 无跳过、仅本机通过、无归因失败或未登记的已知回归。
