'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  list: () => ipcRenderer.invoke('list'),
  add: w => ipcRenderer.invoke('add', w),
  update: (id, w) => ipcRenderer.invoke('update', id, w),
  addChange: (id, e) => ipcRenderer.invoke('addChange', id, e),
  removeChange: (id, eid) => ipcRenderer.invoke('removeChange', id, eid),
  remove: id => ipcRenderer.invoke('remove', id)
});
