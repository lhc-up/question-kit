## Why

Step 1 已建立 `@liyun-fe/wj-core` 的可发布工程基线，但当前包尚没有能够替代管理端与答题端重复实现的真实问卷运行时。现在需要按照已冻结的 Step 2 设计，先完成单选题垂直闭环以及后续题型共同依赖的规则、题树、填空语义和事务能力。

## What Changes

- **BREAKING**：公共生命周期统一为原子 `createPaper(input, options?)`，不提供 `new Paper() + init()`、StubQuestion 或动态题型注册。
- 建立 17 种长期 `QuestionType`、PaperInput 入站归一化、四类整卷唯一 ID、局部降级诊断和只读 raw 边界。
- 实现 SingleChoiceQuestion 的普通选项和“其他”填空答案、合法投影、完整性、校验、整卷读取/回填与 `paper.validate()`。
- 完整实现 `target/visible/relate` 跨题规则语义、固定优先级、`optionLogic` 分组和 PaperRuntime 原子级联，不复刻进程级事件总线。
- 实现必答范围、进度、自动题号、统一 shuffle、例题前置、规则删除、空页删除、整树 Snapshot 和内部 Clock。
- 提供唯一不可变 Schema Visitor 以及基于它的 `removeQuestionsByType()` 包级纯工具。
- 使用平台无关的 Stem/Blank 纯模块解析历史 HTML、归一六类填空约束、编译并求值跨空规则；出题端编译失败阻止保存，运行时历史脏规则诊断后按单条忽略。
- 提供 Paper 实例级 `answerChange`、`questionStateChange`、`progressChange`、`structureChange` 和 `'*'` 订阅，只通知事务提交后的稳定结果。
- 新增 `parse5@8.0.1` 与 `jsep@1.4.0` 私有内联依赖，并保证最终 ESM tarball 仍为 ES2015、无 DOM/Node 内置模块或 polyfill 污染。
- 按冻结追踪矩阵实现 `P0S2-T001-T103`；其中 T003、T024、T037、T038 为保留的替代编号，不执行，其余 99 项进入门禁。

## Capabilities

### New Capabilities

- `paper-schema-ingestion`: PaperInput、题型/ID 归一化、兼容 Adapter、诊断、原子创建和实例隔离。
- `single-choice-answer-runtime`: 单选题答案生命周期、合法答案投影、完整性、题型校验和 Paper 答案聚合。
- `cross-question-rule-runtime`: `target/visible/relate` 规则归一化、激活/取消、冲突优先级、级联与隐藏答案策略。
- `paper-derived-state-and-snapshot`: 必答参与范围、进度、双序号、结构操作、Snapshot 恢复和单一 Clock。
- `question-tree-schema-tools`: 唯一 Schema-aware Visitor、不可变 Path 控制和按题型删除纯工具。
- `stem-blank-runtime`: HTML 语义解析、六类 BlankDefinition、跨空规则编译/求值、出题与运行时双门禁。
- `paper-transaction-events`: Question/Paper 写命令的事务协调以及四类实例级结果事件。

### Modified Capabilities

无。当前主 specs 尚未建立 Step 2 行为规范。

## Impact

- 主要实现仓：`wj-core/`；不直接修改 `sources/` 备份业务代码。
- 公共 API：`createPaper`、Paper/Page/Question、答案/校验/快照类型、Schema 纯工具、Stem/Blank 工具和 Paper 事件类型。
- 构建与依赖：Rollup 增加私有依赖打包和完整输出 ES2015 转换；manifest、lockfile、许可证、漏洞、bundle 图和 tarball 基线随之更新。
- 后续消费方：`wj-ui`、Node、小程序及管理端出题工具可以消费这些契约，但真实 UI 与宿主接入不属于本 change。
- 契约依据：`docs/03-Core单选题详细设计.md`、`docs/03-Core单选题测试设计.md`、`docs/03-Core单选题追踪矩阵.md`。
