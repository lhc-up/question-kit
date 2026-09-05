# 03 Core 单选题测试设计

> 状态：已冻结。项目负责人于 2026-09-05 确认；测试预期只能随已批准的契约变更调整。

本文定义 Step 2 Core（单选题）的可执行测试范围、测试来源、用例目录、真实样本策略和持续回归机制。测试代码在 OpenSpec 保真评审通过后按 TDD RED、GREEN、REFACTOR 落地；本文不以测试数量或单一覆盖率代替需求覆盖。

## 1. 测试目标

Step 2 必须证明：

- `PaperInput -> normalize -> Paper/Page/SingleChoiceQuestion` 在零 DOM、Node 环境中稳定运行，并由同一平台无关解析器从 HTML 提取 Core 作答语义。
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
- `target`、`visible`、`relate` 的完整规则引擎，以及单选题当前可触发和应用的集成行为。
- 必答范围、动态进度、`index` 与 `autoIndex`。
- 单一入口的页面、题目、选项乱序，例题前置，以及运行时创建前的 Schema Visitor 和按类型删除纯工具。
- 包级 `parseStemModel()`、QuestionDefinition 集成和 Node/小程序等无 DOM 环境的一致语义解析。
- Paper 实例级四类结果事件、通配订阅、事务合并顺序和销毁释放。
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
- 其他 16 种题型的具体答案合法性；规则引擎的题型无关边界现在验证，各题型产生触发事实和应用题内结果的测试随题型实现补齐。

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
| P0S2-T003 | **已由 T057 替代，不执行**：原未知题型保留运行时 raw 的断言与递归过滤契约冲突；保留编号用于追溯 | design + legacy/keep |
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
| P0S2-T024 | **已由 T062 替代，不执行**：原“两类规则入口”未区分跨题规则和多选题内部互斥规则；保留编号用于追溯 | design + legacy/keep |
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
| P0S2-T037 | **已由 T066 替代，不执行**：原 `shuffleOptions` 独立入口已被确认删除；保留编号用于追溯 | design |
| P0S2-T038 | **已由 T068 替代，不执行**：原运行时删除和 `removeParagraphs` 语法糖已被确认删除；保留编号用于追溯 | design + legacy/correct |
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

## 11. 冻结前联合复检追加用例

下列编号承接已确认的冻结前联合复检 9 项。它们不复用既有编号；被替代用例仍保留原编号和替代理由，不再作为可执行门禁。

| ID | 场景与主要断言 | 来源 |
|---|---|---|
| P0S2-T057 | `QuestionType` 精确导出 17 个长期编号；数字字符串正确归一，已知未实现题型不创建 Stub，枚举外未知题型递归过滤并诊断，过滤后空页面保留 | design + legacy/keep |
| P0S2-T058 | Page、Question、Option、Blank ID 分别在整卷命名空间唯一；合法 UUID 保留，重复项首个保留、后项和缺失项按归一化前路径确定生成；跨类型同值允许且不回写 input/raw | design |
| P0S2-T059 | 包根只公开原子 `createPaper(input, options?)`；不公开构造加 init；`hiddenAnswerPolicy` 默认 clear，`initialTimestamp` 可选且无规则开关；失败不返回半成品 | design |
| P0S2-T060 | `question.setAnswer/clearAnswer` 和 `paper.setAnswers` 逐层返回只读 diagnostics；错误结构、question/option/blank ID、key 或局部值被忽略，合法部分继续应用，且不 throw、console.error 或发送全局事件 | design |
| P0S2-T061 | `paper.validate()` 只聚合当前有效参与范围，稳定补齐 pageId 且无副作用；包根不导出 `validatePaperAnswers`/`ValidatePaperAnswersResult`，临时 Paper 流程与现有运行时结果一致 | design |
| P0S2-T062 | Schema Adapter 从普通选项及 `otherOptionData.rules` 读取跨题规则；`visiable` 覆盖同目标 `show`，`show` 仅补 visible=true；规范 Schema/引擎/新输出只含 `target/visible/relate`，不含 `show/visiable` | design + legacy/keep |
| P0S2-T063 | `target`、`visible`、`relate` 均覆盖激活、取消、冲突重聚合和多级级联；禁用已选选项产生新事实并继续收敛；完整引擎不依赖尚未实现题型对象 | design + legacy/keep |
| P0S2-T064 | `optionLogic` 只作用于同一多选来源、同一目标、同一 visible 值的规则组；显示组和隐藏组分别按 and/or，混合后按 `target > 显示 > 隐藏 > 初始`；不同来源题同类规则天然 OR | design + legacy/keep |
| P0S2-T065 | PaperRuntime 队列只传规则事实和待执行结果，不传 Question；RuleEngine 不读写题内状态；一次命令完成影响闭包、循环/收敛处理和原子提交，多 Paper 完全隔离 | design |
| P0S2-T066 | `paper.shuffle({ page, question, option, random?, excludeQuestionIds? })` 三开关必填，多范围按 page→question→option 同副本执行；排除项只影响选项；旧三个 shuffle 入口不导出；`hasRules/removeAllRules` 不被 shuffle 隐式调用 | design |
| P0S2-T067 | `visitQuestions()` 对 PaperInput/PaperSchema 按页面和同级顺序执行 DFS enter/exit；remove/replaceWith/skipChildren/stop、任意深度和空容器行为稳定；同次回溯重建且未变化分支引用复用，无第二套遍历或输入修改 | design |
| P0S2-T068 | `removeQuestionsByType()` 是 `visitQuestions()+path.remove()` 的包级薄封装；删除节点连同子树、保留空页，Paragraph 无需运行时对象；悬空规则随后由 Adapter 诊断忽略；包根不导出 runtime 删除和 `removeParagraphs` | design + legacy/correct |
| P0S2-T069 | `parseStemModel()` 从现有 `inputFrameBoxElement`、`inputid` 和 `data` 提取稳定 blankId、类型及约束；无作答语义的普通 HTML 返回空 blanks，不要求调用方预生成 StemModel | design + legacy/keep |
| P0S2-T070 | 多空、重复/缺失 blankId、损坏 data 和不认识的语义节点产生稳定 diagnostics；可识别节点继续保留，输入对象及 HTML 字符串不被修改 | design + legacy/correct |
| P0S2-T071 | 解析器相同输入结果确定且引用隔离；依赖扫描不含 window/document/DOMParser/querySelector、Vue、RichText 包或 Node 内置模块 | design |
| P0S2-T072 | Compatibility Adapter 不解析 HTML；各 QuestionDefinition 只对本题型承载作答语义的位置调用解析器，Paper 不认识题型富文本字段，Question 运行时不重复解析 | design |
| P0S2-T073 | 包根可独立调用 `parseStemModel()`；直接工具调用与 `createPaper()` 内部归一化产生相同 StemModel/diagnostics，并在隔离 Node 和小程序兼容消费者中运行 | design |
| P0S2-T074 | `paper.subscribe()` 可分别订阅 answerChange、questionStateChange、progressChange、structureChange；`'*'` 接收四类事件但不是第五类事件，公共类型推断正确 | design |
| P0S2-T075 | 单题设置、清空、setAnswers、规则或隐藏策略清理答案时，answerChange 在事务提交后至多发送一次，questionIds 去重且稳定；答案不变时不发送 | design |
| P0S2-T076 | 显隐、禁用选项、完成状态、有效必答或 autoIndex 变化合并为一次 questionStateChange；不导出字段级事件或规则过程事件 | design |
| P0S2-T077 | Page/Paper 进度实际变化时发送一次 progressChange，pageIds 稳定；零变化、只读调用、validate、diagnostics 和 Clock 自然流逝不发送 | design |
| P0S2-T078 | shuffle、例题前置和 removeEmptyPages 等实际结构变化发送一次 structureChange；幂等命令不发送，受影响 page/question ID 稳定 | design |
| P0S2-T079 | 同一事务多类事件按 structure→answer→questionState→progress 通知，回调读取稳定终态；subscribe 不立即调用，取消函数幂等，监听者快照稳定，dispose 后不再通知，多 Paper 订阅隔离 | design |
| P0S2-T080 | 从 Paper 获取的 `question.setAnswer/clearAnswer` 通过所属 PaperRuntime 完成一个外层事务；规则、派生状态和订阅正常生效，Question 不直接调用 RuleEngine/emitter；`paper.setAnswers` 只调用内部局部原语，不递归产生逐题事务 | design |
| P0S2-T081 | 历史填空 type 1-6 精确映射为 text/number/integer/decimal/select/match 判别联合；缺失 type 使用 text，未知 type 诊断并降级为 text | design + legacy/keep |
| P0S2-T082 | `allowEmpty` 优先，缺失时由 `isNull` 单向兼容，均缺失为 false；规范模型、工具输出和新题数据不产生 `isNull` | design + legacy/keep |
| P0S2-T083 | maxCharacter、min/max、number/decimal 小数位、decimalNum 和 selectList 精确映射；false/空值表示未设置，新字段优先旧字段；width/style/selectValueStr 不进入 StemModel | design + legacy/keep |
| P0S2-T084 | 六类原子空分别覆盖空值、文本长度、数字格式、整数、小数、范围、小数位、下拉成员和匹配空基础语义；Core 校验不依赖 DOM maxlength 或输入控件限制 | design + legacy/keep |
| P0S2-T085 | isStrided=false 产生空 relations；true 时 value/errorMessage 进入编译，select 被丢弃；历史【N】按 stem 顺序一次性绑定稳定 blankId，乱序和运行时求值不依赖序号 | design + legacy/keep |
| P0S2-T086 | `jsep@1.4.0` 只用于解析，第三方 AST 经白名单转换为 Core AST 后丢弃；发布 API、Schema、快照和运行时不暴露 jsep 类型，依赖/许可证/包消费门禁覆盖该 dependency | design |
| P0S2-T087 | 编译器只接受数字、数值空引用、正负号、四则运算、六种比较和括号，且根节点恰有一个比较；函数、属性、数组、对象、赋值、逻辑、字符串、任意标识符、多级比较和非有限数均拒绝 | design |
| P0S2-T088 | 表达式长度、AST 深度/节点数/引用数及常量除零在编译阶段有固定边界；边界不可由调用方放宽，极端输入在确定时间内结束 | design + security |
| P0S2-T089 | 管理端及独立出题工具保存前调用公共 compileBlankRelations；任一 issue 阻止保存并可稳定定位，不使用 eval/mathjs 或自建第二套校验器 | design + legacy/correct |
| P0S2-T090 | createPaper 使用同一编译器二次防御；历史非法规则转 normalization diagnostic 并从 rules 排除，其他合法规则、题目和用户作答继续运行，不 throw/log/挂起 | design + legacy/correct |
| P0S2-T091 | 原子填空全部合法后才执行跨空；可见非必答完全未答、全部 allowEmpty 且完全未答时跳过；其他参与态中缺失/非法数值、动态除零、NaN/Infinity 或非布尔结果均使关系失败 | design + legacy/keep |
| P0S2-T092 | 所有关系均求值并稳定返回失败集合；validate 可展示首条但保留全部 issue，paths 覆盖各关系全部 blankId；legal answer 排除失败关系涉及的全部空并保留无关合法空 | design + legacy/keep |
| P0S2-T093 | parseStemModel、compileBlankRelations、evaluateBlankRelations 均可脱离 Paper/Question 在 Node、小程序兼容消费者中调用；与 QuestionDefinition/runtime 使用相同 fixture 时结果一致 | design |
| P0S2-T094 | 真实 strideList 样本、全角输入、重复引用、括号和各运算符完成旧新对拍；属性/模糊/变异测试证明无动态执行、结果确定、无死循环且测试能杀死优先级和过滤错误 | design + legacy/keep |
| P0S2-T095 | jsep 固定版本进入显式 bundle allowlist 并私有内联，tarball 不产生 external jsep 运行时依赖或公开其类型；宿主安装、增删运算符或注册插件的 jsep 实例不能改变 Core 接受语法和求值结果 | design + security |
| P0S2-T096 | compile 结果始终返回合法 rules 子集和全部稳定 code/path issues，且 ok 等价于 issues 为空；显式 context 中的 questionId、strideList 根路径和项索引确定 RuleId，结果不依赖全局状态、进程、环境或重复表达式 | design |
| P0S2-T102 | parseStemModel 只从 HTML 生成 blanks 和空 relations；QuestionDefinition 使用显式上下文单独编译题级关系后组合最终 StemModel，HTML parser 不读取 strideList，编译器不反向解析 HTML | design |
| P0S2-T103 | Rollup 完整输出转换覆盖 Core 及私有内联的 parse5/jsep，最终 tarball 语法不高于 ES2015、保持 ESM 和有效 sourcemap，不注入 core-js/全局 polyfill；移除转换步骤的故障样本必须被语法门禁杀死 | design + toolchain |
| P0S2-T097 | `parse5@8.0.1` 固定版本进入显式 bundle allowlist 并私有内联；tarball 不产生 external parse5 依赖、不导出第三方 AST/类型，宿主同名依赖不能影响 Core | design + security |
| P0S2-T098 | parseFragment 正确处理历史富文本片段、大小写属性、HTML entities、嵌套/包装节点和多个 inputFrameBoxElement，并按文档顺序输出稳定 blanks | design + legacy/keep |
| P0S2-T099 | HTML 长度、AST 节点数/深度和 data 属性长度具有固定上限；超限或严重损坏只诊断当前富文本，其他题目继续创建，属性 JSON 不产生原型污染 | design + security |
| P0S2-T100 | script/style、事件属性、URL、原型键和非语义节点不执行、不进入 BlankDefinition；Core parser 不被误当 sanitizer，发布包无 DOM/UI/Node builtin 依赖 | design + security |
| P0S2-T101 | 全格式真实样本与最小畸形 HTML fixture 在 Node、浏览器和小程序兼容消费者中得到相同 StemModel/diagnostics，解析有界且不修改输入 | design + legacy/keep |

## 12. 通用能力与后续题型测试模板

### 12.1 QuestionDefinition 一致性套件

Step 2 为 SingleChoiceDefinition 建立参数化契约套件，后续每个题型 Definition 必须复用，并追加题型专属用例：

- normalize/create 不修改输入，raw 与规范字段分权正确。
- 答案 set/get/clear、引用隔离和未知数据诊断。
- answered/complete/validate/legal answer 的独立状态矩阵及合法答案投影规则。
- Paper 聚合、隐藏过滤、全量替换和快照恢复。
- 多 Paper 实例隔离、稳定 paths 和确定性结果。

六类原子填空约束和跨空规则纯引擎已在本阶段由 T081-T094 冻结；后续填空题只补 QuestionDefinition 接入、题型参与范围和真实题型集成测试。选择类增加数量、互斥和“其他”空的题型适配；表格/量表增加行列聚合；容器题增加递归答案聚合；交互题只在 Core 保存不透明答案，异步采集与上传在宿主边界测试。当前不得为这些题型发布 Stub 或无行为占位测试。

### 12.2 题树遍历一致性套件

`visitQuestions()` 是题树结构的唯一事实源。T067-T068 先覆盖其公共 API、访问控制和结构共享；后续题型新增子题字段时，必须先扩展该 Visitor 的 Schema-aware 子节点规则，并复跑所有依赖资源、规则、进度、答案和快照的遍历一致性套件。

任何模块出现自行递归 `questionList`、只遍历一层或建立第二个 transform/traverse 实现，均由架构测试直接失败。

## 13. 属性、变异与故障注入

- 对 ID 生成、乱序、进度、AnswerMap 和快照恢复使用固定 seed 的生成式测试。
- 属性至少包含身份唯一、集合守恒、进度边界、引用隔离、相同输入确定、快照往返和命令原子。
- 对规则优先级、必答范围、`getLegalAnswer` 投影边界、结构恢复门槛和诊断分流执行变异测试。
- 对根输入错误、运行时命令中途失败、Clock 回退和规则循环执行故障注入，证明测试能阻断错误实现。
- 变异存活项必须归因：补测试、证明等价或登记不适用，不以整体覆盖率数字掩盖核心分支缺口。

## 14. 真实业务行为处理清单

| 旧行为 | 新测试结论 | 处理 |
|---|---|---|
| 规则冲突优先级和隐藏后答案策略 | 保留语义，替换事件机制 | keep |
| 必答、非必答、隐藏、例题的进度范围 | 保留可观察语义，统一由 Paper 派生 | keep |
| 非法填空按空过滤后返回部分 legal answer | 保留合法投影语义；跨空规则失败时过滤该规则涉及的全部空 | keep |
| 跨空规则使用【N】字符串替换并由 eval/mathjs 重复求值 | 保留可表达能力与参与/过滤语义；改为出题和运行时共用的 jsep 解析、Core AST 编译及纯求值器 | correct |
| 查找失败返回 `Array.push()` 的数字结果 | Core 查找和设置使用明确结果，不保留该返回值 | correct |
| 组合题 legal answer 构造后返回旧对象 | 后续组合题按统一合法答案契约实现 | correct |
| 题目乱序时自动删除段落说明 | 创建运行时前由业务显式调用 Schema `removeQuestionsByType` | correct |
| 旧四层 Map 恢复时静默丢失不匹配节点 | 整树结构严格门槛，其他状态按 ID 诊断式恢复 | correct |
| 不同工具只遍历一层或各自递归 | 统一到 `visitQuestions` 唯一遍历能力 | correct |
| CDN、缓存、提交、音频、上传和设备逻辑 | 保留在宿主或 UI 测试 | discard |

## 15. 持续回归用例机制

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

## 16. 进入与退出门禁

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
