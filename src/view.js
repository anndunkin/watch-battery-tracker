'use strict';
// Pure search/sort helpers, shared by the window and the tests.
(function (root) {
  const LABEL = { working: 'Working', broken: 'Broken', gone: 'No longer have it', replaced: 'Replaced' };

  const POWER_LABEL = { battery: 'Battery', manual: 'Manual winding', automatic: 'Self-winding' };
  function haystack(w) {
    const parts = [w.name, w.battery, POWER_LABEL[w.power] || '', LABEL[w.status] || '', w.lastChanged];
    for (const h of w.history || []) parts.push(h.date, h.battery);
    return parts.join('\n').toLowerCase();
  }
  function filterWatches(list, query) {
    const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return list.slice();
    return list.filter(w => { const h = haystack(w); return terms.every(t => h.includes(t)); });
  }
  const cmpText = (a, b) => String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true });
  // Empty dates always sort last, whichever direction.
  function sortWatches(list, key, dir) {
    const sign = dir === 'desc' ? -1 : 1;
    const val = { name: w => w.name, battery: w => (w.power && w.power !== 'battery' ? POWER_LABEL[w.power] : w.battery), status: w => LABEL[w.status], lastChanged: w => w.lastChanged };
    const get = val[key] || val.name;
    return list.slice().sort((a, b) => {
      const x = get(a), y = get(b);
      if (key === 'lastChanged') {
        if (!x && !y) return cmpText(a.name, b.name);
        if (!x) return 1; if (!y) return -1;
      }
      const c = typeof x === 'number' ? x - y : cmpText(x, y);
      return c !== 0 ? c * sign : cmpText(a.name, b.name);
    });
  }
  function filterHistory(history, query) {
    const terms = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    return history.filter(h => terms.every(t => (h.date + '\n' + h.battery).toLowerCase().includes(t)));
  }
  function sortHistory(history, key, dir) {
    const sign = dir === 'asc' ? 1 : -1;
    return history.slice().sort((a, b) => {
      const c = key === 'battery' ? cmpText(a.battery, b.battery) : cmpText(a.date, b.date);
      return c !== 0 ? c * sign : cmpText(a.date, b.date) * -1;
    });
  }
  const api = { POWER_LABEL, LABEL, filterWatches, sortWatches, filterHistory, sortHistory };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.View = api;
})(typeof window !== 'undefined' ? window : globalThis);
