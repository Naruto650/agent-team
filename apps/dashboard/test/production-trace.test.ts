import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  buildProductionTraceView,
  renderProductionTraceView,
} from '../src/production-trace.js';

async function productionTrace() {
  return JSON.parse(
    await readFile(
      fileURLToPath(new URL('../data/agentarts-production-trace.json', import.meta.url)),
      'utf8',
    ),
  );
}

function elements() {
  return {
    productionTrace: { innerHTML: '' },
    productionTraceSummary: { textContent: '' },
  };
}

describe('mission control production trace', () => {
  it('renders the archived production invocation and chain', async () => {
    const data = await productionTrace();
    const view = buildProductionTraceView(data);

    expect(view.summary).toBe('STATUS_CODE_OK · 10 spans · 9/10 节点执行 · 60.5s');
    expect(view.rows).toContainEqual({
      label: 'Trace ID',
      value: 'be16c486622053c271a656b41c1fde56',
    });
    expect(view.rows).toContainEqual({
      label: 'Execution ID',
      value: 'aeca7c20-0760-4c3b-acc2-c339223c9674',
    });
    expect(view.chain).toHaveLength(10);
    expect(view.markup).toContain('__GATE_PASS__');
    expect(view.markup).toContain('data-executed="false"');
    expect(view.markup).toContain('Project Department Evidence - Blocked Result');
    expect(view.markup).toContain('runtime_validation=passed');
    expect(view.markup).toContain('artifact_validation=passed');
    expect(view.markup).toContain(
      'sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b',
    );
    expect(view.markup).toContain('运行时验证');
    expect(view.markup).toContain('产物验证');
    expect(view.markup).toContain('调用链节点顺序来自已部署的');
  });

  it('renders an empty state when no trace is available', () => {
    const view = buildProductionTraceView(null);

    expect(view.summary).toBe('0 条生产 trace');
    expect(view.rows).toEqual([]);
    expect(view.chain).toEqual([]);
    expect(view.markup).toContain('尚未接入生产 trace');
  });

  it('escapes untrusted trace values', async () => {
    const data = await productionTrace();
    const payload = '<img src=x onerror=alert(1)>';
    data.invocation.traceId = payload;
    data.workflow.name = payload;
    data.truthBoundary = payload;

    const view = buildProductionTraceView(data);

    expect(view.markup).not.toContain(payload);
    expect(view.markup).not.toContain('<img');
    expect(view.markup).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('renders into the production trace surface', async () => {
    const target = elements();
    const view = renderProductionTraceView(target, await productionTrace());

    expect(target.productionTraceSummary.textContent).toBe(view.summary);
    expect(target.productionTrace.innerHTML).toContain('trace-chain');
    expect(target.productionTrace.innerHTML).toContain(
      'be16c486622053c271a656b41c1fde56',
    );
  });
});
