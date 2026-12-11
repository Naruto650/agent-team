# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队は、**第11回 Huawei ICT Competition イノベーション部門・課題2「Huawei Cloud AgentArts を基盤とした Agent 設計・応用」** に向けたマルチエージェント型ソフトウェアプロジェクトガバナンス基盤です。

AgentArts を置き換えるものではありません。AgentArts 上のエージェントを実際のソフトウェア納品チームとして編成し、プロジェクト管理層を追加します。

- 総指揮 → 部門 → チームの3階層
- プロジェクトに応じた部門・チームの適応型派遣
- 明示的なタスクパケットと書き込み範囲
- 共通の設計・API・依存関係契約
- 3回のレビューと2回の統合
- 作業記録、意思決定、リスク、証拠
- AgentArts runtime と trace の紐付け
- 任意で利用できる Mission Control ダッシュボード

## 責務境界

| レイヤー | 責務 |
|---|---|
| AgentArts | Agent の構築、編成、実行、モデル、ツール、知識、MCP/Skills、AgentOps |
| 护廷十三队 | プロジェクト状態管理、タスクパケット、派遣、一貫性契約、レビュー、手戻り、統合、証拠、可視化 |

## 現在の状態

リポジトリには実行可能なプロジェクトガバナンス基盤と Mission Control があります。以前の本番実行は設計レベルの `__GATE_PASS__` を返し、trace は `a490826363f061bcfff862ddad14dcf` でした。その後、ゲートを `v20261202-acceptance-gate-v2` として再デプロイし、実際の `artifact_acceptance` 入力を用いて再実行しました。execution は `aeca7c20-0760-4c3b-acc2-c339223c9674`、trace は `be16c486622053c271a656b41c1fde56`、`runtime_validation=passed`、`artifact_validation=passed`、実際の artifact hash、`execution_status=executed` です。P0-1（ローカル + 本番）、P0-2（trace パネル）、P0-3（指標 + 単一 Agent ベースライン）、P0-4（Agent 設計）は文書化済みです。Codex runner は**過去／ローカル開発用アダプター**として保持し、ZCode は 2026-12-02 に削除しました。

実際の AgentArts endpoint、runtime、trace の証拠が得られるまで、オンライン展開済みとは表現しません。

## クイックスタート

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

ローカルワークフロー：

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

API Key は `apiKeyEnv` で指定した環境変数から読み取り、`agentarts.json` には保存しません。

## 主要ドキュメント

- [Competition rules and execution policy](../competition/COMPETITION_RULES.md)
- [残作業と P0 優先度](../competition/remaining-work.md)
- [Agent 設計](../competition/agent-design.md)
- [大会指標](../competition/metrics.md)
- [P0-1 成果物受け入れ](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [単一 Agent ベースライン](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [Product plan](../策划案.md)
- [AgentArts architecture](../competition/agentarts-architecture.md)
- [Execution roadmap](../competition/roadmap.md)
- [Submission checklist](../competition/submission-checklist.md)
- [Demo and evaluation](../competition/demo-and-evaluation.md)
- [AgentArts protocol](../protocol/agentarts.md)
- [Development record](../competition/development-record.md)

## 基本原則

- AgentArts がエージェントを担い、护廷十三队がプロジェクトを担う。
- ワークフローは明示的に起動する。
- 要件ヒアリングは一度で完了し、計画承認も一度だけ行う。
- すべてのタスクに書き込み範囲、受入条件、証拠を必須とする。
- 3回のレビューと2回の統合は省略できない。
- ダッシュボードは任意で、現バージョンは読み取り専用。
- API Key、隠れた推論、機密データをログや UI に出さない。
- 未検証の主張をコンペ資料に書かない。
