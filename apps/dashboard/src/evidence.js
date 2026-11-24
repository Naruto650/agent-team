const EMPTY_EVIDENCE = '<div class="empty-state">尚未提交证据。</div>';

function values(value) {
  return Array.isArray(value) ? value : [];
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

export function buildEvidenceView(tasks) {
  const evidenceRows = (Array.isArray(tasks) ? tasks : []).flatMap((task) => {
    const handoff = task.handoff ?? {};
    const trace = handoff.agentArts?.traceId;
    return [
      ...values(handoff.changedFiles).map((file) => ({ task: task.id, kind: 'changed-files', value: file })),
      ...values(handoff.evidence).map((value) => ({ task: task.id, kind: 'evidence', value })),
      ...(trace ? [{ task: task.id, kind: 'trace', value: trace }] : []),
    ];
  });
  const traceCount = evidenceRows.filter((row) => row.kind === 'trace').length;
  const summary = `${traceCount} 条 Trace · ${evidenceRows.length} 条证据`;
  const markup = evidenceRows.length === 0
    ? EMPTY_EVIDENCE
    : `<ul class="evidence-rows" aria-label="AgentArts 证据">${evidenceRows.map((row) => `
        <li class="evidence-row" data-kind="${escapeHtml(row.kind)}">
          <span class="evidence-task">${escapeHtml(row.task)}</span>
          <span class="evidence-kind">${escapeHtml(row.kind)}</span>
          <span class="evidence-value">${escapeHtml(row.value)}</span>
        </li>
      `).join('')}</ul>`;

  return {
    rows: evidenceRows,
    traceCount,
    evidenceCount: evidenceRows.length,
    summary,
    markup,
  };
}

export function renderEvidenceView(elements, tasks) {
  const view = buildEvidenceView(tasks);
  if (elements.traceSummary.textContent !== view.summary) {
    elements.traceSummary.textContent = view.summary;
  }
  elements.evidenceList.innerHTML = view.markup;
  return view;
}

export function createRenderAll(renderers) {
  return function renderAll() {
    renderers.renderHeader();
    renderers.renderStats();
    renderers.renderOrg();
    renderers.renderTaskBoard();
    renderers.renderTaskDetail();
    renderers.renderGates();
    renderers.renderEvents();
    renderers.renderEvidence();
  };
}
