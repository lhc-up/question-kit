# Step 1 实施证据

本目录在实施期间记录可复查结果，不保存生成产物、tarball、`node_modules`、浏览器报告或完整敏感日志。原始生成结果位于各目标仓 ignored 目录；这里仅保存命令、摘要、哈希和结论。

## 测试结果字段

每条 `P0S1-Txxx` 结果必须包含：

| 字段 | 约束 |
|---|---|
| Test ID | 使用冻结编号，不重编号 |
| Status | `pending`、`pass`、`fail`、`blocked` 四选一 |
| Requirement | 对应 `P0S1-Rxxx` |
| Repository | `planning`、`wj-core`、`editor`、`wj-ui` 或 `cross-repo` |
| Commit | 实际执行对应仓提交哈希；未提交时明确写 `working-tree` |
| Command | 可在记录环境复现的命令 |
| Environment | OS、Node、npm 和适用的 Vue/webpack 版本 |
| Evidence | 精简输出、清单哈希或 ignored 原始报告相对路径 |
| Blocker | 仅 `blocked` 使用，写明外部条件和解除条件 |
| Regression | 回归用例记录发现渠道、脱敏最小复现、首次失败版本和修复版本 |

## 状态规则

- `pass`：命令已实际执行且断言全部满足。
- `fail`：命令已执行并观察到未满足契约的真实失败。
- `blocked`：外部平台、权限、网络、审批或尚未接入环境使测试当前不可执行；不得替代为 `pass`。
- `pending`：尚未执行，不得通过跳过或删除断言改变状态。
- 负向样本必须同时记录预期失败和恢复后的通过结果，且只在临时副本执行。
- 新失败使用下一个未占用测试编号，并先更新冻结设计和追踪关系（若涉及新语义）。

## 批次记录

每个实施批次在本目录增加一份 `TASKxxx-<topic>.md`，至少包含关联 Task/Test、变更仓、提交哈希、执行命令、结果摘要和剩余 blocker。最终由 `P0S1-TASK039` 汇总全部 105 条结果。
