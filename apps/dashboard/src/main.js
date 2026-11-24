const params = new URLSearchParams(location.search);
const workflowId = params.get('workflowId') ?? '';
const token = params.get('token') ?? '';

const elements = {
  connection: document.querySelector('#connection'),
  workflowStatus: document.querySelector('#workflow-status'),
  workflowGoal: document.querySelector('#workflow-goal'),
  workflowId: document.querySelector('#workflow-id'),
  taskCount: document.querySelector('#task-count'),
  reviewCount: document.querySelector('#review-count'),
  integrationCount: document.querySelector('#integration-count'),
  eventCount: document.querySelector('#event-count'),
  goalShort: document.querySelector('#goal-short'),
  orgChart: document.querySelector('#org-chart'),
  orgSummary: document.querySelector('#org-summary'),
  taskBoard: document.querySelector('#task-board'),
  taskSummary: document.querySelector('#task-summary'),
  taskDetail: document.querySelector('#task-detail'),
  gateStrip: document.querySelector('#gate-strip'),
  gateSummary: document.querySelector('#gate-summary'),
  eventTimeline: document.querySelector('#event-timeline'),
  evidenceList: document.querySelector('#evidence-list'),
  traceSummary: document.querySelector('#trace-summary'),
};

let snapshot = null;
let events = [];
let selectedTaskId = null;

function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function authQuery() {
  const query = new URLSearchParams();
  if (workflowId) query.set('workflowId', workflowId);
  if (token) query.set('token', token);
  return query.toString();
}

function setConnection(label, state) {
  elements.connection.textContent = label;
  elements.connection.dataset.state = state;
}

function workflowLabel(status) {
  return {
    draft: '草稿',
    planning: '规划中',
    awaiting_approval: '待确认',
    running: '执行中',
    reviewing: '审查中',
    integrating: '整合中',
    done: '已交付',
    blocked: '阻塞',
    failed: '失败',
  }[status] ?? status ?? '未知';
}

function taskLabel(status) {
  return {
    pending: '待命',
    running: '进行中',
    completed: '已完成',
    failed: '失败',
    blocked: '阻塞',
  }[status] ?? status ?? '待命';
}

function formatTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function currentWorkflow() {
  return snapshot?.workflow ?? null;
}

function currentTasks() {
  return snapshot?.tasks ?? snapshot?.workflow?.tasks ?? [];
}

function departmentsFor(workflow, tasks) {
  if (Array.isArray(workflow?.plan?.departments) && workflow.plan.departments.length > 0) {
    return workflow.plan.departments.map((department) => ({
      ...department,
      tasks: tasks.filter((task) => task.department === department.id),
    }));
  }
  const groups = new Map();
  for (const task of tasks) {
    if (!groups.has(task.department)) {
      groups.set(task.department, { id: task.department, name: task.department, tasks: [] });
    }
    groups.get(task.department).tasks.push(task);
  }
  return [...groups.values()];
}

function aggregateStatus(tasks, fallback = 'pending') {
  if (tasks.some((task) => task.status === 'failed')) return 'failed';
  if (tasks.some((task) => task.status === 'running')) return 'running';
  if (tasks.length > 0 && tasks.every((task) => task.status === 'completed')) return 'completed';
  return fallback;
}

function renderHeader() {
  const workflow = currentWorkflow();
  if (!workflow) return;
  elements.workflowStatus.textContent = workflowLabel(workflow.status);
  elements.workflowStatus.dataset.status = workflow.status;
  elements.workflowGoal.textContent = workflow.goal || 'Untitled workflow';
  elements.workflowId.textContent = `WF ${workflow.id}`;
  elements.goalShort.textContent = workflow.goal || 'Untitled workflow';
}

function renderStats() {
  const workflow = currentWorkflow();
  const tasks = currentTasks();
  const completed = tasks.filter((task) => task.status === 'completed').length;
  elements.taskCount.textContent = `${completed} / ${tasks.length}`;
  elements.reviewCount.textContent = String(workflow?.reviews?.length ?? 0);
  elements.integrationCount.textContent = String(workflow?.integrations?.length ?? 0);
  elements.eventCount.textContent = String(events.length);
}

function renderOrg() {
  const workflow = currentWorkflow();
  const tasks = currentTasks();
  const departments = departmentsFor(workflow, tasks);
  elements.orgSummary.textContent = `${departments.length} 个部 · ${tasks.length} 个队`;

  if (!workflow) {
    elements.orgChart.innerHTML = '<div class="empty-state">还没有工作流数据。</div>';
    return;
  }

  const commanderStatus = workflow.status === 'done'
    ? 'completed'
    : workflow.status === 'blocked' || workflow.status === 'failed'
      ? 'failed'
      : 'running';

  const departmentMarkup = departments.map((department) => {
    const status = aggregateStatus(department.tasks);
    const teams = department.tasks.length
      ? department.tasks.map((task) => `
          <button class="team-node" type="button" data-task-id="${esc(task.id)}" data-status="${esc(task.status)}">
            <strong>${esc(task.team || task.goal)}</strong>
            <span>${esc(taskLabel(task.status))} · ${esc(task.goal)}</span>
          </button>
        `).join('')
      : '<div class="empty-state" style="min-height:46px">尚未派遣队</div>';

    return `
      <div class="org-department">
        <div class="org-node" data-status="${esc(status)}">
          <strong>${esc(department.name || department.id)}</strong>
          <span>${department.tasks.length} 个队 · ${esc(taskLabel(status))}</span>
        </div>
        <div class="org-teams">${teams}</div>
      </div>
    `;
  }).join('');

  elements.orgChart.innerHTML = `
    <div class="org-commander">
      <div class="org-node" data-status="${esc(commanderStatus)}">
        <strong>总指挥</strong>
        <span>${esc(workflowLabel(workflow.status))}</span>
      </div>
    </div>
    <div class="org-departments">${departmentMarkup}</div>
  `;
}

function renderTaskBoard() {
  const tasks = currentTasks();
  elements.taskSummary.textContent = `${tasks.length} 个任务`;
  const lanes = [
    ['pending', '待命'],
    ['running', '进行中'],
    ['completed', '已完成'],
    ['failed', '异常'],
  ];

  if (tasks.length === 0) {
    elements.taskBoard.innerHTML = '<div class="empty-state">还没有任务。</div>';
    return;
  }

  elements.taskBoard.innerHTML = lanes.map(([status, label]) => {
    const laneTasks = tasks.filter((task) => task.status === status);
    const rows = laneTasks.length
      ? laneTasks.map((task) => `
          <button class="task-row" type="button" data-task-id="${esc(task.id)}" data-status="${esc(task.status)}" aria-pressed="${selectedTaskId === task.id}">
            <strong>${esc(task.goal)}</strong>
            <span>${esc(task.department)} / ${esc(task.team)}</span>
          </button>
        `).join('')
      : '<div class="empty-state" style="min-height:46px">—</div>';

    return `
      <div class="task-lane">
        <div class="task-lane-head"><span>${label}</span><strong>${laneTasks.length}</strong></div>
        <div class="task-lane-list">${rows}</div>
      </div>
    `;
  }).join('');
}

function chipList(values) {
  if (!Array.isArray(values) || values.length === 0) return '<p>未指定</p>';
  return `<div class="scope-list">${values.map((value) => `<span class="scope-chip">${esc(value)}</span>`).join('')}</div>`;
}

function bulletList(values, emptyText = '无') {
  if (!Array.isArray(values) || values.length === 0) return `<p>${emptyText}</p>`;
  return `<ul>${values.map((value) => `<li>${esc(value)}</li>`).join('')}</ul>`;
}

function renderTaskDetail() {
  const tasks = currentTasks();
  const task = tasks.find((item) => item.id === selectedTaskId) ?? tasks[0] ?? null;
  if (!task) {
    elements.taskDetail.innerHTML = '<div class="empty-state">点击任务查看详情。</div>';
    return;
  }
  selectedTaskId = task.id;
  const handoff = task.handoff;
  elements.taskDetail.innerHTML = `
    <h3 class="detail-title">${esc(task.goal)}</h3>
    <p class="detail-subtitle">${esc(task.department)} / ${esc(task.team)} · ${esc(task.id)}</p>
    <span class="detail-status">${esc(taskLabel(task.status))}</span>
    <div class="detail-grid">
      <div class="detail-block">
        <h3>写入范围</h3>
        ${chipList(task.writeScope)}
      </div>
      <div class="detail-block">
        <h3>验收标准</h3>
        ${bulletList(task.acceptance)}
      </div>
      <div class="detail-block">
        <h3>施工交接</h3>
        ${handoff ? `
          <div class="handoff-panel">
            <p>${esc(handoff.summary || '已提交交接')}</p>
            <small>${esc(handoff.evidence?.length ?? 0)} 项证据 · ${esc(handoff.risks?.length ?? 0)} 项风险</small>
          </div>
        ` : '<p>尚未提交交接单。</p>'}
      </div>
    </div>
  `;
}

function gateState(definition, workflow) {
  if (!workflow) return 'pending';
  const reviews = workflow.reviews ?? [];
  const integrations = workflow.integrations ?? [];
  if (definition.kind === 'review') {
    if (reviews.some((item) => item.scope === definition.scope && item.result === 'failed')) return 'failed';
    if (reviews.some((item) => item.scope === definition.scope && item.result === 'passed')) return 'passed';
  } else {
    if (integrations.some((item) => item.scope === definition.scope && item.result === 'failed')) return 'failed';
    if (integrations.some((item) => item.scope === definition.scope && item.result === 'completed')) return 'passed';
  }
  return ['running', 'reviewing', 'integrating'].includes(workflow.status) ? 'active' : 'pending';
}

function renderGates() {
  const workflow = currentWorkflow();
  const definitions = [
    { label: '队内自检', detail: '施工队自检', kind: 'review', scope: 'team' },
    { label: '部门审查', detail: '部门质量门', kind: 'review', scope: 'department' },
    { label: '部门整合', detail: '多队合成', kind: 'integration', scope: 'department' },
    { label: '项目总整合', detail: '多部合成', kind: 'integration', scope: 'project' },
    { label: '总指挥终审', detail: '最终交付门', kind: 'review', scope: 'final' },
  ];
  const states = definitions.map((definition) => gateState(definition, workflow));
  const passed = states.filter((state) => state === 'passed').length;
  elements.gateSummary.textContent = `${passed} / ${definitions.length} 已通过`;
  elements.gateStrip.innerHTML = definitions.map((definition, index) => `
    <div class="gate" data-state="${states[index]}">
      <strong>${esc(definition.label)}</strong>
      <span>${esc(definition.detail)}</span>
    </div>
  `).join('');
}

function eventTone(type) {
  if (type.includes('review')) return 'review';
  if (type.includes('integration')) return 'integration';
  if (type.includes('completed') || type.includes('done')) return 'completed';
  if (type.includes('failed') || type.includes('blocked')) return 'failed';
  return 'default';
}

function eventSummary(event) {
  const payload = event.payload ?? {};
  const value = payload.summary ?? payload.message ?? payload.goal ?? payload.taskId ?? payload.targetId;
  if (value) return String(value);
  try {
    return JSON.stringify(payload).slice(0, 120);
  } catch {
    return '';
  }
}

function renderEvents() {
  const visible = [...events].slice(-40).reverse();
  elements.eventCount.textContent = String(events.length);
  if (visible.length === 0) {
    elements.eventTimeline.innerHTML = '<div class="empty-state">还没有事件。</div>';
    return;
  }
  elements.eventTimeline.innerHTML = visible.map((event, index) => `
    <div class="event-row" data-tone="${eventTone(event.type)}" style="animation-delay:${Math.min(index * 14, 120)}ms">
      <span class="event-type">${esc(event.type)}</span>
      <span class="event-time">${esc(formatTime(event.ts))}</span>
      <span class="event-summary">${esc(eventSummary(event))}</span>
    </div>
  `).join('');
}

function renderEvidence() {
  const tasks = currentTasks();
  const evidenceRows = tasks.flatMap((task) => {
    const handoff = task.handoff ?? {};
    const trace = handoff.agentArts?.traceId;
    return [
      ...(handoff.changedFiles ?? []).map((file) => ({ task: task.id, kind: 'changed-files', value: file })),
      ...(handoff.evidence ?? []).map((value) => ({ task: task.id, kind: 'evidence', value })),
      ...(trace ? [{ task: task.id, kind: 'trace', value: trace }] : []),
    ];
  });

  const traces = evidenceRows.filter((row) => row.kind === 'trace');
  elements.traceSummary.textContent = `${traces.length} 条 Trace · ${evidenceRows.length} 条证据`;

  if (evidenceRows.length === 0) {
    elements.evidenceList.innerHTML = '<div class="empty-state">尚未提交证据。</div>';
    return;
  }

  elements.evidenceList.innerHTML = evidenceRows.map((row) => `
    <div class="evidence-row" data-kind="${esc(row.kind)}">
      <span class="evidence-task">${esc(row.task)}</span>
      <span class="evidence-kind">${esc(row.kind)}</span>
      <span class="evidence-value">${esc(row.value)}</span>
    </div>
  `).join('');
}

function renderAll() {
  renderHeader();
  renderStats();
  renderOrg();
  renderTaskBoard();
  renderTaskDetail();
  renderGates();
  renderEvents();
  renderEvidence();
}

function selectTask(taskId) {
  selectedTaskId = taskId;
  renderTaskBoard();
  renderTaskDetail();
  const row = elements.taskBoard.querySelector(`[data-task-id="${CSS.escape(taskId)}"]`);
  row?.setAttribute('aria-pressed', 'true');
}

elements.taskBoard.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-task-id]');
  if (trigger) selectTask(trigger.dataset.taskId);
});

elements.orgChart.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-task-id]');
  if (trigger) selectTask(trigger.dataset.taskId);
});

async function loadSnapshot() {
  const response = await fetch(`/snapshot?${authQuery()}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(`snapshot ${response.status}`);
  const body = await response.json();
  snapshot = body.snapshot ?? body;
  if (Array.isArray(snapshot.events)) {
    events = snapshot.events;
  }
  if (!selectedTaskId && currentTasks().length > 0) selectedTaskId = currentTasks()[0].id;
  renderAll();
}

async function loadEvents() {
  const query = new URLSearchParams();
  if (workflowId) query.set('workflowId', workflowId);
  const response = await fetch(`/events?${query.toString()}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(`events ${response.status}`);
  const body = await response.json();
  events = body.events ?? [];
  renderEvents();
}

setConnection('同步中', 'connecting');
Promise.all([loadSnapshot(), loadEvents()])
  .then(() => setConnection('已连接', 'connected'))
  .catch(() => setConnection('连接失败', 'offline'));

const source = new EventSource(`/events/stream?${authQuery()}`);
source.onopen = () => setConnection('已连接', 'connected');
source.onerror = () => setConnection('已断开', 'offline');
source.onmessage = (message) => {
  try {
    const event = JSON.parse(message.data);
    if (!events.some((item) => item.eventId === event.eventId)) events.push(event);
    renderEvents();
    renderStats();
    void loadSnapshot().catch(() => undefined);
  } catch {
    setConnection('事件格式错误', 'offline');
  }
};
