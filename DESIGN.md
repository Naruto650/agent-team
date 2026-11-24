---
name: Agent Team Mission Control
description: A local, dark control-room dashboard for observing agent teams at work.
colors:
  background: "#0a0f16"
  surface: "#101720"
  surface-raised: "#182331"
  surface-deep: "#131c27"
  surface-hover: "#182434"
  surface-node: "#1b2939"
  border: "#253244"
  border-strong: "#34455c"
  text: "#e9eff8"
  text-muted: "#8e9db2"
  text-faint: "#64748b"
  text-soft: "#b6c3d5"
  text-readable: "#b7c4d6"
  text-bright: "#c9d4e5"
  text-inverse: "#06101e"
  accent-blue: "#7aa6ff"
  accent-teal: "#4fd1c5"
  success-green: "#63d49a"
  warning-amber: "#f3bf63"
  error-red: "#ff7a88"
  integration-violet: "#b9a1ff"
  scroll-thumb: "#334155"
typography:
  display:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "clamp(19px, 1.8vw, 28px)"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.35
  headline:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: 1.35
  subtitle:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 650
    lineHeight: 1.35
  body:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.5
  body-large:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "10px"
    fontWeight: 650
    lineHeight: 1.35
    letterSpacing: "0.08em"
  caption:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "9px"
    fontWeight: 500
    lineHeight: 1.35  micro:
    fontFamily: "Segoe UI Variable, Microsoft YaHei, PingFang SC, system-ui, sans-serif"
    fontSize: "9px"
    fontWeight: 500
    lineHeight: 1.35  mono:
    fontFamily: "Cascadia Code, ui-monospace, monospace"
    fontSize: "10px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  xs: "6px"
  sm: "9px"
  md: "10px"
  lg: "11px"
  compact: "12px"
  nav: "13px"
  xl: "16px"
  pill: "999px"
  full: "50%"
spacing:
  xs: "6px"
  sm: "10px"
  md: "16px"
  lg: "24px"
components:
  status-badge:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.lg}"
    padding: "5px 10px"
  task-row:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "10px 11px"
  surface:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.lg}"
    padding: "18px"
---

# Design System: Agent Team Mission Control

## Overview

The dashboard is a local mission-control surface. It should feel like a quiet operations room: dark, precise, readable, and organized around live state rather than decorative cards. The visual hierarchy moves from workflow status to organization to tasks, gates, events, and task detail.

## Colors

Deep blue-black surfaces create the room. Blue marks active work, green marks completion, amber marks review, violet marks integration, and red marks failure or blockage. Color is always paired with a text label; color alone never carries meaning.

## Typography

Use the platform UI stack for fast scanning. Headings stay compact and workmanlike, not oversized. Labels use uppercase tracking and small sizes; technical identifiers use a monospace stack. Numeric summaries use tabular figures.

## Layout

The desktop layout is a three-column mission grid: organization, task board, and task detail on the first row; quality gates and live events on the second. The detail panel spans both rows. At smaller widths, the grid collapses to one column while preserving the same reading order.

## Elevation & Depth

Surfaces use one soft ambient shadow and one-pixel borders. There are no nested cards and no hard-offset shadows. Connector lines in the organization tree communicate hierarchy structurally.

## Shapes

Rounded corners stay between 9px and 16px. Pills are reserved for statuses and connection state. Task rows use rounded rectangles because they are interactive data rows, not decorative cards.

## Components

- Status badges pair a dot with a text label.
- Team nodes are clickable and expose task details.
- Task rows are buttons with hover and pressed states.
- Quality gates group plan review, artifact review, department integration and project integration on desktop.
- Events are a vertical timeline with tone markers.

## Do's and Don'ts

Do keep the dashboard read-only in this version. Do preserve the commander → department → team reading order. Do show empty, loading, failed, and connected states. Do honor reduced motion.

Don't use decorative grid backgrounds, gradient text, generic three-card marketing layouts, or color without labels. Don't show hidden reasoning or secrets. Don't make the monitoring surface a dependency of the plugin.
