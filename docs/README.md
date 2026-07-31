# 出题/答题重构

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/legacy-documents/00-重构进度.md`
- `docs/archive/legacy-documents/2026-07-30-refactor-stage-governance-design.md`

## 1. 我们在做什么

**一句话**：把散落在三个业务系统、多份拷贝里的「出题 + 答题 + 规则 + 富文本」能力，抽成 **`wj-core`（引擎）+ `wj-ui`（组件库）** 两个 npm 包，成为**唯一真源**；三端及未来系统通过安装包 + 薄适配接入，不再各自维护 213 份题型 Vue。

**业务域**：在线问卷 / 考试系统中的**题目全生命周期**——

| 能力 | 说明 |
|---|---|
| 题型 schema | 17 种独立题型（单选、多选、填空、组合题…）的数据结构与码表 |
| 四个业务面 | **出题** · **预览** · **编码手册** · **答题**（预览 = 答题 + 只读） |
| 规则 | 显隐、跳转、选项关联、多选 OR/AND、表格题规则等 |
| 富文本 | 题干/选项 HTML、填空、公式、资源引用 |
| 答卷行为 | 乱序、计时、标记、进度、续答、交卷校验等 |

**库的输入边界**：宿主从 `paperJson` / `paperCodeJson` 中选择一份完整试卷载荷作为 `PaperInput`；库不感知业务字段名。`paperEntity` 上其余业务字段（导航面板、跨页、指导语等）**不进 core**，由宿主 props 传入（D-010b）。

---

## 2. 涉及哪些系统

本仓库 `question-reafactor/` 是**规划与文档仓**（含摸底结论、架构、样本卷）；业务源码统一收敛在 `sources/`，作为事实源源码快照。日常先读 `docs/` 与 `openspec/`，事实有争议或需要源码锚时再进入 `sources/` 查证。

| 仓库 / 目录 | 角色 | 技术栈概要 |
|---|---|---|
| `sources/questionnaire-admin-web-v3.0` | 出题源头、考试管理 | Vue 2.6 · element-ui + iview · webpack4 |
| `sources/eachina-question-web` | 题库、组卷、审核 | Vue 2.6 · view-design · webpack4 |
| `sources/questionnaire-answer-v3.0` | 答题端（含 Electron） | Vue 2.6 · view-design · webpack4 |
| `sources/wj-core/` | 已有引擎雏形（TS），只读迁移参考 | 框架无关 · RuleEngine 等 |
| **`wj-core/`**（待建） | 目标 core 实现包 | 零 DOM · TypeScript · Paper/Page/Question/RuleEngine |
| **`wj-ui/`**（待建） | 目标 UI 组件库 | SFC 源码 · 宿主编译 |

**两条产品线**（D-006）：立云（`iflytek` remote）与国测/eachina（`origin` remote）；**能力集取并集**。题型内部能力差异进库；业务级差异（如某产品线不要交互题入口）由业务方自决。

**术语**：「**国测**」= admin / answer 的 **`develop` 分支**（抽取与归并基线，D-007）。

**目标产物**：

```
宿主（admin / eachina / answer / 未来）
  → 选择一份完整 PaperInput
  → Core 固定 adapters（PaperInput → PaperSchema）
  → wj-ui（题型 + 可选默认壳）
  → wj-core（Paper 层引擎，零 DOM）
```

目标架构以 `03-架构设计.md`、`03-架构设计-core.md`、`03-架构设计-ui.md` 的文字契约为准；旧架构图已删除。

---

## 3. 现状与痛点（为什么要动）

> 详证与源码锚见 `01-现状事实.md`（F-001～F-092）。此处为**无上下文可读摘要**。

### 3.1 复制与漂移（核心矛盾）

同一份「题目能力」被复制到 **12 个目录、213 个 Vue 文件、约 7 万行**；139 对可比文件中 **仅 5 对字节相同（96.4% 已漂移）**。同一仓库内两棵答题树互比，单文件可差数百行——**漂移是日常开发行为，不是一次性拷贝事故**（F-001～F-003）。

### 3.2 分支与产品线（第二维矛盾）

admin 远程 **46 个分支**；`develop` / `liyun/develop` / `support/*` 等之间大量题目文件**互未回流**（例如 support 分支在做「排序题其他选项、匹配题重复选择」等通用能力，却未合并主线）。典型：`DELETE_OPTION_HEADER_A_Z` 一处正则修复只落在主线，support 与 answer 未同步（F-006、F-043）。

### 3.3 架构与技术债

| 问题 | 后果 |
|---|---|
| 规则「涌现」：每题型自己 `addEventListener`、自算显隐 | 难测、难改；与 D-020 分层目标相反 |
| 全局 `document` 事件 + `NavPanelUtil` 870+ 行 `new Vue()` | 跨题逻辑与 UI 耦死 |
| **零测试 / 零 CI / 生产无 sourcemap** | 改引擎等于盲改（F-040） |
| 三端 UI 框架不一致（element / iview / view-design） | 无法直接共用组件 → 自研 ui（D-012） |
| `eachinaQuestionCore` submodule | 未做抽取设计，已成 eachina 专属副本（F-060） |

### 3.4 不是新想法

`admin/.../readme.md` TODO 早年就写：**「校验规则提取，国测相关系统共用，发布至 NPM 私服」**（F-028）——方案提出过，未落地。

---

## 4. 为什么要做、要达成什么

### 4.1 理由（已定要做，02 §1）

1. **一致性**：改一次，三端同步；消灭多分支手工 merge 题型文件。
2. **可验证**：core 零 DOM，可在 Node 跑特征测试与生产卷对拍。
3. **可扩展**：Vue 2.6/2.7/3 兼容；未来第四套业务系统可接入。
4. **业务窗口**：接入完成前出题答题功能**基本冻结**（D-005），适合 Strangler 替换，无双线赛跑。

### 4.2 目标（02 §2 摘要）

- **`wj-core` + `wj-ui`**，覆盖四个业务面；**不允许各端再自撸题型**。
- 不改后端试卷契约（`paperJson` / `paperCodeJson` 靠 **adapters** 入站管道兼容）；提交载荷由宿主或未来独立出站层处理。
- 不迁移三端 Vue 版本 / webpack 大版本；wj-ui 采用 Vue 2/3 Options API 公共子集，不使用 vue-demi，SFC 模板由宿主编译，TypeScript 脚本在包内预处理。

### 4.3 本轮交付边界（验收）

| 包含 | 不包含（后续 Phase） |
|---|---|
| Phase 0：验证基建 + 库硬化（含单选垂直切片） | Phase 2 admin 全量接入 |
| Phase 1：**eachina** 接入成功（首个试点 = 验收场） | Phase 3 answer（Electron 风险最高） |
| | Phase 4 定制分支逐个同步 · Phase 5 下线老组件 |

**重要**：eachina 是**验证场**，不是能力边界——库能力必须覆盖 **admin + answer + eachina 并集**（02 §2 能力边界）。

### 4.4 关键架构结论（读 03 前须知）

| 主题 | 结论 |
|---|---|
| core 到哪一层 | **Paper 层**（规则、必答、进度、题号、答案收集） |
| ui 提供什么 | **题型必含**；Page/Paper **默认壳可选**，宿主可自研壳 |
| 仓库 | **非 monorepo**：`wj-core` / `wj-ui` **各一独立仓** |
| adapters | Core 固定入站管道，按固定顺序执行 `PaperInput → PaperSchema`；不支持宿主注册 |
| 绑定 | Answer/Preview 通过 **QuestionBinding** 关联 core Question runtime；Edit/Coding 持有 Schema Draft，不创建作答实例 |
| wj-core 演进 | 根目录新建 `wj-core/` 实现包；`sources/wj-core/` 只读参考，可迁移/复制但不直接修改；RuleEngine 语义已对账可复用 |

### 4.5 当前推进姿态

- **摸底 ✅**（2026-07-17 起）：01 + 02 完成。
- **架构 🟢**：03 整体 / core / ui 三册架构决策**全部关闭**（D-090~096、D-104、D-095）；**Contract V0 已冻结**；类签名级 DD 细节留详细设计/OpenSpec。
- **Step 1 前置设计材料已收口，正式详细设计待提炼**：旧 OpenSpec change 与目标实现已删除；一致性复核和相关冻结契约同步完成。下一步形成正式详细设计，再 propose 新 change。

---

## 2. 总体步骤

| Step | 名称 | 主要范围 | 细节讨论启动时间 |
|---|---|---|---|
| 1 | 基建 | 双仓、工具链、构建测试、包产物、依赖、fixture、版本发布和质量门禁 | 现在 |
| 2 | Core（单选题） | 最小 Schema、Adapter、Paper/Page/Question、单选模型、答案、单选涉及的规则和 Core API | Step 1 详细设计冻结并开工后 |
| 3 | UI（单选题） | UI 公共基础、SingleChoice Edit、Answer/Preview、Coding 完整链路 | Step 2 详细设计冻结并开工后 |
| 4 | 富文本 | 编辑、只读渲染、StemModel 桥接、格式兼容、安全、上传和资源解析 | Step 3 详细设计冻结并开工后 |
| 5 | 单选题垂直验证 | Core、UI、富文本、包消费和单选题业务链路组合验证 | Step 4 详细设计冻结并开工后 |
| 6 | eachina 单选试点 | 在真实宿主完成单选题加载、编辑、编码、作答、保存恢复和新旧对拍 | Step 5 开工后；实现须等待 Step 5 通过 |
| 7 | 题型与公共能力扩面 | 其余 16 题型及其 Core、Edit、Answer/Preview、Coding、富文本接缝和测试 | Step 6 验证完成后 |
| 8 | Phase 0 全量收口 | 全题型回放、跨题规则、兼容矩阵、发布候选包、接入文档和验收 | Step 7 后期、范围稳定后 |
| 9 | eachina 全量接入 | 全题型、Coding、周边组件和完整业务工作流接入 | Step 8 形成稳定发布候选包后 |

Step 1 至 Step 6 构成单选题从工程基建到真实宿主的第一条完整验证链。Step 7 扩面时允许根据新题型证据继续修订 Core 和 UI 的非架构细节；Step 2、Step 3 的完成只表示单选题范围完成，不表示公共设计永不调整。

## 阅读顺序

1. [README.md](README.md)：理解项目、业务、重构原因、愿景和宏观路线。
2. [PROGRESS.md](PROGRESS.md)：查看完整任务树、当前状态、阻塞和下一步。
3. [architecture/](architecture/README.md)：查看目标架构、架构事实和 ADR。
4. [detailed-design/](detailed-design/README.md)：进入当前模块的事实、决策、设计和测试。
5. [delivery/process/](delivery/process/README.md)：查看执行流程和质量门禁。
