# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队是面向 **第十一屆華為 ICT 大賽創新賽 · 賽題 2：基於華為雲 AgentArts 智慧體開發平台的 Agent 設計與應用** 的多智慧體軟體專案治理平台。

它不取代 AgentArts，而是把 AgentArts 上的智慧體組織成真正的軟體交付團隊，並補足專案層能力：

- 總指揮 → 部門 → 隊三級組織；
- 依專案需求自適應派遣部門與隊；
- 明確的任務包與寫入範圍；
- 統一的設計、API 與依賴契約；
- 三次審查、兩次整合；
- 施工紀錄、決策、風險與證據；
- AgentArts runtime 與 trace 關聯；
- 可選的 Mission Control 視覺化監控台。

## 職責邊界

| 層級 | 職責 |
|---|---|
| AgentArts | Agent 建置、編排、執行、模型、工具、知識、MCP/Skills、AgentOps |
| 护廷十三队 | 專案狀態機、任務包、派遣、一致性契約、審查、返工、整合、證據鏈、視覺化 |

## 目前狀態

倉庫已具備可執行的專案治理基線與 Mission Control 監控台。較早的生產呼叫返回設計級 `__GATE_PASS__`，trace 為 `a490826363f061bcfff862ddad14dcf`。之後門禁以 `v20261202-acceptance-gate-v2` 重新部署，並用真實 `artifact_acceptance` 輸入重跑：execution `aeca7c20-0760-4c3b-acc2-c339223c9674`、trace `be16c486622053c271a656b41c1fde56`，runtime_validation=passed、artifact_validation=passed、真實 artifact hash、execution_status=executed。P0-1（本機 + 生產）、P0-2（trace 面板）、P0-3（指標 + 單 Agent 基線）、P0-4（Agent 設計方案）均已文件化。Codex runner 作為**歷史／本機開發適配器**保留；ZCode 已於 2026-12-02 移除。

在取得真實 AgentArts endpoint、runtime 與 trace 證據前，不宣稱已完成 AgentArts 線上部署。

## 快速開始

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

本機工作流：

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

AgentArts 設定：

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

API Key 只從 `apiKeyEnv` 指定的環境變數讀取，不寫入 `agentarts.json`。

## 核心文件

- [比賽規則總綱](../competition/COMPETITION_RULES.md)
- [剩餘工作與 P0 優先級](../competition/remaining-work.md)
- [Agent 設計方案](../competition/agent-design.md)
- [比賽量化指標](../competition/metrics.md)
- [P0-1 真實產物驗收](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [單 Agent 基線](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [主企劃案](../策划案.md)
- [AgentArts 技術架構](../competition/agentarts-architecture.md)
- [執行路線](../competition/roadmap.md)
- [參賽材料清單](../competition/submission-checklist.md)
- [Demo 與效果評估](../competition/demo-and-evaluation.md)
- [AgentArts 介面協議](../protocol/agentarts.md)
- [開發與提交紀錄](../competition/development-record.md)

## 核心原則

- AgentArts 承載智慧體，护廷十三队承載專案。
- 必須明確啟動工作流。
- 需求訪談一次問清，方案只確認一次。
- 每個任務必須有寫入範圍、驗收標準與證據。
- 三次審查、兩次整合不可跳過。
- 監控台可選，目前版本為唯讀。
- 不在日誌或 UI 中暴露 API Key、隱藏推理與敏感資料。
- 不在比賽材料中寫未經驗證的結論。
