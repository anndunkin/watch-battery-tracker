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
  const r = src('renderer.js') + src('view.js'); assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function/.test(r));
});
test('preload exposes only six narrow functions', () => {
  const p = src('preload.js'); assert.ok(!/require\('(fs|child_process)'\)/.test(p));
  assert.equal((p.match(/ipcRenderer\.invoke/g) || []).length, 6);
});
test('no PHP or network code', () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'src'))) assert.ok(!/\.php$/.test(f) && !/require\('(http|https|net)'\)/.test(src(f)));
});
test('icon configuration: ico file, exe icon embedding enabled, AppUserModelId set', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
  const ico = fs.readFileSync(path.join(__dirname, '..', pkg.build.win.icon));
  assert.equal(ico.readUInt16LE(0), 0); assert.equal(ico.readUInt16LE(2), 1); assert.ok(ico.readUInt16LE(4) >= 6, 'multi-size ico');
  assert.ok(ico.length > 10000);
  assert.equal(pkg.build.win.signAndEditExecutable, true);
  const m = src('main.js'); assert.ok(m.includes('setAppUserModelId') && m.includes('icon: iconPath'));
  assert.ok(pkg.build.extraResources.some(r => r.to === 'icon.ico'));
});
