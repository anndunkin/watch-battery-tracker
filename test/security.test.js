const test = require('node:test'); const assert = require('node:assert');
const fs = require('fs'), path = require('path');
const src = n => fs.readFileSync(path.join(__dirname, '..', 'src', n), 'utf8');
test('window hardening flags set', () => {
  const m = src('main.js');
  for (const f of ['contextIsolation: true', 'nodeIntegration: false', 'sandbox: true', 'webSecurity: true']) assert.ok(m.includes(f), f);
  assert.ok(m.includes('will-navigate') && m.includes("action: 'deny'"));
});
test('strict CSP, no inline script, no remote resources', () => {
  const h = src('index.html');
  assert.ok(/Content-Security-Policy/.test(h) && /default-src 'none'/.test(h));
  assert.ok(!/<script(?![^>]*src=)/.test(h)); assert.ok(!/\son\w+=/i.test(h)); assert.ok(!/https?:\/\//.test(h.replace(/<!doctype.*/i,'')));
});
test('renderer never uses innerHTML/eval', () => {
  const r = src('renderer.js'); assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/.test(r));
});
test('preload exposes only four narrow functions', () => {
  const p = src('preload.js'); assert.ok(!/require\('(fs|child_process)'\)/.test(p));
  assert.equal((p.match(/ipcRenderer\.invoke/g) || []).length, 4);
});
test('no PHP or network code', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'src'))) assert.ok(!/\.php$/.test(f) && !/require\('(http|https|net)'\)/.test(src(f)));
});
