'use strict';
// Standard aktualizacji rodziny Paker, wspólna część procesu głównego (razem z wznowienie.js i zajete.js).
// Okno oddaje stan przez window.pakerZapiszPrace() – obiekt albo false, gdy teraz nie można zamknąć – a po aktualizacji dostaje go w window.pakerWroc(stan).
const fs = require('fs'), path = require('path');

/* window(): okno programu; idle: zajete.js; may(): false = trwa operacja; end(): sprzątanie tuż przed zamknięciem; script: skąd wziąć stan, gdy okno nie ma pakerZapiszPrace */
module.exports = function ({ app, window, idle, may = () => true, end = () => {}, script = 'window.pakerZapiszPrace ? window.pakerZapiszPrace() : {}' }) {
  const file = path.join(app.getPath('userData'), 'wznow.json');
  async function save() {
    const w = window(); if (!w || w.isDestroyed()) return may();
    const state = async (ms) => may() && (await idle(ms)) && w.webContents.executeJavaScript(script);
    if (!(await state(12000))) return false;
    w.webContents.session.flushStorageData();
    await new Promise((r) => setTimeout(r, 1000)); // Chromium zapisuje localStorage na dysk w osobnym procesie
    const work = await state(3000); // ostatnie słowo: przez tę sekundę mogło się coś zacząć
    if (!work || !may()) return false;
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify({ at: Date.now(), work }));
    await end(); return true;
  }
  /* po utworzeniu okna: oddaje mu zapamiętany stan; plik znika, gdy okno go przyjmie */
  function restore() {
    let k; try { k = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return; } // zwykłe uruchomienie
    const done = () => fs.rmSync(file, { force: true }), w = window();
    if (!(Date.now() - k.at < 7 * 86400000)) return done();
    w.webContents.once('did-finish-load', () => w.webContents.executeJavaScript(`window.pakerWroc ? window.pakerWroc(${JSON.stringify(k.work)}) : null`).catch(() => {}).then(done));
  }
  return { save, restore };
};
