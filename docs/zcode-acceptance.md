# ZCode Runner Acceptance

## Result

The real ZCode CLI runner completed an Agent Team workflow end-to-end.

- Workflow status: `done`
- Tasks: 1
- Reviews: 3
- Integrations: 2
- Output file: `zcode-workflow.txt`
- File content: `Agent Team + ZCode workflow OK`

## Command shape

```powershell
$env:ZCODE_EXE = 'D:\Users\<user>\AppData\Local\Programs\ZCode\ZCode.exe'
$env:ZCODE_CJS = 'D:\Users\<user>\AppData\Local\Programs\ZCode\resources\glm\zcode.cjs'

pnpm agent-team run --root <project-root> --runner zcode
```

## Runtime notes

- ZCode is launched with `ELECTRON_RUN_AS_NODE=1`.
- The runner uses ZCode's one-shot prompt mode with `--json`.
- The adapter parses `sessionId`, `turnId`, `response`, and usage.
- ZCode requires a working built-in provider configuration and login.
- The `ZCODE_CJS` and `ZCODE_EXE` values are environment-specific.


## Plugin installation

The ZCode plugin was installed from the local marketplace and recognized by ZCode:

```text
agent-team@agent-team-local [enabled]
skills: 1
```

The skill was listed as:

```text
agent-team:agent-team
```
