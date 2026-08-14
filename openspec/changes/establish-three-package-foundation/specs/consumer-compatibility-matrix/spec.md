## Purpose

定义真实消费者对发布包的兼容性验证边界，确保 Vue 2 与 Vue 3 宿主通过各自独立依赖图构建和运行同一套 UI 发布物。

## ADDED Requirements

### Requirement: 三套消费者保持真实隔离
`wj-ui` 仓 MUST 提供 Vue 2.6.14 + webpack 4、Vue 2.7.16 + webpack 4、Vue 3.5.41 + webpack 5 三套消费者；每套 MUST 拥有独立 manifest、lockfile、安装目录和 `node_modules`，只安装本次生成的三个 tarball，并由 Playwright 完成真实浏览器冒烟。对应需求：`P0S1-R008`。

#### Scenario: P0S1-SC008 三版本消费者均可运行
- **WHEN** 分别在三套干净 fixture 中生成临时 tarball lockfile、执行 `npm ci`、构建并启动页面
- **THEN** Playwright 在每套消费者中观察到来自真实包入口的非空最小渲染，且三套依赖图没有 workspace 或共享安装提升

### Requirement: 消费链路失败必须传播
单仓 verify、package smoke、三包联合 fixture 和可用的 CI MUST 在对应层传播非零失败；临时负向样本 MUST 证明破损入口、peer 污染、非法包文件和消费者构建失败不能被重试或后续步骤掩盖。对应需求：`P0S1-R009`。

#### Scenario: P0S1-SC009 联合门禁拒绝破损包
- **WHEN** 在临时副本中依次注入破损 exports、非法 peer 或消费者编译错误
- **THEN** 对应最小门禁失败并保留原始退出码与诊断，后续成功步骤不得把总体结果改为通过
