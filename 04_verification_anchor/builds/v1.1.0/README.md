# HexPulse 磁力六边工坊 — v1.1.0 Regression-Fixed Build

本目录为《HexPulse 磁力六边工坊》的 `v1.1.0` 回归修复版本，完整修复了 `03_bug_repros/bug_reports.json` 中记录的 12 条边界缺陷（`BUG-01`–`BUG-12`），并同步落地了色盲高对比符号标识（`▲N` / `▼S` / `Fe`）与压板目标磁铁指向标注（`SW1⇄M2`）。

## 启动方式（零外部依赖）
```bash
python3 -m http.server 8080
```
随后打开 `04_verification_anchor/builds/v1.1.0/index.html` 即可交互核验。
