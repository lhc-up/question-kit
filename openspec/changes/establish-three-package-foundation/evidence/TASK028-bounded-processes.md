# P0S1-TASK028 有界进程与路径证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui、cross-repo
- 提交：Core `31d4742`；Editor `c89856e`；UI `f7de302`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 实现边界

- 三仓各自提交内容相同的 `scripts/process-runner.mjs`，SHA-256 均为 `F11DEF0923C5E2D78E1005CD45612F930F30AB8B778E80394EB2E0FB2B12CF21`，不通过共享源码维持一致性。
- runner 固定 `shell: false`；每个 verify 阶段默认上限 120 秒，UI 联合 fixture 上限 180 秒，非 watch Vitest 总上限 60 秒。
- Windows 超时调用系统 `taskkill /pid <pid> /t /f` 终止完整进程树；POSIX 使用独立进程组的 SIGTERM/SIGKILL 路径，但本任务未在 Linux 执行，因此不声明 Linux 通过。
- `test` 改为受控 Node 入口，`test:watch` 仍为开发期 Vitest watch；三仓 Vitest sequence 固定 `seed: 20260814` 且不 shuffle。
- UI 联合消费者和故障注入的每个外部命令也复用 runner；故障注入显式断言预期失败不得由超时产生。

## 自检结果

- UI `check:process` 在系统独立临时根下分别创建普通路径、带空格路径和 `非ASCII-问卷`，从子进程读取 cwd 并与目标路径比较：全部通过。
- 自检用 `listen(0, '127.0.0.1')` 获得 OS 动态端口并立即关闭。实际 Playwright fixture 读取 `file:` URL，不占用固定端口。
- 自检启动“父进程 + 持续运行孙进程”，将上限设为 500ms；runner 返回 `timedOut: true`，随后轮询确认孙进程 PID 已不存在，临时目录在 `finally` 清理。
- 单独进程返回 23 时，runner 保留 `code: 23` 且 `retries: 0`；三仓一次性假 npm 注入 37 时，verify 均返回 37、定位首阶段并停止。
- 三仓最终 `npm run verify`：pass；UI 其中包含 `check:process`、package smoke 和三套联合 fixture。
- 迁移后的 `npm run check:failure-injection`：pass，八个失败与恢复场景均在时限内完成，未把超时当作预期失败。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T086 | pass | R017 | test/verify 非 watch且有界；500ms 样本终止完整树并非零返回，临时目录清理 |
| P0S1-T087 | pass | R017 | 固定 Vitest seed；动态端口自检；每个 smoke/fixture/故障集使用独立系统临时目录 |
| P0S1-T088 | pass | R017 | 退出码 23/37 均保留，retries 为 0，首个失败后不继续执行 |
| P0S1-T089 | pass | R017 | Windows 普通、空格、非 ASCII 路径通过；Node API 组织路径，脚本无 shell 模式或管理员要求 |

- ignored 原始报告：UI `reports/process-runner.json`、`reports/failure-injection.json`、`.artifacts/consumer-fixtures.json`。
