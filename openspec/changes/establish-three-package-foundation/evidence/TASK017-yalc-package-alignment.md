# P0S1-TASK017 yalc 与正式包清单证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `bafa89a`；Editor `a761719`；UI `fab0d74`
- 环境：Windows；Node 24.19.0；npm 11.17.0；yalc 1.0.0-pre.53

## 实现边界

- 三仓 `yalc:publish` 先运行现有 `pack.mjs`，再从同一个 `.staging/package` 发布到 yalc；构建、消费者 manifest、exports、files 和复制清单没有第二份来源。
- yalc 的 Windows 子项目参数使用相对 `.staging/package`；当前包保持 `private: true`，本地发布显式使用 `--private`，不修改正式发布保护。
- `check:yalc` 使用独立系统临时 store，比较 yalc 实际文件集与 `npm pack --json` 文件集，结束后清理。
- yalc 固定增加的 store 元数据 `yalc.sig` 被单独断言并从正式文件集比较中排除；除此之外不允许额外或缺失文件。
- 比较器注入 `drift-only-file.txt` 后稳定抛出 `AssertionError`，证明人为清单漂移会被门禁阻断。

## 执行结果

- Core、Editor、UI 的 `npm run check:yalc`：pass。
- Core、Editor、UI 的完整 `npm run verify`：pass；正式 package smoke 与 publint 在 yalc 检查之前执行。
- ignored 原始摘要：各仓 `.artifacts/yalc-check.json`，分别记录正式文件集、`yalc.sig` 元数据、漂移拒绝状态和 `formalAcceptance: false`。

该顺序和报告字段明确限定 yalc 只用于本地联调，不能把 yalc 成功替代 tarball、消费者 fixture 或发布验收结果。
