# Agent Team

> **Historical translation notice:** This localized README is retained for reference and may not reflect the current V7 model. The current authoritative definition is [the product plan v2.0](../策划案.md); the Simplified Chinese README is the synchronized translation.

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt-BR.md) · [Русский](README.ru.md) · [العربية](README.ar.md)

Agent Team은 **제11회 Huawei ICT Competition 혁신 트랙 · 주제 2: Huawei Cloud AgentArts 기반 Agent 설계 및 응용**을 위한 멀티 에이전트 소프트웨어 프로젝트 거버넌스 플랫폼입니다.

AgentArts를 대체하지 않습니다. AgentArts의 에이전트를 실제 소프트웨어 전달 팀으로 조직하고 프로젝트 관리 계층을 추가합니다.

- 총지휘 → 부서 → 팀의 3단계 조직
- 프로젝트에 맞춘 부서와 팀의 적응형 파견
- 명시적 작업 패킷과 쓰기 범위
- 공통 설계·API·의존성 계약
- 3회 검토와 2회 통합
- 작업 기록, 의사결정, 위험, 증거
- AgentArts runtime 및 trace 연결
- 선택적 Mission Control 대시보드

## 책임 경계

| 계층 | 책임 |
|---|---|
| AgentArts | Agent 구축, 오케스트레이션, 실행, 모델, 도구, 지식, MCP/Skills, AgentOps |
| Agent Team | 프로젝트 상태 머신, 작업 패킷, 파견, 일관성 계약, 검토, 재작업, 통합, 증거, 시각화 |

## 현재 상태

저장소에는 실행 가능한 프로젝트 거버넌스 기준선과 Mission Control이 있습니다. Codex runner는 **과거/로컬 개발 어댑터**로 유지하며, ZCode는 2026-12-02에 제거했습니다. AgentArts adapter를 현재 메인 통합 대상으로 삼습니다.

실제 AgentArts endpoint, runtime, trace 증거가 확보되기 전에는 온라인 배포 완료라고 주장하지 않습니다.

## 빠른 시작

```powershell
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

로컬 워크플로:

```powershell
pnpm agent-team init --root <project-root>
pnpm agent-team plan --root <project-root> --file examples/personal-site/plan.json
pnpm agent-team approve --root <project-root>
pnpm agent-team run --root <project-root> --runner fake
pnpm agent-team status --root <project-root>
pnpm agent-team verify --root <project-root>
pnpm agent-team dashboard --root <project-root>
```

AgentArts 설정:

```powershell
Copy-Item docs/agentarts/config.example.json agentarts.json
$env:AGENTARTS_API_KEY = '<your-key>'
pnpm agent-team agentarts check --root <project-root>
pnpm agent-team run --root <project-root> --runner agentarts
```

API Key는 `apiKeyEnv`가 지정한 환경 변수에서만 읽고 `agentarts.json`에 저장하지 않습니다.

## 핵심 문서

- [Competition rules and execution policy](../competition/COMPETITION_RULES.md)
- [Product plan](../策划案.md)
- [AgentArts architecture](../competition/agentarts-architecture.md)
- [Execution roadmap](../competition/roadmap.md)
- [Submission checklist](../competition/submission-checklist.md)
- [Demo and evaluation](../competition/demo-and-evaluation.md)
- [AgentArts protocol](../protocol/agentarts.md)
- [Development record](../competition/development-record.md)

## 핵심 원칙

- AgentArts는 에이전트를 담당하고 Agent Team은 프로젝트를 담당한다.
- 워크플로는 명시적으로 시작한다.
- 요구사항 인터뷰는 한 번에 끝내고 계획 승인도 한 번만 받는다.
- 모든 작업에는 쓰기 범위, 수용 기준, 증거가 있어야 한다.
- 3회 검토와 2회 통합은 건너뛸 수 없다.
- 대시보드는 선택 사항이며 현재 버전은 읽기 전용이다.
- API Key, 숨겨진 추론, 민감 정보를 로그나 UI에 노출하지 않는다.
- 검증되지 않은 주장을 대회 자료에 쓰지 않는다.
