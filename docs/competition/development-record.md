# Agent Team 开发与提交记录

> 本文件由 `scripts/export-development-record.ps1` 根据 Git 历史生成。提交历史是比赛可复现性的第一手证据，不应用整理后的截图替代。

## 仓库状态

- 仓库：https://github.com/Naruto650/agent-team.git
- 分支：main
- 当前提交：`9ca400b0a50436a6ebc7100dc03138dca1f0a13c`
- 当前短提交：`9ca400b`
- 当前标签：无（提交后可添加比赛检查点标签）
- 生成时间：2026-11-22 09:50:19 +08:00

## 记录规则

1. 每个可验证的功能、文档和修复单独提交，避免把大量无关修改塞进一个提交。
2. 不重写已经公开的 `main` 历史，不使用强制推送覆盖提交记录。
3. 每个比赛阶段建立检查点标签，例如初赛提交、中国总决赛演示和全球总决赛演示。
4. 测试、构建、部署和答辩材料的验证结果保存在独立验收文档中。
5. Git 提交记录只证明开发过程，不能替代代码、部署地址、运行 trace 和现场演示。

## 提交历史

| 提交 | 时间 | 说明 |
|---|---|---|
| `1f872d3` | 2026-11-20T21:39:56+08:00 | docs: add Agent Team development planning baseline |
| `0732a1d` | 2026-11-20T21:44:34+08:00 | docs: add phase 0 implementation plan |
| `1077569` | 2026-11-20T21:47:47+08:00 | chore: scaffold pnpm workspace |
| `13c8a73` | 2026-11-20T21:48:51+08:00 | feat: add shared domain schemas |
| `3fae26e` | 2026-11-20T21:49:31+08:00 | feat: add project guard membership verification |
| `1df61ad` | 2026-11-20T21:50:11+08:00 | feat: add append-only workflow event log |
| `e9b9f78` | 2026-11-20T21:51:16+08:00 | feat: add local event server |
| `710042e` | 2026-11-20T21:58:03+08:00 | feat: add codex app-server adapter spike |
| `ba308c5` | 2026-11-20T21:59:13+08:00 | feat: add codex plugin skeleton |
| `46b4393` | 2026-11-20T22:01:30+08:00 | feat: add minimal read-only dashboard |
| `dd61c35` | 2026-11-20T22:02:09+08:00 | test: add plugin-only workflow simulation |
| `9f694a3` | 2026-11-20T22:05:36+08:00 | docs: complete phase 0 verification baseline |
| `8bc096a` | 2026-11-20T22:11:16+08:00 | merge: complete agent team phase 0 |
| `d388931` | 2026-11-20T22:15:45+08:00 | docs: add agent team mvp implementation plan |
| `34d70b7` | 2026-11-20T22:16:45+08:00 | feat: add workflow store |
| `33a7710` | 2026-11-20T22:17:54+08:00 | feat: add workflow state service |
| `9ab5c34` | 2026-11-20T22:18:51+08:00 | feat: add agent runner interface and fake runner |
| `996859c` | 2026-11-20T22:22:01+08:00 | feat: add codex turn runner |
| `a9d9402` | 2026-11-20T22:24:22+08:00 | feat: add agent-team cli |
| `9b1e814` | 2026-11-20T22:26:40+08:00 | feat: add workflow snapshot dashboard |
| `2fcbefd` | 2026-11-20T22:26:50+08:00 | test: cover snapshot API |
| `94053f7` | 2026-11-20T22:27:49+08:00 | feat: connect plugin skill to cli workflow |
| `8f82205` | 2026-11-20T22:35:40+08:00 | feat: complete agent team first mvp |
| `817a608` | 2026-11-20T22:36:21+08:00 | merge: deliver agent team first mvp |
| `853dbac` | 2026-11-21T00:27:12+08:00 | docs: add zcode runner plan |
| `3e4350b` | 2026-11-21T00:30:23+08:00 | feat: add zcode cli runner |
| `1a4da56` | 2026-11-21T13:04:01+08:00 | feat: add zcode runner to cli |
| `592be86` | 2026-11-21T13:32:34+08:00 | docs: record zcode runner acceptance |
| `26be2f9` | 2026-11-21T13:32:44+08:00 | merge: add zcode runner |
| `27e7570` | 2026-11-21T13:33:30+08:00 | fix: ignore non-json app server logs |
| `d2d158a` | 2026-11-21T13:40:27+08:00 | feat: add installable zcode plugin |
| `9cddad6` | 2026-11-21T13:46:14+08:00 | feat: bundle cli into zcode plugin |
| `04a9508` | 2026-11-21T14:20:01+08:00 | feat: add mission control dashboard |
| `ff060ef` | 2026-11-21T15:18:24+08:00 | docs: convert project plan to AgentArts competition edition |
| `4cfba7e` | 2026-11-21T15:18:34+08:00 | feat: add AgentArts runner adapter and trace evidence |
| `9f35b4b` | 2026-11-21T15:25:06+08:00 | docs: add auditable development record |
| `26efcd6` | 2026-11-21T15:32:49+08:00 | docs: consolidate competition rules into canonical policy |
| `70a43b7` | 2026-11-21T15:43:48+08:00 | docs: add multilingual README entry points |
| `21d8b7d` | 2026-11-21T15:43:49+08:00 | docs: refresh development record for multilingual README |
| `4685bfd` | 2026-11-22T09:05:01+08:00 | chore: reorganize documentation and archive local artifacts |
| `e961b1f` | 2026-11-22T09:05:02+08:00 | docs: refresh development record after repository cleanup |
| `9ca400b` | 2026-11-22T09:50:19+08:00 | docs: add dated project progress report |

## 关联证据

- [比赛规则与执行总纲](COMPETITION_RULES.md)
- [执行路线](roadmap.md)
- [参赛材料清单](submission-checklist.md)
- [Demo 与效果评估](demo-and-evaluation.md)
- [AgentArts 技术架构](agentarts-architecture.md)
- [主策划案](../策划案.md)
