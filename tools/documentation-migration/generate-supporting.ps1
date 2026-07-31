param(
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'migrate.ps1') -RepositoryRoot $RepositoryRoot

$processSource = 'docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md'

$detailedDesignReadme = @'
# 详细设计

本目录按实施模块治理事实、决策、正式设计、测试设计、追踪关系和过程材料。架构约束以 `docs/architecture/` 为唯一真相，步骤状态以 `docs/PROGRESS.md` 为唯一入口。

| 模块 | 主要讨论时点 |
|---|---|
| [infrastructure/](infrastructure/README.md) | Step 1 基建 |
| [core/](core/README.md) | Step 2；Step 7 扩题型时可回看 |
| [ui/](ui/README.md) | Step 3；Step 7 扩题型时可回看，单一设计文档内分模块 |
| [richtext/](richtext/README.md) | Step 4 |
| [question-types/01-single-choice/](question-types/01-single-choice/README.md) | Step 2、Step 3、Step 5 |
| [capabilities/](capabilities/) 与 [其余 question-types/](question-types/README.md) | Step 7 分批扩面 |
| [integrations/eachina/single-choice-pilot/](integrations/eachina/single-choice-pilot/README.md) | Step 6 |
| [integrations/eachina/full-migration/](integrations/eachina/full-migration/README.md) | Step 9 |

仅在模块开始正式设计后创建 `design.md`、`test-design.md` 和 `traceability.md`。讨论输入放在 `work/`，不得直接充当正式设计。
'@
Write-Text 'docs/detailed-design/README.md' ($detailedDesignReadme.TrimEnd() + "`r`n")

$templateReadme = @'
# 详细设计模板

这些模板只定义文档结构，不预写任何模块事实、决策或实现结论。使用时复制到对应模块，并删除不适用的小节。
'@
Write-Text 'docs/detailed-design/_templates/README.md' ($templateReadme.TrimEnd() + "`r`n")

$designTemplate = @'
# <模块>详细设计

## 1. 范围与非目标

## 2. 架构约束

## 3. 输入事实与已确认决策

## 4. 目标结构与职责

## 5. 数据、状态与接口

## 6. 异常、边界与兼容

## 7. 可观测性与运维

## 8. 风险与待决问题

## 9. 追踪关系
'@
Write-Text 'docs/detailed-design/_templates/design.md' ($designTemplate.TrimEnd() + "`r`n")

$testTemplate = @'
# <模块>测试设计

## 1. 验证目标与范围

## 2. 需求与风险覆盖

## 3. 测试层级与环境

## 4. 正常、边界与异常场景

## 5. 兼容、性能与安全

## 6. 回归范围与退出门禁

## 7. 测试数据与证据

## 8. 追踪关系
'@
Write-Text 'docs/detailed-design/_templates/test-design.md' ($testTemplate.TrimEnd() + "`r`n")

$traceabilityTemplate = @'
# <模块>追踪矩阵

| 事实/需求/决策 ID | 架构约束 | 设计位置 | 测试位置 | 状态/说明 |
|---|---|---|---|---|
'@
Write-Text 'docs/detailed-design/_templates/traceability.md' ($traceabilityTemplate.TrimEnd() + "`r`n")

$verificationReadme = @'
# 验证与验收

本目录保存跨模块验证计划和真实执行结果。计划只描述验证范围与退出条件；报告仅在实际执行后创建，不预写通过结论。

| 目录 | 职责 |
|---|---|
| [single-choice/](single-choice/validation-plan.md) | Step 5 单选题垂直验证 |
| [phase-0/](phase-0/validation-plan.md) | Step 8 Phase 0 全量收口 |
'@
Write-Text 'docs/verification/README.md' ($verificationReadme.TrimEnd() + "`r`n")

New-MigrationDocument 'docs/verification/single-choice/validation-plan.md' '单选题垂直验证计划' @($processSource) @(
    (Get-MarkdownSection $processSource '^Step 5：单选题垂直验证$')
)
New-MigrationDocument 'docs/verification/phase-0/validation-plan.md' 'Phase 0 全量收口验证计划' @($processSource) @(
    (Get-MarkdownSection $processSource '^Step 8：Phase 0 全量收口$')
)

$releaseReadme = @'
# 发布记录

本目录在真实版本发布时保存发布说明、版本证据和对应变更链接。未发生的发布不创建占位报告；发布流程与门禁见 `../process/`。
'@
Write-Text 'docs/delivery/releases/README.md' ($releaseReadme.TrimEnd() + "`r`n")

$migrationReadme = @'
# 迁移记录

本目录保存业务接入或数据迁移的执行方案、兼容清单、回滚条件和真实结果。模块设计仍归 `docs/detailed-design/`，这里不形成第二份设计真相。
'@
Write-Text 'docs/delivery/migrations/README.md' ($migrationReadme.TrimEnd() + "`r`n")

$acceptanceReadme = @'
# 验收记录

本目录保存真实验收范围、环境、结果和遗留问题。尚未执行的验收只在 `docs/verification/` 维护计划，不预写通过结论。
'@
Write-Text 'docs/delivery/acceptance/README.md' ($acceptanceReadme.TrimEnd() + "`r`n")

$dataReadme = @'
# 样本数据

本目录保留现有试卷、问卷、富文本及对应答案样本，文件内容和路径不在本次文档治理中修改。

| 文件 | 配对关系 |
|---|---|
| [测试卷全题型带code.json](测试卷全题型带code.json) | [测试卷全题型带code-答案.json](测试卷全题型带code-答案.json) |
| [问卷全题型.json](问卷全题型.json) | [问卷全题型-答案.json](问卷全题型-答案.json) |
| [富文本全格式.json](富文本全格式.json) | [富文本全格式-答案.json](富文本全格式-答案.json) |
'@
Write-Text 'docs/data/README.md' ($dataReadme.TrimEnd() + "`r`n")

$specsReadme = @'
# OpenSpec 主规格

这里保存经确认并同步后的当前规格。详细设计和架构真相仍分别位于 `docs/detailed-design/` 与 `docs/architecture/`；没有真实规格时不创建占位 spec。
'@
Write-Text 'openspec/specs/README.md' ($specsReadme.TrimEnd() + "`r`n")

$changesReadme = @'
# OpenSpec 变更

这里保存按步骤实施的真实 OpenSpec change。只有对应模块的详细设计、测试设计和追踪关系已确认后才创建 change，不为未来步骤预建空变更。
'@
Write-Text 'openspec/changes/README.md' ($changesReadme.TrimEnd() + "`r`n")

Write-Output 'SUPPORTING_DOCS_OK'
