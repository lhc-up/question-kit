# P0S1-TASK031 Changesets 治理证据

- 日期：2026-08-14
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `7ccc00a`；Editor `f4c8bc6`；UI `38b1751`
- 工具：`@changesets/cli@3.0.0`（精确锁定）
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 独立配置

- 三仓各自维护 `.changeset/config.json`、Changeset 输入、版本和 CHANGELOG，不使用 fixed、linked、workspace 或跨仓版本联动。
- 配置以公共 npm 为最终 access 目标；当前 `private: true` 阶段启用 `privatePackages.version: true`、`tag: false`，只验证版本/changelog，不允许 Changesets 为私有包创建 tag。
- `releaseTrigger` 本地契约固定为 `release-pr-merged`，普通 `verify` 不包含 `changeset version`、`changeset publish` 或 `npm publish`。
- `@changesets/cli` 已进入三仓依赖/许可证审计策略：开发期工具、MIT、非运行时依赖且不进入发布 bundle。

## 变更门禁

- `check:changeset` 汇总基线分支、已提交差异、暂存/未暂存差异和未跟踪文件；非 main/detached 环境无法解析基线时，要求显式 `CHANGESET_BASE_REF`，不静默退化。
- `src/`、消费者 package manifest 字段、入口契约以及 build/pack 文件集变化按发布级变化处理，必须随当前 diff 提交有效 Changeset。
- 纯 Markdown、tests/fixtures 和明确列入策略的开发工具文件可豁免；未知路径默认按发布级变化处理。
- package.json 比较排除版本、脚本、devDependencies、packageManager 和仅开发期 engines，其他消费者字段变化要求 Changeset。
- `changeset status` 解析真实 Changeset，格式错误或包名错误不能只靠文件存在绕过门禁。
- API 差异的 breaking/additive/fix 级别校验仍由 TASK036 负责，本任务不提前实现或伪报。

## 临时仓行为

每仓的 `check:changeset:behavior` 都创建独立临时 Git 仓并完成以下断言，结束前校验绝对路径位于系统临时目录后递归清理：

1. 无 Changeset 执行 `changeset version` 时，Changesets 3 明确返回非零并报告 `No unreleased changesets found`，package.json 和 CHANGELOG 均不变化。
2. 修改公共源码但缺少 Changeset 时门禁失败；增加有效 Changeset 后通过。
3. 仅修改文档、测试或开发工具时门禁通过且不产生空版本。
4. 合成 patch 只把当前临时仓版本从 `0.0.0` 更新为 `0.0.1`，写入当前仓 CHANGELOG 并消费该 Changeset；该版本只验证机制，不是 TASK032 将冻结的 alpha 首发版本。
5. 临时仓无 remote、无 tag，普通 verify 无发布命令，整个测试没有 publish/tag/远程副作用。

三仓完整 `npm run verify` 均通过；UI 结果同时包含 package smoke 和 Vue 2.6、Vue 2.7、Vue 3 三套真实消费者。

## 锁文件

| Package | Lock SHA-256 |
|---|---|
| wj-core | `8786ff5bd991a439df557804590da3f407cf677f7d59f63c49ad31aa105b5b87` |
| editor | `75927507bd2c96149d6431821b52a89d1f93c53feabf26d7294d8a6c89d9ffa7` |
| wj-ui | `24a3fe290bd75f9cf67e7a0a42a0bf207c6ddcbe2fd38c155ea2c9b57ae38a8a` |

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T055 | pending | R010 | 三仓独立版本和 CHANGELOG 子集通过；alpha/rc/latest 与 tag 计划等待 TASK032 |
| P0S1-T080 | pass | R016 | 三仓临时副本的空变更拒绝、单仓 version/changelog、无 tag/remote 副作用均通过 |
| P0S1-T081 | pass | R016 | 缺失 Changeset 失败，有效 Changeset、文档/测试/内部工具豁免通过；SemVer 级别另由 T076/TASK036 验证 |
| P0S1-T082 | blocked | R016 | 本地已证明普通 verify 无发布路径并冻结 Release PR 合并触发契约；真实 Release PR/远程触发等待公司仓接入与 TASK033 |
