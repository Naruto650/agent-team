# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队 ist eine Multi-Agenten-Plattform für die Governance von Softwareprojekten für den **11. Huawei ICT Competition, Innovation Track, Thema 2: Agent-Design und -Anwendungen auf Huawei Cloud AgentArts**.

Die Plattform ersetzt AgentArts nicht. Sie organisiert AgentArts-Agenten zu einem echten Software-Lieferteam und ergänzt die Projektsteuerung:

- dreistufige Organisation: Commander → Abteilung → Team;
- bedarfsgerechte Zuweisung von Abteilungen und Teams;
- explizite Aufgabenpakete und Schreibbereiche;
- gemeinsame Design-, API- und Abhängigkeitsverträge;
- drei Prüfungen und zwei Integrationen;
- Arbeitsnachweise, Entscheidungen, Risiken und Evidenz;
- Verknüpfung mit AgentArts Runtime und Traces;
- optionales Mission-Control-Dashboard.

## Verantwortungsgrenze

| Ebene | Verantwortung |
|---|---|
| AgentArts | Agent-Erstellung, Orchestrierung, Laufzeit, Modelle, Tools, Wissen, MCP/Skills und AgentOps |
| 护廷十三队 | Projektzustandsmaschine, Aufgabenpakete, Zuweisung, Konsistenzverträge, Prüfung, Nacharbeit, Integration, Evidenz und Visualisierung |

## Aktueller Stand

Das Repository enthält eine funktionierende Governance-Basis und Mission Control. Ein früherer Produktionslauf erreichte einen design-level `__GATE_PASS__` mit Trace `a490826363f061bcfff862ddad14dcf`. Danach wurde das Gate als `v20261202-acceptance-gate-v2` mit echtem `artifact_acceptance`-Input erneut deployed und ausgeführt: execution `aeca7c20-0760-4c3b-acc2-c339223c9674`, trace `be16c486622053c271a656b41c1fde56`, mit `runtime_validation=passed`, `artifact_validation=passed`, echtem Artifact-Hash und `execution_status=executed`. P0-1 (lokal + Produktion), P0-2 (Trace-Panel), P0-3 (Metriken + Single-Agent-Baseline) und P0-4 (Agent-Design) sind dokumentiert. Der Codex-Runner bleibt als **historischer/lokaler Adapter** erhalten; ZCode wurde am 2026-12-02 entfernt.

Ein Online-Deployment auf AgentArts darf erst behauptet werden, wenn Endpoint, Runtime und Trace-Evidenz real vorliegen.

## Schnellstart

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

Lokaler Workflow:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

AgentArts-Konfiguration:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

Der API-Key wird nur aus der durch `apiKeyEnv` benannten Umgebungsvariable gelesen und nie in `agentarts.json` gespeichert.

## Zentrale Dokumente

- [Wettbewerbsregeln und Ausführungsrichtlinie](../competition/COMPETITION_RULES.md)
- [Verbleibende Arbeit und P0-Prioritäten](../competition/remaining-work.md)
- [Agent-Design](../competition/agent-design.md)
- [Wettbewerbsmetriken](../competition/metrics.md)
- [P0-1 Artefakt-Abnahme](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [Single-Agent-Baseline](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [Produktplan](../策划案.md)
- [AgentArts-Architektur](../competition/agentarts-architecture.md)
- [Roadmap](../competition/roadmap.md)
- [Einreichungscheckliste](../competition/submission-checklist.md)
- [Demo und Bewertung](../competition/demo-and-evaluation.md)
- [AgentArts-Protokoll](../protocol/agentarts.md)
- [Entwicklungsprotokoll](../competition/development-record.md)

## Grundsätze

- AgentArts trägt die Agenten, 护廷十三队 trägt das Projekt.
- Workflows werden ausdrücklich gestartet.
- Ein Anforderungsinterview und eine Planfreigabe.
- Jede Aufgabe benötigt Schreibbereich, Abnahmekriterien und Evidenz.
- Drei Prüfungen und zwei Integrationen sind verpflichtend.
- Das Dashboard ist optional und in dieser Version schreibgeschützt.
- Keine API-Keys, verborgenen Schlussfolgerungen oder sensiblen Daten in Logs oder UI.
- Keine ungeprüften Behauptungen in Wettbewerbsmaterialien.
