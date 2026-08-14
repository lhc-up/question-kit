# P0S1-TASK034 跨包契约交付证据

- 日期：2026-08-14
- 门禁归属仓：wj-ui
- 提交：实现 `3c7d3e1`；回归目录 `16b176a`
- 关联提供方：Core `76130b9`；Editor `ca1b7ed`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 流程契约

- UI 用 `dependencies` 中的精确正式版本声明目标契约，不使用 `file:`、workspace、yalc 或相邻源码作为完成证据。
- 每个新契约必须先匹配同包名、同 SemVer 和同 contract ID 的提供方交付记录；记录同时要求 `verify`、`pack`、`package-smoke` 为 pass。
- tarball 交付记录校验实际文件 SHA-512 integrity，并从压缩包内重新读取 `package/package.json` 核对包名和版本，不能只相信外部参数。
- UI 只有在上述记录通过后才获得升级授权；随后仍须由独立消费者安装 Core、Editor、UI 三个 tarball 验证依赖图和新契约。
- 常规三版本消费者不再假定三包恒为 `0.0.0`，而是按各仓本次 `npm pack --json` 的真实版本核对安装图，允许三个包独立升级。

## 正向模拟

`npm run check:cross-package` 分别以 Core 和 Editor 为提供方执行两次流程：

1. UI 先声明需要 `0.0.1-alpha.0` 的合成公共契约，因没有交付产物而被拒绝。
2. 临时提供方生成包含新公开符号的真实 npm tarball；门禁校验 tarball integrity、包名、版本和三项本地 gate 状态。
3. 临时 UI 包仅通过正式 `dependencies` 升级对应提供方，并从包公开根入口消费新符号。
4. 独立临时消费者生成 lockfile、执行 `npm ci`，同时安装 Core、Editor、UI 三个 tarball；Node ESM 运行断言和 `npm ls --all --json` 均通过。

两条流程都在系统临时目录运行并清理，不修改三个源仓。该模拟验证的是跨仓交付顺序和安装契约；真实发布仍受 TASK033 的 npm/身份/法律 blocked 条件约束。

## 负向边界

- `P0S1-T059`：UI 依赖版本已升级但缺少匹配提供方交付记录时，授权明确以 `not delivered` 失败。
- `P0S1-T060`：扫描 UI 实际 `src` 的静态 import/export/dynamic import/require；只允许提供方 manifest `exports` 中的公开路径。
- `P0S1-T060`：将 Core 源文件原样复制到临时 UI 源树时，跨仓源码 SHA-256 比对阻断；导入 `@liyun-fe/editor/src/internal.js` 时，TypeScript AST 扫描阻断。
- 相对导入解析后若进入任一提供方仓目录，同样按源码穿透拒绝。

## 执行结果

- 严格 TDD RED：pass，初始放行实现触发目标断言 `Missing expected exception`，不是语法、依赖或配置失败。
- `npm run check:cross-package`：pass；Core、Editor 两条提供方流程均完成。
- `npm run lint`：pass。
- `npm run format:check`：pass。
- `npm run check:regressions`：pass。
- `npm run verify`：pass，包含新门禁、package smoke 与 Vue 2.6/2.7/3 三套浏览器消费者；耗时 93.3 秒。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T058 | pass | R011 | Core、Editor 各自先形成可校验 tarball，UI 后升级正式依赖，三包隔离消费者执行新契约通过 |
| P0S1-T059 | pass | R011 | 缺少匹配版本/contract ID 的提供方交付时，UI 升级授权在打包和消费者验证前失败 |
| P0S1-T060 | pass | R005/R011 | 公开 exports 白名单、相对源码穿透和跨仓源文件复制扫描均有真实负向样本 |
