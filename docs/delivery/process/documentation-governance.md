# 文档治理规则

> 迁移说明：正文从以下现有文档原文搬迁；本文件只增加标题、来源和导航，不改变原有事实、决策或状态。
>
> 来源：
- `docs/archive/delivery/2026-07-31-documentation-governance-design.md`
- `docs/archive/legacy-documents/2026-07-27-refactor-implementation-process-design.md`
- `docs/archive/legacy-documents/2026-07-30-refactor-stage-governance-design.md`
- `docs/archive/architecture/discussions/2026-07-28-cross-stage-design-decision-record.md`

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

## 7. 详细设计与测试设计要求

每一步的详细设计至少包含：

- 目标与非目标。
- 上游架构约束。
- 模块、目录与依赖方向。
- API、数据结构和状态所有权。
- 数据流、状态流与生命周期。
- 错误、异常和降级策略。
- 兼容、迁移与发布策略。
- 测试接缝和可验证性设计。
- 交付物和完成定义。

每一步的测试设计至少覆盖：

- 正常业务路径。
- 等价类和边界值。
- 非法输入与错误处理。
- 状态变化和执行顺序。
- 历史数据与版本兼容。
- 模块和包之间的契约。
- 架构不变量和依赖方向。
- 真实样本回放或新旧实现对拍。
- 构建、打包、安装与发布产物。
- 宿主和运行环境兼容性。
- 已知缺陷及高风险回归。

OpenSpec 前形成的是完整测试用例设计；可执行测试代码在 OpenSpec 保真评审通过后，作为 TDD RED 阶段的产物。

## 8. 追踪编号与保真矩阵

每一步使用稳定编号：

```text
P0S1-A001    架构约束
P0S1-D001    详细设计项
P0S1-R001    需求
P0S1-T001    测试用例
P0S1-SC001   OpenSpec Scenario
P0S1-TASK001 OpenSpec Task
```

追踪链必须闭合：

```text
架构约束
    -> 详细设计项
        -> 需求
            -> 测试用例
                -> OpenSpec Scenario
                    -> RED/GREEN/REFACTOR Task
                        -> 可执行测试
```

讨论材料到正式设计还必须保留一条上游链：

```text
讨论记录中的已确认来源
    -> 正式详细设计项
        -> 测试设计 / 验收项
```

提炼完成后执行双向核对：所有当前有效结论都有正式设计和验证落点；正式设计中的契约也都有已确认来源，不得凭空新增。

保真门槛：

- 每条需求至少关联一个测试用例。
- 每个边界和异常要求都有明确断言。
- 每个 Scenario 都能追溯到上游需求和测试设计。
- 每个实现 Task 都关联测试编号。
- 不存在无来源 Scenario。
- 不存在无测试实现 Task。
- OpenSpec 新发现的缺口已先回写上游并确认。

## 9. 讨论文档与准入

- 原 Step 1 讨论文档改为“跨阶段设计决策记录”，保留已确认结论、历史候选和取舍依据。
- 每个 Step 只建立本阶段的一份讨论入口、正式详细设计、测试设计和追踪矩阵。
- 当前 Step 可以查阅跨阶段决策记录，但只提取归属于本阶段的内容。
- 下一 Step 的细节讨论在当前 Step 详细设计冻结并开工后启动；实现仍须等待直接依赖通过。
- 更远阶段只登记问题、归属、依赖和讨论时点，不提前展开 API、字段、交互或门禁细节。
- 只有可能推翻冻结架构或阻断当前实现的问题可以越级讨论，并且只讨论到能够作出架构判断为止。

## 文档治理复评记录

### IM-02 正式详细设计的无损提炼

- 讨论记录是查询事实和决策细节的字典，不是正式详细设计模板；正式设计按正常工程设计结构独立编写。
- §0 是当前结论索引而非全部契约。提炼必须回查最后一次已确认章节及后续评审决定，排除已替代、候选、讨论中和已否决内容。
- 输入输出、默认值、边界、顺序、状态、失败、原子性、公开边界、兼容和验收不得因摘要化丢失。
- 建立“来源 → 正式设计 → 测试/验收”追踪并双向核对；历史推演只保留在讨论记录，除非理由仍直接约束实施。


### 汇总原文

| IM-02 | 讨论记录不能充当正式详细设计 | 正式设计按正常结构重组，以双向追踪证明已确认结论无损且无擅自新增 | §65 |
| RV-04 | IM-24 把讨论级架构映射误表述为完整设计无遗漏 | 当前文档治理 | 已在 §69、§70 收窄；正式设计仍须建立追踪矩阵 |
