const API = window.APP_CONFIG.API_BASE + '/api/notes';
const board = document.getElementById('board');
const form = document.getElementById('note-form');
const input = document.getElementById('note-input');
const errorBox = document.getElementById('error');
const empty = document.getElementById('empty');
const swatches = Array.from(document.querySelectorAll('.swatch'));

let notes = [];
let selectedColor = 'yellow';

function showError(msg) {
  errorBox.textContent = msg;
  errorBox.hidden = !msg;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// stable pseudo-random tilt per note, so it always leans the same way
function tiltFor(id) {
  return ((id * 47) % 11) - 5 + 'deg';
}

function render() {
  board.querySelectorAll('.note').forEach((el) => el.remove());
  empty.hidden = notes.length > 0;
  notes.forEach((note) => {
    // keep notes inside the visible board (e.g. after resizing)
    note.x = clamp(note.x, 0, Math.max(0, board.clientWidth - 210));
    note.y = clamp(note.y, 14, Math.max(14, board.clientHeight - 160));
    board.appendChild(buildNote(note));
  });
}

function buildNote(note) {
  const el = document.createElement('div');
  el.className = 'note';
  el.dataset.color = note.color;
  el.style.left = note.x + 'px';
  el.style.top = note.y + 'px';
  el.style.setProperty('--rot', tiltFor(note.id));

  const content = document.createElement('p');
  content.className = 'note-content';
  content.textContent = note.content;

  const remove = document.createElement('button');
  remove.className = 'remove';
  remove.type = 'button';
  remove.textContent = '✕';
  remove.title = 'rip it off';
  remove.addEventListener('click', () => deleteNote(note.id));

  el.append(content, remove);
  attachDrag(el, note);
  return el;
}

function attachDrag(el, note) {
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.remove')) return; // let the delete click through
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('dragging');

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = note.x;
    const origY = note.y;

    const onMove = (ev) => {
      note.x = clamp(origX + ev.clientX - startX, 0, board.clientWidth - el.offsetWidth);
      note.y = clamp(origY + ev.clientY - startY, 14, board.clientHeight - el.offsetHeight);
      el.style.left = note.x + 'px';
      el.style.top = note.y + 'px';
    };

    const onUp = () => {
      el.classList.remove('dragging');
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      savePosition(note);
    };

    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  });
}

async function loadNotes() {
  try {
    const res = await fetch(API);
    if (!res.ok) throw new Error('Server error ' + res.status);
    notes = await res.json();
    render();
    showError('');
  } catch (err) {
    showError('Cannot reach the API: ' + err.message);
  }
}

async function addNote(content) {
  try {
    const x = Math.round(30 + Math.random() * Math.max(0, board.clientWidth - 240));
    const y = Math.round(30 + Math.random() * Math.max(0, board.clientHeight - 200));
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content, color: selectedColor, x, y }),
    });
    if (!res.ok) throw new Error('Server error ' + res.status);
    notes.push(await res.json());
    render();
    showError('');
  } catch (err) {
    showError('Could not pin the note: ' + err.message);
  }
}

async function deleteNote(id) {
  try {
    const res = await fetch(API + '/' + id, { method: 'DELETE' });
    if (!res.ok) throw new Error('Server error ' + res.status);
    notes = notes.filter((n) => n.id !== id);
    render();
    showError('');
  } catch (err) {
    showError('Could not rip off the note: ' + err.message);
  }
}

async function savePosition(note) {
  try {
    const res = await fetch(API + '/' + note.id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ x: Math.round(note.x), y: Math.round(note.y) }),
    });
    if (!res.ok) throw new Error('Server error ' + res.status);
  } catch (err) {
    showError('Could not save the position: ' + err.message);
  }
}

swatches.forEach((s) => {
  s.addEventListener('click', () => {
    selectedColor = s.dataset.color;
    swatches.forEach((x) => x.classList.toggle('selected', x === s));
  });
});

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const content = input.value.trim();
  if (content) {
    addNote(content);
    input.value = '';
  }
});

// ctrl / cmd + enter pins too
input.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    form.requestSubmit();
  }
});

loadNotes();