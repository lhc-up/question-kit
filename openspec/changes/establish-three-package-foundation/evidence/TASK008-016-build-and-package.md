# P0S1-TASK008-TASK016 构建与包证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui、cross-repo
- 提交：Core `fee9423` + working-tree；Editor `444b608` + working-tree；UI `e9b59c1` + working-tree
- 环境：Windows；Node 24.19.0；npm 11.17.0；TypeScript 5.0.4/5.9.3

## 构建与公开契约

- 三包 `npm run verify` 的 lint、format、typecheck、Vitest、build、build contract、package smoke 和 publint 全部通过。
- Core/Editor 只输出空业务 ESM 入口、`.d.ts` 和带 `sourcesContent` 的 `.js.map`；运行时和声明扫描无 Vue/DOM/UI/问卷依赖。
- UI 输出根入口、shell、单套 `QuestionShell.vue`、框架无关声明、唯一 `style.css` 及 sourcemap；SFC 静态扫描无 TypeScript-only、style block、Vue 主版本专属和预编译 render 写法。
- UI Rollup 对 `vue`、`@liyun-fe/wj-core`、`@liyun-fe/editor` 和 `.vue` 保持 external；消费者 manifest 声明 Core/Editor `0.0.0` dependencies 与冻结 Vue peer。
- 每仓 `config/package-contract.mjs` 驱动或校验 Rollup 输入、manifest exports/files/sideEffects 和 staging manifest。

## Tarball 清单

| 包 | npm pack 文件数 | package smoke | publint |
|---|---:|---|---|
| `@liyun-fe/wj-core@0.0.0` | 6 | pass，Node ESM + TS 5.0.4/5.9.3 | pass |
| `@liyun-fe/editor@0.0.0` | 6 | pass，Node ESM + TS 5.0.4/5.9.3 | pass |
| `@liyun-fe/wj-ui@0.0.0` | 16 | pass，三 tarball 联合安装 + 路径/声明解析 | pass |

- package smoke 每次先重新 clean build/pack，在系统临时目录安装后执行；结束后清理。
- 连续 pack 比较文件路径集合，不比较 tarball 字节哈希。
- 消费者 manifest 不含 scripts、devDependencies、packageManager、开发 engines 或 publishConfig；当前保持 `private: true` 和 `UNLICENSED`。
- tarball 不含 tests、fixtures、lockfile、scripts、缓存或生成报告；未公开 `dist/*` 子路径导入被 exports 阻断。
- UI Node smoke 不执行 `.vue`，只解析根/shell/style 路径和声明；真实 SFC 运行留给三套 webpack fixture。

## 对应测试

当前正向证据覆盖 T008-T038、T064-T070 中的适用静态/声明/sourcemap部分、T095-T097、T101 和 T105。负向注入、模块图/许可证清单、三版本 fixture 和完整门禁可靠性仍由后续 Task 关闭。
