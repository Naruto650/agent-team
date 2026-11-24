import { describe, expect, it, vi } from 'vitest';
import {
  buildEvidenceView,
  createRenderAll,
  renderEvidenceView,
} from '../src/evidence.js';

function elements() {
  return {
    evidenceList: { innerHTML: '' },
    traceSummary: { textContent: '' },
  };
}

describe('mission control evidence rendering', () => {
  it('renders an empty state when no handoff evidence exists', () => {
    const target = elements();
    const view = renderEvidenceView(target, [{ id: 'T-1' }]);

    expect(view.rows).toEqual([]);
    expect(view.summary).toBe('0 条 Trace · 0 条证据');
    expect(target.traceSummary.textContent).toBe('0 条 Trace · 0 条证据');
    expect(target.evidenceList.innerHTML).toContain('尚未提交证据。');
    expect(target.evidenceList.innerHTML).not.toContain('<ul');
  });

  it('renders changed files, handoff evidence, and trace IDs as a semantic list', () => {
    const target = elements();
    const view = renderEvidenceView(target, [
      {
        id: 'T-1',
        handoff: {
          changedFiles: ['apps/dashboard/src/main.js'],
          evidence: ['test-result:vitest'],
          agentArts: { traceId: 'trace-1' },
        },
      },
      {
        id: 'T-2',
        handoff: {
          changedFiles: [],
          evidence: ['build-result:pass'],
          agentArts: { traceId: 'trace-2' },
        },
      },
    ]);

    expect(view.rows).toEqual([
      { task: 'T-1', kind: 'changed-files', value: 'apps/dashboard/src/main.js' },
      { task: 'T-1', kind: 'evidence', value: 'test-result:vitest' },
      { task: 'T-1', kind: 'trace', value: 'trace-1' },
      { task: 'T-2', kind: 'evidence', value: 'build-result:pass' },
      { task: 'T-2', kind: 'trace', value: 'trace-2' },
    ]);
    expect(view.traceCount).toBe(2);
    expect(view.evidenceCount).toBe(5);
    expect(view.summary).toBe('2 条 Trace · 5 条证据');
    expect(target.traceSummary.textContent).toBe('2 条 Trace · 5 条证据');
    expect(target.evidenceList.innerHTML).toContain('<ul class="evidence-rows"');
    expect(target.evidenceList.innerHTML.match(/<li class="evidence-row"/g)).toHaveLength(5);
    expect(target.evidenceList.innerHTML).toContain('test-result:vitest');
    expect(target.evidenceList.innerHTML).toContain('trace-2');
  });

  it('escapes XSS payloads so evidence remains inert text', () => {
    const target = elements();
    const payload = '<img src=x onerror=alert(1)>';
    const view = renderEvidenceView(target, [{
      id: payload,
      handoff: {
        changedFiles: [payload],
        evidence: [payload],
        agentArts: { traceId: payload },
      },
    }]);

    expect(view.rows).toHaveLength(3);
    expect(target.evidenceList.innerHTML).not.toContain(payload);
    expect(target.evidenceList.innerHTML).not.toContain('<img');
    expect(target.evidenceList.innerHTML.match(/&lt;img src=x onerror=alert\(1\)&gt;/g)).toHaveLength(6);
  });

  it('does not render unrelated handoff metadata', () => {
    const target = elements();
    renderEvidenceView(target, [{
      id: 'T-1',
      handoff: {
        summary: 'private summary',
        changedFiles: ['apps/dashboard/src/evidence.js'],
        evidence: ['test-result:vitest'],
        decisions: ['hidden reasoning'],
        risks: ['secret-risk'],
        agentArts: {
          traceId: 'trace-1',
          runtimeId: 'runtime-secret',
          model: 'model-secret',
          usage: { inputTokens: 123 },
        },
      },
    }]);

    expect(target.evidenceList.innerHTML).toContain('trace-1');
    expect(target.evidenceList.innerHTML).not.toContain('private summary');
    expect(target.evidenceList.innerHTML).not.toContain('hidden reasoning');
    expect(target.evidenceList.innerHTML).not.toContain('secret-risk');
    expect(target.evidenceList.innerHTML).not.toContain('runtime-secret');
    expect(target.evidenceList.innerHTML).not.toContain('model-secret');
    expect(target.evidenceList.innerHTML).not.toContain('inputTokens');
  });

  it('runs the evidence renderer as part of the render-all cycle', () => {
    const calls: string[] = [];
    const renderers = {
      renderHeader: vi.fn(() => calls.push('header')),
      renderStats: vi.fn(() => calls.push('stats')),
      renderOrg: vi.fn(() => calls.push('org')),
      renderTaskBoard: vi.fn(() => calls.push('tasks')),
      renderTaskDetail: vi.fn(() => calls.push('detail')),
      renderGates: vi.fn(() => calls.push('gates')),
      renderEvents: vi.fn(() => calls.push('events')),
      renderEvidence: vi.fn(() => {
        calls.push('evidence');
      }),
    };
    const target = elements();
    renderers.renderEvidence.mockImplementation(() => {
      calls.push('evidence');
      renderEvidenceView(target, []);
    });
    const renderAll = createRenderAll(renderers);

    renderAll();

    expect(renderers.renderEvidence).toHaveBeenCalledOnce();
    expect(calls).toEqual(['header', 'stats', 'org', 'tasks', 'detail', 'gates', 'events', 'evidence']);
    expect(target.evidenceList.innerHTML).toContain('尚未提交证据。');
  });

  it('builds the same view without requiring DOM elements', () => {
    const view = buildEvidenceView([]);

    expect(view).toMatchObject({
      rows: [],
      traceCount: 0,
      evidenceCount: 0,
      summary: '0 条 Trace · 0 条证据',
    });
  });
});
