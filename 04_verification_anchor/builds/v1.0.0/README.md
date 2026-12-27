# HexPulse 磁力六边工坊 — v1.0.0 Baseline Build

本目录为《HexPulse 磁力六边工坊》的 `v1.0.0` 基线对照版本，用于为 B3 试玩评审包中的 12 条边界 Bug（`BUG-01`–`BUG-12`）及体验/难度问题提供可运行的离线验证锚点。

## 启动方式（零外部依赖）
在包根目录或 `04_verification_anchor/` 目录启动任意静态 HTTP 服务即可运行：
```bash
python3 -m http.server 8080
```
随后打开 `04_verification_anchor/builds/v1.0.0/index.html` 即可交互试玩。
