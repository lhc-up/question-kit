# 文档信息架构与无损迁移设计

> 状态：已确认
>
> 日期：2026-07-31
>
> 范围：仅治理规划仓文档，不修改产品架构、业务事实、已确认决策或实现代码。

## 1. 目标

现有文档同时承担宏观介绍、进度、事实、决策、架构、详细设计输入、讨论过程和评审记录，导致真相源分散、内容重复且生命周期不清晰。

本次治理按“阅读对象、内容归属、生命周期”重组：

1. 提供一份很少变化的项目必读文档。
2. 提供一份只记录任务树和状态的总体进度文档。
3. 把总体、Core、UI 目标架构收敛到 `architecture/`。
4. 把事实和决策按唯一主模块归属，其他模块只引用。
5. 把详细设计、测试设计和追踪矩阵按模块收敛到 `detailed-design/`。
6. 把跨模块验证、交付过程、迁移、发布和验收分别治理。
7. 把讨论、评审、被替代方案和已完成变更归档。

## 2. 迁移不变式

本次迁移必须满足以下硬约束：

- 不新增业务事实、产品决策、架构决策或需求结论。
- 不修改任何已记录事实、已确认决策、状态、编号、依据和适用范围。
- 不删除事实或决策；失效、被替代和已否决内容仍须保留原文与原状态。
- 允许原文移动、按模块拆分、同类内容合并、增加文档标题、导航、来源和生命周期说明。
- 同一事实或决策只有一个当前主归属；其他文档使用编号和相对链接引用，不复制正文。
- 架构正文只描述目标态。现状事实、取舍原因、评审过程和实施计划分别进入 facts、decisions、archive 和 delivery。
- 迁移账本必须记录每个原文件或原章节的目标位置和处理动作。
- 迁移完成后必须执行来源覆盖审计、编号覆盖审计、旧路径审计和链接审计。

## 3. 目标结构

```text
docs/
├─ README.md
├─ PROGRESS.md
├─ architecture/
│  ├─ README.md
│  ├─ overview.md
│  ├─ core.md
│  ├─ ui.md
│  ├─ facts/
│  └─ decisions/
├─ detailed-design/
│  ├─ README.md
│  ├─ _templates/
│  ├─ infrastructure/
│  ├─ core/
│  ├─ ui/
│  ├─ richtext/
│  ├─ capabilities/
│  ├─ question-types/
│  └─ integrations/
├─ verification/
├─ delivery/
│  ├─ process/
│  ├─ releases/
│  ├─ migrations/
│  └─ acceptance/
├─ data/
└─ archive/
```

`openspec/` 继续位于仓库根目录，保留 `config.yaml`、`specs/`、`changes/` 和 OpenSpec 自身的归档结构。

## 4. 顶层职责

| 位置 | 唯一职责 |
|---|---|
| `docs/README.md` | 项目、业务、问题、重构原因、愿景、交付物和宏观路线 |
| `docs/PROGRESS.md` | Step 1～Step 9 完整任务树、依赖、状态、阻塞和下一步 |
| `docs/architecture/` | 目标架构及支撑架构的事实和 ADR |
| `docs/detailed-design/` | 按模块组织的事实、决策、详细设计、测试设计和追踪矩阵 |
| `docs/verification/` | Step 5、Step 8 等跨模块组合验证 |
| `docs/delivery/` | 开发流程、质量门禁、OpenSpec、发布、迁移和验收 |
| `docs/data/` | 长期样本与预期结果 |
| `docs/archive/` | 不再指导当前工作的历史过程材料 |

## 5. 模块文档约定

模块启动时按实际需要创建以下文件，不预建无内容的占位文件：

```text
<module>/
├─ README.md
├─ facts.md
├─ decisions.md
├─ design.md
├─ test-design.md
├─ traceability.md
└─ work/
   ├─ discussion.md
   ├─ review.md
   └─ implementation-plan.md
```

其中 `facts.md` 和 `decisions.md` 只接收归属于该模块的原有内容；`design.md`、`test-design.md` 和 `traceability.md` 在对应阶段正式设计时创建。本次文档迁移不得根据事实自行补写尚未形成的设计。

Step 3 的 UI 只维护一份 `design.md`，公共 UI、Edit、Answer/Preview 和 Coding 是同一文件中的内部模块。Step 7 的题型批次可以修改公共 Core/UI 设计，但不得建立竞争性的公共设计真相源。

## 6. 生命周期

| 文档类型 | 活动期位置 | 完成后处理 |
|---|---|---|
| 宏观必读、进度 | `docs/` 根 | 长期维护 |
| 架构 | `architecture/` | 长期维护；被替代版本归档 |
| 架构事实、ADR | `architecture/facts`、`architecture/decisions` | 长期保留 |
| 模块事实、决策、正式设计 | 对应模块目录 | 长期保留 |
| 模块讨论、评审和实施计划 | 对应模块 `work/` | 完成后移入 `archive/detailed-design/` |
| 架构评审 | 架构设计期间活动 | 架构冻结且问题完成路由后归档 |
| OpenSpec change | `openspec/changes/` | 完成后由 OpenSpec 归档并同步 specs |
| 验证和验收报告 | `verification/`、`delivery/acceptance/` | 最终结果保留，过程快照归档 |
| 旧全局混合文档 | 当前原路径 | 内容完成迁移和审计后整体归档 |

## 7. 验收

迁移只有同时满足以下条件才算完成：

1. 每个原文档和原章节在迁移账本中都有唯一处理结果。
2. 所有 `F-*`、`D-*`、`Q-*`、`IM-*`、`RV-*` 编号均可从新入口找到。
3. 已确认、候选、讨论中、已否决、已关闭和待外部等状态未发生变化。
4. 三份架构正文只保留目标态；移出的内容在 facts、decisions、delivery 或 archive 中可追溯。
5. `README.md` 不包含实时任务细节，`PROGRESS.md` 不包含设计正文。
6. 旧路径引用归零，所有本地链接有效。
7. 原始混合文档归档后保持可读，可用于逐字审计迁移结果。
