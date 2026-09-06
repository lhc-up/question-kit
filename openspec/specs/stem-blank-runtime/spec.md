# stem-blank-runtime Specification

## Purpose
定义平台无关的富文本作答语义解析、六类填空约束和跨空关系规则，使出题、运行时及独立工具共享同一可靠且有界的领域逻辑。
## Requirements
### Requirement: P0S2-R028 HTML 语义提取
Core MUST 从 RichTextLike HTML 字符串提取约定的 StemModel/BlankDefinition；无填空返回空模型，损坏节点产生诊断且不得修改输入。

#### Scenario: 普通与带填空富文本
- **WHEN** 分别解析无语义节点和含多个历史填空节点的 HTML
- **THEN** 前者得到空 blanks，后者按文档顺序得到结构化 blanks，原始富文本保持不变

### Requirement: P0S2-R029 三层职责分离
Compatibility Adapter MUST NOT 解析 HTML；QuestionDefinition SHALL 决定本题型的语义富文本位置并组合解析结果，Paper 和 Question 运行时不得形成第二套解析。

#### Scenario: 单选其他选项归一化
- **WHEN** SingleChoiceDefinition 处理启用且带填空的 otherOptionData
- **THEN** 它调用公共语义解析器，Paper 不识别富文本字段，运行时只消费已生成 StemModel

### Requirement: P0S2-R030 独立跨平台工具
Stem/Blank 解析、编译和求值工具 MUST 不依赖 Paper 运行时或平台 DOM，并在 Node、浏览器和小程序兼容环境产生一致结果。

#### Scenario: 独立工具与运行时对拍
- **WHEN** 相同输入分别由包级工具和 createPaper 内部处理
- **THEN** StemModel、规则及 diagnostics 语义一致

### Requirement: P0S2-R036 六类填空规范模型
历史填空类型和约束 MUST 单向清洗为 text、number、integer、decimal、select、match 判别联合；`allowEmpty` MUST 是唯一规范空值字段，呈现/编辑字段不得进入逻辑模型。

#### Scenario: 新旧空值字段并存
- **WHEN** 原始属性同时含 allowEmpty 和 isNull
- **THEN** allowEmpty 优先，规范输出不含 isNull、width、style 或 selectValueStr

### Requirement: P0S2-R037 稳定跨空编译结果
历史 isStrided/strideList SHALL 编译为稳定 blankId 引用和 Core 自有受限表达式；编译 MUST 使用显式 question/path context 并同时返回合法规则子集和全部稳定 issues。

#### Scenario: 合法与非法关系混合
- **WHEN** 输入关系中部分合法、部分引用不存在空或语法非法
- **THEN** 结果包含合法 rules 与所有 issues，RuleId 由 context 和项索引确定且运行时不依赖 DOM 序号

### Requirement: P0S2-R038 出题硬门禁
管理端、批量出题和其他写入入口 MUST 在保存前使用 Core 公共编译器；任一编译 issue MUST 阻止保存。

#### Scenario: 出题表达式超出白名单
- **WHEN** 命题人提交函数调用、多个比较符或非法空引用
- **THEN** 保存被阻止并展示可定位 issue，数据不得进入持久化

### Requirement: P0S2-R039 运行时脏规则降级
createPaper MUST 使用同一编译器二次校验历史数据；单条非法关系 SHALL 被诊断并忽略，不得阻断 Paper 创建、其他合法规则或用户作答。

#### Scenario: 历史卷含一条非法跨空规则
- **WHEN** 作答端加载该历史卷
- **THEN** Paper 正常创建，非法关系不执行，诊断可定位且无 throw、日志或挂起

### Requirement: P0S2-R040 原子规则先于跨空关系
运行时 MUST 先完成原子填空校验，再按冻结参与语义执行跨空关系，并确定处理缺值、动态除零、NaN、Infinity 和非布尔结果。

#### Scenario: 参与作答但关系不可求值
- **WHEN** 原子空合法且题目已参与作答，但某关系缺少可求值数值或发生动态除零
- **THEN** 对应关系确定失败而不抛出异常或无限执行

### Requirement: P0S2-R041 关系问题与合法投影
跨空校验 MUST 返回全部失败关系及其全部 blank paths；legal answer MUST 排除所有失败关系涉及的空并保留无关合法空。

#### Scenario: 两条关系分别失败
- **WHEN** 两条失败关系引用部分重叠的空且另有无关合法空
- **THEN** validate 保留两条稳定 issue，legal answer 排除失败引用并保留无关空

### Requirement: P0S2-R042 有界无动态执行
表达式解析和求值 MUST 有固定资源边界、只接受冻结白名单、不得动态执行字符串，并 SHALL 通过真实样本、消费者、属性、模糊和变异测试验证。

#### Scenario: 恶意或极端表达式
- **WHEN** 输入包含超长、超深、函数、属性、对象、赋值或其他非白名单结构
- **THEN** 编译在确定边界内返回 issue，任何代码或属性访问都不执行

### Requirement: P0S2-R043 私有 HTML fragment 解析
HTML fragment 解析器 MUST 稳定处理历史片段、属性大小写和实体，并且第三方 AST、类型及配置不得泄漏到公共契约或受宿主影响。

#### Scenario: 历史实体和包装节点
- **WHEN** HTML 使用大小写混合 inputId、`&quot;` data 和嵌套包装
- **THEN** Core 按文档顺序得到同一规范模型，宿主同名解析依赖不影响结果

### Requirement: P0S2-R044 HTML 解析资源与安全边界
HTML 和 data 解析 MUST 有固定长度、节点数和深度边界；非语义或可执行内容不得执行或污染 BlankDefinition，局部失败不得阻断其他题目。

#### Scenario: 包含脚本和原型键的畸形片段
- **WHEN** 富文本含 script、事件属性、URL、原型键和超限 data
- **THEN** 内容不执行、不进入逻辑模型，当前片段诊断后其他题目继续创建

### Requirement: P0S2-R045 富文本消费者一致性
富文本语义解析 MUST 在 Node、浏览器和小程序兼容消费者中对真实全格式和畸形样本产生一致 StemModel 与 diagnostics。

#### Scenario: 三类消费者回放同一 fixture
- **WHEN** 三类隔离消费者解析相同 fixture
- **THEN** 结构化结果、顺序和诊断相同且处理时间有界

### Requirement: P0S2-R046 ES2015 私有依赖产物
私有内联解析依赖和 Core MUST 一起转换为 ES2015 ESM，最终产物不得注入全局 polyfill，并 MUST 保持有效 sourcemap 和可审计依赖图。

#### Scenario: 检查实际 tarball
- **WHEN** 构建并检查发布 tarball
- **THEN** JavaScript 语法不高于 ES2015，解析依赖不作为外部运行时依赖，sourcemap 和许可证信息完整

