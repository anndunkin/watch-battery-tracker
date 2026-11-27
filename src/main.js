'use strict';
const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('path');
const { Store } = require('./store');

let store;
const APP_ID = 'com.dunkinglobaladvisors.watchbatterytracker';
const iconPath = app.isPackaged ? path.join(process.resourcesPath, 'icon.ico') : path.join(__dirname, '..', 'build', 'icon.ico');
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);
function createWindow() {
  const win = new BrowserWindow({
    icon: iconPath, width: 860, height: 560, minWidth: 320, minHeight: 360,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true
    }
  });
  win.setMenuBarVisibility(false);
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.loadFile(path.join(__dirname, 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  store = new Store(path.join(app.getPath('userData'), 'watches.json'));
  const wrap = fn => async (_e, ...a) => {
    try { return { ok: true, data: fn(...a) }; } catch (e) { return { ok: false, error: e.message }; }
  };
  ipcMain.handle('list', wrap(() => store.list()));
  ipcMain.handle('add', wrap(w => store.add(w)));
  ipcMain.handle('update', wrap((id, w) => { if (typeof id !== 'string') throw new Error('Bad id.'); return store.update(id, w); }));
  const idOk = v => { if (typeof v !== 'string' || v.length > 100) throw new Error('Bad id.'); };
  ipcMain.handle('addChange', wrap((id, e) => { idOk(id); return store.addChange(id, e); }));
  ipcMain.handle('removeChange', wrap((id, eid) => { idOk(id); idOk(eid); return store.removeChange(id, eid); }));
  ipcMain.handle('remove', wrap(id => { if (typeof id !== 'string') throw new Error('Bad id.'); store.remove(id); }));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
