# P0S1-TASK030 本地 CI 契约证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `01d702d`；Editor `d51a233`；UI `0feb0ee`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 同源入口

- 三仓均提供 `npm run ci:local`，且只顺序执行 `npm ci --ignore-scripts --no-audit --no-fund` 与 `npm run verify` 两个阶段。
- `npm run verify` 是本地与未来远端 CI 的唯一质量门禁入口；CI 层不复制 lint、类型、测试、构建、打包或消费者命令。
- `ci:local` 在执行前后计算 `package-lock.json` SHA-256，锁文件发生变化即失败。
- `check:ci` 校验阶段定义、外部能力状态和解除条件，并已接入每个包的 `verify`。
- 未绑定未经确认的 GitHub、GitLab、Gitee 或公司流水线配置。

## 执行结果

| Package | `npm run ci:local` | Lock SHA-256 | Commit |
|---|---|---|---|
| wj-core | pass | `fb760ea98a625ed655b4407e43843243a71ea62a4690e2528d98e22a7ef79157` | `01d702d` |
| editor | pass | `9cd12812311c35c42e6f7496d14d21b016b34791ffa83edd7f0a3139254ddf0e` | `d51a233` |
| wj-ui | pass | `e009a63d5ee0c9c852a4154fd45ea9861a608c6a41600ad3925aa8f4609eb0c1` | `0feb0ee` |

三次执行均完成干净安装和完整 `verify`，锁文件哈希保持不变。原始本地报告位于各仓 ignored 的 `reports/ci-local.json`。

## 外部能力

| Capability | Status | Blocked reason | Unblock condition |
|---|---|---|---|
| Linux CI | blocked | 三仓尚未连接公司 Linux CI runner | 选择公司 CI provider，在 Node 24 Linux runner 执行 `ci:local`，保留 job URL 与 commit |
| Branch protection | blocked | 当前没有远端默认分支保护 API 或配置权限 | 连接远端仓库，核验 required checks、禁止直接推送/force push 和管理员绕过审计 |
| Platform online scan | blocked | 尚未配置公司安全或供应链扫描器与策略 | 提供批准的 scanner/policy，在 `ci:local` 后执行并保留平台结果，不替代本地审计证据 |
| Release identity/secrets | blocked | TASK033 尚未建立发布身份、secret 和权限保护 | 完成 TASK033，并在网络副作用前验证身份与权限 |

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T051 | pass | R009 | 三仓 `ci:local` 仅调用干净安装与同源 `verify`，本地执行全部通过 |
| P0S1-T057 | blocked | R010 | 发布身份、secret 和远端权限等待 TASK033 及公司平台接入 |
| P0S1-T073 | blocked | R013 | 本地依赖审计已有 TASK019 证据；公司平台在线扫描等待 scanner/policy |
| P0S1-T092 | blocked | R015 | Windows 本地 CI 通过；Linux runner 和远端分支保护尚未接入 |
