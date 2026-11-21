# Product

<!-- impeccable:product-schema 1 -->

## Platform

web + huawei-cloud-agentarts

## Stack

Huawei Cloud AgentArts, AgentArts runtime APIs, MCP/Skills, TypeScript governance service, static HTML/CSS/JavaScript Mission Control dashboard

## Users

- Students and small software teams delivering a real project with multiple specialized agents.
- Non-technical users who can describe a software outcome but cannot coordinate several agent conversations.
- Competition judges and reviewers who need to verify that the agents actually run on AgentArts and that the delivery process is reproducible.

## Purpose

Agent Team turns AgentArts agents into an explicit software delivery organization. AgentArts builds, orchestrates and runs the agents; Agent Team governs the project, enforces cross-team contracts, records construction evidence, runs three reviews and two integrations, and makes the entire process visible through Mission Control.

## Core Workflow

1. The user starts a project and answers a one-pass requirement interview.
2. The commander produces a plan and receives one approval.
3. The commander adaptively dispatches the required departments and teams through AgentArts.
4. Teams execute within explicit write scopes and shared consistency contracts.
5. Every team self-checks; every department reviews and integrates; the commander performs the final integration and review.
6. AgentArts trace metadata and Agent Team construction records are linked into the final delivery evidence.

## Mechanisms

- A three-level organization: commander, department, team.
- Adaptive activation instead of dispatching every department on every project.
- AgentArts-hosted agents, workflows, MCP tools, Skills, knowledge and runtime traces.
- A governance state machine for task packets, rework, reviews and integrations.
- Cross-team design tokens, API schemas, data contracts and dependency rules.
- Evidence-first handoffs and an append-only event log.
- An optional read-only Mission Control dashboard with live status.

## Constraints

- Core agents must be built, orchestrated and deployed on AgentArts.
- The dashboard may be an external web application and must remain optional.
- No API keys, hidden reasoning or sensitive data in logs, events or UI.
- Every claimed effect must be reproducible from submitted code and deployment instructions.
- Competition materials must not present unverified cash prizes or unverified platform capabilities.
- The product must distinguish itself from AgentArts native orchestration through project-level governance and evidence, not by duplicating platform infrastructure.

## Success

A user can start one project, approve one plan, and then observe AgentArts agents complete a software delivery with:

- visible department and team assignments;
- explicit task scopes and acceptance criteria;
- three passed reviews and two completed integrations;
- traceable AgentArts runtime evidence;
- a working final artifact;
- a reproducible evaluation showing quality and efficiency against a single-agent baseline.
