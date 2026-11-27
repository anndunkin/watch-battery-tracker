// Run: xvfb-run -a npx electron --no-sandbox e2e/e2e.js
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
    await js(`document.querySelectorAll('#rows button')[2].click()`);
    if (!(await js(`confirmDlg.open`))) return fail('no confirm dialog');
    await js(`noBtn.click()`); await sleep(300);
    if (await js(`document.querySelectorAll('#rows tr').length`) !== 1) return fail('deleted without confirm');
    // persisted to disk
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'watches.json'), 'utf8'));
    if (saved.watches.length !== 1 || saved.watches[0].status !== 'broken') return fail('not persisted');
    await js(`document.querySelectorAll('#rows button')[2].click()`); await js(`yesBtn.click()`); await sleep(500);
    if (await js(`document.querySelectorAll('#rows tr').length`) !== 0) return fail('delete failed');
    await js(`document.getElementById('addBtn').click(); fName.value='Rep'; fStatus.value='replaced'; document.getElementById('form').requestSubmit();`); await sleep(500);
    if (!(await js(`[...document.querySelectorAll('#rows .badge.replaced')].some(b=>b.textContent==='Replaced')`))) return fail('replaced badge');
    await js(`document.querySelectorAll('#rows tr').forEach(r=>{ if (r.textContent.includes('Rep')) r.querySelectorAll('button')[2].click(); })`); await js(`yesBtn.click()`); await sleep(500);
    await js(`document.getElementById('addBtn').click(); fName.value='Wound'; fPower.value='manual'; fPower.dispatchEvent(new Event('change')); document.getElementById('form').requestSubmit();`); await sleep(500);
    if (!(await js(`batteryFields.hidden`))) return fail('battery fields not hidden');
    const wr = await js(`[...document.querySelectorAll('#rows tr')].find(r=>r.textContent.includes('Wound')).innerText`);
    if (!wr.includes('Manual winding') || !wr.includes('N/A')) return fail('wound row ' + wr);
    if (await js(`[...document.querySelectorAll('#rows tr')].find(r=>r.textContent.includes('Wound')).querySelectorAll('button').length`) !== 2) return fail('history button on wound watch');
    await js(`[...document.querySelectorAll('#rows tr')].find(r=>r.textContent.includes('Wound')).querySelectorAll('button')[1].click()`); await js(`yesBtn.click()`); await sleep(500);
    // history, search, sort
    await js(`document.getElementById('addBtn').click(); fName.value='Alpha'; fBattery.value='CR2032'; fDate.value='2025-05-05'; document.getElementById('form').requestSubmit();`); await sleep(500);
    await js(`document.getElementById('addBtn').click(); fName.value='Zulu'; fBattery.value='SR626'; fDate.value='2026-06-06'; document.getElementById('form').requestSubmit();`); await sleep(500);
    const names = () => js(`[...document.querySelectorAll('#rows tr td:first-child')].map(e=>e.textContent).join(',')`);
    if (await names() !== 'Alpha,Zulu') return fail('default sort ' + await names());
    await js(`sortDir.click()`); if (await names() !== 'Zulu,Alpha') return fail('desc sort');
    await js(`sortKey.value='lastChanged'; sortKey.dispatchEvent(new Event('change')); sortDir.click()`);
    if (await names() !== 'Alpha,Zulu') return fail('date sort ' + await names());
    await js(`search.value='sr626'; search.dispatchEvent(new Event('input'))`);
    if (await names() !== 'Zulu') return fail('search');
    await js(`search.value='nomatch'; search.dispatchEvent(new Event('input'))`);
    if (!(await js(`!empty.hidden`))) return fail('empty message');
    await js(`search.value=''; search.dispatchEvent(new Event('input'))`);
    await js(`document.querySelector('#rows tr td.act button').click()`); await sleep(400);   // Alpha history
    if (!(await js(`histDlg.open && histTitle.textContent.includes('Alpha')`))) return fail('history dialog');
    await js(`hDate.value='2026-01-01'; hBattery.value='CR2025'; hAdd.click()`); await sleep(500);
    if (await js(`document.querySelectorAll('#hRows tr').length`) !== 2) return fail('history add');
    if (!(await js(`document.querySelector('#hRows tr td').textContent==='2026-01-01'`))) return fail('history newest first');
    await js(`hSearch.value='2025-05'; hSearch.dispatchEvent(new Event('input'))`);
    if (await js(`document.querySelectorAll('#hRows tr').length`) !== 1) return fail('history search');
    await js(`hSearch.value=''; hSearch.dispatchEvent(new Event('input')); document.querySelector('#hRows tr button').click()`);
    if (!(await js(`confirmDlg.open`))) return fail('history delete needs confirm');
    await js(`yesBtn.click()`); await sleep(500);
    if (await js(`document.querySelectorAll('#hRows tr').length`) !== 1) return fail('history delete');
    await js(`hClose.click()`);
    // search finds a past (non-current) history entry
    await js(`search.value='2025-05'; search.dispatchEvent(new Event('input'))`);
    if (await names() !== 'Alpha') return fail('search history dates');
    console.log('E2E PASS'); app.exit(0);
  } catch (e) { fail(e.stack); }
});
