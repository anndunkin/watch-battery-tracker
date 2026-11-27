'use strict';
const $ = id => document.getElementById(id);
const { POWER_LABEL, LABEL, filterWatches, sortWatches, filterHistory, sortHistory } = window.View;
let watches = [], editingId = null;
const sort = { key: 'name', dir: 'asc' };
const hsort = { key: 'date', dir: 'desc' };
let histId = null;

function cell(tr, text) { const td = document.createElement('td'); td.textContent = text; tr.appendChild(td); return td; }
function btn(text, fn) { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', fn); return b; }
const byId = id => watches.find(w => w.id === id);

async function refresh() {
  const r = await window.api.list();
  watches = r.ok ? r.data : [];
  render(); if ($('histDlg').open) renderHistory();
}

function render() {
  $('sortKey').value = sort.key;
  $('sortDir').textContent = sort.dir === 'asc' ? 'Ascending' : 'Descending';
  document.querySelectorAll('th[data-key]').forEach(th => {
    th.className = th.dataset.key === sort.key ? 'sorted ' + sort.dir : '';
  });
  const shown = sortWatches(filterWatches(watches, $('search').value), sort.key, sort.dir);
  const body = $('rows'); body.textContent = '';
  const empty = $('empty'); empty.hidden = shown.length > 0;
  empty.textContent = watches.length ? 'No watches match your search.' : 'No watches yet. Choose Add watch to begin.';
  for (const w of shown) {
    const tr = document.createElement('tr');
    if (w.status !== 'working') tr.className = 'inactive';
    const wound = w.power !== 'battery';
    cell(tr, w.name); cell(tr, wound ? POWER_LABEL[w.power] : (w.battery || '—')); cell(tr, wound ? 'N/A' : (w.lastChanged || '—'));
    const s = cell(tr, ''); const badge = document.createElement('span');
    badge.className = 'badge ' + w.status; badge.textContent = LABEL[w.status]; s.appendChild(badge);
    const a = cell(tr, ''); a.className = 'act';
    if (!wound) a.appendChild(btn('History', () => openHistory(w.id)));
    a.appendChild(btn('Edit', () => openForm(w)));
    a.appendChild(btn('Delete', () => askDelete('Delete watch?', 'Delete "' + w.name + '" and its history? This cannot be undone.', () => window.api.remove(w.id))));
    body.appendChild(tr);
  }
}

$('search').addEventListener('input', render);
$('sortKey').addEventListener('change', e => { sort.key = e.target.value; render(); });
$('sortDir').addEventListener('click', () => { sort.dir = sort.dir === 'asc' ? 'desc' : 'asc'; render(); });
document.querySelectorAll('th[data-key]').forEach(th => th.addEventListener('click', () => {
  if (sort.key === th.dataset.key) sort.dir = sort.dir === 'asc' ? 'desc' : 'asc'; else { sort.key = th.dataset.key; sort.dir = 'asc'; }
  render();
}));

function togglePower() { $('batteryFields').hidden = $('fPower').value !== 'battery'; }
$('fPower').addEventListener('change', togglePower);
function openForm(w) {
  editingId = w ? w.id : null;
  $('formTitle').textContent = w ? 'Edit watch' : 'Add watch';
  $('fName').value = w ? w.name : ''; $('fBattery').value = w ? w.battery : '';
  $('fDate').value = w ? w.lastChanged : ''; $('fStatus').value = w ? w.status : 'working';
  $('fPower').value = w ? w.power : 'battery'; togglePower();
  $('err').textContent = ''; $('formDlg').showModal(); $('fName').focus();
}
$('addBtn').addEventListener('click', () => openForm(null));
$('cancelBtn').addEventListener('click', () => $('formDlg').close());
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = { name: $('fName').value, battery: $('fBattery').value, lastChanged: $('fDate').value, status: $('fStatus').value, power: $('fPower').value };
  const r = editingId ? await window.api.update(editingId, data) : await window.api.add(data);
  if (!r.ok) { $('err').textContent = r.error; return; }
  $('formDlg').close(); refresh();
});

// History
function openHistory(id) {
  histId = id; $('hSearch').value = ''; $('hErr').textContent = ''; $('hDate').value = '';
  $('hBattery').value = byId(id).battery;
  $('histDlg').showModal(); renderHistory();
}
function renderHistory() {
  const w = byId(histId); if (!w) { $('histDlg').close(); return; }
  $('histTitle').textContent = 'Battery history: ' + w.name;
  $('hSortKey').value = hsort.key;
  $('hSortDir').textContent = hsort.dir === 'desc' ? (hsort.key === 'date' ? 'Newest first' : 'Z–A') : (hsort.key === 'date' ? 'Oldest first' : 'A–Z');
  const shown = sortHistory(filterHistory(w.history, $('hSearch').value), hsort.key, hsort.dir);
  const body = $('hRows'); body.textContent = '';
  $('hEmpty').hidden = shown.length > 0;
  $('hEmpty').textContent = w.history.length ? 'No history matches your search.' : 'No battery changes recorded yet.';
  for (const h of shown) {
    const tr = document.createElement('tr');
    cell(tr, h.date); cell(tr, h.battery || '—');
    const a = cell(tr, '');
    a.appendChild(btn('Delete', () => askDelete('Delete history entry?', 'Delete the change on ' + h.date + '? This cannot be undone.', () => window.api.removeChange(w.id, h.id))));
    body.appendChild(tr);
  }
}
$('hSearch').addEventListener('input', renderHistory);
$('hSortKey').addEventListener('change', e => { hsort.key = e.target.value; hsort.dir = e.target.value === 'date' ? 'desc' : 'asc'; renderHistory(); });
$('hSortDir').addEventListener('click', () => { hsort.dir = hsort.dir === 'asc' ? 'desc' : 'asc'; renderHistory(); });
$('hClose').addEventListener('click', () => $('histDlg').close());
$('hAdd').addEventListener('click', async () => {
  const r = await window.api.addChange(histId, { date: $('hDate').value, battery: $('hBattery').value });
  if (!r.ok) { $('hErr').textContent = r.error; return; }
  $('hErr').textContent = ''; $('hDate').value = ''; refresh();
});

// Confirmation
let pending = null;
function askDelete(title, msg, fn) {
  pending = fn; $('confirmTitle').textContent = title; $('confirmMsg').textContent = msg; $('confirmDlg').showModal();
}
$('noBtn').addEventListener('click', () => $('confirmDlg').close());
$('yesBtn').addEventListener('click', async () => { $('confirmDlg').close(); if (pending) await pending(); pending = null; refresh(); });
refresh();
