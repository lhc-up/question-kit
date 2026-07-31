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
