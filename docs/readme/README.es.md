# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队 es una plataforma de gobernanza de proyectos de software con múltiples agentes para la **11.ª Huawei ICT Competition, vía de Innovación, Tema 2: diseño y aplicaciones de agentes sobre Huawei Cloud AgentArts**.

No sustituye a AgentArts. Organiza los agentes de AgentArts como un equipo real de entrega de software y añade la capa de gestión del proyecto:

- organización en tres niveles: comandante → departamento → equipo;
- asignación adaptativa de departamentos y equipos;
- paquetes de tareas y ámbitos de escritura explícitos;
- contratos comunes de diseño, API y dependencias;
- tres revisiones y dos integraciones;
- registros de construcción, decisiones, riesgos y evidencias;
- enlaces a runtime y trace de AgentArts;
- panel Mission Control opcional.

## Límites de responsabilidad

| Capa | Responsabilidad |
|---|---|
| AgentArts | Construcción, orquestación y ejecución de agentes; modelos, herramientas, conocimiento, MCP/Skills y AgentOps |
| 护廷十三队 | Máquina de estados del proyecto, tareas, asignación, contratos, revisión, retrabajo, integración, evidencias y visualización |

## Estado actual

El repositorio contiene una base funcional de gobernanza y Mission Control. Una ejecución de producción anterior alcanzó un `__GATE_PASS__` de nivel de diseño con trace `a490826363f061bcfff862ddad14dcf`. Después, la puerta se volvió a desplegar como `v20261202-acceptance-gate-v2` y se ejecutó con la entrada real `artifact_acceptance`: execution `aeca7c20-0760-4c3b-acc2-c339223c9674`, trace `be16c486622053c271a656b41c1fde56`, con `runtime_validation=passed`, `artifact_validation=passed`, hash real y `execution_status=executed`. P0-1 (local + producción), P0-2 (panel de trace), P0-3 (métricas + baseline de un solo agente) y P0-4 (diseño del Agent) están documentados. El runner de Codex se conserva como **adaptador histórico/local**; ZCode se eliminó el 2026-12-02.

No se debe afirmar que AgentArts está desplegado hasta disponer de un endpoint real, un runtime y evidencias de trace.

## Inicio rápido

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

Flujo local:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

Configuración de AgentArts:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

La API Key se lee del entorno indicado por `apiKeyEnv`; nunca se guarda en `agentarts.json`.

## Documentos principales

- [Reglas y política de ejecución](../competition/COMPETITION_RULES.md)
- [Trabajo restante y prioridades P0](../competition/remaining-work.md)
- [Diseño del Agent](../competition/agent-design.md)
- [Métricas de la competición](../competition/metrics.md)
- [Aceptación del artefacto P0-1](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [Baseline de un solo agente](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [Plan de producto](../策划案.md)
- [Arquitectura AgentArts](../competition/agentarts-architecture.md)
- [Hoja de ruta](../competition/roadmap.md)
- [Lista de entrega](../competition/submission-checklist.md)
- [Demo y evaluación](../competition/demo-and-evaluation.md)
- [Protocolo AgentArts](../protocol/agentarts.md)
- [Registro de desarrollo](../competition/development-record.md)

## Principios

- AgentArts aporta los agentes; 护廷十三队 aporta el proyecto.
- Activación explícita del flujo de trabajo.
- Una entrevista de requisitos y una sola aprobación del plan.
- Cada tarea tiene ámbito, criterios de aceptación y evidencias.
- Las tres revisiones y dos integraciones no se omiten.
- El panel es opcional y de solo lectura en esta versión.
- Nunca exponer claves, razonamiento oculto ni datos sensibles.
- No incluir afirmaciones no verificadas en materiales de competición.
