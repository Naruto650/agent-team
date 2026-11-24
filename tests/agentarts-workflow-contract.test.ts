import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

async function json(path: string): Promise<Record<string, unknown>> {
  return JSON.parse(await readFile(join(process.cwd(), path), 'utf8')) as Record<string, unknown>;
}

async function text(path: string): Promise<string> {
  return (await readFile(join(process.cwd(), path), 'utf8')).replace(/\r\n/g, '\n');
}

function section(document: string, heading: string, nextHeading?: string): string {
  const start = document.indexOf(heading);
  if (start < 0) throw new Error(`missing section: ${heading}`);
  const contentStart = start + heading.length;
  if (!nextHeading) return document.slice(contentStart).trim();
  const end = document.indexOf(nextHeading, contentStart);
  if (end < 0) throw new Error(`missing section boundary: ${nextHeading}`);
  return document.slice(contentStart, end).trim();
}

describe('AgentArts workflow contract', () => {
  it('pins start inputs, role dispatch, blocked fallback and final output wiring', async () => {
    const doc = await text('docs/competition/agentarts-workflow-contract.md');

    expect(section(doc, '## Start Inputs', '## Requirement Output')).toBe([
      '| Input | Required | Purpose |',
      '|---|---|---|',
      '| `query` | yes | 用户需求文本 |',
      '| `task_packet_json` | yes | 治理层传入的单个任务包 JSON 字符串 |',
      '| `session_id` | yes | 工作流会话 ID，写入请求头 `x-hw-agentarts-session-id` |',
    ].join('\n'));

    expect(section(doc, '## Role Dispatch', '## Review Inputs')).toBe([
      '- `primary_task_type == "design"` -> design agent',
      '- `primary_task_type == "frontend"` -> frontend agent',
      '- `primary_task_type == "backend"` -> backend agent',
      '- `primary_task_type == "test"` -> test agent',
      '- otherwise -> blocked output',
    ].join('\n'));

    expect(section(doc, '## Final Output', '## HTTP Invocation'))
      .toBe('`final_output` references `result_integration`, not `requirements_json`.');
  });

  it('pins all three review branches and the failed-branch rework payload', async () => {
    const doc = await text('docs/competition/agentarts-workflow-contract.md');
    const checklist = section(doc, '## IF Node Configuration Checklist', '## Official References');
    const reviewBranches = checklist.split('\n').filter((line) => line.startsWith('- [ ] Review branch '));

    expect(reviewBranches).toEqual([
      "- [ ] Review branch 1 tests its review node's `passed` field against `true`; `false` routes to rework.",
      "- [ ] Review branch 2 tests its review node's `passed` field against `true`; `false` routes to rework.",
      "- [ ] Review branch 3 tests its review node's `passed` field against `true`; `false` routes to rework.",
    ]);
    expect(checklist).toContain('- [ ] Every failed review branch exposes `rework_owner` and `rework_instruction`.');
    expect(checklist).toContain('- [ ] Role dispatch branches on `primary_task_type`: `design`, `frontend`, `backend`, `test`, with a blocked fallback for any other value.');
    expect(section(doc, '## HTTP Invocation', '## Trace Verification')).toContain('Authorization: Bearer <token>');
    expect(section(doc, '## HTTP Invocation', '## Trace Verification')).toContain('x-hw-agentarts-session-id: <session_id>');
  });

  it('pins all four official references', async () => {
    const doc = await text('docs/competition/agentarts-workflow-contract.md');
    const references = section(doc, '## Official References').split('\n').filter((line) => line.startsWith('- '));

    expect(references).toEqual([
      '- Workflow API invocation: `https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0055.html`',
      '- Workflow orchestration logic: `https://support.huaweicloud.com/usermanual-agentarts0/agentarts_05_0046.html`',
      '- Observability API and trace query: `https://support.huaweicloud.com/api-agentarts/agentarts_07_0037.html`',
      '- MCP Server image deployment: `https://support.huaweicloud.com/highcode-agentarts/agentarts_10_080.html`',
    ]);
  });

  it('pins the requirements fixture semantics', async () => {
    const requirements = await json('examples/agentarts/requirements.json');
    expect(requirements).toEqual({
      project_name: 'Campus Book Exchange',
      primary_task_type: 'frontend',
      tasks: [
        {
          id: 'T-1',
          type: 'frontend',
          goal: 'Build the book list page',
          acceptance: ['build passes', 'empty state works'],
        },
      ],
    });
  });

  it('pins exact pass and fail review fixture shapes', async () => {
    const passed = await json('examples/agentarts/review-pass.json');
    const failed = await json('examples/agentarts/review-fail.json');

    expect(passed).toEqual({
      review_id: 'RV-1',
      passed: true,
      criteria: [
        { id: 'responsive', passed: true, evidence: 'screenshot:390px' },
      ],
      rework_owner: null,
      rework_instruction: null,
    });
    expect(failed).toEqual({
      review_id: 'RV-2',
      passed: false,
      criteria: [
        { id: 'responsive', passed: false, evidence: '390px navigation overflow' },
      ],
      rework_owner: 'frontend',
      rework_instruction: 'Fix navigation overflow at 390px and attach a new screenshot.',
    });
    expect(failed.rework_instruction).toBeTypeOf('string');
    expect((failed.rework_instruction as string).trim().length).toBeGreaterThan(0);
  });
});
