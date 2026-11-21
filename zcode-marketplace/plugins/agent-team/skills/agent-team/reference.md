# Agent Team ZCode Reference

## Plan JSON

```json
{
  "goal": "Build a personal website",
  "plan": {
    "title": "Personal Site",
    "summary": "Build a three-page site",
    "departments": [
      { "id": "engineering", "name": "工程部", "tasks": ["T-1"] }
    ],
    "tasks": [
      {
        "id": "T-1",
        "department": "engineering",
        "team": "页面队",
        "goal": "Build the homepage",
        "prompt": "Build the homepage using the project design tokens.",
        "writeScope": ["src/pages/home/**"],
        "acceptance": ["build passes", "responsive"],
        "status": "pending"
      }
    ]
  }
}
```

## ZCode runner

Set:

```powershell
$env:ZCODE_EXE = 'D:\Users\<user>\AppData\Local\Programs\ZCode\ZCode.exe'
$env:ZCODE_CJS = 'D:\Users\<user>\AppData\Local\Programs\ZCode\resources\glm\zcode.cjs'
```

The bundled CLI uses `ELECTRON_RUN_AS_NODE=1` internally and parses ZCode's `--json` response.

## Dashboard

The dashboard is optional. Use the bundled CLI's `dashboard` command when the user asks for monitoring.
