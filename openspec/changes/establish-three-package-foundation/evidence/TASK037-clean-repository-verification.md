# P0S1-TASK037 三仓干净安装与完整验证证据

- 日期：2026-08-15
- 环境：Windows；Node `v24.19.0`；npm `11.17.0`
- 安装命令：`npm ci --ignore-scripts --no-audit --no-fund`
- 验证命令：`npm run verify`

## 提交与结果

| Repository | HEAD | Version | npm ci | verify | Duration | Final status |
|---|---|---:|---|---|---:|---|
| wj-core | `c54f1d6d8e7dd42369af7294193ef92a3938edb7` | 0.0.0 | pass，236 packages | pass | 32.2s | clean |
| editor | `86744459e7652b187497951527a4d8d32c15c3e0` | 0.0.0 | pass，236 packages | pass | 32.3s | clean |
| wj-ui | `26b234d1378bb72779e875353b55cf3fbabae573` | 0.0.0 | pass，439 packages | pass | 90.3s | clean |

`npm ci` 均从各仓自己的 `package-lock.json` 重建 `node_modules`；命令没有使用父仓 workspace、相邻仓 lockfile 或共享安装图。执行前后三仓 `git status --porcelain=v1` 均为空。

## 最新产物

| Package | Tarball | npm integrity | package-lock SHA-256 |
|---|---|---|---|
| `@liyun-fe/wj-core` | `liyun-fe-wj-core-0.0.0.tgz` | `sha512-liDfqEWQMuuD8lxSawwlUbvq38mn2ZmS7eRx0fW7r0gS1d+HDYnDhnP/GnSou5sOsKLLxoYj4kvLVP6kD/xWIw==` | `975271c0a12c031747a04e19cf250f2b91036e1765b7659c857541b2c06c3c1e` |
| `@liyun-fe/editor` | `liyun-fe-editor-0.0.0.tgz` | `sha512-OaRgQ8lc7RrMcVi8ikB5DOT2XBXszIWK/UG0A1dQ9ry8tIX4+zsBvPYV+Xt2qxwnCC7WTyNAvLcjBjsQm6aXDw==` | `9aa21e6116fcc5c506f8c229a9f915a34aa6bcb9e38c84481222ee7147aebdaa` |
| `@liyun-fe/wj-ui` | `liyun-fe-wj-ui-0.0.0.tgz` | `sha512-B7IpYTRw64Gcr2gwch3T5gauge6+NKt4tkGoSQA5B1BxVANd9eUfSIy1w2oMBEGgs/8LkVHjRXnBIm387A0kuQ==` | `ada603d464940beaa633657e493615117ad6a6df5816e65d80ab4b68e8a53e8d` |

## 覆盖结论

- Core/Editor verify 完成 foundation、CI 同源、lint/format/type/test、Changesets、发布状态/发布后验真、build/pack/publint、质量/依赖/API 兼容、yalc 和隔离 package smoke。
- UI 在相同基础上额外完成进程治理、跨仓恢复、回归目录、跨包交付门禁，以及 Vue 2.6、Vue 2.7、Vue 3 三套双副本消费者构建与 Playwright 渲染。
- 外部 Linux CI、分支保护、公共 npm/身份/法律与真实发布后精确重装仍保持各自已记录的 blocked 状态；本地 verify pass 不覆盖这些状态。
