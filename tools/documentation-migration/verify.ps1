param(
    [ValidateSet('Baseline', 'Verify')]
    [string]$Mode = 'Verify',
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
$BaselinePath = Join-Path $PSScriptRoot 'baseline.json'
$SnapshotRoot = Join-Path $PSScriptRoot 'source-snapshot'
$StableIdPattern = '(?<![A-Za-z0-9])(?:F-\d+[a-z]?|D-\d+[a-z]?|Q-[A-Z]+-\d+|IM-\d+|RV-\d+)(?![A-Za-z0-9])'
$StatusPattern = '已确认|已定|已冻结|待定|待决策|待确认|讨论中|已否决|已关闭|待外部|已推翻'

function Get-RelativePath([string]$Base, [string]$Path) {
    $baseUri = New-Object System.Uri(($Base.TrimEnd('\') + '\'))
    $pathUri = New-Object System.Uri($Path)
    return [System.Uri]::UnescapeDataString($baseUri.MakeRelativeUri($pathUri).ToString()).Replace('/', '\')
}

function Get-Inventory {
    $files = Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs') -Recurse -File |
        Where-Object { $_.FullName -notlike "$SnapshotRoot*" } |
        Sort-Object FullName

    return @($files | ForEach-Object {
        $relativePath = Get-RelativePath $RepositoryRoot $_.FullName
        $text = if ($_.Extension -eq '.md') { [System.IO.File]::ReadAllText($_.FullName) } else { '' }
        $ids = if ($text) { @([regex]::Matches($text, $StableIdPattern) | ForEach-Object Value) } else { @() }
        $states = if ($text) { @([regex]::Matches($text, $StatusPattern) | ForEach-Object Value) } else { @() }
        [PSCustomObject]@{
            path = $relativePath
            sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash
            bytes = $_.Length
            lines = if ($text) { @([regex]::Split($text, '\r?\n')).Count } else { $null }
            ids = $ids
            states = $states
        }
    })
}

if ($Mode -eq 'Baseline') {
    if (Test-Path -LiteralPath $SnapshotRoot) {
        Remove-Item -LiteralPath $SnapshotRoot -Recurse -Force
    }
    New-Item -ItemType Directory -Path $SnapshotRoot -Force | Out-Null

    $inventory = Get-Inventory
    foreach ($item in $inventory) {
        $source = Join-Path $RepositoryRoot $item.path
        $target = Join-Path $SnapshotRoot $item.path
        $targetDirectory = Split-Path -Parent $target
        New-Item -ItemType Directory -Path $targetDirectory -Force | Out-Null
        Copy-Item -LiteralPath $source -Destination $target
    }

    $baseline = [PSCustomObject]@{
        generatedAt = (Get-Date).ToString('o')
        files = $inventory
    }
    $baseline | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $BaselinePath -Encoding UTF8
    Write-Output "BASELINE_OK files=$($inventory.Count) snapshot=$SnapshotRoot"
    exit 0
}

if (-not (Test-Path -LiteralPath $BaselinePath)) {
    throw 'Missing baseline.json. Run verify.ps1 -Mode Baseline first.'
}

$baseline = Get-Content -LiteralPath $BaselinePath -Raw -Encoding UTF8 | ConvertFrom-Json
$missingSnapshots = @()
$changedSnapshots = @()
foreach ($item in $baseline.files) {
    $snapshot = Join-Path $SnapshotRoot $item.path
    if (-not (Test-Path -LiteralPath $snapshot)) {
        $missingSnapshots += $item.path
        continue
    }
    $hash = (Get-FileHash -LiteralPath $snapshot -Algorithm SHA256).Hash
    if ($hash -ne $item.sha256) { $changedSnapshots += $item.path }
}

if ($missingSnapshots.Count -gt 0 -or $changedSnapshots.Count -gt 0) {
    throw "Snapshot audit failed. missing=$($missingSnapshots.Count) changed=$($changedSnapshots.Count)"
}

$currentMarkdown = Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs') -Recurse -Filter '*.md' -File
$currentText = ($currentMarkdown | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n"
$currentIds = @([regex]::Matches($currentText, $StableIdPattern) | ForEach-Object Value | Where-Object { $_ } | Sort-Object -Unique)
$baselineIds = @($baseline.files | ForEach-Object { @($_.ids) } | Where-Object { $_ -is [string] -and $_ } | Sort-Object -Unique)
$missingIds = @($baselineIds | Where-Object { $_ -notin $currentIds })
if ($missingIds.Count -gt 0) {
    throw "Stable ID audit failed: $($missingIds -join ', ')"
}

$failures = @()
function Add-Failure([string]$Message) {
    $script:failures += $Message
}

function Read-RepositoryText([string]$Path) {
    return [System.IO.File]::ReadAllText((Join-Path $RepositoryRoot $Path))
}

function Normalize-MigratedText([string]$Text) {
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
        $Text = $Text.Replace($item.Key, $item.Value)
    }
    return ([regex]::Replace($Text, '\r\n?', "`n")).Trim()
}

function Get-FactBlocks([string]$Text) {
    $headingRegex = [regex]'(?m)^(#{1,6})\s+(.+?)\r?$'
    $headings = $headingRegex.Matches($Text)
    $blocks = @()
    foreach ($heading in $headings) {
        $idMatch = [regex]::Match($heading.Groups[2].Value, '^(F-\d+[a-z]?)(?:\s|$)')
        if (-not $idMatch.Success) { continue }
        $level = $heading.Groups[1].Value.Length
        $end = $Text.Length
        foreach ($candidate in $headings) {
            if ($candidate.Index -le $heading.Index) { continue }
            if ($candidate.Groups[1].Value.Length -le $level) {
                $end = $candidate.Index
                break
            }
        }
        $blocks += [PSCustomObject]@{
            id = $idMatch.Groups[1].Value
            text = Normalize-MigratedText $Text.Substring($heading.Index, $end - $heading.Index)
        }
    }
    return $blocks
}

function Get-ReviewBlocks([string]$Text) {
    $headingRegex = [regex]'(?m)^(#{1,6})\s+(.+?)\r?$'
    $headings = $headingRegex.Matches($Text)
    $blocks = @()
    foreach ($heading in $headings) {
        $idMatch = [regex]::Match($heading.Groups[2].Value, '^((?:CR|IM)-\d+)(?:\s|$)')
        if (-not $idMatch.Success) { continue }
        $level = $heading.Groups[1].Value.Length
        $end = $Text.Length
        foreach ($candidate in $headings) {
            if ($candidate.Index -le $heading.Index) { continue }
            if ($candidate.Groups[1].Value.Length -le $level) {
                $end = $candidate.Index
                break
            }
        }
        $blocks += [PSCustomObject]@{
            id = $idMatch.Groups[1].Value
            text = Normalize-MigratedText $Text.Substring($heading.Index, $end - $heading.Index)
        }
    }
    return $blocks
}

function Get-FirstIdLines([string]$Text, [string]$Pattern) {
    return @([regex]::Split($Text, '\r?\n') | Where-Object {
        [regex]::IsMatch($_, $Pattern)
    } | ForEach-Object { Normalize-MigratedText $_ })
}

function Get-LineCounts([string[]]$Lines) {
    $counts = @{}
    foreach ($line in $Lines) {
        if (-not $counts.ContainsKey($line)) { $counts[$line] = 0 }
        $counts[$line]++
    }
    return $counts
}

function Get-NumberedSection([string]$Text, [int]$Number) {
    $headingRegex = [regex]'(?m)^##\s+([0-9]+)\..*\r?$'
    $headings = $headingRegex.Matches($Text)
    $start = $headings | Where-Object { [int]$_.Groups[1].Value -eq $Number } | Select-Object -First 1
    if ($null -eq $start) { return $null }
    $end = $Text.Length
    foreach ($candidate in $headings) {
        if ($candidate.Index -gt $start.Index) {
            $end = $candidate.Index
            break
        }
    }
    return Normalize-MigratedText $Text.Substring($start.Index, $end - $start.Index)
}

$archiveMap = [ordered]@{
    'docs\00-重构进度.md' = 'docs\archive\legacy-documents\00-重构进度.md'
    'docs\01-现状事实.md' = 'docs\archive\legacy-documents\01-现状事实.md'
    'docs\02-重构决策.md' = 'docs\archive\legacy-documents\02-重构决策.md'
    'docs\03-架构设计.md' = 'docs\archive\legacy-documents\03-架构设计.md'
    'docs\03-架构设计-core.md' = 'docs\archive\legacy-documents\03-架构设计-core.md'
    'docs\03-架构设计-ui.md' = 'docs\archive\legacy-documents\03-架构设计-ui.md'
    'docs\04-架构评审报告.md' = 'docs\archive\architecture\reviews\04-架构评审报告.md'
    'docs\archive\04-架构评审-问题确认记录.md' = 'docs\archive\architecture\reviews\04-架构评审-问题确认记录.md'
    'docs\archive\06-契约V0讨论记录.md' = 'docs\archive\architecture\discussions\06-契约V0讨论记录.md'
    'docs\plans\2026-07-27-refactor-implementation-process-design.md' = 'docs\archive\legacy-documents\2026-07-27-refactor-implementation-process-design.md'
    'docs\plans\2026-07-28-cross-stage-design-decision-record.md' = 'docs\archive\architecture\discussions\2026-07-28-cross-stage-design-decision-record.md'
    'docs\plans\2026-07-30-refactor-stage-governance-design.md' = 'docs\archive\legacy-documents\2026-07-30-refactor-stage-governance-design.md'
    'docs\plans\2026-07-31-documentation-governance-design.md' = 'docs\archive\delivery\2026-07-31-documentation-governance-design.md'
}

$archiveHashCount = 0
foreach ($entry in $archiveMap.GetEnumerator()) {
    $baselineItem = $baseline.files | Where-Object { $_.path -eq $entry.Key } | Select-Object -First 1
    $target = Join-Path $RepositoryRoot $entry.Value
    if ($null -eq $baselineItem -or -not (Test-Path -LiteralPath $target)) {
        Add-Failure "Archive mapping missing: $($entry.Key) -> $($entry.Value)"
        continue
    }
    if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $baselineItem.sha256) {
        Add-Failure "Archived original changed: $($entry.Value)"
        continue
    }
    $archiveHashCount++
}

$jsonItems = @($baseline.files | Where-Object { $_.path -like 'docs\data\*.json' })
$jsonHashCount = 0
foreach ($item in $jsonItems) {
    $path = Join-Path $RepositoryRoot $item.path
    if (-not (Test-Path -LiteralPath $path) -or (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $item.sha256) {
        Add-Failure "JSON sample changed during migration: $($item.path)"
        continue
    }
    $jsonHashCount++
}

$activeDocs = @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs') -Recurse -Filter '*.md' -File |
    Where-Object { $_.FullName -notlike "$(Join-Path $RepositoryRoot 'docs\archive')*" })
$sourceFacts = Get-FactBlocks (Read-RepositoryText 'docs/archive/legacy-documents/01-现状事实.md')
$activeFactBlocks = @($activeDocs | ForEach-Object { Get-FactBlocks ([System.IO.File]::ReadAllText($_.FullName)) })
foreach ($sourceFact in $sourceFacts) {
    $owners = @($activeFactBlocks | Where-Object { $_.id -eq $sourceFact.id })
    if ($owners.Count -ne 1) {
        Add-Failure "Fact ownership count is $($owners.Count): $($sourceFact.id)"
        continue
    }
    if ($owners[0].text -ne $sourceFact.text) {
        Add-Failure "Fact block changed: $($sourceFact.id)"
    }
}

$decisionPattern = '(?<![A-Za-z0-9])(?:D-\d+[a-z]?|Q-[A-Z]+-\d+)(?![A-Za-z0-9])'
$sourceDecisionLines = Get-FirstIdLines (Read-RepositoryText 'docs/archive/legacy-documents/02-重构决策.md') $decisionPattern
$decisionFiles = @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\architecture\decisions') -Recurse -Filter '*.md' -File |
    Where-Object { $_.Name -like 'ADR-*' }) +
    @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\detailed-design') -Recurse -Filter 'decisions.md' -File)
$targetDecisionLines = @($decisionFiles | ForEach-Object {
    Get-FirstIdLines ([System.IO.File]::ReadAllText($_.FullName)) $decisionPattern
})
$sourceDecisionCounts = Get-LineCounts $sourceDecisionLines
$targetDecisionCounts = Get-LineCounts $targetDecisionLines
foreach ($line in $sourceDecisionCounts.Keys) {
    $targetCount = if ($targetDecisionCounts.ContainsKey($line)) { $targetDecisionCounts[$line] } else { 0 }
    if ($sourceDecisionCounts[$line] -ne $targetCount) {
        Add-Failure "Decision/status line count changed: expected=$($sourceDecisionCounts[$line]) actual=$targetCount line=$line"
    }
}

$reviewSourceText = Read-RepositoryText 'docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md'
$reviewFiles = @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\detailed-design') -Recurse -Filter 'review.md' -File) +
    @(Get-Item -LiteralPath (Join-Path $RepositoryRoot 'docs\delivery\process\documentation-governance.md'))
$sourceReviewBlocks = Get-ReviewBlocks $reviewSourceText
$targetReviewBlocks = @($reviewFiles | ForEach-Object { Get-ReviewBlocks ([System.IO.File]::ReadAllText($_.FullName)) })
foreach ($sourceBlock in $sourceReviewBlocks) {
    $owners = @($targetReviewBlocks | Where-Object { $_.id -eq $sourceBlock.id })
    if ($owners.Count -ne 1) {
        Add-Failure "Review subsection ownership count is $($owners.Count): $($sourceBlock.id)"
        continue
    }
    if ($owners[0].text -ne $sourceBlock.text) {
        Add-Failure "Review subsection changed: $($sourceBlock.id)"
    }
}
$sourceReviewLines = @([regex]::Split($reviewSourceText, '\r?\n') |
    Where-Object { $_ -match '^\|\s*(?:IM|RV)-\d+\s*\|' } |
    ForEach-Object { Normalize-MigratedText $_ })
$targetReviewLines = @($reviewFiles | ForEach-Object {
    [regex]::Split([System.IO.File]::ReadAllText($_.FullName), '\r?\n') |
        Where-Object { $_ -match '^\|\s*(?:IM|RV)-\d+\s*\|' } |
        ForEach-Object { Normalize-MigratedText $_ }
})
$sourceReviewCounts = Get-LineCounts $sourceReviewLines
$targetReviewCounts = Get-LineCounts $targetReviewLines
foreach ($line in $sourceReviewCounts.Keys) {
    $targetCount = if ($targetReviewCounts.ContainsKey($line)) { $targetReviewCounts[$line] } else { 0 }
    if ($sourceReviewCounts[$line] -ne $targetCount) {
        Add-Failure "Review line count changed: expected=$($sourceReviewCounts[$line]) actual=$targetCount line=$line"
    }
}

$discussionSourceText = Read-RepositoryText 'docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md'
$uiDiscussionText = Read-RepositoryText 'docs/detailed-design/ui/work/discussion.md'
$infrastructureDiscussionText = Read-RepositoryText 'docs/detailed-design/infrastructure/work/discussion.md'
$discussionSectionCount = 0
foreach ($number in 6..64) {
    $sourceSection = Get-NumberedSection $discussionSourceText $number
    $targetText = if ($number -le 60) { $uiDiscussionText } else { $infrastructureDiscussionText }
    $targetSection = Get-NumberedSection $targetText $number
    if ($null -eq $sourceSection -or $null -eq $targetSection -or $sourceSection -ne $targetSection) {
        Add-Failure "Discussion section changed or missing: section $number"
        continue
    }
    $discussionSectionCount++
}

$provenanceFiles = @(
    'docs/architecture/overview.md', 'docs/architecture/core.md', 'docs/architecture/ui.md',
    'docs/delivery/process/development-lifecycle.md', 'docs/delivery/process/documentation-governance.md',
    'docs/delivery/process/openspec-workflow.md', 'docs/delivery/process/quality-gates.md',
    'docs/verification/single-choice/validation-plan.md', 'docs/verification/phase-0/validation-plan.md'
)
$provenanceFiles += @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\architecture\facts') -Filter '*.md' -File | ForEach-Object { Get-RelativePath $RepositoryRoot $_.FullName })
$provenanceFiles += @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\architecture\decisions') -Filter 'ADR-*.md' -File | ForEach-Object { Get-RelativePath $RepositoryRoot $_.FullName })
$provenanceFiles += @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\detailed-design') -Recurse -Filter '*.md' -File |
    Where-Object { $_.Name -in @('facts.md','decisions.md','discussion.md','review.md') } |
    ForEach-Object { Get-RelativePath $RepositoryRoot $_.FullName })
foreach ($path in $provenanceFiles) {
    $absolutePath = Join-Path $RepositoryRoot $path
    if (-not (Test-Path -LiteralPath $absolutePath) -or (Read-RepositoryText $path) -notmatch '来源：') {
        Add-Failure "Missing source provenance: $path"
    }
}

$oldActivePaths = @(
    'docs/00-重构进度.md', 'docs/01-现状事实.md', 'docs/02-重构决策.md',
    'docs/03-架构设计.md', 'docs/03-架构设计-core.md', 'docs/03-架构设计-ui.md', 'docs/04-架构评审报告.md',
    'docs/plans/2026-07-27-refactor-implementation-process-design.md',
    'docs/plans/2026-07-28-cross-stage-design-decision-record.md',
    'docs/plans/2026-07-30-refactor-stage-governance-design.md',
    'docs/plans/2026-07-31-documentation-governance-design.md',
    'docs/plans/2026-07-31-documentation-migration.md',
    'docs/delivery/process/documentation-migration-ledger.md'
)
foreach ($file in $activeDocs) {
    $text = [System.IO.File]::ReadAllText($file.FullName)
    foreach ($oldPath in $oldActivePaths) {
        if ($text.Contains($oldPath)) {
            Add-Failure "Stale active path '$oldPath' in $(Get-RelativePath $RepositoryRoot $file.FullName)"
        }
    }
}

$linkFiles = @($activeDocs) +
    @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'openspec') -Recurse -Filter '*.md' -File) +
    @(Get-ChildItem -LiteralPath (Join-Path $RepositoryRoot 'docs\archive') -Recurse -Filter 'README.md' -File)
$linkCount = 0
foreach ($file in $linkFiles) {
    $text = [System.IO.File]::ReadAllText($file.FullName)
    $text = [regex]::Replace($text, '```.*?```', '', [System.Text.RegularExpressions.RegexOptions]::Singleline)
    $text = [regex]::Replace($text, '`[^`\r\n]*`', '')
    foreach ($match in [regex]::Matches($text, '\]\((?<target><[^>]+>|[^\s\)]+)')) {
        $target = $match.Groups['target'].Value.Trim('<','>')
        if ($target -match '^(?:https?:|mailto:|#)' -or [string]::IsNullOrWhiteSpace($target)) { continue }
        $target = $target.Split('#')[0].Split('?')[0]
        if ([string]::IsNullOrWhiteSpace($target)) { continue }
        $target = [System.Uri]::UnescapeDataString($target)
        $absoluteTarget = if ([System.IO.Path]::IsPathRooted($target)) {
            [System.IO.Path]::GetFullPath((Join-Path $RepositoryRoot $target.TrimStart('/','\')))
        } else {
            [System.IO.Path]::GetFullPath((Join-Path $file.DirectoryName $target))
        }
        $linkCount++
        if (-not (Test-Path -LiteralPath $absoluteTarget)) {
            Add-Failure "Broken Markdown link in $(Get-RelativePath $RepositoryRoot $file.FullName): $target"
        }
    }
}

$progressText = Read-RepositoryText 'docs/PROGRESS.md'
if ($progressText -match '```|(?<![A-Za-z0-9])(?:F-\d+|D-\d+|Q-[A-Z]+-\d+)(?![A-Za-z0-9])|^##\s+(?:问题全集|待办清单|架构设计)' ) {
    Add-Failure 'PROGRESS.md contains design, decision, or implementation body'
}
$architectureText = ((Read-RepositoryText 'docs/architecture/overview.md'), (Read-RepositoryText 'docs/architecture/core.md'), (Read-RepositoryText 'docs/architecture/ui.md')) -join "`n"
if ($architectureText -match '(?m)^#{1,6}\s+.*(?:现状|问题|评审|变更记录|详细设计任务|OpenSpec|进度文档|迁移参考)') {
    Add-Failure 'Architecture heading includes current-state or process content'
}

if ($failures.Count -gt 0) {
    throw "Documentation migration verification failed ($($failures.Count)):`n- $($failures -join "`n- ")"
}

Write-Output "VERIFY_OK snapshots=$($baseline.files.Count) stableIds=$($baselineIds.Count) archiveHashes=$archiveHashCount jsonHashes=$jsonHashCount facts=$($sourceFacts.Count) decisionLines=$($sourceDecisionLines.Count) reviewSections=$($sourceReviewBlocks.Count) reviewRows=$($sourceReviewLines.Count) discussionSections=$discussionSectionCount provenance=$($provenanceFiles.Count) links=$linkCount"
