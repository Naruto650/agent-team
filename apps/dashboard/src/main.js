const params = new URLSearchParams(location.search);
const workflowId = params.get('workflowId') ?? 'WF-1';
const token = params.get('token') ?? '';
const connection = document.querySelector('#connection');
const workflowStatus = document.querySelector('#workflow-status');
const workflowGoal = document.querySelector('#workflow-goal');
const taskList = document.querySelector('#task-list');
const eventCount = document.querySelector('#event-count');
const eventList = document.querySelector('#event-list');
let count = 0;

function authQuery() {
  return `workflowId=${encodeURIComponent(workflowId)}&token=${encodeURIComponent(token)}`;
}

function setConnection(text, state) {
  connection.textContent = text;
  connection.dataset.state = state;
}

function renderTasks(tasks) {
  if (!tasks || tasks.length === 0) {
    taskList.innerHTML = '<li class="empty">还没有任务。</li>';
    return;
  }

  taskList.innerHTML = tasks.map((task) => `
    <li class="task-item">
      <div class="task-topline">
        <span class="task-id">${task.id}</span>
        <span class="task-status" data-status="${task.status}">${task.status}</span>
      </div>
      <div class="task-goal">${task.goal}</div>
      <div class="task-meta">${task.department} / ${task.team}</div>
    </li>
  `).join('');
}

async function loadSnapshot() {
  const response = await fetch(`/snapshot?${authQuery()}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error('snapshot failed');
  }
  const body = await response.json();
  const workflow = body.snapshot?.workflow;
  if (workflow) {
    workflowStatus.textContent = workflow.status;
    workflowStatus.dataset.status = workflow.status;
    workflowGoal.textContent = workflow.goal;
    renderTasks(body.snapshot.tasks ?? workflow.tasks ?? []);
  }
}

function addEvent(event) {
  if (count === 0) {
    eventList.innerHTML = '';
  }
  const item = document.createElement('li');
  item.className = 'event-item';
  item.innerHTML = `
    <div class="event-type">${event.type}</div>
    <div class="event-summary">${event.payload?.summary ?? event.summary ?? ''}</div>
    <div class="event-time">${event.ts ?? ''}</div>
  `;
  eventList.prepend(item);
  count += 1;
  eventCount.textContent = String(count);
}

loadSnapshot().catch(() => setConnection('快照加载失败', 'offline'));

const source = new EventSource(`/events/stream?${authQuery()}`);
source.onopen = () => setConnection('已连接', 'live');
source.onerror = () => setConnection('已断开', 'offline');
source.onmessage = (message) => {
  try {
    addEvent(JSON.parse(message.data));
    void loadSnapshot().catch(() => undefined);
  } catch {
    setConnection('事件格式错误', 'offline');
  }
};
