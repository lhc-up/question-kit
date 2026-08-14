# P0S1-TASK035 局部发布恢复与发布后验真证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `12eea7c`；Editor `cfccdc3`；UI `fdc11b3`；UI 回归目录 `d75a22c`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 局部失败与重跑

UI 的跨仓恢复状态机显式处理 `pending`、`published`、`failed`、`unknown`：

- 已发布仓只产生 `retain`，保留精确版本和 integrity；动作集合中不存在 `unpublish` 或 `overwrite-version`。
- 存在失败时只给失败仓产生 `retry-failed-repository`，记录递增 attempt；尚未执行的消费仓保持 `wait`。
- Core、Editor 均成为 `published` 后，UI 才从 `wait` 转为 `release`，不把三仓模拟成原子事务。
- 发布超时或结果不明时只产生 `inspect-remote`；远端无该精确版本才允许重跑，同版本同 integrity 视为已发布并保留，同版本不同 integrity 立即 hard stop。

`P0S1-T085` 的主要样本为 Core 已发布、Editor 第一次失败、UI 未开始，动作严格为 `retain / retry-failed-repository / wait`；Editor 第二次成功后动作变为 `retain / retain / release`。

## 发布后验真

三仓独立提供同名命令：

```text
npm run release:verify-published -- --version <exact-version> --integrity <sha512-integrity>
```

命令仅在源码 manifest 已完成 public onboarding 且 registry 精确为 `https://registry.npmjs.org/` 时继续；当前 private 状态会在任何 npm 查询前失败。公开后流程为：

1. 对 `包名@精确版本` 执行公共 npm view，读取包名、版本、dist.integrity 和 dist.tarball。
2. 在独立临时目录用 `--save-exact` 从公共 npm 安装，并读取实际 lockfile 和已安装 manifest。
3. 核对远端、lockfile、安装包三方包名/版本/integrity；resolved tarball 必须与 npm view 一致且来自公共 registry。
4. 遍历已安装 manifest 的 exports，确认每个条件目标真实存在，并在隔离消费者中完成根入口最小解析。
5. 仅在上述验证返回 `wj-release-completion/v1` pass 后生成 `git-tag`、`remote-release` 后置动作。

三仓 release plan 的 `postPublishStages` 固定为 `registry-verification -> git-tag -> remote-release`；`release:publish` 本身仍不创建 tag。真实公共 npm 验真报告产生前，不存在可执行的后置完成证据。

## 本地测试

- 严格 TDD RED：pass；初始占位校验器错误放行 integrity 不一致，目标断言以 `Missing expected exception` 失败。
- 三仓 `check:release:completion`：pass，覆盖 integrity、版本、非精确 spec、入口失败和验真前 finalization 拒绝。
- UI `check:release:recovery`：pass，覆盖局部失败、成功提供方保留、消费方等待、结果未知远端核查、同版本 integrity 冲突 hard stop。
- 三仓 private 状态下 `release:verify-published`：在网络前按 `Public onboarding must complete` 失败。
- 三仓完整 `npm run verify`：pass；Core 32.6 秒，Editor 32.3 秒，UI 94.6 秒，UI 含 TASK034 和三套真实消费者。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T085 | pass | R016 | 局部失败只重跑失败仓，成功版本/integrity 保留，未知结果先查远端，无 unpublish/覆盖动作 |
| P0S1-T100 | blocked | R010/R016 | 精确重装、来源/integrity/入口/最小消费和 tag/release 后置流程已可执行；三个包仍 private、UNLICENSED 且没有公共 npm 产物 |

T100 解除条件：完成法律与 npm scope/CI 身份 onboarding，从受保护发布任务真实发布三个包；随后在每仓运行上述精确版本命令并保存 pass 报告，最后才执行 tag/release。
