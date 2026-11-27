const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Store } = require('../src/store');
const V = require('../src/view');
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wbt-')), 'w.json');
const base = { name: 'Seiko', battery: 'SR626SW', lastChanged: '2025-01-10', status: 'working' };

test('adding a watch with a date creates the first history entry', () => {
  const s = new Store(tmp()); const w = s.add(base);
  assert.equal(w.history.length, 1); assert.equal(w.history[0].date, '2025-01-10');
  assert.equal(s.add({ ...base, name: 'B', lastChanged: '' }).history.length, 0);
});
test('addChange keeps last-changed as the latest date and updates battery', () => {
  const f = tmp(); const s = new Store(f); const w = s.add(base);
  let r = s.addChange(w.id, { date: '2026-02-01', battery: 'CR2032' });
  assert.equal(r.lastChanged, '2026-02-01'); assert.equal(r.battery, 'CR2032');
  r = s.addChange(w.id, { date: '2023-05-05', battery: 'OLD' }); // backfill older entry
  assert.equal(r.lastChanged, '2026-02-01'); assert.equal(r.battery, 'CR2032'); assert.equal(r.history.length, 3);
  assert.equal(new Store(f).list()[0].history.length, 3);
  assert.throws(() => s.addChange(w.id, { date: '2023-05-05', battery: 'OLD' }), /already/);
});
test('editing the date to a new one records a change; same date does not', () => {
  const s = new Store(tmp()); const w = s.add(base);
  assert.equal(s.update(w.id, { ...base, name: 'Seiko 5' }).history.length, 1);
  const r = s.update(w.id, { ...base, lastChanged: '2026-03-03' });
  assert.equal(r.history.length, 2); assert.equal(r.lastChanged, '2026-03-03');
});
test('removeChange recalculates last changed; bad ids and dates rejected', () => {
  const s = new Store(tmp()); const w = s.add(base);
  const r1 = s.addChange(w.id, { date: '2026-01-01', battery: '' });
  const newest = r1.history.find(h => h.date === '2026-01-01');
  assert.equal(s.removeChange(w.id, newest.id).lastChanged, '2025-01-10');
  assert.throws(() => s.removeChange(w.id, 'nope')); assert.throws(() => s.addChange('nope', { date: '2026-01-01' }));
  for (const d of ['2026-13-01', '', null, '1/1/2026', 5]) assert.throws(() => s.addChange(w.id, { date: d }));
  assert.throws(() => s.addChange(w.id, { date: '2026-01-02', battery: 'x'.repeat(101) }));
});
test('v1 data file migrates to history without loss', () => {
  const f = tmp(); fs.writeFileSync(f, JSON.stringify({ version: 1, watches: [{ id: 'a', ...base }, { id: 'b', name: 'None', battery: '', lastChanged: '', status: 'gone' }] }));
  const l = new Store(f).list();
  assert.equal(l[0].history.length, 1); assert.equal(l[0].lastChanged, '2025-01-10'); assert.equal(l[1].history.length, 0);
});
test('deleting a watch removes its history', () => {
  const f = tmp(); const s = new Store(f); const w = s.add(base); s.remove(w.id);
  assert.equal(new Store(f).list().length, 0);
});
const L = [
  { name: 'Casio', battery: 'CR2016', status: 'broken', lastChanged: '2026-03-01', history: [{ date: '2026-03-01', battery: 'CR2016' }, { date: '2024-01-01', battery: 'CR2025' }] },
  { name: 'seiko', battery: 'SR626SW', status: 'working', lastChanged: '', history: [] },
  { name: 'Timex', battery: 'CR2032', status: 'working', lastChanged: '2025-06-15', history: [{ date: '2025-06-15', battery: 'CR2032' }] },
];
test('search matches name, battery, status, current and past history, all terms', () => {
  const n = q => V.filterWatches(L, q).map(w => w.name);
  assert.deepEqual(n('casio'), ['Casio']); assert.deepEqual(n('cr2025'), ['Casio']); assert.deepEqual(n('2025-06'), ['Timex']);
  assert.deepEqual(n('broken'), ['Casio']); assert.deepEqual(V.filterWatches([{ name: 'X', battery: '', status: 'replaced', lastChanged: '', history: [] }], 'replaced').length, 1); assert.deepEqual(n('working cr'), ['Timex']); assert.deepEqual(n('  '), ['Casio', 'seiko', 'Timex']);
  assert.deepEqual(n('zzz'), []); assert.deepEqual(n('.*'), []);
});
test('sorting: text case-insensitive, dates with blanks last, counts, direction', () => {
  const n = (k, d) => V.sortWatches(L, k, d).map(w => w.name);
  assert.deepEqual(n('name', 'asc'), ['Casio', 'seiko', 'Timex']); assert.deepEqual(n('name', 'desc'), ['Timex', 'seiko', 'Casio']);
  assert.deepEqual(n('lastChanged', 'asc'), ['Timex', 'Casio', 'seiko']); assert.deepEqual(n('lastChanged', 'desc'), ['Casio', 'Timex', 'seiko']);
  assert.deepEqual(n('status', 'asc')[0], 'Casio');
  assert.deepEqual(n('bogus', 'asc'), ['Casio', 'seiko', 'Timex']);
});
test('history search and sort', () => {
  const h = L[0].history;
  assert.deepEqual(V.sortHistory(h, 'date', 'desc').map(x => x.date), ['2026-03-01', '2024-01-01']);
  assert.deepEqual(V.sortHistory(h, 'date', 'asc').map(x => x.date), ['2024-01-01', '2026-03-01']);
  assert.deepEqual(V.sortHistory(h, 'battery', 'asc').map(x => x.battery), ['CR2016', 'CR2025']);
  assert.deepEqual(V.filterHistory(h, '2025').map(x => x.date), ['2024-01-01']);
});

test('manual and self-winding watches have no battery or date; history is kept if switched back', () => {
  const s = new Store(tmp()); const w = s.add(base);
  let r = s.update(w.id, { ...base, power: 'manual', battery: 'ignored', lastChanged: '2026-09-09' });
  assert.equal(r.power, 'manual'); assert.equal(r.battery, ''); assert.equal(r.lastChanged, ''); assert.equal(r.history.length, 1);
  assert.throws(() => s.addChange(w.id, { date: '2026-01-01' }), /no battery/);
  r = s.update(w.id, { ...base, power: 'automatic', battery: '', lastChanged: '' }); assert.equal(r.power, 'automatic');
  r = s.update(w.id, { ...base, lastChanged: '' }); assert.equal(r.power, 'battery'); assert.equal(r.lastChanged, '2025-01-10');
  assert.throws(() => s.update(w.id, { ...base, power: 'solar' }));
  assert.equal(s.add({ name: 'Auto', power: 'automatic', lastChanged: '2026-01-01', battery: 'x' }).history.length, 0);
});
test('older data without power loads as battery', () => {
  const f = tmp(); fs.writeFileSync(f, JSON.stringify({ version: 2, watches: [{ id: 'a', ...base, history: [] }] }));
  assert.equal(new Store(f).list()[0].power, 'battery');
});
test('power source is searchable and sortable', () => {
  const l = [{ name: 'A', power: 'battery', battery: 'CR2032', status: 'working', lastChanged: '', history: [] },
             { name: 'B', power: 'manual', battery: '', status: 'working', lastChanged: '', history: [] },
             { name: 'C', power: 'automatic', battery: '', status: 'working', lastChanged: '', history: [] }];
  assert.deepEqual(V.filterWatches(l, 'self').map(w => w.name), ['C']); assert.deepEqual(V.filterWatches(l, 'manual').map(w => w.name), ['B']);
  assert.deepEqual(V.sortWatches(l, 'battery', 'asc').map(w => w.name), ['A', 'B', 'C']);
});
