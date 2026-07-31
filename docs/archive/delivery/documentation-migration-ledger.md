# 文档迁移账本

> 状态：迁移完成
>
> 迁移规则：`docs/archive/delivery/2026-07-31-documentation-governance-design.md`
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
| `docs/00-重构进度.md` | 拆分 | `docs/README.md`、`docs/PROGRESS.md`、`docs/delivery/` | `docs/archive/legacy-documents/00-重构进度.md` | 已迁移并原样归档 |
| `docs/01-现状事实.md` | 按 F 编号拆分 | `docs/architecture/facts/`、`docs/detailed-design/*/facts.md` | `docs/archive/legacy-documents/01-现状事实.md` | 已按 F 段落迁移并原样归档 |
| `docs/02-重构决策.md` | 按 D/Q 编号拆分 | `docs/architecture/decisions/`、`docs/detailed-design/*/decisions.md` | `docs/archive/legacy-documents/02-重构决策.md` | 已按主编号迁移并原样归档 |
| `docs/03-架构设计.md` | 拆分 | `docs/architecture/overview.md` 及过程目录 | `docs/archive/legacy-documents/03-架构设计.md` | 目标态已迁移并原样归档 |
| `docs/03-架构设计-core.md` | 拆分 | `docs/architecture/core.md` 及 Core 模块目录 | `docs/archive/legacy-documents/03-架构设计-core.md` | 目标态已迁移并原样归档 |
| `docs/03-架构设计-ui.md` | 拆分 | `docs/architecture/ui.md` 及 UI/富文本模块目录 | `docs/archive/legacy-documents/03-架构设计-ui.md` | 目标态已迁移并原样归档 |
| `docs/04-架构评审报告.md` | 路由后归档 | 各模块 review | `docs/archive/architecture/reviews/04-架构评审报告.md` | 已原样归档；模块评审项另按 RV/IM 路由 |
| `docs/plans/2026-07-27-refactor-implementation-process-design.md` | 拆分 | `docs/PROGRESS.md`、`docs/delivery/process/` | `docs/archive/legacy-documents/` | 已迁移并原样归档 |
| `docs/plans/2026-07-28-cross-stage-design-decision-record.md` | 按模块拆分后归档 | 各模块 facts/decisions/work | `docs/archive/architecture/discussions/` | UI/Coding、基建讨论及 RV/IM 已路由，原件已归档 |
| `docs/plans/2026-07-30-refactor-stage-governance-design.md` | 拆分 | `docs/PROGRESS.md`、`docs/delivery/process/` | `docs/archive/legacy-documents/` | 已迁移并原样归档 |
| `docs/plans/2026-07-31-documentation-governance-design.md` | 合并后归档 | `docs/delivery/process/documentation-governance.md` | `docs/archive/delivery/` | 已迁移并原样归档 |
| `docs/plans/2026-07-31-documentation-migration.md` | 归档 | 迁移执行依据 | `docs/archive/delivery/` | 已原样归档 |
| `docs/delivery/process/documentation-migration-ledger.md` | 验收后归档 | 迁移审计证据 | `docs/archive/delivery/` | 已写入审计结果并归档 |
| `docs/archive/04-架构评审-问题确认记录.md` | 移动 | 归档 | `docs/archive/architecture/reviews/` | 已原样归档 |
| `docs/archive/06-契约V0讨论记录.md` | 移动 | 归档 | `docs/archive/architecture/discussions/` | 已原样归档 |
| `docs/data/*.json` | 保留 | `docs/data/` | 不归档 | 保留 |
| `openspec/config.yaml` | 保留 | `openspec/config.yaml` | 不归档 | 保留 |

## 3. 审计记录

| 检查 | 结果 |
|---|---|
| 迁移前文件哈希与编号基线 | 已生成：21 个文件，见 `tools/documentation-migration/baseline.json` |
| 原始快照完整性 | 21/21 份快照哈希通过；13 份归档原件与迁移前哈希一致 |
| 样本数据 | 6/6 个 JSON 与迁移基线哈希一致 |
| 稳定编号覆盖 | 基线 207 个稳定编号全部保留；68 个 F 事实块在活动区各有一个原文主归属 |
| 决策与状态绑定 | 所有带 D/Q 主编号的原文行按原状态、依据和文本覆盖；架构 ADR 与模块 decisions 无缺失 |
| 评审与讨论覆盖 | CR/IM 详细小节按阶段唯一归属；33 条 IM/RV 汇总行与第 6～64 节讨论原文覆盖通过 |
| 架构与进度职责 | 三份架构正文只保留目标态；`PROGRESS.md` 只保留 Step 任务、依赖和状态 |
| 来源覆盖 | 架构、事实、决策、模块 work、过程和验证计划均保留来源元数据 |
| 旧路径与链接 | 活动文档旧路径归零；归档原文中的历史路径按例外保留；Markdown 相对链接目标存在 |
| `git diff --check` | 通过；仅报告用户既有 `CLAUDE.md` 行尾转换警告，无 whitespace error |
| 用户既有修改隔离 | `CLAUDE.md` 和三个已修改 JSON 未被迁移脚本改写或纳入迁移提交 |

最终验证命令：`powershell -NoProfile -ExecutionPolicy Bypass -File tools/documentation-migration/verify.ps1 -Mode Verify`。

归档原件中的旧文件名、旧相对路径和历史状态属于审计证据，不按当前导航修订；活动文档统一指向治理后的路径。

## 4. 第一批目标文件

| 范围 | 目标 |
|---|---|
| 必读入口 | `docs/README.md` |
| 总体进度 | `docs/PROGRESS.md` |
| 过程治理 | `docs/delivery/process/*.md` |
| 总体/Core/UI 目标架构 | `docs/architecture/overview.md`、`core.md`、`ui.md` |
| 架构事实 | `docs/architecture/facts/*.md` |
| 架构决策 | `docs/architecture/decisions/ADR-001`～`ADR-005` |

## 5. 第二批目标文件

| 范围 | 目标 |
|---|---|
| 模块事实与决策 | `docs/detailed-design/*/facts.md`、`decisions.md` |
| 讨论与评审输入 | `docs/detailed-design/*/work/` |
| 题型与能力导航 | `docs/detailed-design/question-types/`、`capabilities/` |
| 验证计划 | `docs/verification/` |
| 发布、迁移与验收导航 | `docs/delivery/releases/`、`migrations/`、`acceptance/` |
| 样本与 OpenSpec 导航 | `docs/data/README.md`、`openspec/*/README.md` |
| 历史原件 | `docs/archive/` |
