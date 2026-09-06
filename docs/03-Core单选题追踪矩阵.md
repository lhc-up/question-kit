# 03 Core 单选题追踪矩阵

> 状态：设计已冻结，Step 2 本地实现于 2026-09-06 完成 63/63 tasks；后续 OpenSpec 归档、宿主接入和新增回归必须保持本矩阵的稳定编号与覆盖关系。

本文证明 Step 2 Core（单选题）的架构约束、详细设计、可观察需求和测试设计之间双向闭合。OpenSpec change `implement-core-single-choice-runtime` 已创建并进入最终实现验收；Scenario、Task 和可执行测试继续使用本矩阵中的稳定编号。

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
| P0S2-A011 | Schema 是题树结构的唯一真相源；无状态且可独立复用的行为使用包级纯工具，所有模块共享唯一 Schema-aware Visitor | `01-总体架构设计.md` §6.1；Core 详细设计 §11 |
| P0S2-A012 | RuleEngine 只计算规则事实和结果，PaperRuntime 负责实例级队列、级联、收敛和原子提交，Question 保持题内状态所有权 | `01-总体架构设计.md` §6.2；Core 详细设计 §10 |
| P0S2-A013 | Core 只通过 `createPaper()` 原子创建完整运行时，不暴露构造加初始化的两段生命周期 | `01-总体架构设计.md` §5；Core 详细设计 §5 |
| P0S2-A014 | Core 通过独立包级纯工具解析 HTML 中的领域语义；Compatibility Adapter 只做兼容，QuestionDefinition 决定调用位置，UI/RichText 只渲染和绑定 | `01-总体架构设计.md` §9；Core 详细设计 §4.3 |
| P0S2-A015 | UI/宿主通过 Paper 实例级、按类型的结果事件观察原子提交后的稳定状态，不订阅 RuleEngine 过程或使用全局事件总线 | `01-总体架构设计.md` §6.3；Core 详细设计 §5.3 |
| P0S2-A016 | 六类原子填空和跨空规则由 Core 独立纯模块解释；出题与运行时共用同一编译真相，运行时不动态执行字符串 | `01-总体架构设计.md` §9.1；Core 详细设计 §4.3 |
| P0S2-A017 | 历史 HTML 由 Core 私有、有界、平台无关的 parse5 解析，第三方 AST 不泄漏且解析不等同于渲染或安全清洗 | `01-总体架构设计.md` §9；Core 详细设计 §4.3 |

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
| P0S2-D014 | 17 种长期题型枚举及四类 ID 命名空间 | §3 |
| P0S2-D015 | `createPaper()`、CreatePaperOptions 和销毁边界 | §5 |
| P0S2-D016 | 答案命令逐层诊断和可恢复输入处理 | §7、§13 |
| P0S2-D017 | Paper 校验和临时运行时复用 | §8.3 |
| P0S2-D018 | `target/visible/relate`、optionLogic 和规则事务 | §10 |
| P0S2-D019 | 包级 Schema Visitor 与按类型删除工具 | §11.2 |
| P0S2-D020 | 单一 Paper shuffle、规则查询/删除和例题前置 | §11.1、§11.3 |
| P0S2-D021 | 平台无关 `parseStemModel()`、题型集成和外部复用 | §4.3 |
| P0S2-D022 | Paper 四类结果事件、通配订阅和事务通知生命周期 | §5.3 |
| P0S2-D023 | BlankDefinition 判别联合、兼容映射、跨空编译/求值及双门禁 | §4.3 |
| P0S2-D024 | parse5 富文本片段解析、资源边界与第三方 AST 隔离 | §4.3 |

## 4. 需求到测试矩阵

| 需求 ID | 可观察需求 | 架构 | 设计 | 测试 | 主来源 | 状态 |
|---|---|---|---|---|---|---|
| P0S2-R001 | 根 PaperInput 非法时拒绝创建并保持原子 | A002、A008 | D001、D003、D012 | T001、T052 | design | 已确认 |
| P0S2-R002 | page/question/option 局部脏数据降级且产生诊断 | A002、A008 | D001、D003、D012 | T002、T007、T008、T053 | design + legacy | 已确认 |
| P0S2-R003 | Page、Question、Option、Blank ID 在各自整卷命名空间内唯一，缺失、重复和前缀冲突确定性处理 | A002 | D002、D003、D014 | T004、T005、T058 | design | 已确认 |
| P0S2-R004 | 未知字段透传 raw，所有入站处理不修改宿主输入 | A002 | D001、D003 | T006 | design | 已确认 |
| P0S2-R005 | Paper 原子创建、销毁和全部运行时模块实例隔离 | A003、A013 | D004、D015 | T009、T059 | design | 已确认 |
| P0S2-R006 | 单选题普通选项和“其他”作答点具有统一、隔离的答案生命周期 | A004 | D005、D006 | T010、T011、T012、T013 | design + legacy/keep | 已确认 |
| P0S2-R007 | complete、Question/Paper validate 和 legal answer 独立计算；legal answer 保留可独立成立的合法作答投影 | A004、A008 | D005-D007、D017 | T014、T015、T016、T017、T018、T019、T061 | design + legacy/keep | 已确认 |
| P0S2-R008 | Paper 按可见范围聚合答案并原子执行全量替换 | A004、A005 | D006、D009 | T020、T021、T022、T023 | design | 已确认 |
| P0S2-R009 | Adapter 将 `show/visiable` 单向清洗为 `visible` 并保留 `target/visible/relate` 业务语义，不创建运行时图 | A002、A005 | D003、D009、D018 | T062 | design + legacy/keep | 已确认 |
| P0S2-R010 | RuleEngine 按固定优先级原子执行完整规则的激活、取消、级联、禁用和隐藏答案策略 | A003、A005、A008、A012 | D008、D009、D012、D018 | T025-T029、T063-T065 | design + legacy/keep | 已确认 |
| P0S2-R011 | 必答、非必答、隐藏和特殊节点使用统一派生进度口径 | A004、A006 | D008 | T030、T031、T032 | design + legacy/keep | 已确认 |
| P0S2-R012 | `index` 与 `autoIndex` 独立，结构变化只重算自动编号 | A006 | D008 | T033 | design | 已确认 |
| P0S2-R013 | 运行时乱序和 Schema 结构工具确定、守恒、不可变，不隐式删除业务节点 | A006、A011 | D010、D012、D019、D020 | T034-T036、T039、T066-T068 | design + legacy/correct | 已确认 |
| P0S2-R014 | 快照以整树表达；结构严格校验，题内状态按 ID 尽力恢复 | A003、A007、A008 | D011、D012 | T040、T041、T042、T043、T044、T045、T046 | design + legacy/correct | 已确认 |
| P0S2-R015 | Paper 使用单一内部 Clock，外部绝对时间可作为基准且不得回退 | A003、A007 | D011 | T047、T048 | design | 已确认 |
| P0S2-R016 | ValidationIssue、CoreDiagnostic 和异常的结构、出口及原子性清晰分离；错误答案只诊断且允许部分恢复 | A008 | D007、D012、D016 | T049-T053、T060、T061 | design | 已确认 |
| P0S2-R017 | Core 无 DOM/UI 依赖，公共 API 和真实 tarball 可由隔离 Node 消费 | A001、A009 | D004、D013 | T054、T055、T056 | design | 已确认 |
| P0S2-R018 | 测试用例可以在初始发布后按失败证据持续、可追踪地增加 | A010 | D013 | 流程门禁；新增回归使用后续 T 编号 | regression governance | 已确认 |
| P0S2-R019 | 完整 17 类题型枚举稳定；Step 2 只实现单选，已知未实现类型无 Stub，未知类型递归过滤且保留空页 | A002 | D003、D014 | T057 | design + legacy/keep | 已确认 |
| P0S2-R020 | 规则是 Paper 固有能力且无启用开关；创建选项只含隐藏答案策略和可选初始时间 | A003、A013 | D015 | T059 | design | 已确认 |
| P0S2-R021 | Question 到 Paper 的答案写命令逐层返回当前调用诊断，不记录累计池或阻断继续作答 | A004、A008 | D006、D016 | T060 | design | 已确认 |
| P0S2-R022 | Paper 直接校验当前有效参与范围，不提供独立答案校验函数；无运行时时复用临时 Paper | A001、A004 | D007、D017 | T061 | design | 已确认 |
| P0S2-R023 | 规则持久化位置不变，otherOption 纳入跨题规则；`ruleList/isMutualRule` 只保留 raw，行为与测试留到多选题阶段 | A002、A005 | D003、D018 | T006、T062 | design + legacy/keep | 已确认 |
| P0S2-R024 | `optionLogic` 只聚合同一多选来源内同目标同显隐类型，跨来源同类规则天然 OR，冲突使用固定全局优先级 | A005、A012 | D018 | T064 | design + legacy/keep | 已确认 |
| P0S2-R025 | RuleEngine 与 Question 状态解耦，由 PaperRuntime 通过事实队列完成收敛和原子提交 | A003、A012 | D018 | T063、T065 | design | 已确认 |
| P0S2-R026 | 题树只有 `visitQuestions` 一份遍历真相；`removeQuestionsByType` 是同 Visitor 的包级不可变薄封装 | A011 | D019 | T067、T068 | design + legacy/correct | 已确认 |
| P0S2-R027 | Paper 只提供统一 shuffle，三个范围开关必填；规则查询/删除由宿主显式选择，例题按 isExample 稳定前置 | A006 | D020 | T034-T036、T066 | design + legacy/keep | 已确认 |
| P0S2-R028 | Core 从 HTML 字符串完整提取约定的 StemModel/BlankDefinition 语义，无填空正常得到空模型，损坏节点产生诊断且不修改输入 | A001、A014 | D003、D021 | T069-T071 | design + legacy | 已确认 |
| P0S2-R029 | Compatibility Adapter 不解析 HTML；QuestionDefinition 决定题型语义位置并调用解析器，Paper 和 Question 运行时不形成第二套解析 | A002、A011、A014 | D003、D004、D021 | T072 | design | 已确认 |
| P0S2-R030 | `parseStemModel()` 不依赖 Paper 运行时或平台 DOM，可由 createPaper、Node、小程序及外部工具复用且结果一致 | A001、A009、A014 | D021 | T054、T056、T071、T073 | design | 已确认 |
| P0S2-R031 | Paper 支持分别订阅答案、题目状态、进度和结构四类已提交结果，也支持通配接收全部四类 | A003、A015 | D004、D022 | T074 | design | 已确认 |
| P0S2-R032 | 一次公开写命令完成全部规则和派生计算后，每类实际变化最多通知一次，顺序固定且监听者读取稳定终态 | A003、A005、A015 | D009、D018、D022 | T075-T079 | design | 已确认 |
| P0S2-R033 | 无实际状态变化、只读调用、校验、诊断、Clock 流逝和规则内部过程均不产生公共事件 | A008、A015 | D012、D022 | T075-T078 | design | 已确认 |
| P0S2-R034 | 订阅按 Paper 实例隔离，取消和 dispose 可释放监听者，不提供 Question/Page 或进程级事件总线 | A003、A015 | D004、D022 | T079 | design | 已确认 |
| P0S2-R035 | 附着 Question 的公共答案命令统一进入所属 PaperRuntime 事务；批量设置复用内部局部原语，不绕过或重复触发规则和订阅 | A003、A004、A012、A015 | D004、D006、D018、D022 | T022、T075、T080 | design | 已确认 |
| P0S2-R036 | 六种历史填空类型和约束字段单向清洗为判别联合，`allowEmpty` 是唯一规范空值字段，呈现/编辑字段不进入逻辑模型 | A002、A014、A016 | D003、D021、D023 | T069-T072、T081-T084 | design + legacy/keep | 已确认 |
| P0S2-R037 | 历史 isStrided/strideList 编译为稳定 blankId 引用和 Core 自有受限 AST，显式 context 生成 RuleId，编译结果稳定返回合法子集与 issues，运行时不再依赖 DOM 顺序或第三方 AST | A014、A016 | D021、D023 | T085-T088、T096、T102 | design + legacy/correct | 已确认 |
| P0S2-R038 | 管理端和其他出题入口保存前使用 Core 公共编译器，存在任何规则 issue 时阻止保存 | A009、A016 | D023 | T089、T093 | design | 已确认 |
| P0S2-R039 | createPaper 使用同一编译器防御历史脏数据，单条非法关系诊断并忽略，不阻断 Paper 创建和用户作答 | A002、A008、A016 | D003、D012、D023 | T090 | design + legacy/correct | 已确认 |
| P0S2-R040 | 原子规则先于跨空规则，跨空保持现有参与、完成和失败语义，并确定处理缺值、除零和非有限结果 | A004、A008、A016 | D007、D023 | T084、T091 | design + legacy/keep | 已确认 |
| P0S2-R041 | 跨空失败返回全部结构化 issues，并按失败规则涉及的全部 blankId 过滤 legal answer，保留无关合法空 | A004、A016 | D006、D007、D023 | T017-T018、T092 | design + legacy/keep | 已确认 |
| P0S2-R042 | jsep 仅承担私有、有界解析，Core 编译和求值模块可独立复用、无动态执行，并通过真实样本、消费者、属性、变异和宿主隔离测试 | A001、A009、A016 | D013、D023 | T086-T088、T093-T095 | design + legacy/correct | 已确认 |
| P0S2-R043 | parse5 私有解析历史 HTML fragment，稳定提取约定节点和实体，不向公共契约或宿主泄漏第三方 AST/配置 | A001、A009、A014、A017 | D021、D024 | T069-T073、T097-T098 | design + legacy/keep | 已确认 |
| P0S2-R044 | HTML 和 data 解析具有固定资源上限，非语义或可执行内容不执行、不污染模型，局部失败不阻断其他题目 | A001、A008、A017 | D012、D024 | T070-T071、T099-T100 | design + security | 已确认 |
| P0S2-R045 | 富文本语义解析在 Node、浏览器和小程序消费者中结果一致，并由真实全格式和畸形样本验证 | A001、A009、A017 | D013、D024 | T073、T098-T101 | design + legacy/keep | 已确认 |
| P0S2-R046 | 私有内联解析依赖与 Core 一起转换为 ES2015 ESM，最终产物无 polyfill 污染且 sourcemap、依赖图和语法门禁可验证 | A001、A009、A017 | D013、D024 | T095、T097、T103 | design + toolchain | 已确认 |

## 5. 测试反向覆盖

| 测试范围 | 关联需求 |
|---|---|
| P0S2-T001-T002、T004-T009 | R001-R005；T003 已替代、不执行 |
| P0S2-T010-T019 | R006-R007 |
| P0S2-T020-T023、T025-T029 | R008-R010；T024 已替代、不执行 |
| P0S2-T030-T033 | R011-R012 |
| P0S2-T034-T036、T039 | R013；T037-T038 已替代、不执行 |
| P0S2-T040-T048 | R014-R015 |
| P0S2-T049-T053 | R001、R002、R010、R013、R014、R016 |
| P0S2-T054-T056 | R017 |
| P0S2-T057-T059 | R003、R005、R019-R020 |
| P0S2-T060-T065 | R007、R009-R010、R016、R021-R025 |
| P0S2-T066-T068 | R013、R026-R027 |
| P0S2-T069-T073 | R028-R030 |
| P0S2-T074-T079 | R031-R034 |
| P0S2-T080 | R035 |
| P0S2-T081-T096 | R036-R042 |
| P0S2-T097-T101 | R043-R045 |
| P0S2-T102 | R029、R037 |
| P0S2-T103 | R042-R043、R046 |

当前没有无需求来源的测试编号，也没有无测试落点的适用行为需求。R018 是测试治理过程要求，通过 PR 模板、追踪矩阵检查和发布门禁实现；每个实际失败场景仍必须新增可执行 T 编号，不能只登记事件。

## 6. 业务证据与处理结论

| 证据 | 提取事实 | 结论 | 需求/测试 |
|---|---|---|---|
| `sources/questionnaire-answer-v3.0/src/views/examination/answerQuestion/questionFrame.vue` | 页级收集过滤说明、试题组和隐藏题 | 保留参与范围，废弃 DOM/ref 编排 | R008；T020-T023 |
| `sources/questionnaire-answer-v3.0/src/views/examination/modules/navPanelUtil.js` | 必答、非必答、隐藏和组合题完成口径 | 保留语义，改为 Paper 派生 | R011；T030-T032 |
| `sources/questionnaire-answer-v3.0/src/views/question/modules/richHtml/richHtmlShow.vue` | HTML 中的 inputid/data 承载作答点类型、为空、范围和小数约束，旧实现依赖 DOM 解析 | 领域语义迁入 Core 平台无关解析器；UI 只渲染和绑定 | R006-R007、R028-R030；T012、T016-T018、T069-T073 |
| `sources/questionnaire-answer-v3.0/src/views/examination/answerQuestion/completionQuestion.vue` | 原子校验后执行跨空；旧代码重复使用字符串替换和 mathjs，失败规则涉及的空整体过滤 | 保留参与、完成和合法投影语义；替换为公共编译/求值纯模块 | R007、R037-R042；T018、T085-T094 |
| `sources/questionnaire-admin-web-v3.0/src/views/question/modules/setFillRules.vue` 与 `makeQuestion/completionQuestion.vue` | 六种填空类型、约束配置和 strideList 出题闭环；当前保存门禁使用 eval 且约束不完整 | 复用 Core 公共编译器建立出题硬门禁，不保留动态执行 | R036-R038；T081-T089 |
| `sources/wj-core` | 只有带填空 HTML 样本和规则文档中的 FillBlank 示例，无 StemModel/BlankDefinition/校验实现 | 仅作结构参考，不能作为完整执行契约 | R036-R042；T081-T094 |
| `sources/questionnaire-answer-v3.0/src/libs/js/paperShuffleUtil.js` | 乱序、例题前置、删除说明和四层结构恢复 | 保留乱序/前置；纠正隐式删除和静默恢复 | R013-R014；T034-T036、T039-T046、T066-T068 |
| `sources/questionnaire-answer-v3.0/src/libs/js/questionUtil.js` | 不同工具自行展开题树且深度不一致 | 统一为 `visitQuestions`，按类型删除只做 Visitor 薄封装 | R026；T067-T068 |
| `docs/data/测试卷全题型带code.json` 及答案样本 | 覆盖 17 个独立题型和多种答案形态 | 脱敏裁剪；Step 2 只激活单选相关 fixture | R002、R006-R010 |
| `docs/data/富文本全格式.json` 及答案样本 | 覆盖无填空、多种填空类型、blankId 与 data 约束 | 提取最小语义 fixture，验证独立解析器和运行时一致性 | R028-R030；T069-T073 |

## 7. 后置与不适用项

| 项目 | 当前处理 |
|---|---|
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

## 9. 实现验收证据

- `wj-core` 最终实现提交：`09a338b4c6e49ad43af385738461048daa1b145a`。
- OpenSpec 机械保真：7 个 capability、46 个 Requirement、99 个适用测试编号和 7 个 runtime exports 全部闭合，详见 change 内 `verification/fidelity.json`。
- 测试台账：99 pass、4 superseded、0 skip/pending/fail；Vitest 实际执行 19 个文件、116 个测试。
- 干净安装：独立 clone 执行 `npm ci` 与完整 `npm run verify` 退出 0；Node、Chromium、小程序 VM 消费相同 tarball 并得到一致结果。
- 最终 tarball：`liyun-fe-wj-core-0.0.0.tgz`，SHA-1 `f38d78b0ff60b5c996661c83daa1b2e8c94530bf`，287735 bytes、6 个文件。
- 公共发布外部门禁仍保持阻塞并单独记录，不影响本矩阵对 Step 2 本地实现行为的完成判定。
