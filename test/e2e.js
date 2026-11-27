// Run: xvfb-run -a npx electron --no-sandbox test/e2e.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wbt-e2e-'));
app.setPath('userData', dir);
require('../src/main.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fail = m => { console.error('E2E FAIL:', m); app.exit(1); };
app.whenReady().then(async () => {
  await sleep(1500);
  const w = BrowserWindow.getAllWindows()[0];
  const js = c => w.webContents.executeJavaScript(c);
  try {
    if ((await js('typeof require')) !== 'undefined') return fail('require exposed to renderer');
    if ((await js('typeof process')) !== 'undefined') return fail('process exposed to renderer');
    await js(`document.getElementById('addBtn').click(); fName.value='<b>Casio</b>'; fBattery.value='CR2016'; fDate.value='2026-03-04'; fStatus.value='broken'; document.getElementById('form').requestSubmit();`);
    await sleep(600);
    const row = await js(`document.querySelector('#rows tr').innerText`);
    if (!row.includes('<b>Casio</b>') || !row.includes('CR2016') || !row.includes('2026-03-04') || !row.includes('Broken')) return fail('row: ' + row);
    if (await js(`document.querySelectorAll('#rows b').length`) !== 0) return fail('HTML injected');
    // empty name rejected
    await js(`document.getElementById('addBtn').click(); fName.value=''; document.getElementById('form').requestSubmit();`);
    await sleep(400);
    if (!(await js(`err.textContent`))) return fail('no validation error');
    await js(`document.getElementById('cancelBtn').click()`);
    // delete requires confirmation
    await js(`document.querySelectorAll('#rows button')[1].click()`);
    if (!(await js(`confirmDlg.open`))) return fail('no confirm dialog');
    await js(`noBtn.click()`); await sleep(300);
    if (await js(`document.querySelectorAll('#rows tr').length`) !== 1) return fail('deleted without confirm');
    // persisted to disk
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'watches.json'), 'utf8'));
    if (saved.watches.length !== 1 || saved.watches[0].status !== 'broken') return fail('not persisted');
    await js(`document.querySelectorAll('#rows button')[1].click()`); await js(`yesBtn.click()`); await sleep(500);
    if (await js(`document.querySelectorAll('#rows tr').length`) !== 0) return fail('delete failed');
    console.log('E2E PASS'); app.exit(0);
  } catch (e) { fail(e.stack); }
});
