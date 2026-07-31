param(
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'migrate.ps1') -RepositoryRoot $RepositoryRoot

$factsSource = 'docs/archive/legacy-documents/01-现状事实.md'
$decisionsSource = 'docs/archive/legacy-documents/02-重构决策.md'
$discussionSource = 'docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md'

function Get-FactBlock([string]$Id) {
    return Get-MarkdownSection $factsSource ('^' + [regex]::Escape($Id) + '(?:\s|$)')
}

function New-FactsDocument([string]$Path, [string]$Title, [string[]]$Ids) {
    $blocks = @($Ids | ForEach-Object { Get-FactBlock $_ })
    New-MigrationDocument $Path $Title @($factsSource) $blocks
}

function Get-PrimaryRows([string[]]$Ids) {
    $lines = [regex]::Split((Read-Text $decisionsSource), '\r?\n')
    $result = @()
    foreach ($line in $lines) {
        $match = [regex]::Match($line, '(?<![A-Za-z0-9])(?:D-\d+[a-z]?|Q-[A-Z]+-\d+)(?![A-Za-z0-9])')
        if ($match.Success -and $match.Value -in $Ids) { $result += $line }
    }
    return $result
}

function New-ModuleDecisionDocument([string]$Path, [string]$Title, [string]$Scope, [string[]]$Ids) {
    $rows = Get-PrimaryRows $Ids
    $content = @"
# $Title

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：$Scope
>
> 来源：``$decisionsSource``

## 原文条目

$($rows -join "`r`n")
"@
    Write-Text $Path ($content.TrimEnd() + "`r`n")
}

function New-ModuleReadme([string]$Path, [string]$Title, [string]$Stage, [string[]]$Documents) {
    $documentRows = @($Documents | ForEach-Object { "| ``$_`` | 已有内容时维护对应真相或过程材料 |" })
    $content = @"
# $Title

> 归属阶段：$Stage

本目录是该模块详细设计材料的唯一入口。架构约束仍以 ``docs/architecture/`` 为准；本目录不复制跨模块真相。

| 文档 | 职责 |
|---|---|
$($documentRows -join "`r`n")
"@
    Write-Text $Path ($content.TrimEnd() + "`r`n")
}

# B/C/样本事实尚未进入架构事实目录，按唯一模块原文搬迁。
New-FactsDocument 'docs/detailed-design/core/facts.md' 'Core 模块事实' @('F-010','F-011','F-021','F-030','F-036','F-038','F-070','F-074')
New-FactsDocument 'docs/detailed-design/ui/facts.md' 'UI 模块事实' @('F-029','F-079')
New-FactsDocument 'docs/detailed-design/richtext/facts.md' '富文本模块事实' @('F-031','F-032','F-033','F-034','F-035','F-076','F-077')
New-FactsDocument 'docs/detailed-design/capabilities/required-and-completion/facts.md' '必答与完成状态事实' @('F-022','F-023')
New-FactsDocument 'docs/detailed-design/capabilities/numbering/facts.md' '题号事实' @('F-025','F-073b')
New-FactsDocument 'docs/detailed-design/capabilities/shuffle/facts.md' '乱序事实' @('F-026')
New-FactsDocument 'docs/detailed-design/capabilities/rules-expansion/facts.md' '规则与扩展事实' @('F-027','F-028','F-075','F-075b','F-075c','F-090','F-091','F-092')
New-FactsDocument 'docs/detailed-design/question-types/facts.md' '题型体系事实' @('F-020','F-071','F-072','F-073')
New-FactsDocument 'docs/detailed-design/question-types/09-combination/facts.md' '组合题事实' @('F-024')
New-FactsDocument 'docs/detailed-design/question-types/19-interactive/facts.md' '交互题事实' @('F-037','F-078')

# 架构级 D 条目已在 ADR 唯一拥有；这里只迁移剩余模块级 D/Q 原文行。
New-ModuleDecisionDocument 'docs/detailed-design/core/decisions.md' 'Core 模块决策与问题' 'detailed-design/core' @('D-031','Q-LEG-01','Q-LEG-04')
New-ModuleDecisionDocument 'docs/detailed-design/ui/decisions.md' 'UI 模块决策与问题' 'detailed-design/ui' @('D-035','D-037','Q-LEG-11','Q-LEG-13')
New-ModuleDecisionDocument 'docs/detailed-design/capabilities/rules-expansion/decisions.md' '规则与扩展决策' 'detailed-design/capabilities/rules-expansion' @('D-024','D-025','D-026','D-033','Q-LEG-05')
New-ModuleDecisionDocument 'docs/detailed-design/capabilities/shuffle/decisions.md' '乱序决策与问题' 'detailed-design/capabilities/shuffle' @('D-036','Q-LEG-02')
New-ModuleDecisionDocument 'docs/detailed-design/question-types/19-interactive/decisions.md' '交互题问题' 'detailed-design/question-types/19-interactive' @('Q-LEG-03')

# Coding 从 CodingPaper 到细节作为一个完整讨论单元，按已确认归属整体放入 UI。
$uiDiscussion = @(6..60 | ForEach-Object { Get-MarkdownSection $discussionSource ('^' + $_ + '\.') })
New-MigrationDocument 'docs/detailed-design/ui/work/discussion.md' 'UI 跨阶段讨论输入' @($discussionSource) $uiDiscussion

$infrastructureDiscussion = @(61..64 | ForEach-Object { Get-MarkdownSection $discussionSource ('^' + $_ + '\.') })
New-MigrationDocument 'docs/detailed-design/infrastructure/work/discussion.md' '基建跨阶段讨论输入' @($discussionSource) $infrastructureDiscussion

$discussionLines = [regex]::Split((Read-Text $discussionSource), '\r?\n')
function New-ReviewDocument([string]$Path, [string]$Title, [string[]]$Ids) {
    $sections = @($Ids | Where-Object { $_ -match '^(?:CR|IM)-' } | ForEach-Object {
        Get-MarkdownSection $discussionSource ('^' + [regex]::Escape($_) + '(?:\s|$)')
    })
    $rows = @()
    foreach ($line in $discussionLines) {
        if ($line -notmatch '^\|') { continue }
        $match = [regex]::Match($line, '(?<![A-Za-z0-9])(?:IM-\d+|RV-\d+)(?![A-Za-z0-9])')
        if ($match.Success -and $match.Value -in $Ids) { $rows += $line }
    }
    $content = @($sections)
    if ($rows.Count -gt 0) { $content += ("## 汇总原文`r`n`r`n" + ($rows -join "`r`n")) }
    New-MigrationDocument $Path $Title @($discussionSource) $content
}

New-ReviewDocument 'docs/detailed-design/infrastructure/work/review.md' '基建评审问题' (@(3..24 | ForEach-Object { 'IM-' + $_.ToString('00') }) + @('RV-01','RV-02','RV-03','RV-09'))
New-ReviewDocument 'docs/detailed-design/ui/work/review.md' 'UI 与 Coding 评审问题' @('CR-01','IM-01','RV-05','RV-06')
New-ReviewDocument 'docs/detailed-design/richtext/work/review.md' '富文本评审问题' @('RV-07')
New-ReviewDocument 'docs/detailed-design/question-types/19-interactive/work/review.md' '交互题评审问题' @('RV-08')

$moduleReadmes = @(
    @('docs/detailed-design/infrastructure/README.md','基建','Step 1','work/discussion.md','work/review.md'),
    @('docs/detailed-design/core/README.md','Core','Step 2；Step 7 扩题型时可回看','facts.md','decisions.md'),
    @('docs/detailed-design/ui/README.md','UI','Step 3；Step 7 扩题型时可回看','facts.md','decisions.md','work/discussion.md','work/review.md'),
    @('docs/detailed-design/richtext/README.md','富文本','Step 4','facts.md','work/review.md'),
    @('docs/detailed-design/capabilities/required-and-completion/README.md','必答与完成状态','Step 7','facts.md'),
    @('docs/detailed-design/capabilities/numbering/README.md','题号','Step 7','facts.md'),
    @('docs/detailed-design/capabilities/rules-expansion/README.md','规则与扩展','Step 7','facts.md','decisions.md'),
    @('docs/detailed-design/capabilities/shuffle/README.md','乱序','Step 7','facts.md','decisions.md'),
    @('docs/detailed-design/question-types/09-combination/README.md','组合题','Step 7','facts.md'),
    @('docs/detailed-design/question-types/19-interactive/README.md','交互题','Step 7','facts.md','decisions.md','work/review.md')
)
foreach ($item in $moduleReadmes) {
    New-ModuleReadme $item[0] $item[1] $item[2] @($item[3..($item.Count - 1)])
}

$emptyCapabilityReadmes = @(
    @('navigation-and-progress','导航与进度'), @('timing','计时'), @('mark-and-flag','标记'),
    @('persistence-and-resume','持久化与续答'), @('answer-log','答案日志'), @('paper-shell-and-media','试卷壳与媒体')
)
foreach ($item in $emptyCapabilityReadmes) {
    New-ModuleReadme "docs/detailed-design/capabilities/$($item[0])/README.md" $item[1] 'Step 7' @('README.md')
}

$questionTypes = @(
    @('01-single-choice','单选题'), @('02-multiple-choice','多选题'), @('03-table','表格题'),
    @('04-fill-in-blank','填空题'), @('05-short-answer','简答题'), @('06-ranking','排序题'),
    @('07-scale','量表题'), @('08-paragraph','段落说明'), @('10-question-group','试题组'),
    @('11-recording','录音题'), @('13-painting','绘图题'), @('14-writing','书写题'),
    @('15-composition','作文题'), @('17-judgement','判断题'), @('18-matching','匹配题')
)
foreach ($item in $questionTypes) {
    New-ModuleReadme "docs/detailed-design/question-types/$($item[0])/README.md" $item[1] $(if ($item[0] -eq '01-single-choice') { 'Step 2 / Step 3 / Step 5' } else { 'Step 7' }) @('README.md')
}

New-ModuleReadme 'docs/detailed-design/integrations/eachina/single-choice-pilot/README.md' 'eachina 单选试点' 'Step 6' @('README.md')
New-ModuleReadme 'docs/detailed-design/integrations/eachina/full-migration/README.md' 'eachina 全量接入' 'Step 9' @('README.md')

$questionTypeIndex = @'
# 题型详细设计

本目录按 17 个独立题型维护。`181` 是匹配题富文本条目、`31` 是表格子结构，均不建立独立题型目录；`12` 为死类型，也不建立实现目录。对应依据见 `facts.md`。

单选题先在 Step 2、Step 3 建立 Core/UI 基线并于 Step 5 垂直验证；其余题型在 Step 7 分批扩面。扩题型发现公共契约问题时，可以回到 Core/UI 继续讨论并更新其唯一真相。
'@
Write-Text 'docs/detailed-design/question-types/README.md' ($questionTypeIndex.TrimEnd() + "`r`n")

Write-Output 'MODULE_DOCS_OK'
