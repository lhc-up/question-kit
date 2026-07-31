# 文档迁移账本

> 状态：迁移中
>
> 迁移规则：`docs/plans/2026-07-31-documentation-governance-design.md`
>
> 本账本只记录文档治理动作，不新增或修改业务事实、决策和需求。

## 1. 动作定义

| 动作 | 含义 |
|---|---|
| 保留 | 路径和职责均保持 |
| 拆分 | 原文区块按唯一模块迁入多个目标文件 |
| 移动 | 正文不变，只修改路径 |
| 合并 | 多个同类原文区块进入一个目标文件，保留来源锚 |
| 归档 | 不再指导当前工作，但保留完整原文 |

## 2. 源文件迁移

| 源文件 | 动作 | 当前主目标 | 原件最终位置 | 状态 |
|---|---|---|---|---|
| `docs/00-重构进度.md` | 拆分 | `docs/README.md`、`docs/PROGRESS.md`、`docs/delivery/` | `docs/archive/legacy-documents/00-重构进度.md` | 进行中 |
| `docs/01-现状事实.md` | 按 F 编号拆分 | `docs/architecture/facts/`、`docs/detailed-design/*/facts.md` | `docs/archive/legacy-documents/01-现状事实.md` | 待处理 |
| `docs/02-重构决策.md` | 按 D/Q 编号拆分 | `docs/architecture/decisions/`、`docs/detailed-design/*/decisions.md` | `docs/archive/legacy-documents/02-重构决策.md` | 待处理 |
| `docs/03-架构设计.md` | 拆分 | `docs/architecture/overview.md` 及过程目录 | `docs/archive/legacy-documents/03-架构设计.md` | 进行中 |
| `docs/03-架构设计-core.md` | 拆分 | `docs/architecture/core.md` 及 Core 模块目录 | `docs/archive/legacy-documents/03-架构设计-core.md` | 进行中 |
| `docs/03-架构设计-ui.md` | 拆分 | `docs/architecture/ui.md` 及 UI/富文本模块目录 | `docs/archive/legacy-documents/03-架构设计-ui.md` | 进行中 |
| `docs/04-架构评审报告.md` | 路由后归档 | 各模块 review | `docs/archive/architecture/reviews/04-架构评审报告.md` | 待处理 |
| `docs/plans/2026-07-27-refactor-implementation-process-design.md` | 拆分 | `docs/PROGRESS.md`、`docs/delivery/process/` | `docs/archive/legacy-documents/` | 进行中 |
| `docs/plans/2026-07-28-cross-stage-design-decision-record.md` | 按模块拆分后归档 | 各模块 facts/decisions/work | `docs/archive/architecture/discussions/` | 待处理 |
| `docs/plans/2026-07-30-refactor-stage-governance-design.md` | 拆分 | `docs/PROGRESS.md`、`docs/delivery/process/` | `docs/archive/legacy-documents/` | 进行中 |
| `docs/archive/04-架构评审-问题确认记录.md` | 移动 | 归档 | `docs/archive/architecture/reviews/` | 待处理 |
| `docs/archive/06-契约V0讨论记录.md` | 移动 | 归档 | `docs/archive/architecture/discussions/` | 待处理 |
| `docs/data/*.json` | 保留 | `docs/data/` | 不归档 | 保留 |
| `openspec/config.yaml` | 保留 | `openspec/config.yaml` | 不归档 | 保留 |

## 3. 审计记录

| 检查 | 结果 |
|---|---|
| 迁移前文件哈希与编号基线 | 待生成 |
| 原始快照完整性 | 待验证 |
| 稳定编号覆盖 | 待验证 |
| 状态绑定覆盖 | 待验证 |
| 旧路径与链接 | 待验证 |
| `git diff --check` | 待验证 |
