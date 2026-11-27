'use strict';
const $ = id => document.getElementById(id);
const LABEL = { working: 'Working', broken: 'Broken', gone: 'No longer have it' };
let watches = [], editingId = null;

function cell(tr, text) { const td = document.createElement('td'); td.textContent = text; tr.appendChild(td); return td; }
function btn(text, fn) { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', fn); return b; }

async function refresh() {
  const r = await window.api.list();
  watches = r.ok ? r.data : [];
  watches.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const body = $('rows'); body.textContent = '';
  $('empty').hidden = watches.length > 0;
  for (const w of watches) {
    const tr = document.createElement('tr');
    if (w.status !== 'working') tr.className = 'inactive';
    cell(tr, w.name); cell(tr, w.battery || '—'); cell(tr, w.lastChanged || '—');
    const s = cell(tr, ''); const badge = document.createElement('span');
    badge.className = 'badge ' + w.status; badge.textContent = LABEL[w.status]; s.appendChild(badge);
    const a = cell(tr, ''); a.className = 'act';
    a.appendChild(btn('Edit', () => openForm(w)));
    a.appendChild(btn('Delete', () => askDelete(w)));
    body.appendChild(tr);
  }
}

function openForm(w) {
  editingId = w ? w.id : null;
  $('formTitle').textContent = w ? 'Edit watch' : 'Add watch';
  $('fName').value = w ? w.name : ''; $('fBattery').value = w ? w.battery : '';
  $('fDate').value = w ? w.lastChanged : ''; $('fStatus').value = w ? w.status : 'working';
  $('err').textContent = ''; $('formDlg').showModal(); $('fName').focus();
}

$('addBtn').addEventListener('click', () => openForm(null));
$('cancelBtn').addEventListener('click', () => $('formDlg').close());
$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const data = { name: $('fName').value, battery: $('fBattery').value, lastChanged: $('fDate').value, status: $('fStatus').value };
  const r = editingId ? await window.api.update(editingId, data) : await window.api.add(data);
  if (!r.ok) { $('err').textContent = r.error; return; }
  $('formDlg').close(); refresh();
});

let pendingId = null;
function askDelete(w) { pendingId = w.id; $('confirmMsg').textContent = 'Delete "' + w.name + '"? This cannot be undone.'; $('confirmDlg').showModal(); }
$('noBtn').addEventListener('click', () => $('confirmDlg').close());
$('yesBtn').addEventListener('click', async () => { $('confirmDlg').close(); await window.api.remove(pendingId); refresh(); });
refresh();
