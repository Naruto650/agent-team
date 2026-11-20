const params = new URLSearchParams(location.search);
const workflowId = params.get('workflowId') ?? 'WF-1';
const token = params.get('token') ?? '';
const connection = document.querySelector('#connection');
const workflow = document.querySelector('#workflow');
const eventCount = document.querySelector('#event-count');
const eventList = document.querySelector('#event-list');
let count = 0;

function setConnection(text, state) {
  connection.textContent = text;
  connection.dataset.state = state;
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

workflow.textContent = workflowId;
const source = new EventSource(
  `/events/stream?workflowId=${encodeURIComponent(workflowId)}&token=${encodeURIComponent(token)}`,
);

source.onopen = () => setConnection('已连接', 'live');
source.onerror = () => setConnection('已断开', 'offline');
source.onmessage = (message) => {
  try {
    addEvent(JSON.parse(message.data));
  } catch {
    setConnection('事件格式错误', 'offline');
  }
};
