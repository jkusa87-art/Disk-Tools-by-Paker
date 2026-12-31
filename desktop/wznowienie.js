'use strict';
// Standard aktualizacji rodziny Paker: Menedżer albo instalator prosi otwarty program, żeby zapisał pracę i się zamknął.
// Po aktualizacji program otwiera się z tym samym, co było przed zamknięciem. Ten sam plik jest w każdym programie, który trzyma pracę użytkownika.
//   <program>.gotowy          – program działa i rozumie prośbę
//   <program>-<cokolwiek>.zamknij – prośba; program kasuje ją, gdy teraz nie może się zamknąć (wtedy nikt go nie zabija)
const fs = require('fs'), path = require('path');

/* save(): Promise<boolean> – true, gdy wszystko jest zapisane i można skończyć */
module.exports = function (app, save) {
  const dir = process.env.PAKER_WZNOWIENIE || (process.platform === 'win32' ? path.join(process.env.ProgramData || 'C:\\ProgramData', 'Paker', 'aktualizacja') : '');
  if (!dir) return;
  const id = path.basename(process.execPath).replace(/\.exe$/i, ''), ready = path.join(dir, id + '.gotowy'), started = Date.now();
  let busy = false, watcher = null;
  const requests = () => { try { return fs.readdirSync(dir).filter((f) => f.startsWith(id + '-') && f.endsWith('.zamknij')).map((f) => path.join(dir, f)).filter((f) => { try { const t = fs.statSync(f).mtimeMs; return t >= started && Date.now() - t < 120000; } catch { return false; } }); } catch { return []; } };
  const drop = (f) => { try { fs.unlinkSync(f); } catch { /* prośba od instalatora z innego konta: sama straci ważność */ } };
  const refused = new Set();
  async function check() {
    if (busy) return;
    const list = requests().filter((f) => !refused.has(f)); if (!list.length) return;
    busy = true;
    const ok = await Promise.race([Promise.resolve().then(save), new Promise((r) => setTimeout(() => r(false), 20000))]).catch(() => false);
    if (ok !== true) { list.forEach((f) => { refused.add(f); drop(f); }); busy = false; return; }
    list.forEach(drop); drop(ready); app.exit(0);
  }
  try {
    fs.mkdirSync(dir, { recursive: true });
    watcher = fs.watch(dir, () => { check(); }); watcher.on('error', () => {});
    fs.writeFileSync(ready, String(process.pid));
    app.on('will-quit', () => drop(ready));
  } catch { /* brak dostępu: aktualizacja działa jak dawniej */ }
};
