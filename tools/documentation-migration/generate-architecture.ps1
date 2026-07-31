param(
    [string]$RepositoryRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'migrate.ps1') -RepositoryRoot $RepositoryRoot

$overallSource = 'docs/archive/legacy-documents/03-架构设计.md'
$coreSource = 'docs/archive/legacy-documents/03-架构设计-core.md'
$uiSource = 'docs/archive/legacy-documents/03-架构设计-ui.md'
$factsSource = 'docs/archive/legacy-documents/01-现状事实.md'
$decisionsSource = 'docs/archive/legacy-documents/02-重构决策.md'

function Get-SectionIntro([string]$Path, [string]$HeadingPattern) {
    $section = Get-MarkdownSection $Path $HeadingPattern
    $nextHeading = [regex]::Match($section, '(?m)^###\s+')
    if (-not $nextHeading.Success) { return $section }
    return $section.Substring(0, $nextHeading.Index)
}

function Remove-Blocks([string]$Content, [string[]]$Patterns) {
    foreach ($pattern in $Patterns) {
        $Content = [regex]::Replace($Content, $pattern, '', [System.Text.RegularExpressions.RegexOptions]::Multiline -bor [System.Text.RegularExpressions.RegexOptions]::Singleline)
    }
    return $Content
}

function Remove-Lines([string]$Content, [string[]]$Patterns) {
    $lines = [regex]::Split($Content, '\r?\n')
    return @($lines | Where-Object {
        $line = $_
        -not ($Patterns | Where-Object { [regex]::IsMatch($line, $_) } | Select-Object -First 1)
    }) -join "`r`n"
}

$architectureReadme = @'
# 架构文档

本目录只维护目标架构及其直接依据，不记录实时进度、实施计划或评审过程。

| 文档 | 职责 |
|---|---|
| [overview.md](overview.md) | 跨包目标架构、职责、数据流、契约和质量属性 |
| [core.md](core.md) | `wj-core` 目标模块、对象模型、规则、答案和公开 API |
| [ui.md](ui.md) | `wj-ui` 目标组件分层、绑定、样式、富文本边界和公开入口 |
| [facts/](facts/) | 支撑架构设计的业务、代码、数据和兼容性事实 |
| [decisions/](decisions/README.md) | 已确认架构决策的 ADR 归属和原文 |

架构评审过程位于 `docs/archive/architecture/reviews/`。
'@
Write-Text 'docs/architecture/README.md' ($architectureReadme.TrimEnd() + "`r`n")

$overallRepository = Remove-Blocks (Get-MarkdownSection $overallSource '^2\.2 物理仓') @(
    '^\*\*影响\*\*：.*$'
)
$overallRepository = Remove-Lines $overallRepository @(
    '^\| 演进 \|', '^\| 私有 registry \|', '^\| 规划文档 \|'
)
$overallGovernance = Remove-Blocks (Get-MarkdownSection $overallSource '^0\. 架构治理准则$') @(
    '^> \*\*本文档定位\*\*.*?(?=^---\s*$)'
)
$overallLayers = Remove-Lines (Get-MarkdownSection $overallSource '^3\. 分层职责') @(
    '^依据：.*现状印证', '^\*\*开放点\*\*：', '^\*\*留给 `03-架构设计-core\.md`\*\*：', '^\| 语义 \| 与现状', '^\| 架构 \| 拉模式'
)
$overallData = Remove-Lines (Get-MarkdownSection $overallSource '^4\. 数据与题型范围$') @(
    '^\| 死/空 \|', '^\- 契约须 \*\*async\*\*', '^\- 组合题 3 个 bug'
)
$overallTechnology = Remove-Lines (Get-MarkdownSection $overallSource '^5\. 技术选型') @(
    '^\| wj-core \|', '^\*\*富文本 / token / 自适应 / upload\*\*'
)
$overallVerification = Remove-Lines (Get-MarkdownSection $overallSource '^6\. 验证与合入') @(
    '^> 瓶颈不是写'
)

New-MigrationDocument 'docs/architecture/overview.md' '总体架构' @($overallSource) @(
    $overallGovernance,
    (Get-MarkdownSection $overallSource '^1\. 目标态一览$'),
    (Get-SectionIntro $overallSource '^2\. 包与仓库布局$'),
    (Get-MarkdownSection $overallSource '^2\.1 逻辑包'),
    $overallRepository,
    (Get-MarkdownSection $overallSource '^2\.3 core 内部目录'),
    (Get-MarkdownSection $overallSource '^2\.4 ui 内部目录'),
    (Get-MarkdownSection $overallSource '^2\.5 发布产物与入口'),
    $overallLayers,
    $overallData,
    $overallTechnology,
    $overallVerification,
    (Get-MarkdownSection $overallSource '^10\. 契约 v0')
)

$coreModuleIntro = Remove-Lines (Get-SectionIntro $coreSource '^2\. 包内模块划分') @(
    '^> \*\*定稿（2026-07-22）\*\*', '^>$'
)
$coreQuestionCommon = Remove-Blocks (Get-MarkdownSection $coreSource '^2\.4 question/common/') @(
    '^\*\*为什么放这里\*\*：.*$'
)
$coreObjects = Remove-Lines (Get-MarkdownSection $coreSource '^3\. 对象模型$') @(
    '^试题组扁平化策略（现状', '^业务 M3（试题组零需求）'
)
$coreAnswers = Remove-Lines (Get-MarkdownSection $coreSource '^4\. 答案模型与数据所有权') @(
    '^\- 表格/量表「答案挂在题目数据上」的现状'
)
$coreCapabilities = Remove-Lines (Get-MarkdownSection $coreSource '^9\. 能力子模块') @(
    '^\| \*\*core/capabilities\*\* \| `persistence/` .*现状', '^\- \*\*为什么不是', '^\*\*为何现在只定方向'
)

New-MigrationDocument 'docs/architecture/core.md' 'Core 架构' @($coreSource) @(
    $coreModuleIntro,
    (Get-MarkdownSection $coreSource '^2\.1 完整目录结构$'),
    (Get-MarkdownSection $coreSource '^2\.2 各模块职责边界$'),
    (Get-MarkdownSection $coreSource '^2\.3 schema/'),
    $coreQuestionCommon,
    (Get-MarkdownSection $coreSource '^2\.6 依赖方向'),
    $coreObjects,
    $coreAnswers,
    (Get-MarkdownSection $coreSource '^5\. adapters 入站管道'),
    (Get-MarkdownSection $coreSource '^6\. RuleEngine'),
    (Get-MarkdownSection $coreSource '^7\. 事件总线'),
    (Get-MarkdownSection $coreSource '^8\. 题型工厂'),
    $coreCapabilities,
    (Get-MarkdownSection $coreSource '^10\. 公开 API 面')
)

$uiFaces = Remove-Lines (Get-MarkdownSection $uiSource '^3\. 四面代码组织') @(
    '^> \*\*按题型分顶层\*\*', '^\*\*Step 3 单选 UI\*\*：'
)
$uiBinding = Remove-Lines (Get-MarkdownSection $uiSource '^4\. ui ↔ core 绑定') @(
    '^\*\*2026-07-28 修订'
)
$uiStyles = Remove-Blocks (Get-MarkdownSection $uiSource '^6\. 样式$') @(
    '^\*\*与现状 theme\.less 的映射\*\*：.*?(?=^### 6\.2)',
    '^\*\*现状教训（F-047，为何不用 rem）\*\*：.*?(?=^\*\*自适应怎么做)'
)
$uiStyles = Remove-Lines $uiStyles @(
    '^> \*\*设计原则\*\*：.*现状三端', '^\| 与宿主全局覆盖共存 \|', '^\- 宿主 `\.el-\*` / `v-scoped`'
)
$uiRichtext = Remove-Lines (Get-MarkdownSection $uiSource '^7\. 富文本') @(
    '^\- \*\*谁不是单一真源\*\*', '^\- \*\*全格式真实样本已具备\*\*'
)
$uiResourceResolver = Remove-Lines (Get-MarkdownSection $uiSource '^8\.3 资源 URL 解析') @(
    '^现状 F-078：'
)

New-MigrationDocument 'docs/architecture/ui.md' 'UI 架构' @($uiSource) @(
    (Get-MarkdownSection $uiSource '^1\. 立场$'),
    (Get-MarkdownSection $uiSource '^2\. 组件分层$'),
    $uiFaces,
    $uiBinding,
    (Get-MarkdownSection $uiSource '^5\. 默认 shell'),
    $uiStyles,
    $uiRichtext,
    ((Get-MarkdownSection $uiSource '^8\. upload / 资源').Split(@("### 8.1 现状（为何这样定）"), [System.StringSplitOptions]::None)[0]),
    (Get-MarkdownSection $uiSource '^8\.2 上传契约'),
    $uiResourceResolver,
    (Get-MarkdownSection $uiSource '^8\.4 边界$'),
    (Get-MarkdownSection $uiSource '^9\. 公开导出')
)

foreach ($path in @('docs/architecture/overview.md','docs/architecture/core.md','docs/architecture/ui.md')) {
    $content = Read-Text $path
    $content = [regex]::Replace($content, '(?<![/\\])03-架构设计-core\.md', 'core.md')
    $content = [regex]::Replace($content, '(?<![/\\])03-架构设计-ui\.md', 'ui.md')
    $content = [regex]::Replace($content, '(?<![/\\])03-架构设计\.md', 'overview.md')
    Write-Text $path $content
}

New-MigrationDocument 'docs/architecture/facts/business-and-systems.md' '业务与系统事实' @($factsSource) @(
    (Get-MarkdownSection $factsSource '^零、四个仓库$')
)

New-MigrationDocument 'docs/architecture/facts/legacy-code-and-data.md' '历史代码与数据事实' @($factsSource) @(
    (Get-MarkdownSection $factsSource '^A\. 代码分布与漂移$'),
    (Get-MarkdownSection $factsSource '^E\. 历史尝试$')
)

New-MigrationDocument 'docs/architecture/facts/runtime-and-compatibility.md' '工程运行与兼容性事实' @($factsSource) @(
    (Get-MarkdownSection $factsSource '^D\. 工程现状$')
)

$decisionReadme = @'
# 架构决策索引

本目录保存现有架构级决策原文。ADR 只改变归属和导航，不改变 D 编号、状态、依据或结论。

| ADR | 主题 |
|---|---|
| `ADR-001-package-topology.md` | 包、仓库、构建、版本和发布拓扑 |
| `ADR-002-layer-boundaries.md` | 项目范围、Core/UI/宿主职责和模块边界 |
| `ADR-003-data-and-answer.md` | PaperInput、Schema、Adapter、答案和数据所有权 |
| `ADR-004-ui-distribution.md` | UI 组织、Vue 兼容、SFC、样式和公开入口 |
| `ADR-005-richtext-ownership.md` | 富文本内核、StemModel 和呈现/逻辑真源 |

模块级决策位于 `docs/detailed-design/<module>/decisions.md`。
'@
Write-Text 'docs/architecture/decisions/README.md' ($decisionReadme.TrimEnd() + "`r`n")

$adrDefinitions = @(
    [PSCustomObject]@{ Path='docs/architecture/decisions/ADR-001-package-topology.md'; Title='ADR-001 包与仓库拓扑'; Scope='architecture/package-topology'; Ids=@('D-001','D-002','D-003','D-004','D-010','D-011','D-094','Q-LEG-12','Q-LEG-14') },
    [PSCustomObject]@{ Path='docs/architecture/decisions/ADR-002-layer-boundaries.md'; Title='ADR-002 分层职责与范围'; Scope='architecture/layer-boundaries'; Ids=@('D-005','D-006','D-007','D-008','D-009','D-020','D-040','D-041','D-042','D-043','D-044','D-090') },
    [PSCustomObject]@{ Path='docs/architecture/decisions/ADR-003-data-and-answer.md'; Title='ADR-003 数据与答案契约'; Scope='architecture/data-and-answer'; Ids=@('D-010b','D-014','D-023','D-030','D-032','D-034','D-095','D-098','D-101','D-107','D-108','D-109','D-110','D-111','D-112') },
    [PSCustomObject]@{ Path='docs/architecture/decisions/ADR-004-ui-distribution.md'; Title='ADR-004 UI 发布与兼容'; Scope='architecture/ui-distribution'; Ids=@('D-012','D-013','D-015','D-016','D-022','D-092','D-093','D-096','D-105') },
    [PSCustomObject]@{ Path='docs/architecture/decisions/ADR-005-richtext-ownership.md'; Title='ADR-005 富文本真源与边界'; Scope='architecture/richtext-ownership'; Ids=@('D-021','D-091') }
)

$routedLines = @{}
foreach ($definition in $adrDefinitions) { $routedLines[$definition.Path] = @() }
$decisionLines = [regex]::Split((Read-Text $decisionsSource), '\r?\n')
foreach ($line in $decisionLines) {
    $idMatch = [regex]::Match($line, '(?<![A-Za-z0-9])(?:D-\d+[a-z]?|Q-[A-Z]+-\d+)(?![A-Za-z0-9])')
    if (-not $idMatch.Success) { continue }
    $primaryId = $idMatch.Value
    $owner = $adrDefinitions | Where-Object { $primaryId -in $_.Ids } | Select-Object -First 1
    if ($null -ne $owner) { $routedLines[$owner.Path] += $line }
}

foreach ($definition in $adrDefinitions) {
    $content = @"
# $($definition.Title)

> 状态：从原决策记录迁移。各条目的状态、依据和适用范围以原文为准。
>
> 唯一主归属：$($definition.Scope)
>
> 来源：``$decisionsSource``

## 原文条目

$($routedLines[$definition.Path] -join "`r`n")
"@
    Write-Text $definition.Path ($content.TrimEnd() + "`r`n")
}

Write-Output 'ARCHITECTURE_DOCS_OK'
