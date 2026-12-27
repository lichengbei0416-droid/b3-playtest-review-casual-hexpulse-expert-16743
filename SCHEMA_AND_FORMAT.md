# B3 试玩评审·休闲小品·专家级交付包结构与格式说明

- **交付包标识**：`b3-playtest-review-casual-hexpulse-expert-16743`
- **对应评测对象**：原创休闲六边形磁力解谜小品《HexPulse 磁力六边工坊》（`v1.0.0` 基线版 vs `v1.1.0` 回归修复版，共 10 个确定性关卡 `scene_01`–`scene_10`）
- **交付类别**：游戏类评测素材——休闲小品·试玩评审（专家级），严格一单交一件。

---

## 1. 目录结构总览

```text
b3-playtest-review-casual-hexpulse-expert-16743/
├── SCHEMA_AND_FORMAT.md                  # 本文件：结构说明、字段字典、验证命令与可供量声明
├── review_schema.json                    # JSON Schema (Draft 2020-12) 统一结构校验规范
├── SHA256SUMS.txt                        # 全包逐文件 SHA-256 完整性校验清单
├── 01_player_evaluations/
│   ├── evaluations.json                  # 12 份多画像结构化玩家评价（JSON）
│   └── evaluations.md                    # 12 份多画像结构化玩家评价（可读报告）
├── 02_ux_and_balance_issues/
│   ├── issues.json                       # 15 条专家级体验与难度曲线问题（JSON）
│   └── issues.md                         # 15 条专家级体验与难度曲线问题（可读报告）
├── 03_bug_repros/
│   ├── bug_reports.json                  # 12 条带种子与操作序列的边界 Bug 复现报告（JSON）
│   └── bug_reports.md                    # 12 条边界 Bug 复现报告（可读报告）
├── 04_verification_anchor/
│   ├── scene_index.json                  # 10 个关卡场景索引（ID、种子、标准步、实体验证真值）
│   ├── verify_review_pack.mjs            # 零依赖 Node.js 自动化校验与双版本 Bug 复现回归脚本
│   ├── verification_report.json          # 自动化校验与 Chromium 真实浏览器核验输出报告
│   ├── screenshots/                      # Chromium 无头浏览器实拍对比图（v1.0.0 vs v1.1.0）
│   └── builds/
│       ├── v1.0.0/                       # 离线零依赖 HTML5/Canvas 基线版（含 12 个确定性缺陷）
│       └── v1.1.0/                       # 离线零依赖 HTML5/Canvas 修复对照版（12 个缺陷全部修复）
└── 05_provenance_license/
    └── LICENSE_AND_PROVENANCE.md         # 逐文件原创溯源表、零外链/零隐私审计与 AI 训练改写授权
```

---

## 2. 数据规模与字段规范（共 39 条结构化记录）

所有 39 条记录均遵循 `review_schema.json` 公共锚定字段，确保每条评审结论、问题条目与 Bug 报告均可精确回溯到**构建版本 + 关卡场景 + 关卡种子 + 毫秒时间戳**：

| 公共必选字段 | 类型 | 约束 / 说明 |
| :--- | :--- | :--- |
| `record_id` | string | 唯一主键：`EVAL-01..12`、`ISS-01..15`、`BUG-01..12` |
| `record_type` | enum | `player_evaluation` / `ux_balance_issue` / `bug_repro` |
| `build_version` | enum | `v1.0.0` 或 `v1.1.0` |
| `scene_id` | string | `scene_01`–`scene_10`，100% 映射 `04_verification_anchor/scene_index.json` |
| `level_seed` | string | `HX-01-4102`–`HX-10-4999`，与 `scene_index.json` 一一对齐 |
| `timestamp_ms` | integer | 试玩会话内事件发生毫秒时间戳（`>= 0`） |
| `persona` | enum | 4 类玩家画像：`casual_light`（轻度休闲）、`hardcore_puzzle`（硬核解谜）、`mobile_touch`（移动端触控）、`first_day_novice`（首日新手） |
| `severity` | enum | 严重度分级：`P0`（阻断/死锁/数据损坏）、`P1`（核心交互或规则缺陷）、`P2`（计分/状态边界体验问题）、`P3`（打磨与曲线优化建议） |
| `fix_verified_in` | string | 修复回归验证版本（`v1.1.0`） |

### 分数据集扩展字段
1. **`01_player_evaluations/evaluations.json`（12 条）**：
   - `scores`：6 维度 1–5 整数评分（`onboarding_clarity`、`core_loop_satisfaction`、`controls_responsiveness`、`difficulty_pacing`、`visual_audio_feedback`、`replayability_value`）+ `overall_score`。
   - `anchored_remarks[]`：每条观察评语均独立绑定 `{build_version, scene_id, timestamp_ms, observation}`。
   - 覆盖 4 类画像各 3 份评价，包含 10 份 `v1.0.0` 基线深度评审与 2 份 `v1.1.0` 回归复评对照。
2. **`02_ux_and_balance_issues/issues.json`（15 条）**：
   - 含 `step_index`、`category`（`onboarding`/`feedback_clarity`/`economy_scoring`/`mobile_ergonomics`/`ux_affordance`/`accessibility`/`difficulty_spike`）、`root_cause`、`player_impact` 与带量化验收指标的 `quantitative_redesign`。
3. **`03_bug_repros/bug_reports.json`（12 条）**：
   - 含 `repro_steps[]`（人类可读复现步骤）、`input_sequence[]`（机器可直接回放的确定性动作数组）、`expected_state`（预期正确状态断言）、`actual_state`（`v1.0.0` 实际缺陷状态断言）与 `root_cause_code_ref`。

---

## 3. 一键可复现验证命令

运行环境仅需 `Node.js >= 20`（零 `npm install`、零外部网络依赖）；静态页面试玩仅需 `Python 3`（或任意静态文件服务器）。

```bash
# 1) 校验 39/39 条记录 Schema 合法性、scene_index 交叉引用与文件完整性
node 04_verification_anchor/verify_review_pack.mjs --schema

# 2) 在 v1.0.0 与 v1.1.0 真实引擎上回放 12/12 Bug 操作序列，断言 v1.0.0 稳定复现且 v1.1.0 全部修复
node 04_verification_anchor/verify_review_pack.mjs --repro

# 3) 执行零外链、零 PII、零敏感凭证静态合规扫描
node 04_verification_anchor/verify_review_pack.mjs --compliance

# 4) 一键执行全套校验并刷新 verification_report.json
node 04_verification_anchor/verify_review_pack.mjs --all

# 5) 本地启动双版本可运行 HTML5 复现锚点工程（任选空闲端口）
python3 -m http.server 8080
# 浏览器访问：04_verification_anchor/builds/v1.0.0/index.html 与 v1.1.0/index.html
```

---

## 4. 同类可持续可供量说明（AC-3）

- **本单交付量**：1 套完整专家级「休闲小品·试玩评审」交付包，包含 **39 条结构化记录**（12 份多画像玩家评价 + 15 条体验与难度平衡问题 + 12 条确定性 Bug 复现报告）及配套双版本离线可运行验证锚点与自动化回归脚本。
- **可持续月度可供量**：基于同一标准化管线（原创轻量化双版本复现锚点 + 4 画像评审矩阵 + JSON Schema 校验 + 自动化 Bug 回归 + 无头浏览器截帧），可稳定持续供应 **20 套/月** 专家级休闲小品试玩评审包。
- **可覆盖休闲子类与去重保证**：涵盖益智滑块、磁力/逻辑解谜、物理弹射、合成消除、节奏点击、极简街机 6 大休闲品类；每套采用独立原创规则、独立关卡种子与独立缺陷模型库，保证题材、文本与操作序列零重复。
