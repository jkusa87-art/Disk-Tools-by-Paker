'use strict';
const { contextBridge, ipcRenderer } = require('electron');

const inv = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('paker', {
  listDrives: inv('drives:list'),
  readSmart: inv('drives:smart'),
  inspectTrim: inv('trim:inspect'),
  runTrim: inv('trim:run'),
  pickDir: inv('dir:pick'),
  dirInfo: inv('dir:info'),
  cancel: inv('job:cancel'),
  runCapacity: inv('cap:run'),
  runBenchmark: inv('bench:run'),
  runFill: inv('slc:run'),
  runSurface: inv('surface:run'),
  saveReport: inv('report:save'),
  getSettings: inv('settings:get'),
  setSettings: inv('settings:set'),
  openSite: inv('site:open'),
  relaunchAdmin: inv('admin:relaunch'),
  onProgress: (cb) => ipcRenderer.on('job:progress', (_e, p) => cb(p)),
  onState: (cb) => ipcRenderer.on('job:state', (_e, p) => cb(p))
});
contextBridge.exposeInMainWorld('pakerFolder', (a) => ipcRenderer.invoke('paker-folder', a));
