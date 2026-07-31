# OpenSpec 工作流

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md`

## 9. OpenSpec 的职责与试运行规则

OpenSpec 不是架构或详细设计真源，也不负责判断测试是否充分。

其职责仅限：

- 标准化 change 的范围和生命周期。
- 结构化表达需求和可观察 Scenario。
- 按测试编号组织可执行 Task。
- 管理增量规格同步与归档。
- 为人和 AI 提供统一变更入口。

Step 1 作为 OpenSpec 试运行步骤：

- OpenSpec 必须完整承接详细设计和测试设计编号。
- 保真审计不通过，不进入 TDD。
- 如果 OpenSpec 提升了追踪、评审和归档效率，则后续步骤继续使用。
- 如果 OpenSpec 只增加重复维护或导致文档漂移，则从 Step 2 起替换为项目原生 requirements/design/test-plan/traceability/tasks/status 文档流程。

是否继续使用 OpenSpec，不影响架构、详细设计、测试设计和 TDD 门禁本身。
