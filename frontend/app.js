const API = window.APP_CONFIG.API_BASE + '/api/tasks';
const list = document.getElementById('task-list');
const form = document.getElementById('task-form');
const input = document.getElementById('task-input');
const errorBox = document.getElementById('error');
const empty = document.getElementById('empty');

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.hidden = !msg;
}

function render(tasks) {
  list.innerHTML = '';
  empty.hidden = tasks.length > 0;
  tasks.forEach((t) => {
    const li = document.createElement('li');
    const span = document.createElement('span');
    span.textContent = t.title;
    const btn = document.createElement('button');
    btn.textContent = 'Delete';
    btn.className = 'delete';
    btn.addEventListener('click', () => removeTask(t.id));
    li.append(span, btn);
    list.appendChild(li);
  });
}

async function loadTasks() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error('Server error ' + res.status);
    render(await res.json());
    showError('');
  } catch (err) {
    showError('Cannot reach the API: ' + err.message);
  }
}

async function addTask(title) {
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error('Server error ' + res.status);
    await loadTasks();
  } catch (err) {
    showError('Could not add task: ' + err.message);
  }
}

async function removeTask(id) {
  try {
    const res = await fetch(API + '/' + id, { method: 'DELETE' });
    if (!res.ok) throw new Error('Server error ' + res.status);
    await loadTasks();
  } catch (err) {
    showError('Could not delete task: ' + err.message);
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (title) {
    addTask(title);
    input.value = '';
  }
});

loadTasks();