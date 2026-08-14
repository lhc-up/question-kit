# P0S1-TASK033 公共 npm 发布保护证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `76130b9`；Editor `ca1b7ed`；UI `37a3472`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## Onboarding 状态

- 三仓源码 manifest 与本次真实 staging manifest 均保持 `private: true`、`license: UNLICENSED`，且没有 `publishConfig`、LICENSE 或 NOTICE。
- `pack.mjs` 由同一源码 manifest 生成 onboarding 字段：private 阶段拒绝任何 `publishConfig`；公开阶段只接受 `https://registry.npmjs.org/` 和 `access: public`，不恢复已替代的私有 registry 结论。
- 三仓分别提交 patch Changeset，记录本次消费者 manifest/onboarding 契约变化，没有使用内部变更豁免绕过门禁。

## 发布 Guard

- `release:publish` 的唯一远端副作用是所有 guard 与本地门禁通过后的 `npm publish`；当前命令先因 private 状态失败，不执行 npm、tag 或其他网络命令。
- 公开阶段依次要求：三个冻结包名之一、公共 npm 精确 registry/public access、已批准 license 与 LICENSE/NOTICE、受保护 CI、Release PR 合并事件、main、clean tree、与 HEAD 一致的 verify/downstream/fixture 证据、`@liyun-fe` scope 权限和批准的认证模式。
- OIDC trusted publishing 与 automation token 都只是允许的认证模式；当前未绑定具体 CI provider。token 模式只读取受保护环境变量，不进入命令参数。
- npm 用户配置只在系统临时目录中以 `.npmrc` 生成，权限设为 `0600`，通过 `NPM_CONFIG_USERCONFIG` 传给 npm，并在成功或失败后由 `finally` 删除。
- 发布命令不会创建 Git tag；真实发布、公共 npm 精确重装和 integrity 验证通过后，才由 TASK035 创建 tag/release。

## 负向验证

每仓 `check:publish` 均通过 14 类拒绝样本：private、错误包名、缺失/错误 registry access、UNLICENSED、缺失法律文件、非受保护 CI、错误触发事件、脏树、verify commit 不匹配、downstream/fixture 证据不匹配、scope 权限缺失、认证模式缺失、token 缺失和 OIDC 身份缺失。

检查还验证了一个完整合成上下文可通过纯 guard、automation token 临时配置在回调后确实消失，以及 token/认证赋值模式可被扫描器识别。扫描范围包含全部 Git tracked 文件（含 lockfile）、真实 staging/tarball 同源内容和本地 reports；结果三仓均为 0 findings。当前扫描文件数：Core 66、Editor 66、UI 104。

三仓完整 `npm run verify` 均通过；UI 同时完成三套真实消费者。TASK033 未改变依赖或 lockfile，锁文件 SHA-256 沿用 TASK032 证据。

## 外部阻塞

| Capability | Status | Unblock condition |
|---|---|---|
| npm scope access | blocked | 核验 `@liyun-fe` 组织成员身份及三个包名的 public publish 权限 |
| Protected CI identity / 2FA | blocked | 绑定 Release PR merge job 与最小权限 trusted publishing 或 automation token，并实测审批/2FA 策略 |
| Legal approval | blocked | 批准许可证，更新 manifest license，并加入真实 LICENSE/NOTICE |
| Remote logs/cache secret audit | blocked | 接入真实 CI 后扫描受保护 job 的日志、缓存和临时认证清理结果 |

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T056 | pending | R010 | 本地 publish guard 已接入；下游发布顺序等待 TASK034，公共 npm 权限仍 blocked |
| P0S1-T057 | blocked | R010 | npm scope、账号、网络、权限和 2FA 尚不可实测，解除条件已写入机器契约与本证据 |
| P0S1-T078 | pass | R015 | 未批准状态持续为 UNLICENSED 且无伪造法律文件；发布 guard 明确阻断该状态 |
| P0S1-T083 | pass | R016 | private 命令在 npm/network 前失败；合成公开状态逐项证明包名、registry/public access、CI 身份、权限和完整门禁不可缺失 |
| P0S1-T084 | blocked | R016 | 本地 tracked/lock/staging/report 扫描与临时认证清理通过；真实 CI Secret、日志和缓存等待远端接入 |
| P0S1-T105 | pass | R004/R016 | 私有源码/消费者 manifest 一致且无 publishConfig；公开合成路径只允许公共 npm + public access |
