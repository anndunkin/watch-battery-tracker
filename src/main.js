'use strict';
const { app, BrowserWindow, ipcMain, shell, session } = require('electron');
const path = require('path');
const { Store } = require('./store');

let store;
function createWindow() {
  const win = new BrowserWindow({
    width: 860, height: 560, minWidth: 320, minHeight: 360,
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
  ipcMain.handle('remove', wrap(id => { if (typeof id !== 'string') throw new Error('Bad id.'); store.remove(id); }));
  createWindow();
});
app.on('window-all-closed', () => app.quit());
