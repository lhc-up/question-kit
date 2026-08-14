# P0S1-TASK025 统一门禁证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui、cross-repo
- 提交：Core `2a7230c`；Editor `60d179a`；UI `2040860`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 门禁顺序

三仓 `npm run verify` 均由跨平台 Node 脚本按冻结数组顺序逐阶段执行，使用 `shell: false` 并透传标准输入输出。共同顺序为：

1. `check:foundation`、`lint`、`format:check`、`typecheck`、`test`
2. `build`、`check:build`、显式 `pack`
3. `check:package`、`check:quality`、`check:dependencies`、`check:api`、`check:yalc`
4. `package:smoke`

UI 在上述阶段全部成功后追加 `fixtures:consumers`。因此 UI 的统一 `verify` 已直接覆盖当前三包 tarball、三套 Vue/webpack 消费者和 Playwright 渲染，不再要求 CI 维护另一组 package smoke/fixture 隐藏命令。

## 可复查结果

- 三仓分别执行 `npm ci --ignore-scripts --no-audit --no-fund`，只使用本仓 lockfile；执行前后 SHA-256 一致：
  - Core：`FB760EA98A625ED655B4407E43843243A71EA62A4690E2528D98E22A7EF79157`
  - Editor：`9CD12812311C35C42E6F7496D14D21B016B34791FFA83EDD7F0A3139254DDF0E`
  - UI：`E009A63D5EE0C9C852A4154FD45EA9861A608C6A41600AD3925AA8F4609EB0C1`
- `npm ci` 后三仓分别执行最终 `npm run verify`：pass；UI 输出中可见 `package:smoke` 后继续执行 `fixtures:consumers`，三套消费者双副本均通过。
- 使用规划仓一次性假 npm 入口让首阶段 `check:foundation` 返回退出码 37；三仓 verify 均返回 37、输出 `verify stage check:foundation failed with code 37`，且未执行后续 lint。假入口随后删除，四个正式工作树均未被故障样本修改。
- `test` 仍为 `vitest run`，`test:watch` 仍为 `vitest`；verify 不调用 watch 脚本。

## 测试结果

| Test ID | Status | Requirement | Command | Evidence |
|---|---|---|---|---|
| P0S1-T005 | pass | R002 | 三仓独立 `npm ci --ignore-scripts --no-audit --no-fund` | 三份 lockfile 哈希执行前后不变，无共享 workspace/根 lockfile |
| P0S1-T006 | pass | R002 | 三仓 `npm run verify` | 同名非 watch 脚本存在；一条命令执行本仓完整门禁，UI 同时执行联合 fixture |
| P0S1-T046 | pass | R009 | 三仓正向 verify + 退出码 37 注入 | 阶段顺序固定；首个失败阶段可定位并保留原始数值退出码，后续阶段停止 |
| P0S1-T051 | pending | R009/R017 | 由 TASK030 执行 | 本地同源入口已就绪；实际 CI 配置及 Linux 运行尚未接入，不声明通过 |

- ignored 原始联合结果：UI `.artifacts/consumer-fixtures.json`。
