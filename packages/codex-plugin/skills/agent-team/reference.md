# Agent Team Skill Reference

## Plan JSON

```json
{
  "goal": "Build a personal introduction website",
  "plan": {
    "title": "Personal Site",
    "summary": "Build a three-page personal site",
    "departments": [
      { "id": "engineering", "name": "工程部", "tasks": ["T-1", "T-2"] },
      { "id": "design", "name": "美化部", "tasks": ["T-3"] }
    ],
    "tasks": [
      {
        "id": "T-1",
        "department": "engineering",
        "team": "页面队",
        "goal": "Implement the homepage",
        "prompt": "Implement the homepage using the agreed design tokens.",
        "writeScope": ["src/pages/home/**"],
        "acceptance": ["build passes", "responsive"],
        "status": "pending"
      }
    ],
    "assumptions": [],
    "acceptance": ["The site builds and runs locally"]
  }
}
```

## Runtime notes

- `--runner fake` is deterministic and safe for tests.
- `--runner codex` requires `CODEX_PROJECT_ID`.
- The plugin is the required entry point; the dashboard is optional.
- Use `agent-team status` when the user asks for progress.
- Use `agent-team dashboard` only when the user wants visual monitoring.
- Never ask the user to approve individual tasks after the plan is approved.
