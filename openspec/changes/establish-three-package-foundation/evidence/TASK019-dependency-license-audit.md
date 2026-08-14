# P0S1-TASK019 依赖与许可证审计证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `12f607f`；Editor `b777582`；UI `36242b9`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 审计来源

- `config/dependency-policy.mjs` 为每个直接开发/runtime/peer 依赖记录用途和替代方案；分类、版本范围、external/inline、许可证和安装体积由实际 manifest、安装图和 bundle 图补齐。
- 安装图来自 `npm ls --all --long --json`；只收集同时具有 version 和实体 path 的实际节点，不把未安装的 optional/peer 平台候选误记为已安装依赖。
- bundle 图来自 Rollup `output[].modules`，每次 build 写入 ignored `reports/bundle-modules.json`；`packageContract.inlineDependencies` 是唯一内联 allowlist，当前三包均为空且实测无第三方模块内联。
- 门禁逐组比较 source manifest 与 lockfile 根记录，验证消费者 manifest 不含 optionalDependencies，并校验最终 ESM bare import 均有正式 dependency/peer 声明。

## 结果摘要

| 包 | 直接依赖记录 | 实际安装节点 | 未知实际许可证 | 内联依赖 | 在线生产漏洞 |
|---|---:|---:|---:|---:|---|
| Core | 16 | 194 | 0 | 0 | pass，high/critical 为 0 |
| Editor | 16 | 194 | 0 | 0 | pass，high/critical 为 0 |
| UI | 28 | 371 | 0 | 0 | pass，high/critical 为 0 |

- 在线结果仅覆盖报告明确写出的 `authoring lockfile production graph`，不扩大为公司级供应链结论。
- 公司许可证 allowlist/例外登记当前未提供，三仓 `companyLicensePolicy.status` 均为 `blocked`；解除条件是提供经批准规则和例外记录后重跑同一门禁。
- 三包仍为 `private: true`、`UNLICENSED`；UI 的两个第一方 runtime dependency 也为 UNLICENSED，因此 `publicReleaseLicenseStatus` 如实保持 `blocked`。
- 三仓最终 `npm run verify`：pass；该 pass 表示本地可执行审计通过，不覆盖上述外部 blocked 项。
- ignored 原始报告：各仓 `reports/dependency-audit.json`。
