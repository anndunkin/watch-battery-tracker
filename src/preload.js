'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  list: () => ipcRenderer.invoke('list'),
  add: w => ipcRenderer.invoke('add', w),
  update: (id, w) => ipcRenderer.invoke('update', id, w),
  remove: id => ipcRenderer.invoke('remove', id)
});
