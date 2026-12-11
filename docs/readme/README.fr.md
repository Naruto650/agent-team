# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队 est une plateforme de gouvernance de projets logiciels multi-agents conçue pour la **11e Huawei ICT Competition, parcours Innovation, Sujet 2 : conception et applications d’agents sur Huawei Cloud AgentArts**.

Elle ne remplace pas AgentArts. Elle organise les agents AgentArts en une véritable équipe de livraison logicielle et ajoute la couche de gestion de projet :

- organisation à trois niveaux : commandant → département → équipe ;
- affectation adaptative des départements et des équipes ;
- paquets de tâches et périmètres d’écriture explicites ;
- contrats communs de conception, d’API et de dépendances ;
- trois revues et deux intégrations ;
- journal de construction, décisions, risques et preuves ;
- liens vers le runtime et les traces AgentArts ;
- tableau de bord Mission Control facultatif.

## Frontière des responsabilités

| Couche | Responsabilité |
|---|---|
| AgentArts | Construction, orchestration et exécution des agents ; modèles, outils, connaissances, MCP/Skills et AgentOps |
| 护廷十三队 | Machine à états du projet, tâches, affectation, contrats, revues, reprise, intégration, preuves et visualisation |

## État actuel

Le dépôt contient une base de gouvernance fonctionnelle et Mission Control. Une exécution de production antérieure a atteint un `__GATE_PASS__` au niveau conception avec la trace `a490826363f061bcfff862ddad14dcf`. Ensuite, la porte a été redéployée sous `v20261202-acceptance-gate-v2` et réexécutée avec l’entrée réelle `artifact_acceptance` : execution `aeca7c20-0760-4c3b-acc2-c339223c9674`, trace `be16c486622053c271a656b41c1fde56`, avec `runtime_validation=passed`, `artifact_validation=passed`, un hash d’artefact réel et `execution_status=executed`. P0-1 (local + production), P0-2 (panneau de trace), P0-3 (métriques + baseline mono-agent) et P0-4 (conception de l’Agent) sont documentés. Le runner Codex est conservé comme **adaptateur historique/local** ; ZCode a été supprimé le 2026-12-02.

Aucun déploiement AgentArts en ligne ne doit être annoncé sans endpoint réel, runtime et preuve de trace.

## Démarrage rapide

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

Flux local :

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

Configuration AgentArts :

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

La clé API est lue uniquement depuis la variable d’environnement indiquée par `apiKeyEnv` ; elle n’est jamais stockée dans `agentarts.json`.

## Documents principaux

- [Règles et politique d’exécution](../competition/COMPETITION_RULES.md)
- [Travail restant et priorités P0](../competition/remaining-work.md)
- [Conception de l’Agent](../competition/agent-design.md)
- [Métriques de la compétition](../competition/metrics.md)
- [Acceptation de l’artefact P0-1](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [Baseline mono-agent](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [Plan produit](../策划案.md)
- [Architecture AgentArts](../competition/agentarts-architecture.md)
- [Feuille de route](../competition/roadmap.md)
- [Liste de soumission](../competition/submission-checklist.md)
- [Démo et évaluation](../competition/demo-and-evaluation.md)
- [Protocole AgentArts](../protocol/agentarts.md)
- [Journal de développement](../competition/development-record.md)

## Principes

- AgentArts porte les agents ; 护廷十三队 porte le projet.
- Activation explicite uniquement.
- Un entretien de cadrage et une seule validation du plan.
- Chaque tâche possède un périmètre, des critères d’acceptation et des preuves.
- Les trois revues et les deux intégrations sont obligatoires.
- Le tableau de bord est facultatif et en lecture seule dans cette version.
- Ne jamais exposer de clé API, de raisonnement caché ou de données sensibles.
- Ne pas publier d’affirmations non vérifiées dans les supports de compétition.
