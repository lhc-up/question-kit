# P0S1-TASK032 发布版本状态机证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `b59c6af`；Editor `9eacb14`；UI `4c35589`
- 工具：`semver@7.8.5`（精确锁定、ISC、开发期发布工具）
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 状态机

- 首次发布必须从 `0.0.0` 进入 `0.0.1-alpha.0`，后续可递增 alpha，再进入 `0.0.1` stable。
- 初始稳定版后可进入更高版本的 `rc.n` 并转为同一 core version 的 stable；rc 是可选流程，允许直接发布更高 stable。
- 版本必须是 canonical SemVer，预发布后缀只接受 `<channel>.<非负整数>`。
- `alpha` 映射 dist-tag `alpha`，`rc` 映射 `rc`，stable 映射 `latest`；调用方显式传入的 dist-tag 必须与版本一致。
- `beta`、`next`、alpha 目标版本错误、初次跳过 alpha、通道错配、倒退版本和不合法 rc 转换均在本地计划阶段失败。

## Tag 与预检

- 三仓都是独立 root package，tag 计划沿用 Changesets 3 的 root 仓语义 `v<version>`；计划不会执行 `git tag`。
- `release:plan -- --version <target> [--current <current>] [--dist-tag <tag>]` 只生成 ignored 的 `reports/release-plan.json`，不执行 publish、tag 或网络操作。
- 发布前检查顺序固定为：verify、pack、package smoke、下游包、真实消费者 fixture、changelog、Git tag 计划、npm scope/权限。
- 当前本地可执行的 verify、pack、package smoke 已在三仓完整 `verify` 中通过；UI 同时完成三套真实消费者。
- 下游依赖顺序由 TASK034 接通，npm scope/权限由 TASK033 接通；真实发布后才由 TASK035 创建 tag/release，因此 T056 仍保持 pending。

## 负向样本

每仓 `check:release` 执行 17 个确定性场景：7 个合法迁移和 10 个拒绝场景。合法样本覆盖 alpha 递增、初始 stable、rc 递增、rc 转 stable 和 stable 直接升级；拒绝样本覆盖 beta、next、错配 dist-tag、非 canonical SemVer、首发/alpha/rc 非法迁移与版本倒退。

三仓完整 `npm run verify` 均通过；新增 `semver` 未进入运行时依赖、bundle 或 tarball。

## 锁文件

| Package | Lock SHA-256 |
|---|---|
| wj-core | `975271c0a12c031747a04e19cf250f2b91036e1765b7659c857541b2c06c3c1e` |
| editor | `9aa21e6116fcc5c506f8c229a9f915a34aa6bcb9e38c84481222ee7147aebdaa` |
| wj-ui | `ada603d464940beaa633657e493615117ad6a6df5816e65d80ab4b68e8a53e8d` |

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T053 | pass | R010 | 首发 alpha 状态、递增、dist-tag 和初次跳过 alpha 的拒绝样本均通过 |
| P0S1-T054 | pass | R010 | rc/latest 映射、stable 转换、beta/next 阻断及通道错配样本均通过 |
| P0S1-T055 | pass | R010 | TASK031 已证明三仓独立版本/CHANGELOG；本任务补齐各仓独立 `v<version>` tag 计划且无锁步配置 |
| P0S1-T056 | pending | R010 | 本地顺序、verify/pack/smoke、changelog 与 tag 计划已验证；下游/fixture 发布编排和 npm scope/权限等待 TASK033/034 |
