# Documentation Governance Migration Implementation Plan

> **For the agent:** REQUIRED SUB-SKILL: Use `sp-executing-plans` to implement this plan task-by-task.

**Goal:** 将现有文档无损迁移到已确认的信息架构中，同时证明已记录事实、决策、状态、编号和依据零丢失、零改写。

**Architecture:** 以当前工作树为唯一迁移输入，先保存原文快照和迁移账本，再按 Markdown 章节及稳定编号机械拆分。目标文档只增加标题、来源、导航和生命周期元数据；原始正文逐字搬迁。旧混合文档在覆盖审计通过后整体移入 `docs/archive/legacy-documents/`。

**Tech Stack:** Markdown、PowerShell、Git、ripgrep、OpenSpec 目录约定。

---

### Task 1: 建立迁移基线和审计工具

**Files:**
- Create: `tools/documentation-migration/migrate.ps1`
- Create: `tools/documentation-migration/verify.ps1`
- Create: `docs/delivery/process/documentation-migration-ledger.md`

**Steps:**

1. 枚举当前 `docs/` Markdown、JSON 和 `openspec/` 文件，记录路径、SHA-256、行数和生命周期。
2. 在迁移账本中为每个现有文件登记“保留、拆分、移动、归档”动作和目标路径。
3. 实现按二级/三级 Markdown 标题提取原文区块的函数；提取时保留区块正文，不改写文本。
4. 实现编号审计，采集 `F-*`、`D-*`、`Q-*`、`IM-*`、`RV-*` 及状态关键词的迁移前基线。
5. 运行基线模式，预期：所有当前文档均进入账本，无重复源路径和无目标动作条目。

### Task 2: 创建长期入口和过程治理文档

**Files:**
- Create: `docs/README.md`
- Create: `docs/PROGRESS.md`
- Create: `docs/delivery/process/README.md`
- Create: `docs/delivery/process/development-lifecycle.md`
- Create: `docs/delivery/process/documentation-governance.md`
- Create: `docs/delivery/process/openspec-workflow.md`
- Create: `docs/delivery/process/quality-gates.md`

**Steps:**

1. 从现有进度、实施过程和阶段治理文档中提取宏观项目内容到 `README.md`。
2. 从现有进度和九阶段过程文档中提取任务名称、依赖、状态和阻塞到 `PROGRESS.md`，不带设计正文。
3. 将标准执行流程、文档生命周期、OpenSpec 规则和质量门禁分别迁入 `delivery/process/`。
4. 在迁移账本中登记每个来源章节及目标文件。
5. 验证 `README.md` 不包含活动任务细节，`PROGRESS.md` 不包含 API、目录设计和实现方案正文。

### Task 3: 迁移目标架构、架构事实和 ADR

**Files:**
- Create: `docs/architecture/README.md`
- Create: `docs/architecture/overview.md`
- Create: `docs/architecture/core.md`
- Create: `docs/architecture/ui.md`
- Create: `docs/architecture/facts/business-and-systems.md`
- Create: `docs/architecture/facts/legacy-code-and-data.md`
- Create: `docs/architecture/facts/runtime-and-compatibility.md`
- Create: `docs/architecture/decisions/README.md`
- Create: `docs/architecture/decisions/ADR-001-package-topology.md`
- Create: `docs/architecture/decisions/ADR-002-layer-boundaries.md`
- Create: `docs/architecture/decisions/ADR-003-data-and-answer.md`
- Create: `docs/architecture/decisions/ADR-004-ui-distribution.md`
- Create: `docs/architecture/decisions/ADR-005-richtext-ownership.md`

**Steps:**

1. 按现有三个架构文件的章节边界提取目标态内容到 `overview.md`、`core.md`、`ui.md`。
2. 将现状映射、源码锚和兼容环境事实迁入三个架构 facts 文件。
3. 按原 D 编号及冻结修订原文，将架构级决策迁入五个 ADR；ADR 索引只建立链接和有效状态，不重述结论。
4. 将详细设计索引、OpenSpec 节奏、进度对齐和变更记录从架构正文移出，分别路由到详细设计索引、delivery 或 archive。
5. 验证架构正文没有丢失目标契约，且现状、讨论和变更流水均在账本中有目标位置。

### Task 4: 按模块迁移事实、决策和讨论输入

**Files:**
- Create as needed: `docs/detailed-design/<module>/README.md`
- Create as needed: `docs/detailed-design/<module>/facts.md`
- Create as needed: `docs/detailed-design/<module>/decisions.md`
- Create as needed: `docs/detailed-design/<module>/work/discussion.md`
- Create as needed: `docs/detailed-design/<module>/work/review.md`

**Modules:**

- `infrastructure`、`core`、`ui`、`richtext`。
- `capabilities/required-and-completion`、`numbering`、`rules-expansion`、`shuffle`、`navigation-and-progress`、`timing`、`mark-and-flag`、`persistence-and-resume`、`answer-log`、`paper-shell-and-media`。
- 17 个 `question-types/<code-name>`；单选目录只建立索引，不复制 Core/UI 真相。
- `integrations/eachina/single-choice-pilot`、`integrations/eachina/full-migration`。

**Steps:**

1. 从原 `01-现状事实.md` 按 F 编号和主题将事实区块原文迁入唯一模块。
2. 从原 `02-重构决策.md` 按 D/Q 编号和归属将模块级决策、开放问题原文迁入唯一模块。
3. 从跨阶段设计决策记录按章节及 IM/RV 归属迁入模块 discussion/review；候选、讨论中、已否决状态保持不变。
4. 只为已有内容的模块创建 facts、decisions 或 work 文件；不创建空设计占位。
5. 为跨模块引用增加编号链接，不复制被引用正文。
6. 验证每个迁移区块在账本中只有一个当前主归属。

### Task 5: 创建详细设计导航、验证、交付和数据导航

**Files:**
- Create: `docs/detailed-design/README.md`
- Create: `docs/detailed-design/_templates/README.md`
- Create: `docs/detailed-design/_templates/design.md`
- Create: `docs/detailed-design/_templates/test-design.md`
- Create: `docs/detailed-design/_templates/traceability.md`
- Create: `docs/verification/README.md`
- Create: `docs/verification/single-choice/validation-plan.md`
- Create: `docs/verification/phase-0/validation-plan.md`
- Create: `docs/delivery/releases/README.md`
- Create: `docs/delivery/migrations/README.md`
- Create: `docs/delivery/acceptance/README.md`
- Create: `docs/data/README.md`

**Steps:**

1. 把现有 DD 路由、阶段归属和问题归属迁入详细设计导航，不生成尚未讨论的正式设计内容。
2. 把 Step 5、Step 8 已确认的验证范围迁入对应 validation plan；报告文件在真实验收时创建。
3. 把已有发布、迁移和验收要求迁入 delivery 导航；不预写尚未发生的结果。
4. 保持六个 JSON 样本文件内容和路径不变，仅增加 `docs/data/README.md` 导航。
5. 为 OpenSpec `specs/`、`changes/` 增加目录说明时，不创建虚假 change 或 spec。

### Task 6: 归档原始混合文档

**Files:**
- Create: `docs/archive/README.md`
- Move to: `docs/archive/legacy-documents/`
- Move to: `docs/archive/architecture/reviews/`
- Move to: `docs/archive/architecture/discussions/`

**Steps:**

1. 将原 `00`～`04`、三个 plans 文档和已存在 archive 文档按生命周期移动到归档目录。
2. 保持归档文件正文和文件编码不变；只通过父目录和归档 README 说明其状态。
3. 将架构评审报告和确认记录归入 architecture/reviews。
4. 将契约 V0 讨论和跨阶段讨论原件归入 architecture/discussions 或 legacy-documents。
5. 更新所有当前入口的相对链接，确保主线不再引用旧路径。

### Task 7: 执行无损覆盖审计

**Files:**
- Modify: `docs/delivery/process/documentation-migration-ledger.md`
- Test: `tools/documentation-migration/verify.ps1`

**Steps:**

1. 运行 `git diff --check`，预期无 whitespace 错误。
2. 运行旧路径搜索，预期主线文档不再引用旧路径；归档原文中的历史路径允许存在并登记例外。
3. 对比迁移前后 F/D/Q/IM/RV 编号集合和出现次数；任何减少必须由归档原文或唯一迁移目标解释。
4. 对比状态关键词及其编号绑定，确保已确认、待定、已否决、已关闭等状态未改变。
5. 验证每个迁移账本来源都有目标，每个当前目标都有来源。
6. 验证所有 Markdown 相对链接目标存在。
7. 检查 Git 状态，确认 `CLAUDE.md` 和三个 JSON 的既有用户改动未被迁移脚本改写或纳入提交。
8. 将审计结果写入迁移账本；存在任何未解释差异时不得宣称迁移完成。
