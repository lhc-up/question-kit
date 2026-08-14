# P0S1-TASK007 跨平台基础证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui、cross-repo
- 提交：Core `f185798`；Editor `c26da9b`；UI `ac27e58`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 仓库基础

- 三仓均提交 `.editorconfig`、`.gitattributes`、`.gitignore`、`.nvmrc` 和独立 lockfile；文本约定为 UTF-8、LF、末尾换行。
- 三仓新增 `check:foundation`，实际扫描 Git 跟踪文本的编码/CRLF/末尾换行，校验 Node/npm 基线、必需 ignore、无 `file:`/`link:`/`workspace:` 依赖和无 shell 运算符脚本。
- 三仓 `verify` 将 `check:foundation` 作为第一阶段；Core、Editor、UI 的完整 `npm run verify` 均 pass。
- UI 原 `eslint . && stylelint ...` 已拆为 Node 编排的 `lint:js`、`lint:css`，子进程使用参数数组和 `shell: false`。

## 独立工具升级

- 在系统临时目录从 Core `066b1f8` 创建独立 Git 副本，只把开发工具 `@types/node` 从 24.13.3 升级到 26.2.0。
- 升级副本 `npm run verify` 全部 pass，并生成真实 Core tarball。
- 通过 UI 执行器的 `WJ_CORE_ROOT` 覆盖，让 Vue 2.6、Vue 2.7、Vue 3 三套消费者只替换 Core 提供仓；Editor/UI 仍使用原仓 tarball。
- 六个隔离 `npm ci`/webpack 构建和三个 Playwright 渲染全部 pass；原 Core、Editor、UI lockfile 未被修改，临时副本已安全清理。

## 后续边界

本任务关闭 T086-T090 的工程基线部分和 T094。超时终止完整进程树、固定 seed、动态端口、空格/非 ASCII 路径及负向样本仍由 TASK028 实测，不在此处提前记为 pass。
