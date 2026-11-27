'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const STATUSES = ['working', 'broken', 'gone', 'replaced'];
const MAX_TEXT = 100;
const POWER = ['battery', 'manual', 'automatic'];
const MAX_HISTORY = 1000;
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
  const power = input.power == null ? 'battery' : input.power;
  if (!POWER.includes(power)) throw new Error('Invalid power source.');
  if (!name) throw new Error('Watch name is required.');
  if (name.length > MAX_TEXT) throw new Error('Watch name is too long.');
  if (battery.length > MAX_TEXT) throw new Error('Battery type is too long.');
  if (lastChanged !== '' && !validDate(lastChanged)) throw new Error('Date must be a valid YYYY-MM-DD date.');
  if (!STATUSES.includes(status)) throw new Error('Invalid status.');
  // Wound watches have no battery or battery date.
  if (power !== 'battery') return { name, power, battery: '', lastChanged: '', status };
  return { name, power, battery, lastChanged, status };
}

function cleanEntry(input) {
  if (!input || typeof input !== 'object') throw new Error('Invalid battery change.');
  if (!validDate(input.date)) throw new Error('Date must be a valid YYYY-MM-DD date.');
  const battery = typeof input.battery === 'string' ? input.battery.trim() : '';
  if (battery.length > MAX_TEXT) throw new Error('Battery type is too long.');
  return { date: input.date, battery };
}

function effective(w) { return w.power === 'battery' ? latest(w.history) : ''; }

function latest(history) {
  return history.reduce((m, h) => (h.date > m ? h.date : m), '');
}

class Store {
  constructor(file) { this.file = file; this.watches = []; this.load(); }

  load() {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const list = Array.isArray(data.watches) ? data.watches : [];
      this.watches = [];
      for (const w of list) {
        try {
          const base = clean(w);
          const history = [];
          if (Array.isArray(w.history)) {
            for (const h of w.history.slice(0, MAX_HISTORY)) {
              try { history.push({ id: String(h && h.id || crypto.randomUUID()), ...cleanEntry(h) }); } catch (_) { /* skip bad entry */ }
            }
          } else if (base.lastChanged) {
            history.push({ id: crypto.randomUUID(), date: base.lastChanged, battery: base.battery }); // migrate v1 data
          }
          this.watches.push({ id: String(w.id || crypto.randomUUID()), ...base, history, lastChanged: base.power === 'battery' ? (latest(history) || base.lastChanged) : '' });
        } catch (_) { /* skip bad rows */ }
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
    fs.writeFileSync(tmp, JSON.stringify({ version: 2, watches: this.watches }, null, 2));
    fs.renameSync(tmp, this.file);
  }

  list() { return this.watches.map(w => ({ ...w, history: w.history.map(h => ({ ...h })) })); }

  find(id) {
    const w = this.watches.find(x => x.id === id);
    if (!w) throw new Error('Watch not found.');
    return w;
  }

  add(input) {
    const base = clean(input);
    const history = base.power === 'battery' && base.lastChanged ? [{ id: crypto.randomUUID(), date: base.lastChanged, battery: base.battery }] : [];
    const w = { id: crypto.randomUUID(), ...base, history };
    this.watches.push(w); this.save(); return this.list().pop();
  }

  update(id, input) {
    const w = this.find(id);
    const base = clean(input);
    // A date not yet in the history is recorded as a new battery change.
    if (base.power === 'battery' && base.lastChanged && !w.history.some(h => h.date === base.lastChanged)) {
      if (w.history.length >= MAX_HISTORY) throw new Error('History is full.');
      w.history.push({ id: crypto.randomUUID(), date: base.lastChanged, battery: base.battery });
    }
    w.name = base.name; w.power = base.power; w.status = base.status;
    if (base.power === 'battery') w.battery = base.battery; else w.battery = '';
    w.lastChanged = effective(w);
    this.save(); return this.list().find(x => x.id === id);
  }

  addChange(id, input) {
    const w = this.find(id);
    if (w.power !== 'battery') throw new Error('This watch has no battery.');
    const e = cleanEntry(input);
    if (w.history.length >= MAX_HISTORY) throw new Error('History is full.');
    if (w.history.some(h => h.date === e.date && h.battery === e.battery)) throw new Error('That battery change is already recorded.');
    w.history.push({ id: crypto.randomUUID(), ...e });
    w.lastChanged = effective(w);
    if (e.battery && e.date === w.lastChanged) w.battery = e.battery;
    this.save(); return this.list().find(x => x.id === id);
  }

  removeChange(id, entryId) {
    const w = this.find(id);
    const i = w.history.findIndex(h => h.id === entryId);
    if (i < 0) throw new Error('History entry not found.');
    w.history.splice(i, 1);
    w.lastChanged = effective(w);
    this.save(); return this.list().find(x => x.id === id);
  }

  remove(id) {
    const i = this.watches.findIndex(w => w.id === id);
    if (i < 0) throw new Error('Watch not found.');
    this.watches.splice(i, 1); this.save();
  }
}
module.exports = { POWER, Store, clean, cleanEntry, validDate, STATUSES };
