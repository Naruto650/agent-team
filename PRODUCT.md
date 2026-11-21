# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: existing static HTML/CSS/JavaScript dashboard served by the local Agent Team core

## Users

- Developers and operators using Codex or ZCode to run project-local agent team workflows.
- They need to see what the team is doing without reading every conversation or log file.

## Purpose

Agent Team turns one agent conversation into an explicit organization of command, departments, and teams. The dashboard's job is to make that organization and its live execution visible.

## Core Workflow

1. The user starts a project workflow and approves the plan.
2. The commander dispatches departments and teams.
3. Teams execute with task packets and produce handoffs.
4. The dashboard shows tasks, current status, events, reviews, and integrations.
5. The commander delivers the final project.

## Mechanisms

- A live organization tree from commander to departments to teams.
- A task board grouped by execution state.
- A real-time event stream from the workflow event log.
- Two integration checkpoints and three review gates.
- Read-only task inspection with scope, acceptance, handoff, and evidence.

## Constraints

- Local-first and read-only in the current version.
- The dashboard is optional; the plugin and CLI must work without it.
- No external assets or remote services are required for the dashboard shell.
- No hidden reasoning or secrets are displayed.
- The interface must remain usable on a small laptop and at narrow widths.

## Success

A user can open the dashboard and answer, within seconds:

- What project is running?
- Which departments and teams are active?
- What is each team working on?
- What has completed, failed, or is blocked?
- Which review and integration gates have passed?
- What happened most recently?
