# paper-schema-ingestion Specification

## Purpose
定义 Core 从宿主 PaperInput 原子创建隔离运行时的公共行为，包括题型与身份归一化、局部脏数据诊断、失败通道和可发布包边界。
## Requirements
### Requirement: P0S2-R001 根输入原子校验
Core MUST 在 PaperInput 不是对象或 `pageList` 不是数组时拒绝创建，并且不得返回半成品 Paper。

#### Scenario: 非法根输入
- **WHEN** 调用方传入非法根结构
- **THEN** 创建操作抛出常规异常且没有运行时实例或外部状态被提交

### Requirement: P0S2-R002 节点局部降级
Core SHALL 对非法 page、question、option 和题型局部数据按冻结契约跳过或降级，并返回具有稳定 code 与 path 的归一化诊断。

#### Scenario: 局部脏节点
- **WHEN** 合法 PaperInput 中包含一个非法局部节点和其他合法节点
- **THEN** 合法节点继续创建，非法节点仅影响自身且诊断能够定位原始路径

### Requirement: P0S2-R003 四类身份唯一
Page、Question、Option 和 Blank ID MUST 分别在整份 Paper 的各自命名空间内唯一；合法 ID 原样保留，缺失或后续重复项按归一化前结构路径确定生成。

#### Scenario: 重复与缺失 ID
- **WHEN** 同一类型命名空间出现缺失或重复 ID
- **THEN** 首个有效 ID 保留，其他节点获得跨实例稳定的生成 ID，且不同类型间同值不冲突

### Requirement: P0S2-R004 输入与 raw 不可变
归一化 MUST 不修改宿主输入；未知字段 SHALL 完整保留在只读 raw 中但不得参与 Core 行为。

#### Scenario: 归一化引用隔离
- **WHEN** 创建 Paper 后修改输入对象或读取到的规范数据
- **THEN** Core 状态不受外部引用影响，输入对象也未被创建过程修改

### Requirement: P0S2-R005 原子生命周期和实例隔离
Core SHALL 只通过 `createPaper(input, options?)` 创建完整运行时，并 MUST 隔离不同 Paper 的答案、规则、Clock、诊断、订阅和其他模块状态。

#### Scenario: 两个 Paper 并存
- **WHEN** 从相同输入创建两个 Paper 并只修改其中一个
- **THEN** 另一个 Paper 的任何可观察状态均不变化，dispose 后被销毁实例不再工作

### Requirement: P0S2-R016 三类失败通道
用户答案校验问题、可恢复 CoreDiagnostic 和不可恢复异常 MUST 保持独立，不得互相转换或通过全局日志事件替代结构化结果。

#### Scenario: 同时存在三类失败来源
- **WHEN** 分别触发用户答案非法、局部输入脏数据和内部不变量失败
- **THEN** 三者分别通过 ValidationIssue、CoreDiagnostic 和异常表达

### Requirement: P0S2-R017 可移植发布包
Core 发布包 MUST 为无 DOM、无 UI 依赖的 ESM 公共包，并可由隔离 Node 消费者通过包根类型和运行时入口使用。

#### Scenario: 隔离 tarball 消费
- **WHEN** 空 Node 项目安装实际 tarball 并执行最小创建、作答、校验和快照流程
- **THEN** 不需要相邻源码、Vue、window 或 document，且公共声明可解析

### Requirement: P0S2-R018 持续回归治理
每个确认属于 Core 的新失败场景 MUST 具有稳定测试编号、脱敏最小复现、来源版本和修复版本，并永久进入后续门禁。

#### Scenario: 发布后发现 Core 缺陷
- **WHEN** 宿主或真实数据回放发现一个已确认的 Core 缺陷
- **THEN** 修复前建立可复现失败的新增测试并更新追踪关系

### Requirement: P0S2-R019 长期题型枚举与过滤
Core MUST 导出已冻结的 17 种长期 QuestionType 数字编号；Step 2 只创建 SingleChoice 运行时，已知未实现类型不得创建 Stub，未知类型递归过滤且保留页面。

#### Scenario: 混合题型输入
- **WHEN** PaperInput 同时包含单选、已知未实现和枚举外未知题型
- **THEN** 只有单选题创建可作答运行时，未知题型产生诊断，过滤后的空页仍保留

### Requirement: P0S2-R020 固有规则与创建选项
规则 MUST 作为 Paper 固有能力且不得提供启用开关；CreatePaperOptions 首版只允许隐藏答案策略和可选初始时间。

#### Scenario: 创建带规则试卷
- **WHEN** 输入中包含合法规则且调用方未提供额外配置
- **THEN** 规则被纳入管理并仅在条件满足时激活，默认隐藏答案策略为 clear

