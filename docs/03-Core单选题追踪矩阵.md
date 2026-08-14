# 03 Core 单选题追踪矩阵

> 状态：Step 2 追踪矩阵已建立，等待三份文档联合复检和冻结确认。

本文证明 Step 2 Core（单选题）的架构约束、详细设计、可观察需求和测试设计之间双向闭合。OpenSpec change 尚未创建；后续 Scenario、Task 和可执行测试必须继续使用本矩阵中的稳定编号。

## 1. 编号规则

```text
P0S2-Axxx   架构约束
P0S2-Dxxx   详细设计项
P0S2-Rxxx   可观察需求
P0S2-Txxx   测试用例
P0S2-SCxxx  OpenSpec Scenario，propose 时建立
P0S2-TASKxxx OpenSpec Task，propose 时建立
```

测试编号只增不改。持续回归既有 Step 2 契约时使用下一个未占用的 `P0S2-Txxx`，并在本文追加需求或关联既有需求；后续题型或新能力使用其所属阶段编号。不得复用已删除或被替代用例的编号。

## 2. 架构约束索引

| ID | 架构约束 | 当前来源 |
|---|---|---|
| P0S2-A001 | Core 是零 DOM、框架无关、可在 Node 独立运行的领域引擎 | `01-总体架构设计.md` §3-4 |
| P0S2-A002 | Core 接收已解析的单份 PaperInput，并内建固定入站归一化 | `01-总体架构设计.md` §5 |
| P0S2-A003 | Paper/Page/Question 和运行时模块按 Paper 实例持有，不使用进程级共享状态 | `01-总体架构设计.md` §6；Core 详细设计 §5 |
| P0S2-A004 | 题型解释自身答案与合法性，Paper 只聚合和决定参与范围 | `01-总体架构设计.md` §8；Core 详细设计 §6-8 |
| P0S2-A005 | 跨题规则由 Paper 级 RuleEngine 集中执行，不由 UI 或题目事件总线决策 | `01-总体架构设计.md` §6 |
| P0S2-A006 | 乱序、进度、编号和结构变换是 Core 通用运行时能力，业务策略由调用方主动选择 | `01-总体架构设计.md` §6；Core 详细设计 §9-11 |
| P0S2-A007 | 续答恢复使用 Paper 运行时快照，输入、运行时状态和宿主存储职责分离 | `01-总体架构设计.md` §8；Core 详细设计 §12 |
| P0S2-A008 | 用户答案错误、可恢复数据问题和异常调用使用不同失败通道 | Core 详细设计 §8、§13 |
| P0S2-A009 | Core 通过独立 npm 包发布，公共入口、声明和真实 tarball 是消费者契约 | `01-总体架构设计.md` §4、§11 |
| P0S2-A010 | 测试来自设计、业务特征和缺陷回归；Step 2 起先 RED，持续积累发布后失败用例 | `00-说明.md`“测试来源与 TDD”；Core 详细设计 §14 |

## 3. 详细设计项索引

| ID | 设计项 | 正文章节 |
|---|---|---|
| P0S2-D001 | PaperInput、QuestionInput 和未知字段边界 | `03-Core单选题详细设计.md` §2 |
| P0S2-D002 | QuestionType 和确定性 ID | §3 |
| P0S2-D003 | 根严格、节点降级的入站归一化 | §4 |
| P0S2-D004 | Paper/Page/Question 职责和实例生命周期 | §5 |
| P0S2-D005 | 单选题答案模型 | §6 |
| P0S2-D006 | Question/Paper 答案 API | §7 |
| P0S2-D007 | 完成状态和结构化校验 | §8 |
| P0S2-D008 | 可见性、必答、进度和双序号 | §9 |
| P0S2-D009 | 规则归一化和 RuleEngine | §10 |
| P0S2-D010 | 主动结构操作和乱序 | §11 |
| P0S2-D011 | 整树快照、恢复和 Clock | §12 |
| P0S2-D012 | ValidationIssue、Diagnostic 和异常 | §13 |
| P0S2-D013 | 测试分层、追踪和持续回归治理 | §14；`03-Core单选题测试设计.md` |

## 4. 需求到测试矩阵

| 需求 ID | 可观察需求 | 架构 | 设计 | 测试 | 主来源 | 状态 |
|---|---|---|---|---|---|---|
| P0S2-R001 | 根 PaperInput 非法时拒绝创建并保持原子 | A002、A008 | D001、D003、D012 | T001、T052 | design | 已确认 |
| P0S2-R002 | page/question/option 局部脏数据降级且产生诊断 | A002、A008 | D001、D003、D012 | T002、T003、T007、T008、T053 | design + legacy | 已确认 |
| P0S2-R003 | 缺失、重复和前缀冲突 ID 确定性处理且整卷唯一 | A002 | D002、D003 | T004、T005 | design | 已确认 |
| P0S2-R004 | 未知字段透传 raw，所有入站处理不修改宿主输入 | A002 | D001、D003 | T006 | design | 已确认 |
| P0S2-R005 | Paper 生命周期和全部运行时模块实例隔离 | A003 | D004 | T009 | design | 已确认 |
| P0S2-R006 | 单选题普通选项和“其他”作答点具有统一、隔离的答案生命周期 | A004 | D005、D006 | T010、T011、T012、T013 | design + legacy/keep | 已确认 |
| P0S2-R007 | complete、validate 和 legal answer 独立计算；legal answer 保留可独立成立的合法作答投影 | A004、A008 | D005-D007 | T014、T015、T016、T017、T018、T019 | design + legacy/keep | 已确认 |
| P0S2-R008 | Paper 按可见范围聚合答案并原子执行全量替换 | A004、A005 | D006、D009 | T020、T021、T022、T023 | design | 已确认 |
| P0S2-R009 | 两类历史规则字段归一为同一语义，Adapter 不创建运行时图 | A002、A005 | D003、D009 | T024 | design + legacy/keep | 已确认 |
| P0S2-R010 | RuleEngine 按固定优先级原子执行级联、禁用和隐藏答案策略 | A003、A005、A008 | D008、D009、D012 | T025、T026、T027、T028、T029 | design + legacy/keep | 已确认 |
| P0S2-R011 | 必答、非必答、隐藏和特殊节点使用统一派生进度口径 | A004、A006 | D008 | T030、T031、T032 | design + legacy/keep | 已确认 |
| P0S2-R012 | `index` 与 `autoIndex` 独立，结构变化只重算自动编号 | A006 | D008 | T033 | design | 已确认 |
| P0S2-R013 | 主动结构操作确定、守恒、原子，不隐式删除业务节点 | A006 | D010、D012 | T034、T035、T036、T037、T038、T039 | design + legacy/correct | 已确认 |
| P0S2-R014 | 快照以整树表达；结构严格校验，题内状态按 ID 尽力恢复 | A003、A007、A008 | D011、D012 | T040、T041、T042、T043、T044、T045、T046 | design + legacy/correct | 已确认 |
| P0S2-R015 | Paper 使用单一内部 Clock，外部绝对时间可作为基准且不得回退 | A003、A007 | D011 | T047、T048 | design | 已确认 |
| P0S2-R016 | ValidationIssue、CoreDiagnostic 和异常的结构、出口及原子性清晰分离 | A008 | D007、D012 | T049、T050、T051、T052、T053 | design | 已确认 |
| P0S2-R017 | Core 无 DOM/UI 依赖，公共 API 和真实 tarball 可由隔离 Node 消费 | A001、A009 | D004、D013 | T054、T055、T056 | design | 已确认 |
| P0S2-R018 | 测试用例可以在初始发布后按失败证据持续、可追踪地增加 | A010 | D013 | 流程门禁；新增回归使用后续 T 编号 | regression governance | 已确认 |

## 5. 测试反向覆盖

| 测试范围 | 关联需求 |
|---|---|
| P0S2-T001-T009 | R001-R005 |
| P0S2-T010-T019 | R006-R007 |
| P0S2-T020-T029 | R008-R010 |
| P0S2-T030-T033 | R011-R012 |
| P0S2-T034-T039 | R013 |
| P0S2-T040-T048 | R014-R015 |
| P0S2-T049-T053 | R001、R002、R010、R013、R014、R016 |
| P0S2-T054-T056 | R017 |

当前没有无需求来源的测试编号，也没有无测试落点的适用行为需求。R018 是测试治理过程要求，通过 PR 模板、追踪矩阵检查和发布门禁实现；每个实际失败场景仍必须新增可执行 T 编号，不能只登记事件。

## 6. 业务证据与处理结论

| 证据 | 提取事实 | 结论 | 需求/测试 |
|---|---|---|---|
| `sources/questionnaire-answer-v3.0/src/views/examination/answerQuestion/questionFrame.vue` | 页级收集过滤说明、试题组和隐藏题 | 保留参与范围，废弃 DOM/ref 编排 | R008；T020-T023 |
| `sources/questionnaire-answer-v3.0/src/views/examination/modules/navPanelUtil.js` | 必答、非必答、隐藏和组合题完成口径 | 保留语义，改为 Paper 派生 | R011；T030-T032 |
| `sources/questionnaire-answer-v3.0/src/views/question/modules/richHtml/richHtmlShow.vue` | 作答点类型、为空、范围和小数约束 | 后续填空题复用证据；Step 2 只覆盖“其他”作答点接缝 | R006-R007；T012、T016-T018 |
| `sources/questionnaire-answer-v3.0/src/views/examination/answerQuestion/completionQuestion.vue` | 非法空被过滤后仍返回部分答案；失败跨空规则涉及的空整体过滤 | 提炼为通用合法答案投影语义 | R007；T018 |
| `sources/questionnaire-answer-v3.0/src/libs/js/paperShuffleUtil.js` | 乱序、例题前置、删除说明和四层结构恢复 | 保留乱序/前置；纠正隐式删除和静默恢复 | R013-R014；T034-T046 |
| `sources/questionnaire-answer-v3.0/src/libs/js/questionUtil.js` | 不同工具自行展开题树且深度不一致 | 登记公共遍历测试域，API 另行确认 | 测试设计 §11.2 |
| `docs/data/测试卷全题型带code.json` 及答案样本 | 覆盖 17 个独立题型和多种答案形态 | 脱敏裁剪；Step 2 只激活单选相关 fixture | R002、R006-R010 |

## 7. 后置与不适用项

| 项目 | 当前处理 |
|---|---|
| 公共题树遍历 API | 已登记测试域；签名、访问顺序和控制协议未确认，不创建虚假 RED |
| 其他题型答案合法性 | Step 7 对应题型批次复用 QuestionDefinition 契约套件并新增测试 |
| iframe、上传、设备和富文本 DOM | 分别归入交互题、UI、RichText 或宿主专项测试 |
| Vue 2.6/2.7/3 组件行为 | 不属于纯 Core；在 UI 和三包垂直验证阶段执行 |
| OpenSpec Scenario/Task | 三份 Step 2 文档冻结后建立并追加列，不提前伪造映射 |

## 8. 持续维护规则

- 新失败首先关联既有 R；确有新 Core 语义时，先新增或修改设计和 R 并确认。
- 每个回归测试在本矩阵追加 T 编号、来源事件和关联需求，测试文件名不代替稳定编号。
- 同根因场景可以参数化，但失败事件到测试编号的映射不能丢失。
- 契约变更导致测试替代时保留原编号和替代理由，新测试使用新编号。
- 每次发布检查矩阵中的适用测试均存在且执行；缺失、跳过或无归因失败阻断发布。
