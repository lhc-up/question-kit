# P0S1-TASK039 最终测试台账

- 日期：2026-08-15
- 结果：105 条；pass 100；blocked 5；pending 0；fail 0
- 环境 `W24`：Windows；Node 24.19.0；npm 11.17.0；消费者分别为 Vue 2.6.14/webpack 4.47.0、Vue 2.7.16/webpack 4.47.0、Vue 3.5.41/webpack 5.109.2
- 提交别名：`C=c54f1d6`（wj-core）、`E=8674445`（editor）、`U=26b234d`（wj-ui）、`P=c9cc1a3`（planning，汇总前基线）

## 命令别名

| Alias | Command |
|---|---|
| `V3` | 三仓分别 `npm ci --ignore-scripts --no-audit --no-fund`、`npm run verify` |
| `PKG` | 三仓 `npm run package:smoke` |
| `FX` | UI `npm run fixtures:consumers` |
| `FI` | UI `npm run check:failure-injection` |
| `PROC` | UI `npm run check:process` |
| `REL` | 三仓 `npm run check:release`、`npm run check:publish`、适用的 completion/recovery gate |
| `XPKG` | UI `npm run check:cross-package` |
| `REG` | UI `npm run check:regressions` |
| `API` | 三仓 `npm run check:api`、`npm run check:api:compatibility` |
| `OS` | `openspec validate establish-three-package-foundation --strict` 及规划脚本/文档核对 |

所有行的 Environment 均为 `W24`。`FI` 回归项的发现渠道、最小复现、首次失败/修复版本和固定提交位于 UI `regressions/catalog.json`；非回归项该字段不适用。

## 逐测试结果

| Test ID | Status | Requirement / Repository / Commit | Command | Evidence | Blocker |
|---|---|---|---|---|---|
| P0S1-T001 | pass | R001 / cross-repo / C,E,U,P | OS | TASK003 | - |
| P0S1-T002 | pass | R001 / planning / P | OS | TASK003 | - |
| P0S1-T003 | pass | R002 / C,E,U | V3 | TASK004-006 | - |
| P0S1-T004 | pass | R002 / C,E,U | V3 | TASK004-006 | - |
| P0S1-T005 | pass | R002 / C,E,U | V3 | TASK004-006,TASK025 | - |
| P0S1-T006 | pass | R002 / C,E,U | V3 | TASK004-006,TASK025 | - |
| P0S1-T007 | pass | R002,R015 / C,E,U | V3 | TASK004-007,TASK020 | - |
| P0S1-T008 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T009 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T010 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T011 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T012 | pass | R003,R007 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T013 | pass | R003,R005 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T014 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T015 | pass | R003 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T016 | pass | R004 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T017 | pass | R004 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T018 | pass | R004 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T019 | pass | R004 / U | V3,PKG | TASK008-016 | - |
| P0S1-T020 | pass | R004,R005 / U | V3,PKG | TASK008-016 | - |
| P0S1-T021 | pass | R004 / U | V3,PKG | TASK008-016 | - |
| P0S1-T022 | pass | R005 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T023 | pass | R005 / U | V3 | TASK008-016 | - |
| P0S1-T024 | pass | R005 / U | V3 | TASK008-016 | - |
| P0S1-T025 | pass | R005 / U | V3,PKG | TASK008-016 | - |
| P0S1-T026 | pass | R005 / C,E,U | V3 | TASK008-016 | - |
| P0S1-T027 | pass | R006 / U | V3,FX | TASK008-016,TASK021-024 | - |
| P0S1-T028 | pass | R006 / U | V3,FX | TASK008-016,TASK021-024 | - |
| P0S1-T029 | pass | R006 / U | V3,FX | TASK008-016,TASK021-024 | - |
| P0S1-T030 | pass | R006 / U | V3,FX | TASK008-016,TASK021-024 | - |
| P0S1-T031 | pass | R006 / U | V3,FX | TASK008-016,TASK021-024 | - |
| P0S1-T032 | pass | R006 / U | V3,PKG,FX | TASK008-016,TASK021-024 | - |
| P0S1-T033 | pass | R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T034 | pass | R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T035 | pass | R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T036 | pass | R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T037 | pass | R005,R007 / U | PKG,FX | TASK008-016,TASK038 | - |
| P0S1-T038 | pass | R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T039 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T040 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T041 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T042 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T043 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T044 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T045 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T046 | pass | R009 / C,E,U | V3 | TASK025,TASK037 | - |
| P0S1-T047 | pass | R009,R013 / C | FI | TASK026,TASK038 | - |
| P0S1-T048 | pass | R009,R013 / C,E | FI | TASK026,TASK038 | - |
| P0S1-T049 | pass | R004,R007,R009 / C | FI | TASK026,TASK038 | - |
| P0S1-T050 | pass | R009 / U | FI | TASK026,TASK038 | - |
| P0S1-T051 | pass | R009 / C,E,U | V3 | TASK025,TASK030,TASK037 | - |
| P0S1-T052 | pass | R007,R009 / U | FI,XPKG | TASK017,TASK027,TASK034,TASK038 | - |
| P0S1-T053 | pass | R010 / C,E,U | REL | TASK032 | - |
| P0S1-T054 | pass | R010 / C,E,U | REL | TASK032 | - |
| P0S1-T055 | pass | R010,R016 / C,E,U | REL | TASK031,TASK032 | - |
| P0S1-T056 | pass | R010 / C,E,U | REL | TASK032-035 | - |
| P0S1-T057 | blocked | R010 / cross-repo / C,E,U | REL | TASK030,TASK033 | npm scope/包权限/2FA/受保护发布身份未接入；完成公共 npm 与 CI onboarding 后重跑发布预检 |
| P0S1-T058 | pass | R011 / cross-repo / U | XPKG | TASK034 | - |
| P0S1-T059 | pass | R011 / U | XPKG | TASK034 | - |
| P0S1-T060 | pass | R005,R011 / U | XPKG | TASK034 | - |
| P0S1-T061 | pass | R012 / U | REG | TASK002,TASK029 | - |
| P0S1-T062 | pass | R012,R016 / U | FI,REG | TASK027,TASK029,TASK038 | - |
| P0S1-T063 | pass | R012 / U | REG | TASK002,TASK029 | - |
| P0S1-T064 | pass | R013 / C,E,U | V3 | TASK018,TASK037 | - |
| P0S1-T065 | pass | R006,R013 / U | V3,FX | TASK018,TASK021-024 | - |
| P0S1-T066 | pass | R013 / C,E,U | V3 | TASK018 | - |
| P0S1-T067 | pass | R013 / C,E,U | V3 | TASK018 | - |
| P0S1-T068 | pass | R013,R014 / C,E,U | V3 | TASK018,TASK019 | - |
| P0S1-T069 | pass | R003,R013 / C,E,U | V3 | TASK008-016,TASK018 | - |
| P0S1-T070 | pass | R003,R013 / C,E,U | V3 | TASK008-016,TASK018 | - |
| P0S1-T071 | pass | R014 / C,E,U | V3 | TASK019 | - |
| P0S1-T072 | pass | R014 / C,E,U | V3 | TASK019 | - |
| P0S1-T073 | blocked | R014 / C,E,U | V3 | TASK019,TASK030 | 在线 npm audit 本轮可用且通过；公司许可证 allowlist/例外登记未提供，提供批准规则后重跑 `check:dependencies` |
| P0S1-T074 | pass | R014 / C,E,U | V3 | TASK019 | - |
| P0S1-T075 | pass | R015 / C,E,U | API | TASK020,TASK036 | - |
| P0S1-T076 | pass | R015 / C,E,U | API | TASK036 | - |
| P0S1-T077 | pass | R015 / C,E,U | V3,FX | TASK020,TASK038 | - |
| P0S1-T078 | pass | R015,R016 / C,E,U | V3,REL | TASK020,TASK033 | - |
| P0S1-T079 | pass | R015 / C,E,U | API | TASK020 | - |
| P0S1-T080 | pass | R016 / C,E,U | REL | TASK031 | - |
| P0S1-T081 | pass | R015,R016 / C,E,U | FI,API | TASK027,TASK031,TASK036,TASK038 | - |
| P0S1-T082 | pass | R016 / C,E,U | REL | TASK031,TASK033 | - |
| P0S1-T083 | pass | R016 / C,E,U | FI,REL | TASK027,TASK033,TASK038 | - |
| P0S1-T084 | blocked | R016 / C,E,U | REL | TASK033 | tracked/lock/staging/report 与临时认证清理已通过；真实 CI 日志/缓存 secret 扫描待受保护 job 接入后执行 |
| P0S1-T085 | pass | R016 / cross-repo / U | REL | TASK035 | - |
| P0S1-T086 | pass | R017 / U | PROC | TASK028,TASK038 | - |
| P0S1-T087 | pass | R017 / U | PROC,FX | TASK028,TASK038 | - |
| P0S1-T088 | pass | R017 / U | FI | TASK026-028,TASK038 | - |
| P0S1-T089 | pass | R017 / C,E,U | PROC,V3 | TASK007,TASK028,TASK037 | - |
| P0S1-T090 | pass | R002,R017 / C,E,U | V3 | TASK007,TASK037 | - |
| P0S1-T091 | pass | R017 / C,E,U | FI | TASK026,TASK027,TASK038 | - |
| P0S1-T092 | blocked | R017 / cross-repo / C,E,U | V3 | TASK030 | Linux CI、默认分支保护/禁止强推、必需状态检查和管理员绕过审计待首次远程接入后实测 |
| P0S1-T093 | pass | R012,R017 / U | REG | TASK029 | - |
| P0S1-T094 | pass | R002 / C,E,U | V3,FX | TASK007,TASK037 | - |
| P0S1-T095 | pass | R003,R004,R013 / C,E,U | V3 | TASK008-016,TASK018 | - |
| P0S1-T096 | pass | R003,R006,R013 / U | V3,PKG | TASK008-016,TASK018 | - |
| P0S1-T097 | pass | R003,R004,R007 / C,E,U | PKG | TASK008-016,TASK038 | - |
| P0S1-T098 | pass | R007 / C,E,U | V3 | TASK017,TASK037 | - |
| P0S1-T099 | pass | R008 / U | FX | TASK021-024,TASK038 | - |
| P0S1-T100 | blocked | R010,R016 / C,E,U | REL | TASK035 | 三包仍 private/UNLICENSED 且无公共 npm 产物；完成 onboarding/真实发布后精确重装并验真，再创建 tag/release |
| P0S1-T101 | pass | R012 / C,E,U | V3,API | TASK008-016,TASK037 | - |
| P0S1-T102 | pass | R012,R017 / E,U | FI | TASK027,TASK038 | - |
| P0S1-T103 | pass | R017 / planning / P | OS | TASK001,TASK039 | - |
| P0S1-T104 | pass | R012 / planning / P | OS | TASK001,TASK039 | - |
| P0S1-T105 | pass | R004,R016 / C,E,U | V3,REL | TASK011,TASK014-016,TASK033,TASK037 | - |

## 外部解除条件

| Test | Owner | Unblock condition |
|---|---|---|
| T057 | npm organization + release CI owner | 核验 `@liyun-fe` 组织成员和三个包 public publish 权限，绑定最小权限 OIDC/token 身份并实测审批/2FA |
| T073 | legal/security governance owner | 提供公司批准的许可证 allowlist、例外登记和处置规则，再运行三仓 `check:dependencies` |
| T084 | release CI owner | 在真实受保护 job 中扫描日志、缓存和临时 npm 认证清理结果，保存无 secret 证据 |
| T092 | repository administrator | 接入 Linux CI，启用 main 禁止直推/强推、必需检查和绕过审计，并运行同源 `ci:local` |
| T100 | legal/npm/release owners | 完成 onboarding 后真实发布；按精确版本和预期 integrity 运行三仓 `release:verify-published`，通过后才创建 tag/release |

没有无解释缺口；blocked 均由外部所有者和可执行解除条件约束，不计作本地 pass。
