# P0S1-TASK036 API 兼容性与 Changeset 级别证据

- 日期：2026-08-15
- 执行仓：wj-core、editor、wj-ui
- 提交：Core `c54f1d6`；Editor `8674445`；UI `b9740c8`；UI 回归目录 `26b234d`
- 环境：Windows；Node 24.19.0；npm 11.17.0

## 实际门禁链路

1. `check:api` clean pack，并从本次真实 tarball 提取 `wj-public-api-baseline/v1`；提交的 `api-baseline.json` 必须与提取结果结构化一致。
2. `check:api:compatibility` 从 `reports/api-extraction.json` 读取本次 tarball 基线，从 Git comparison ref 读取上一份提交基线，不读取源码对象替代产物。
3. 当前在 main 时 comparison ref 为 HEAD；分支使用 main merge-base；本地没有 main 时必须显式提供 `API_BASE_REF` 或 `CHANGESET_BASE_REF`。
4. 只有两份基线存在差异时才调用 Changesets CLI 的 `status --output <json>`，从结构化 JSON 读取当前包聚合后的 bump，不手写解析 frontmatter。
5. API 差异对应的最低级别不足时门禁失败；无 API 差异时不额外要求 Changeset，但原有 `check:changeset` 仍负责发布相关文件必须有 Changeset。

首次公开发布语义没有改变：当前三份基线继续记录 `releaseStatus: private-unreleased-candidate` 和 `previousRelease: null`，不构造不存在的上一正式版本。机制通过 Git 基线和合成差异验证，真实上一公开版本要在首次发布后形成。

## 差异分类

优先级为 `breaking > additive > patch > none`：

- breaking：公开子路径删除或目标变化、runtime/declaration export 删除、声明类型变化（含 union 收窄）、CSS 入口删除、必需 peer 新增、peer 支持范围收窄或不兼容替换。
- additive：公开子路径、runtime/declaration export、CSS 入口新增，或 peer 支持范围扩大。
- patch：CSS 入口保留但内容哈希变化。
- none：上述机器可读公共契约均未变化；可观察行为变化仍由契约测试负责，不由静态基线猜测。

类型比较对可明确识别的 union proper subset 标记为 `type-narrowed`；其他声明类型变化采取保守 breaking。peer 范围使用 SemVer range subset 判断，不只比较字符串或单个全局最小版本，因此能识别并集范围中任一支持线被删除。

## Changeset 规则

- breaking：`0.x` 至少 minor，`1.x+` 至少 major。
- additive：至少 minor。
- patch：至少 patch。
- none：API 兼容门禁不要求 bump。

高级别 Changeset 可以满足低级别要求；低于最低级别时诊断包含 API impact、要求级别和实际级别。

## 测试结果

- 严格 TDD RED：pass；`string | number -> string` 初始被错误分类为 none，目标断言观察到 `none !== breaking`。
- 三仓 `npm run check:api:compatibility`：pass。
- 五类 breaking 样本：runtime export 删除、公开子路径删除、类型收窄、CSS 入口删除、Vue peer 范围收窄，均被识别并拒绝 0.x patch Changeset。
- 新增 runtime export 被识别为 additive，0.x minor Changeset 通过。
- 规则同时断言 breaking 在 `0.4.0` 要求 minor、在 `1.4.0` 要求 major。
- 三仓完整 `npm run verify`：pass；Core 32.7 秒，Editor 32.1 秒，UI 100.4 秒，UI 含三套浏览器消费者。

## 测试状态

| Test ID | Status | Requirement | Evidence |
|---|---|---|---|
| P0S1-T075 | pass | R015 | 真实 tarball 基线提取继续生效，首次基线仍为 `previousRelease: null`，没有伪造上一正式版本 |
| P0S1-T076 | pass | R015 | 五类指定差异均有结构化分类，Changeset 最低级别按 0.x/1.x 规则验证 |
| P0S1-T081 | pass | R015/R016 | 原缺失 Changeset 阻断继续生效；新增样本证明存在 Changeset 但 bump 级别不足同样失败 |
