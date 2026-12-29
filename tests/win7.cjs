/* Wydanie dla starszych Windows: prawdziwy program na Electronie 22 (32 bity w Windows) pokazuje dyski, wolne miejsce i mierzy prędkość.
   Uruchamianie: cd desktop && <electron 22> ../tests/win7.cjs */
const { app, BrowserWindow } = require('electron'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'paker7-')));
process.on('unhandledRejection', (e) => { console.error(e); process.exit(1); });
setTimeout(() => { console.error('Za długo'); process.exit(1); }, 150000);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), errs = [];
app.on('web-contents-created', (_e, wc) => { wc.on('console-message', (e, l, m) => { if (l > 2 && !/net::|Failed to load resource|ResizeObserver loop/.test(m)) errs.push(m); }); wc.on('preload-error', (e, p, x) => errs.push('preload: ' + x)); });
require('../desktop/main.js');
(async () => {
  assert.equal(parseInt(process.versions.electron, 10), 22); if (process.platform === 'win32') assert.equal(process.arch, 'ia32');
  await app.whenReady(); let w; for (let i = 0; i < 60 && !((w = BrowserWindow.getAllWindows()[0]) && !w.webContents.isLoading()); i++) await wait(300); await wait(1500);
  const js = (c) => w.webContents.executeJavaScript(c, true), until = async (c, what, n = 80) => { for (let i = 0; i < n; i++) { if (await js(c)) return; await wait(500); } throw new Error(what); };
  const L = await js('window.paker.listDrives()'); console.log(JSON.stringify(L).slice(0, 600));
  if (process.platform === 'win32') {
    assert(L.os && L.drives.some((d) => d.volumes.some((v) => v.mount === 'C:\\')), 'lista dysków');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-dysk-')), i = await js(`window.paker.dirInfo(${JSON.stringify(dir)})`);
    assert(i.free > 0 && i.total > i.free, 'wolne miejsce'); assert.equal(typeof i.system, 'boolean');
    const b = await js(`window.paker.runBenchmark({ dir: ${JSON.stringify(dir)}, profile: 'quick' })`); assert(b && !b.cancelled, 'pomiar'); console.log(JSON.stringify(b).slice(0, 400));
    const t = await js(`window.paker.inspectTrim({ driveId: ${JSON.stringify(L.drives[0].id)}, mount: 'C:\\\\' }).then((r) => r, (e) => String(e))`); console.log(JSON.stringify(t).slice(0, 300));
  }
  assert(await js("document.body.innerText.length > 200"), 'okno ma być narysowane');
  if (process.env.OBRAZ) fs.writeFileSync(process.env.OBRAZ, (await w.webContents.capturePage()).toPNG());
  assert.deepEqual(errs, []); console.log('Wydanie dla starszych Windows: OK'); app.exit(0);
})().catch((e) => { console.error(e, errs); process.exit(1); });
