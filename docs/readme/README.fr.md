# Agent Team

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team est une plateforme de gouvernance de projets logiciels multi-agents conçue pour la **11e Huawei ICT Competition, parcours Innovation, Sujet 2 : conception et applications d’agents sur Huawei Cloud AgentArts**.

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
| Agent Team | Machine à états du projet, tâches, affectation, contrats, revues, reprise, intégration, preuves et visualisation |

## État actuel

Le dépôt contient une base de gouvernance fonctionnelle et Mission Control. Le runner Codex est conservé comme **adaptateur historique/local** ; ZCode a été supprimé le 2026-12-02. L’adaptateur AgentArts est la cible d’intégration principale.

Aucun déploiement AgentArts en ligne ne doit être annoncé sans endpoint réel, runtime et preuve de trace.

## Démarrage rapide

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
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
- [Plan produit](../策划案.md)
- [Architecture AgentArts](../competition/agentarts-architecture.md)
- [Feuille de route](../competition/roadmap.md)
- [Liste de soumission](../competition/submission-checklist.md)
- [Démo et évaluation](../competition/demo-and-evaluation.md)
- [Protocole AgentArts](../protocol/agentarts.md)
- [Journal de développement](../competition/development-record.md)

## Principes

- AgentArts porte les agents ; Agent Team porte le projet.
- Activation explicite uniquement.
- Un entretien de cadrage et une seule validation du plan.
- Chaque tâche possède un périmètre, des critères d’acceptation et des preuves.
- Les trois revues et les deux intégrations sont obligatoires.
- Le tableau de bord est facultatif et en lecture seule dans cette version.
- Ne jamais exposer de clé API, de raisonnement caché ou de données sensibles.
- Ne pas publier d’affirmations non vérifiées dans les supports de compétition.
