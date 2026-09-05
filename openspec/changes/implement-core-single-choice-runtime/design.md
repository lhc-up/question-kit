## Context

`@liyun-fe/wj-core` 已通过 Step 1 建立独立 Git 仓、TypeScript/Rollup、ESM、ES2015、声明、sourcemap、tarball、API 和依赖治理基线，但当前只有工程占位能力。真实行为仍分散在 `sources/questionnaire-admin-web-v3.0`、`sources/questionnaire-answer-v3.0` 和旧 `sources/wj-core` 中。

本设计受已冻结的 `docs/03-Core单选题详细设计.md`、测试设计和追踪矩阵约束。OpenSpec capability specs 定义可观察行为；本文只说明实现结构和技术取舍。

## Goals / Non-Goals

**Goals:**

- 在 `wj-core/` 内建立可扩展但首批只实例化单选题的真实领域运行时。
- 让所有公开写命令经过同一个 PaperRuntime 事务边界，规则、派生状态和事件只有一个提交点。
- 将 Schema 遍历、HTML 语义解析、跨空编译/求值等无状态行为实现为可独立导出的纯工具。
- 保留已确认旧业务语义，同时删除 DOM、Vue、进程级 emitter、eval/mathjs 字符串执行和重复遍历。
- 使源码测试、实际 tarball 和 Node/浏览器/小程序兼容消费者验证同一行为。

**Non-Goals:**

- 不实现其他 16 种题型的 Question runtime、答案适配和 UI。
- 不修改 `sources/` 备份业务系统，不完成真实管理端/答题端接入。
- 不实现富文本编辑、渲染、安全清洗、上传或资源加载。
- 不外置规则持久化，不新增 `paper.rules`，不实现多选 `ruleList/isMutualRule`。
- 不公开内部 parser AST、RuleEngine 图、事务队列或题型注册机制。

## Decisions

### 1. 模块按所有权分层

实现建议按以下依赖方向组织：

```text
src/
  schema/               # PaperInput、规范 Schema、公开 ID/枚举
  diagnostics/          # 稳定诊断联合
  traversal/            # visitQuestions、removeQuestionsByType
  normalization/        # Paper/Page/Question 公共兼容与身份
  stem/
    html/               # parse5 私有适配与语义 visitor
    blank/              # 六类 BlankDefinition 与原子规则
    relation/           # jsep 私有适配、Core AST、编译与求值
  questions/
    single-choice/      # input/normalize/model/definition
  rules/                # target/visible/relate 规范、索引与求值
  runtime/              # PaperRuntime、事务、事件、Clock、Snapshot
  model/                # Paper/Page/Question 公共只读门面
  index.ts              # 明确白名单导出
```

底层纯模块不依赖 runtime；QuestionDefinition 可以依赖 schema、stem 和题型模型；PaperRuntime 可以依赖 Question、RuleEngine 和派生计算。反向依赖通过不可变事实和值对象传递，不传具体 Question 给纯引擎。

替代方案是沿用旧 `paper.ts/page.ts/question/impl` 平铺结构。该结构会继续把兼容、题型和运行时编排混合，因此不采用。

### 2. 创建采用工作副本加一次提交

`createPaper()` 顺序固定为：根结构检查、Schema Visitor 预扫描身份、公共兼容、题型 Definition 归一、规则/Stem 编译、Question/Page 构造、PaperRuntime 索引与初始规则闭包、最终返回。

所有中间数据只存在于创建上下文。根错误直接抛出；局部错误累积到 normalization diagnostics。任何不可恢复失败都不暴露半成品对象。

Page、Question、Option、Blank 各有独立整卷 ID registry。生成 ID 使用原始结构路径而不是当前数组引用，保证过滤和乱序之前确定身份。

### 3. 唯一 Schema Visitor 同时承担不可变重建

`visitQuestions()` 使用显式遍历栈保存 page、parent、questionIndexPath 和修改标记。enter 阶段执行控制命令，exit/回溯阶段只重建发生变化的数组与祖先；未变化节点保持引用。

Question 子节点字段的知识集中在一个内部 child-accessor 表，不允许 normalizer、snapshot、resource 或工具自行递归。架构测试扫描生产源码中的第二套题树展开模式。

### 4. Question 公共命令是 PaperRuntime 门面

Question 对象持有题内状态与局部答案原语，但公开 `setAnswer/clearAnswer` 通过所属 PaperRuntime 以 questionId 开启事务。PaperRuntime 批量设置时直接调用局部原语，避免递归创建逐题事务。

事务收集 before/after 可观察快照，执行规则事实闭包和派生重算，然后一次提交。提交后根据差异合并四类事件；无差异不通知。监听回调抛错不得回滚已提交状态或阻断其他监听者，错误处理保持在调用方边界。

### 5. 跨题规则使用不可变事实和全量目标聚合

Normalizer 从选项和 otherOptionData 生成 `target/visible/relate` 规范定义。RuleEngine 建立来源与目标索引，只接收答案/题内结果事实，返回可见性和禁用选项候选结果。

每次受影响目标从当前全部激活规则重新聚合，而不是反转上次事件。显隐按来源题、目标、visible 值分组；同一多选来源组未来使用 optionLogic，跨来源天然 OR。最终应用固定优先级并将答案清理产生的新事实重新入队。

队列按稳定 ID 顺序处理并维护已见状态签名与最大有界步骤。无法收敛时保持最近一次完整稳定提交并诊断，不提交中间态。

### 6. Stem HTML 解析与兼容映射分离

`parse5@8.0.1` 使用 `parseFragment()` 解析片段，Core 自有 visitor 只寻找 class 含 `inputFrameBoxElement` 的元素并提取 `inputid/data`。parser AST 只在函数栈内存在。

HTML visitor 产出 RawBlankAttributes；Blank Compatibility Adapter 再处理 type、isNull、decimalNum 等旧字段。这样 parser 不承担业务兼容，公共 Adapter 也不承担 HTML 解析。

输入长度、AST 节点数/深度和 data 长度使用内部固定常量。解析器不执行脚本或属性，也不宣称清洗 HTML；渲染安全留在 RichText/UI。

### 7. 跨空表达式由第三方解析、Core 编译和求值

题型兼容层先把 `strideList.value/errorMessage` 转成 BlankRelationInput，并将历史 `【N】` 根据 StemModel blank 顺序绑定为内部标识。`strideList.select` 丢弃。

`jsep@1.4.0` 只解析字符串。Core visitor 检查 AST 类型、运算符、深度、节点数和引用数，并生成不含第三方类型的 BlankComparisonExpression。求值器仅递归处理 Core 自有有限节点。

编译结果总是返回合法 rules 子集和 issues；出题入口要求 issues 为空，运行时采用合法子集。该结构同时满足硬门禁与历史降级，避免两套编译逻辑。

不采用完整 mathjs，因为其函数、矩阵、单位、赋值和数据类型远超需求并扩大安全与体积边界；不手写 tokenizer/parser，因为括号、优先级和错误位置的维护成本没有价值。

### 8. 私有 parser 依赖内联并统一降级到 ES2015

parse5 和 jsep 精确锁定并进入 bundle allowlist。它们不出现在发布包 dependencies、公共导出或声明中，避免宿主共享可变 parser 配置。

parse5 上游产物目标高于 ES2015，因此 Rollup 在完成模块打包后使用官方 `@rollup/plugin-babel` output plugin 或门禁证明等价的输出转换器处理完整 bundle。转换只降级语法、保持 ESM，不注入 core-js 或全局 polyfill；最终 tarball 通过语法解析、sourcemap、bundle 图和隔离消费者验证。

### 9. 测试编号和 TDD 批次固定

实现测试保留 `P0S2-Txxx` 元数据。T003、T024、T037、T038 只保留替代说明，不创建跳过测试；其余 T001-T103 必须对应真实可执行断言。

首批先写纯工具和公共契约 RED，再写 Question 与 Paper 集成 RED，最后写真实样本、故障注入、包产物和消费者门禁。每批必须证明 RED 原因是能力缺失，不得用配置或依赖失败伪造。

## Risks / Trade-offs

- [Step 2 同时包含较多通用能力，单批变更较大] → tasks 按可独立验证的纯模块和运行时层分批，每批保持全量回归可运行。
- [私有内联 parser 增加包体积] → 记录压缩前后体积基线和模块图；只内联两项批准依赖，不引入完整数学引擎。
- [第三方 parser 升级可能改变 AST 或 HTML 容错] → 精确锁版本、真实 fixture golden、升级必须走依赖和契约变更流程。
- [历史脏 HTML/规则组合不可穷举] → 局部诊断降级、固定资源上限、真实样本加生成式/模糊测试，失败不能挂起整卷。
- [事件回调可重入运行时命令] → 当前事务提交和监听者快照先完成；回调中的写命令作为后续独立事务排队，禁止嵌套修改当前提交。
- [规则循环和隐藏答案清理可能振荡] → 状态签名、稳定队列、有界步骤和最近稳定提交，循环诊断进入回归。
- [ES2015 输出转换增加构建复杂度] → 只处理完整 Rollup 输出，使用独立负向 fixture 证明移除转换会被门禁发现。

## Migration Plan

1. 在 `wj-core` 建立新的公共类型和纯模块，同时保持现有 foundation smoke 可运行。
2. 按 TDD 实现 Schema/Visitor/Stem/Blank，再实现 SingleChoiceQuestion、RuleEngine 和 PaperRuntime。
3. 更新 package exports、API baseline、依赖清单、许可证、bundle allowlist 和 ES2015 输出转换。
4. 运行全部 T001-T103 适用测试、变异/模糊测试、真实样本、npm pack 和隔离消费者验证。
5. 本 change 不替换真实宿主；后续 UI 和联合试点 change 通过正式 tarball 接入。

回滚时回退 `wj-core` 实现提交和对应预发布版本；不修改 `sources/` 或线上数据，因此无需数据回滚。任何已发布预览版本通过新 patch/minor 版本纠正，不覆盖既有 npm 版本。
