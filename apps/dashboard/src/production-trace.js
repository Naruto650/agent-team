import { escapeHtml } from './evidence.js';

const EMPTY_TRACE = '<div class="empty-state">尚未接入生产 trace。</div>';

function text(value, fallback = '—') {
  if (value === undefined || value === null || value === '') return fallback;
  return String(value);
}

function formatDuration(value) {
  if (!Number.isFinite(value)) return '—';
  if (value < 1000) return `${value}ms`;
  return `${(value / 1000).toFixed(1)}s`;
}

function formatTime(value) {
  if (!Number.isFinite(value)) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'medium',
    timeZone: 'Asia/Shanghai',
  }).format(date);
}

function metadataRows(data) {
  const invocation = data.invocation ?? {};
  const workflow = data.workflow ?? {};
  const trace = data.trace ?? {};
  return [
    { label: 'Trace ID', value: text(invocation.traceId) },
    { label: 'Execution ID', value: text(invocation.executionId) },
    { label: 'Session ID', value: text(invocation.sessionId) },
    { label: 'Workflow', value: text(workflow.name) },
    { label: 'Resource ID', value: text(workflow.resourceId) },
    { label: '耗时', value: formatDuration(invocation.durationMs) },
    { label: 'Trace 状态', value: text(trace.statusCode) },
    { label: 'HTTP', value: text(invocation.httpStatus) },
    { label: '开始时间', value: formatTime(invocation.startedAt) },
    { label: '证据来源', value: text(data.source) },
    { label: '工作流定义', value: text(data.workflowDefinition) },
    {
      label: '模型服务',
      value: Array.isArray(trace.modelServiceIds) && trace.modelServiceIds.length > 0
        ? trace.modelServiceIds.join(', ')
        : '—',
    },
  ];
}

function spanTypeMarkup(data) {
  const spanTypes = data.trace?.spanTypes ?? {};
  const entries = Object.entries(spanTypes);
  if (entries.length === 0) return '<p class="trace-truth">未提供 span 类型统计。</p>';
  return `<div class="trace-span-types" aria-label="Trace span 类型统计">${entries.map(([type, count]) => `
    <span class="trace-span-type"><strong>${escapeHtml(count)}</strong> ${escapeHtml(type)}</span>
  `).join('')}</div>`;
}

function gateMarkup(result) {
  const gates = [
    {
      label: '业务决策',
      value: text(result.decision, 'UNKNOWN'),
      state: result.decision === '__GATE_PASS__' ? 'passed' : 'pending',
    },
    {
      label: '拓扑验证',
      value: text(result.topologyValidation, 'not_provided'),
      state: result.topologyValidation === 'passed' ? 'passed' : 'pending',
    },
    {
      label: '运行时验证',
      value: text(result.runtimeValidation, 'not_provided'),
      state: result.runtimeValidation === 'passed' ? 'passed' : 'pending',
    },
    {
      label: '产物验证',
      value: text(result.artifactValidation, 'not_provided'),
      state: result.artifactValidation === 'passed' ? 'passed' : 'pending',
    },
    {
      label: '产物哈希',
      value: text(result.finalArtifactHash, 'not_provided'),
      state: result.finalArtifactHash && result.finalArtifactHash !== 'not_provided'
        ? 'passed'
        : 'pending',
    },
  ];
  return `<div class="trace-gates" aria-label="生产验收真值边界">${gates.map((gate) => `
    <div class="trace-gate" data-state="${gate.state}">
      <span>${escapeHtml(gate.label)}</span>
      <strong>${escapeHtml(gate.value)}</strong>
    </div>
  `).join('')}</div>`;
}

function chainMarkup(data) {
  const chain = Array.isArray(data.chain) ? data.chain : [];
  if (chain.length === 0) return '<p class="trace-truth">未提供调用链。</p>';
  return `<ol class="trace-chain" aria-label="生产调用链">${chain.map((step) => {
    const executed = step.executed !== false;
    const note = step.note ? `<small>${escapeHtml(step.note)}</small>` : '';
    return `
      <li class="trace-step" data-executed="${executed}" data-path="${escapeHtml(step.path ?? 'pass')}">
        <strong>${escapeHtml(text(step.name))}</strong>
        <span>${escapeHtml(text(step.type))}${executed ? '' : ' · 未触发'}</span>
        ${note}
      </li>
    `;
  }).join('')}</ol>`;
}

export function buildProductionTraceView(data) {
  if (!data || !data.invocation || !data.trace) {
    return {
      summary: '0 条生产 trace',
      markup: EMPTY_TRACE,
      rows: [],
      chain: [],
    };
  }

  const result = data.businessResult ?? {};
  const rows = metadataRows(data);
  const trace = data.trace;
  const nodeCoverage = Number.isFinite(trace.executedNodeCount) && Number.isFinite(trace.definitionNodeCount)
    ? ` · ${trace.executedNodeCount}/${trace.definitionNodeCount} 节点执行`
    : '';
  const summary = `${text(trace.statusCode)} · ${text(trace.spanCount)} spans${nodeCoverage} · ${formatDuration(data.invocation.durationMs)}`;
  const decision = text(result.decision, 'UNKNOWN');
  const truthBoundary = text(data.truthBoundary, '未提供真值边界。');

  const markup = `
    <div class="trace-banner" data-decision="${escapeHtml(decision)}">
      <div>
        <span class="trace-kicker">真实生产调用 · 只读证据</span>
        <strong>${escapeHtml(decision)}</strong>
      </div>
      <p>${escapeHtml(truthBoundary)}</p>
    </div>
    <dl class="trace-meta" aria-label="生产 trace 元数据">
      ${rows.map((row) => `
        <div>
          <dt>${escapeHtml(row.label)}</dt>
          <dd>${escapeHtml(row.value)}</dd>
        </div>
      `).join('')}
    </dl>
    ${gateMarkup(result)}
    ${spanTypeMarkup(data)}
    ${chainMarkup(data)}
    <p class="trace-truth">${escapeHtml(text(data.chainSource, '未提供调用链来源说明。'))}</p>
  `;

  return {
    summary,
    markup,
    rows,
    chain: Array.isArray(data.chain) ? data.chain : [],
  };
}

export function renderProductionTraceView(elements, data) {
  const view = buildProductionTraceView(data);
  if (elements.productionTraceSummary && elements.productionTraceSummary.textContent !== view.summary) {
    elements.productionTraceSummary.textContent = view.summary;
  }
  if (elements.productionTrace) {
    elements.productionTrace.innerHTML = view.markup;
  }
  return view;
}
