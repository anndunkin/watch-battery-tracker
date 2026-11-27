'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STATUSES = ['working', 'broken', 'gone'];
const MAX_TEXT = 100;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validDate(s) {
  if (typeof s !== 'string' || !DATE_RE.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function clean(input) {
  if (!input || typeof input !== 'object') throw new Error('Invalid watch data.');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const battery = typeof input.battery === 'string' ? input.battery.trim() : '';
  const lastChanged = input.lastChanged === '' || input.lastChanged == null ? '' : input.lastChanged;
  const status = input.status == null ? 'working' : input.status;
  if (!name) throw new Error('Watch name is required.');
  if (name.length > MAX_TEXT) throw new Error('Watch name is too long.');
  if (battery.length > MAX_TEXT) throw new Error('Battery type is too long.');
  if (lastChanged !== '' && !validDate(lastChanged)) throw new Error('Date must be a valid YYYY-MM-DD date.');
  if (!STATUSES.includes(status)) throw new Error('Invalid status.');
  return { name, battery, lastChanged, status };
}

class Store {
  constructor(file) { this.file = file; this.watches = []; this.load(); }

  load() {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const list = Array.isArray(data.watches) ? data.watches : [];
      this.watches = [];
      for (const w of list) {
        try { this.watches.push({ id: String(w.id || crypto.randomUUID()), ...clean(w) }); } catch (_) { /* skip bad rows */ }
      }
    } catch (e) {
      if (e.code !== 'ENOENT') {
        try { fs.copyFileSync(this.file, this.file + '.corrupt-' + Date.now()); } catch (_) {}
      }
      this.watches = [];
    }
  }

  save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, watches: this.watches }, null, 2));
    fs.renameSync(tmp, this.file);
  }

  list() { return this.watches.map(w => ({ ...w })); }

  add(input) {
    const w = { id: crypto.randomUUID(), ...clean(input) };
    this.watches.push(w); this.save(); return { ...w };
  }

  update(id, input) {
    const i = this.watches.findIndex(w => w.id === id);
    if (i < 0) throw new Error('Watch not found.');
    this.watches[i] = { id, ...clean(input) };
    this.save(); return { ...this.watches[i] };
  }

  remove(id) {
    const i = this.watches.findIndex(w => w.id === id);
    if (i < 0) throw new Error('Watch not found.');
    this.watches.splice(i, 1); this.save();
  }
}
module.exports = { Store, clean, validDate, STATUSES };
