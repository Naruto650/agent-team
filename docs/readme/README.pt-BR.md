# 护廷十三队

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

护廷十三队 é uma plataforma de governança de projetos de software com múltiplos agentes para a **11ª Huawei ICT Competition, Trilha de Inovação, Tema 2: design e aplicações de agentes na Huawei Cloud AgentArts**.

Ela não substitui o AgentArts. Organiza os agentes do AgentArts como uma equipe real de entrega de software e adiciona a camada de gestão do projeto:

- organização em três níveis: comandante → departamento → equipe;
- alocação adaptativa de departamentos e equipes;
- pacotes de tarefas e escopos de escrita explícitos;
- contratos comuns de design, API e dependências;
- três revisões e duas integrações;
- registros de construção, decisões, riscos e evidências;
- vínculos com runtime e trace do AgentArts;
- painel Mission Control opcional.

## Limites de responsabilidade

| Camada | Responsabilidade |
|---|---|
| AgentArts | Construção, orquestração e execução de agentes; modelos, ferramentas, conhecimento, MCP/Skills e AgentOps |
| 护廷十三队 | Máquina de estados do projeto, tarefas, alocação, contratos, revisão, retrabalho, integração, evidências e visualização |

## Estado atual

O repositório contém uma base funcional de governança e o Mission Control. Uma execução de produção anterior alcançou um `__GATE_PASS__` em nível de design com trace `a490826363f061bcfff862ddad14dcf`. Depois, o gate foi reimplantado como `v20261202-acceptance-gate-v2` e executado com a entrada real `artifact_acceptance`: execution `aeca7c20-0760-4c3b-acc2-c339223c9674`, trace `be16c486622053c271a656b41c1fde56`, com `runtime_validation=passed`, `artifact_validation=passed`, hash real do artefato e `execution_status=executed`. P0-1 (local + produção), P0-2 (painel de trace), P0-3 (métricas + baseline de agente único) e P0-4 (design do Agent) estão documentados. O runner Codex permanece como **adaptador histórico/local**; o ZCode foi removido em 2026-12-02.

Não declare implantação online no AgentArts antes de ter endpoint, runtime e evidência de trace reais.

## Início rápido

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
pnpm accept:artifact
pnpm metrics:competition
```

Fluxo local:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

Configuração do AgentArts:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

A API Key é lida somente da variável de ambiente indicada por `apiKeyEnv`; nunca é armazenada em `agentarts.json`.

## Documentos principais

- [Regras e política de execução](../competition/COMPETITION_RULES.md)
- [Trabalho restante e prioridades P0](../competition/remaining-work.md)
- [Design do Agent](../competition/agent-design.md)
- [Métricas da competição](../competition/metrics.md)
- [Aceitação do artefato P0-1](../competition/evidence/2026-12-02-artifact-acceptance.md)
- [Baseline de agente único](../competition/evidence/2026-12-02-single-agent-baseline.md)
- [Plano do produto](../策划案.md)
- [Arquitetura AgentArts](../competition/agentarts-architecture.md)
- [Roadmap](../competition/roadmap.md)
- [Checklist de submissão](../competition/submission-checklist.md)
- [Demo e avaliação](../competition/demo-and-evaluation.md)
- [Protocolo AgentArts](../protocol/agentarts.md)
- [Registro de desenvolvimento](../competition/development-record.md)

## Princípios

- O AgentArts carrega os agentes; o 护廷十三队 carrega o projeto.
- Ativação explícita do fluxo de trabalho.
- Uma entrevista de requisitos e uma única aprovação do plano.
- Cada tarefa possui escopo, critérios de aceite e evidências.
- As três revisões e duas integrações não podem ser ignoradas.
- O painel é opcional e somente leitura nesta versão.
- Nunca expor chaves, raciocínio oculto ou dados sensíveis.
- Não publicar afirmações não verificadas em materiais da competição.
