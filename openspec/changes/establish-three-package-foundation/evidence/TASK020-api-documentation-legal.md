# P0S1-TASK020 API、文档与法律状态证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui、cross-repo
- 提交：Core `dbd013e`；Editor `5c4374f`；UI `9586ac1`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## API 基线

- 三仓 `check:api` 均先执行 clean pack，再解压 `.artifacts/latest-pack.json` 指向的真实 tarball；API 提取不读取源码入口冒充消费者结果。
- 各仓提交 `api-baseline.json`，格式为 `wj-public-api-baseline/v1`，并显式记录 `releaseStatus: private-unreleased-candidate`、`previousRelease: null`，不伪造上一正式版本。
- Core 与 Editor 当前根入口均为真实空模块，runtime export 和 declaration symbol 数量为 0；这与 Step 1 不提供业务占位 API 的约束一致。
- UI 基线记录根入口和 `./shell` 的 `QuestionShell`、两份公开声明、`./style.css` 内容哈希、Vue peer 范围及样式副作用清单。
- 普通检查将本次提取对象与已提交基线做结构化深比较；`api:baseline:update` 只用于显式更新基线，并直接生成符合 Prettier 的 JSON。
- 导出删除、类型收窄、CSS/peer 变化的破坏级别判定及 Changeset 联动仍为 `P0S1-T076: pending`，由 `P0S1-TASK036` 实施，不在本任务伪报完成。

## 文档与法律状态

- 三包 tarball 均包含与源码逐字一致的 README、CHANGELOG 和消费者 manifest；CHANGELOG 只记录 `Unreleased`，不伪造历史版本。
- README 分别给出当前安装命令、真实公开入口、与包职责匹配的输入输出/框架边界及导入示例。门禁按包校验必要片段，所有公开 exports 均必须在 README 出现。
- README 导入路径与隔离消费者实际代码一致。`npm run fixtures:consumers` 使用当前三包 tarball，在 Vue 2.6.14 + webpack 4、Vue 2.7.16 + webpack 4、Vue 3.5.41 + webpack 5 中双副本安装、构建和浏览器渲染均通过。
- 源码与消费者 manifest 均保持 `private: true`、`license: UNLICENSED`；tarball 明确不存在 LICENSE/NOTICE。法律审批完成前公共发布仍为 blocked，不能据此推导为已获授权。
- `repository`、`homepage`、`bugs`、`author`、`contributors`、`maintainers`、`funding`、`publishConfig` 在源码和消费者 manifest 中均保持省略；README/CHANGELOG 拒绝占位仓库和未交付能力标记。

## 测试结果

| Test ID | Status | Requirement | Command | Evidence |
|---|---|---|---|---|
| P0S1-T007 | pass | R002/R015 | 三仓 `npm run verify` | tarball README/CHANGELOG 内容、公开路径和职责片段断言通过 |
| P0S1-T075 | pass | R015 | 三仓 `npm run check:api` | 三份已提交 `api-baseline.json`；`previousRelease: null` |
| P0S1-T076 | pending | R015 | 由 TASK036 执行 | 当前只建立可比较基线；差异分类和 Changeset 级别尚未实施 |
| P0S1-T077 | pass | R015 | UI `npm run fixtures:consumers` | 三套 fixture 双副本通过，实际使用 README 中的公开导入路径和样式入口 |
| P0S1-T078 | pass | R015 | 三仓 `npm run check:api` | 当前未获批路径为 UNLICENSED、无 LICENSE/NOTICE；正式发布路径仍受法律审批阻断 |
| P0S1-T079 | pass | R015 | 三仓 `npm run check:api` | 未知发布元数据保持省略，文档无虚假地址或后续能力声明 |

- 三仓完整 `npm run verify`：pass。
- UI 联合 `npm run fixtures:consumers`：pass。
- ignored 原始报告：各仓 `reports/api-extraction.json`；UI `reports/consumer-fixtures.json`。
