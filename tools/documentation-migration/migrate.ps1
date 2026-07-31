param(
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Read-Text([string]$Path) {
    return [System.IO.File]::ReadAllText((Join-Path $RepositoryRoot $Path))
}

function Write-Text([string]$Path, [string]$Content) {
    $absolutePath = Join-Path $RepositoryRoot $Path
    $directory = Split-Path -Parent $absolutePath
    if (-not (Test-Path -LiteralPath $directory)) {
        New-Item -ItemType Directory -Path $directory -Force | Out-Null
    }
    [System.IO.File]::WriteAllText($absolutePath, $Content, $Utf8NoBom)
}

function Get-MarkdownSection([string]$Path, [string]$HeadingPattern) {
    $content = Read-Text $Path
    $headingRegex = [regex]'(?m)^(#{1,6})\s+(.+?)\r?$'
    $headingMatches = $headingRegex.Matches($content)
    $startMatch = $null

    foreach ($match in $headingMatches) {
        if ([regex]::IsMatch($match.Groups[2].Value, $HeadingPattern)) {
            $startMatch = $match
            break
        }
    }

    if ($null -eq $startMatch) {
        throw "Heading '$HeadingPattern' not found in $Path"
    }

    $level = $startMatch.Groups[1].Value.Length
    $end = $content.Length
    foreach ($match in $headingMatches) {
        if ($match.Index -le $startMatch.Index) { continue }
        if ($match.Groups[1].Value.Length -le $level) {
            $end = $match.Index
            break
        }
    }

    return $content.Substring($startMatch.Index, $end - $startMatch.Index)
}

function Get-MarkdownPreamble([string]$Path) {
    $content = Read-Text $Path
    $nextHeading = [regex]::Match($content, '(?m)^##\s+')
    if (-not $nextHeading.Success) { return $content }
    return $content.Substring(0, $nextHeading.Index)
}

function Convert-ArchivedPathReferences([string]$Content) {
    $replacements = [ordered]@{
        'docs/plans/2026-07-28-cross-stage-design-decision-record.md' = 'docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md'
        'docs/plans/2026-07-27-refactor-implementation-process-design.md' = 'docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md'
        'docs/plans/2026-07-30-refactor-stage-governance-design.md' = 'docs/archive/legacy-documents/2026-07-30-refactor-stage-governance-design.md'
        'docs/plans/2026-07-31-documentation-governance-design.md' = 'docs/archive/delivery/2026-07-31-documentation-governance-design.md'
        'docs/03-架构设计-core.md' = 'docs/archive/legacy-documents/03-架构设计-core.md'
        'docs/03-架构设计-ui.md' = 'docs/archive/legacy-documents/03-架构设计-ui.md'
        'docs/03-架构设计.md' = 'docs/archive/legacy-documents/03-架构设计.md'
        'docs/02-重构决策.md' = 'docs/archive/legacy-documents/02-重构决策.md'
        'docs/01-现状事实.md' = 'docs/archive/legacy-documents/01-现状事实.md'
        'docs/00-重构进度.md' = 'docs/archive/legacy-documents/00-重构进度.md'
        'docs/04-架构评审报告.md' = 'docs/archive/architecture/reviews/04-架构评审报告.md'
    }
    foreach ($item in $replacements.GetEnumerator()) {
        $Content = $Content.Replace($item.Key, $item.Value)
    }
    return $Content
}

function New-MigrationDocument(
    [string]$Path,
    [string]$Title,
    [string[]]$Sources,
    [string[]]$Sections
) {
    $sourceText = ($Sources | ForEach-Object { "- ``$_``" }) -join "`r`n"
    $body = ($Sections | ForEach-Object { (Convert-ArchivedPathReferences $_).TrimEnd("`r", "`n") }) -join "`r`n`r`n"
    $content = @"
# $Title

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
$sourceText

$body
"@
    Write-Text $Path ($content.TrimEnd() + "`r`n")
}

function Get-TableRowsByIds([string]$Path, [string[]]$Ids) {
    $content = Read-Text $Path
    $lines = [regex]::Split($content, '\r?\n')
    $escapedIds = $Ids | ForEach-Object { [regex]::Escape($_) }
    $pattern = '(?i)(' + ($escapedIds -join '|') + ')'
    return @($lines | Where-Object { $_ -match '^\|' -and $_ -match $pattern })
}

function Get-LinesByIds([string]$Path, [string[]]$Ids) {
    $content = Read-Text $Path
    $lines = [regex]::Split($content, '\r?\n')
    $escapedIds = $Ids | ForEach-Object { [regex]::Escape($_) }
    $pattern = '(?i)(?<![A-Za-z0-9])(' + ($escapedIds -join '|') + ')(?![A-Za-z0-9])'
    return @($lines | Where-Object { $_ -match $pattern })
}

function New-DecisionDocument(
    [string]$Path,
    [string]$Title,
    [string]$Source,
    [string[]]$Ids,
    [string]$Scope
) {
    $rows = Get-LinesByIds $Source $Ids
    $content = @"
# $Title

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：$Scope
>
> 来源：``$Source``

## 原文条目

$($rows -join "`r`n")
"@
    Write-Text $Path ($content.TrimEnd() + "`r`n")
}
