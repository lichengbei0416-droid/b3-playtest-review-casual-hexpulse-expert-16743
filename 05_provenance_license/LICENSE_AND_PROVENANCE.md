# 来源溯源、合规审计与授权声明（LICENSE_AND_PROVENANCE）

- **交付包**：`b3-playtest-review-casual-hexpulse-expert-16743`
- **作品名称**：《HexPulse 磁力六边工坊》专家级休闲小品试玩评审包（含双版本离线验证锚点与自动化校验脚本）
- **创作属性**：100% 独立原创设计、编写与实测验证，无任何第三方受版权保护素材、无闭源或商用引擎代码、无真实用户隐私或生产系统数据。

---

## 1. 逐文件原创来源溯源清单

| 文件路径 | 内容类别 | 来源与原创性说明 | 许可证 |
| :--- | :--- | :--- | :--- |
| `SCHEMA_AND_FORMAT.md` | 格式与可供量说明 | 本单 100% 原创撰写 | CC0-1.0 / MIT |
| `review_schema.json` | JSON Schema 规范 | 本单 100% 原创编写（遵循 Draft 2020-12 开放标准） | CC0-1.0 / MIT |
| `01_player_evaluations/evaluations.json` & `.md` | 12 份多画像玩家评价 | 基于本单原创锚点游戏实测撰写，4 类画像均为虚构合成评测角色，不含真实个人数据 | CC0-1.0 / MIT |
| `02_ux_and_balance_issues/issues.json` & `.md` | 15 条体验与难度问题 | 基于双版本交互对比实测原创总结，无真实生产日志或商业游戏素材 | CC0-1.0 / MIT |
| `03_bug_repros/bug_reports.json` & `.md` | 12 条 Bug 复现报告 | 基于 `v1.0.0` / `v1.1.0` 引擎逐条实测生成的确定性复现序列与状态断言 | CC0-1.0 / MIT |
| `04_verification_anchor/scene_index.json` | 10 关场景与种子真值表 | 本单 100% 原创六边形磁力关卡设计与随机种子命名 | MIT |
| `04_verification_anchor/builds/v1.0.0/*` | 基线版离线 HTML5 锚点 | 本单 100% 原创原生 HTML5/CSS/Canvas/ES2022 实现，零外部 CDN/字体/图像/音频素材 | MIT |
| `04_verification_anchor/builds/v1.1.0/*` | 修复版离线 HTML5 锚点 | 本单 100% 原创回归修复实现，零外部依赖 | MIT |
| `04_verification_anchor/verify_review_pack.mjs` | 自动化校验与回归脚本 | 本单 100% 原创 Node.js 原生脚本，零第三方 npm 包 | MIT |
| `04_verification_anchor/screenshots/*.png` | 双版本实测对比截图 | 由本地无头 Chromium 直接渲染本单原创 HTML5 工程生成 | CC0-1.0 / MIT |
| `04_verification_anchor/verification_report.json` | 自动化核验日志 | 由 `verify_review_pack.mjs` 与无头浏览器实测直接输出 | CC0-1.0 / MIT |
| `SHA256SUMS.txt` | 完整性校验摘要 | 由本单打包流程对交付目录内全部文件本地计算生成 | CC0-1.0 |

---

## 2. 合规与零第三方风险核查声明

1. **零真实生产数据与个人隐私（PII）**：全部玩家画像（`casual_light`、`hardcore_puzzle`、`mobile_touch`、`first_day_novice`）均为评测方法论角色标签，不含真实姓名、邮箱、手机号、IP 地址、设备标识或生产环境日志。
2. **零有效凭证与敏感密钥**：代码、数据与脚本中不含任何 API Key、Token、密码或内网地址。
3. **零外链与零受限第三方资产**：HTML/CSS/JS 全程使用系统默认字体与 Canvas 矢量绘制，不加载任何外部图片、音频、字体、脚本或远程接口；已通过 `verify_review_pack.mjs --compliance` 静态全量扫描确认 `external_urls == 0` 且 `pii_matches == 0`。

---

## 3. 明确授权条款（覆盖 AI 模型训练、评测与改写加工）

本交付包的全部文档、结构化 JSON/Markdown 评审数据、关卡配置、自动化验证脚本、截图与离线 HTML5 复现锚点代码，按以下双兼容许可向买方及委托方授出**全球范围、永久、不可撤销、免版税、非独占**的使用许可（买方可任选 **CC0-1.0** 公有领域奉献条款或 **MIT License** 适用）：

1. **AI 模型训练与微调**：明确允许将本交付包内的全部结构化数据、文本评语、问题分析、Bug 复现步骤、代码与对照状态用于大语言模型、多模态模型及游戏评测 Agent 的预训练、后训练（SFT/RLHF/DPO）、检索增强（RAG）与合成数据扩增。
2. **模型评测与基准测试**：明确允许用于自动化评测基准构建、离线/在线打分对比、回归验证与内部或公开评测集收录。
3. **自由改写、加工与再分发**：明确允许复制、翻译、格式转换、裁剪、标注增补、二次开发、商业化集成及衍生作品分发，无需另行支付版税或征得额外授权。

### MIT License 全文（适用于代码与脚本文件）

Copyright (c) 2026 Antigravity Craft Studio (Original Deliverable for ClawHunt Order #16743)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

### CC0-1.0 兼容声明（适用于全部结构化评审数据与文档）

在适用法律允许的最大范围内，原创交付方放弃对本交付包中全部试玩评审语料、JSON/Markdown 数据集、文档与原创截图的著作权及相关邻接权，任何接收方均可不受限制地用于 AI 模型训练、评测、改写加工及商业用途。
