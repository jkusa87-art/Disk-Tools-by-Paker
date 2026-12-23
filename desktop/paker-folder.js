'use strict';
/* Folder zapisu wspólny dla programów Paker (Electron): domyślnie Pobrane/Paker/<nazwa programu>, do zmiany w oknie ustawień.
   Użycie w main.js:  const saveDir = require('./paker-folder')('Notatnik', 'Notepad');  … path.join(saveDir(), nazwa)
   W preload.js:      contextBridge.exposeInMainWorld('pakerFolder', (a) => ipcRenderer.invoke('paker-folder', a));
   Resztę (wiersz „Folder zapisu” w ustawieniach) rysuje paker-theme.js.
   Program z własnym zapisem ustawienia podaje trzeci argument { get, set }. */
const { app, ipcMain, dialog, shell, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
module.exports = function (pl, en, own) {
  const file = () => path.join(app.getPath('userData'), 'paker-folder.json');
  const read = () => { try { const o = JSON.parse(fs.readFileSync(file(), 'utf8')); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } };
  const write = (o) => { try { fs.mkdirSync(path.dirname(file()), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(o)); } catch (e) { /* tylko do odczytu */ } };
  /* nazwa folderu zostaje na stałe, także po zmianie języka programu */
  const standard = () => { const o = read(); if (o.name !== pl && o.name !== en) { o.name = /^pl/i.test(app.getLocale() || '') ? pl : en; write(o); } return path.join(app.getPath('downloads'), 'Paker', o.name); };
  const chosen = () => { const d = own ? own.get() : read().dir; return typeof d === 'string' && path.isAbsolute(d) ? d : ''; };
  const choose = (d) => { if (own) own.set(d); else { const o = read(); if (d) o.dir = d; else delete o.dir; write(o); } };
  const make = (d) => { try { fs.mkdirSync(d, { recursive: true }); return fs.statSync(d).isDirectory(); } catch (e) { return false; } };
  const current = () => chosen() || standard();
  /* folder gotowy do zapisu; gdy wybrany zniknął (np. odłączony dysk), wraca do domyślnego */
  const saveDir = () => { for (const d of [current(), standard()]) if (make(d)) return d; return app.getPath('downloads'); };
  /* dla programów, które zapisują jak strona (a.download): okno „Zapisz jako” zaczyna w folderze zapisu */
  saveDir.downloads = (ses) => ses.on('will-download', (e, item) => item.setSaveDialogOptions({ defaultPath: path.join(saveDir(), item.getFilename()) }));
  saveDir.current = current; saveDir.standard = standard;
  const local = (e) => { const u = e.senderFrame ? e.senderFrame.url : ''; return !/^https?:/i.test(u) || /^https?:\/\/(127\.0\.0\.1|localhost)[:/]/i.test(u); };
  const state = () => ({ dir: current(), standard: !chosen() || chosen() === standard() });
  ipcMain.handle('paker-folder', async (e, act) => {
    if (!local(e)) return null;
    if (act === 'pick') {
      const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), { defaultPath: saveDir(), properties: ['openDirectory', 'createDirectory'] });
      if (!r.canceled && r.filePaths[0]) choose(r.filePaths[0]);
    } else if (act === 'reset') choose('');
    else if (act === 'open') { const err = await shell.openPath(saveDir()); if (err) shell.showItemInFolder(saveDir()); }
    return state();
  });
  return saveDir;
};
