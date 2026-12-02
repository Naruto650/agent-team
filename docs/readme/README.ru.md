# Agent Team

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team — платформа управления проектами разработки ПО с несколькими агентами для **11-го Huawei ICT Competition, трек инноваций, тема 2: проектирование и применение агентов на Huawei Cloud AgentArts**.

Платформа не заменяет AgentArts. Она организует агентов AgentArts в реальную команду разработки и добавляет уровень управления проектом:

- трёхуровневая структура: главнокомандующий → отдел → команда;
- адаптивное назначение отделов и команд;
- явные пакеты задач и области записи;
- единые контракты дизайна, API и зависимостей;
- три проверки и две интеграции;
- журналы работы, решения, риски и доказательства;
- связь с runtime и trace AgentArts;
- необязательная панель Mission Control.

## Границы ответственности

| Уровень | Ответственность |
|---|---|
| AgentArts | Создание, оркестрация и запуск агентов; модели, инструменты, знания, MCP/Skills и AgentOps |
| Agent Team | Состояние проекта, задачи, назначение, контракты, проверка, доработка, интеграция, доказательства и визуализация |

## Текущее состояние

В репозитории есть рабочая основа управления проектами и Mission Control. Runner Codex сохранён как **исторический/локальный адаптер**; ZCode удалён 2026-12-02. Основной целью интеграции является адаптер AgentArts.

Нельзя заявлять о развёртывании в AgentArts без реального endpoint, runtime и доказательства trace.

## Быстрый старт

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

Локальный процесс:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

Настройка AgentArts:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

API Key читается только из переменной окружения, указанной в `apiKeyEnv`, и никогда не сохраняется в `agentarts.json`.

## Основные документы

- [Правила и политика выполнения](../competition/COMPETITION_RULES.md)
- [План продукта](../策划案.md)
- [Архитектура AgentArts](../competition/agentarts-architecture.md)
- [План работ](../competition/roadmap.md)
- [Чек-лист подачи](../competition/submission-checklist.md)
- [Демо и оценка](../competition/demo-and-evaluation.md)
- [Протокол AgentArts](../protocol/agentarts.md)
- [Журнал разработки](../competition/development-record.md)

## Принципы

- AgentArts отвечает за агентов, Agent Team — за проект.
- Рабочий процесс запускается явно.
- Одно интервью по требованиям и одно утверждение плана.
- У каждой задачи есть область записи, критерии приёмки и доказательства.
- Три проверки и две интеграции нельзя пропускать.
- Панель необязательна и в этой версии доступна только для чтения.
- Не раскрывать API Key, скрытые рассуждения и конфиденциальные данные.
- Не публиковать непроверенные утверждения в материалах конкурса.
