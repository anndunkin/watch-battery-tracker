const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path');
const { Store, clean, validDate } = require('../src/store');
const tmp = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'wbt-')), 'w.json');
const ok = { name: 'Seiko', battery: 'SR626SW', lastChanged: '2026-01-15', status: 'working' };

test('add/list/update/remove and persistence', () => {
  const f = tmp(); const s = new Store(f);
  const w = s.add(ok); assert.equal(s.list().length, 1);
  s.update(w.id, { ...ok, status: 'broken', lastChanged: '2026-02-01' });
  const s2 = new Store(f); assert.equal(s2.list()[0].status, 'broken'); assert.equal(s2.list()[0].lastChanged, '2026-02-01');
  s2.update(w.id, { ...ok, status: 'gone' }); assert.equal(new Store(f).list()[0].status, 'gone');
  s2.remove(w.id); assert.equal(new Store(f).list().length, 0);
});
test('replaced status is accepted and persisted', () => {
  const f = tmp(); const s = new Store(f); const w = s.add({ ...ok, status: 'replaced' });
  assert.equal(new Store(f).list()[0].status, 'replaced'); assert.equal(s.update(w.id, { ...ok, status: 'replaced' }).status, 'replaced');
});
test('validation rejects bad input', () => {
  for (const bad of [null, 'x', {}, { ...ok, name: '  ' }, { ...ok, name: 'a'.repeat(101) }, { ...ok, battery: 'b'.repeat(101) },
    { ...ok, lastChanged: '2026-02-30' }, { ...ok, lastChanged: '01/02/2026' }, { ...ok, lastChanged: 5 }, { ...ok, status: 'lost' }, { ...ok, status: 'Replaced' }, { ...ok, status: {} }])
    assert.throws(() => clean(bad));
  assert.ok(validDate('2024-02-29')); assert.ok(!validDate('2025-02-29'));
});
test('optional date/battery allowed; unknown fields dropped (no prototype pollution)', () => {
  const c = clean({ name: 'A', __proto__: { x: 1 }, extra: 'y', constructor: 'z' });
  assert.deepStrictEqual(c, { name: 'A', power: 'battery', battery: '', lastChanged: '', status: 'working' });
  assert.equal({}.x, undefined);
});
test('markup stored as plain text, not interpreted', () => {
  const s = new Store(tmp()); const w = s.add({ ...ok, name: '<img src=x onerror=alert(1)>' });
  assert.equal(w.name, '<img src=x onerror=alert(1)>');
});
test('unknown id errors', () => {
  const s = new Store(tmp()); assert.throws(() => s.update('nope', ok)); assert.throws(() => s.remove('nope'));
});
test('corrupt file is backed up and app starts empty', () => {
  const f = tmp(); fs.writeFileSync(f, '{not json'); const s = new Store(f);
  assert.equal(s.list().length, 0);
  assert.ok(fs.readdirSync(path.dirname(f)).some(n => n.includes('corrupt')));
  s.add(ok); assert.equal(new Store(f).list().length, 1);
});
test('bad rows in file are skipped, good rows kept', () => {
  const f = tmp(); fs.writeFileSync(f, JSON.stringify({ watches: [{ id: '1', ...ok }, { id: '2', name: '' }, 7] }));
  assert.equal(new Store(f).list().length, 1);
});
test('no leftover temp file after save', () => {
  const f = tmp(); new Store(f).add(ok); assert.ok(!fs.existsSync(f + '.tmp'));
});
