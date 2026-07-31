param(
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'migrate.ps1') -RepositoryRoot $RepositoryRoot

$progressSource = 'docs/archive/legacy-documents/00-重构进度.md'
$processSource = 'docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md'
$stageSource = 'docs/archive/legacy-documents/2026-07-30-refactor-stage-governance-design.md'
$governanceSource = 'docs/archive/delivery/2026-07-31-documentation-governance-design.md'
$discussionSource = 'docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md'

$readmeSections = @(
    (Get-MarkdownSection $progressSource '^1\. 我们在做什么$'),
    (Get-MarkdownSection $progressSource '^2\. 涉及哪些系统$'),
    (Get-MarkdownSection $progressSource '^3\. 现状与痛点'),
    (Get-MarkdownSection $progressSource '^4\. 为什么要做'),
    (Get-MarkdownSection $stageSource '^2\. 总体步骤$'),
    @'
## 阅读顺序

1. [README.md](README.md)：理解项目、业务、重构原因、愿景和宏观路线。
2. [PROGRESS.md](PROGRESS.md)：查看完整任务树、当前状态、阻塞和下一步。
3. [architecture/](architecture/README.md)：查看目标架构、架构事实和 ADR。
4. [detailed-design/](detailed-design/README.md)：进入当前模块的事实、决策、设计和测试。
5. [delivery/process/](delivery/process/README.md)：查看执行流程和质量门禁。
'@
)
New-MigrationDocument 'docs/README.md' '出题/答题重构' @($progressSource, $stageSource) $readmeSections

$progressStatus = @'
## 当前状态

| Step | 状态 | 当前任务 |
|---|---|---|
| Step 1：基建 | 当前阶段，尚未开工 | 提炼正式详细设计、测试设计和追踪矩阵，确认后进入实现 |
| Step 2～Step 9 | 未启动 | 按直接依赖与总体步骤依次准入 |
'@
$progressSections = @(
    $progressStatus,
    (Get-MarkdownSection $stageSource '^2\. 总体步骤$'),
    (Get-MarkdownSection $stageSource '^11\. 当前动作$')
)
New-MigrationDocument 'docs/PROGRESS.md' '重构总体进度' @($stageSource) $progressSections

$processReadme = @'
# 交付过程文档

本目录只描述项目如何执行、验证和治理，不定义产品架构或模块设计。

| 文档 | 职责 |
|---|---|
| [development-lifecycle.md](development-lifecycle.md) | 九阶段依赖、每阶段执行流程和异常处理 |
| [documentation-governance.md](documentation-governance.md) | 文档职责、模块文档、追踪和归档规则 |
| [openspec-workflow.md](openspec-workflow.md) | OpenSpec 的职责、试运行和退出条件 |
| [quality-gates.md](quality-gates.md) | TDD、测试质量和合入门禁 |
| [documentation-migration-ledger.md](../../archive/delivery/documentation-migration-ledger.md) | 已完成文档无损迁移的来源与审计记录 |
'@
Write-Text 'docs/delivery/process/README.md' ($processReadme.TrimEnd() + "`r`n")

$lifecycleSections = @(
    (Get-MarkdownSection $processSource '^1\. 目的$'),
    (Get-MarkdownSection $processSource '^2\. 已冻结前提$'),
    (Get-MarkdownSection $processSource '^3\. Phase 0 完成定义$'),
    (Get-MarkdownSection $processSource '^4\. 整体九步划分$'),
    (Get-MarkdownSection $processSource '^5\. 步骤依赖与并行规则$'),
    (Get-MarkdownSection $processSource '^6\. 每一步的标准执行流程$'),
    (Get-MarkdownSection $processSource '^11\. 变更和异常处理$')
)
New-MigrationDocument 'docs/delivery/process/development-lifecycle.md' '重构开发生命周期' @($processSource) $lifecycleSections

$governanceSections = @(
    (Get-MarkdownSection $governanceSource '^1\. 目标$'),
    (Get-MarkdownSection $governanceSource '^2\. 迁移不变式$'),
    (Get-MarkdownSection $governanceSource '^3\. 目标结构$'),
    (Get-MarkdownSection $governanceSource '^4\. 顶层职责$'),
    (Get-MarkdownSection $governanceSource '^5\. 模块文档约定$'),
    (Get-MarkdownSection $governanceSource '^6\. 生命周期$'),
    (Get-MarkdownSection $processSource '^7\. 详细设计与测试设计要求$'),
    (Get-MarkdownSection $processSource '^8\. 追踪编号与保真矩阵$'),
    (Get-MarkdownSection $stageSource '^9\. 讨论文档与准入$'),
    ("## 文档治理复评记录`r`n`r`n" +
        (Get-MarkdownSection $discussionSource '^IM-02(?:\s|$)') + "`r`n" +
        "### 汇总原文`r`n`r`n" +
        (([regex]::Split((Read-Text $discussionSource), '\r?\n') | Where-Object { $_ -match '^\| (?:IM-02|RV-04) \|' }) -join "`r`n"))
)
New-MigrationDocument 'docs/delivery/process/documentation-governance.md' '文档治理规则' @($governanceSource, $processSource, $stageSource, $discussionSource) $governanceSections

New-MigrationDocument 'docs/delivery/process/openspec-workflow.md' 'OpenSpec 工作流' @($processSource) @(
    (Get-MarkdownSection $processSource '^9\. OpenSpec 的职责与试运行规则$')
)

New-MigrationDocument 'docs/delivery/process/quality-gates.md' 'TDD 与质量门禁' @($processSource) @(
    (Get-MarkdownSection $processSource '^10\. TDD 与测试质量门禁$')
)

Write-Output 'BATCH1_PROCESS_DOCS_OK'
