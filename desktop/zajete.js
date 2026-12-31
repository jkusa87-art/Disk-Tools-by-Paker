'use strict';
// Standard aktualizacji rodziny Paker, uzupełnienie wznowienie.js: wie, czy program właśnie coś robi na polecenie okna (operacja na dysku, zapis, wybór pliku).
// Wczytać przed pierwszym ipcMain.handle. idle(ms): true, gdy w podanym czasie nic już nie trwa; krótkie odczyty zdążą się skończyć.
const { ipcMain } = require('electron');
let running = 0;
const handle = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (channel, fn) => handle(channel, async (...a) => { running++; try { return await fn(...a); } finally { running--; } });
module.exports = async function idle(ms = 4000) {
  for (const until = Date.now() + ms; running;) { if (Date.now() > until) return false; await new Promise((r) => setTimeout(r, 50)); }
  return true;
};
