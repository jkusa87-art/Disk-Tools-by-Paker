'use strict';
// Standard rodziny Paker: program, który potrzebuje administratora, prosi o zgodę sam, a plik .exe zostaje „asInvoker”.
// Z „requireAdministrator” w manifeście piaskownica Chromium nie uruchamia okna: zostaje pusta ramka albo program od razu znika.
const path = require('path');

/* Wczytać przed requestSingleInstanceLock. true = ten proces ma się skończyć (zgodę dostała druga kopia albo jej brak uniemożliwia pracę).
   text: co powiedzieć po odmowie; bez niego program działa dalej w ograniczonym trybie. */
module.exports = function ({ app, dialog, name, text }) {
  if (process.platform !== 'win32' || !app.isPackaged) return false;
  const { execFileSync } = require('child_process'), sys = (...a) => path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', ...a);
  try { execFileSync(sys('fltmc.exe'), { windowsHide: true, stdio: 'ignore' }); return false; } catch { /* zwykłe uprawnienia */ }
  try {
    execFileSync(sys('WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-Command', 'Start-Process -FilePath $env:PAKER_EXE -Verb RunAs -ErrorAction Stop'], { windowsHide: true, stdio: 'ignore', env: { ...process.env, PAKER_EXE: process.execPath } });
    return true;
  } catch { if (!text) return false; dialog.showErrorBox(name, app.getLocale().startsWith('pl') ? text.pl : text.en); return true; }
};
