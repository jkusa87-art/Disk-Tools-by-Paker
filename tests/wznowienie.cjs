// Aktualizacja otwartego programu: wyniki testów, wybrany dysk i zakładka wracają, a w czasie testu program odmawia.
// Uruchomienie: xvfb-run -a node tests/wznowienie.cjs
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('node:assert/strict'), { spawn } = require('child_process');
const desk = path.join(__dirname, '..', 'desktop');
if (!process.versions.electron) {
  const electron = require(require.resolve('electron', { paths: [desk] })), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-wznow-'));
  const step = (n) => new Promise((ok) => { spawn(electron, ['--no-sandbox', __filename, n], { stdio: 'inherit', env: { ...process.env, PROBA: tmp, PAKER_WZNOWIENIE: path.join(tmp, 'prosby') } }).on('exit', ok); });
  (async () => { for (const n of ['wyniki', 'powrot']) { assert.equal(await step(n), 0, 'krok: ' + n); console.log('✓', n); } fs.rmSync(tmp, { recursive: true, force: true }); })().catch((e) => { console.error(e.message); process.exit(1); });
} else {
  const { app, BrowserWindow } = require('electron'), tmp = process.env.PROBA, step = process.argv.at(-1), sleep = (n) => new Promise((r) => setTimeout(r, n));
  const asks = process.env.PAKER_WZNOWIENIE, data = path.join(tmp, 'dane'), id = path.basename(process.execPath).replace(/\.exe$/i, '');
  app.setPath('userData', data); app.setPath('desktop', path.join(tmp, 'pulpit')); process.argv.splice(1, process.argv.length, desk);
  setTimeout(() => { console.error('za długo'); app.exit(9); }, 420000);
  const wait = async (f, what, n = 400) => { for (let i = 0; i < n; i++) { try { if (await f()) return; } catch { /* jeszcze nie */ } await sleep(60); } throw new Error('czas minął: ' + what); };
  const js = (s) => BrowserWindow.getAllWindows()[0].webContents.executeJavaScript(s);
  const ask = () => { const f = path.join(asks, id + '-' + Date.now() + '.zamknij'); fs.writeFileSync(f, ''); return f; }; // po zgodzie program sam kończy się kodem 0
  const quit = async () => { for (;;) { ask(); await sleep(20000); } }; // świeżo otwarty program może jeszcze czytać dane i raz odmówić
  const refuses = async (what) => { const f = ask(); await wait(() => !fs.existsSync(f), what); await sleep(400); }; // skasowana prośba = odmowa, program działa dalej
  let puszczaj = null; const { dialog } = require('electron'); for (const k of ['showOpenDialog', 'showMessageBox']) dialog[k] = () => new Promise((r) => { puszczaj = (f) => { puszczaj = null; r({ canceled: !f, filePaths: f ? [f] : [], response: 0 }); }; }); // okna systemowe czekają na test
  Object.assign(require(path.join(desk, 'lib/drives')), { listDrives: async () => ({ admin: true, os: 'próba', drives: [1, 2].map((i) => ({ id: 'd' + i, index: i, model: 'Dysk ' + i, sizeBytes: 5e11, busType: 'SATA', mediaType: 'SSD', devicePath: '/dev/null', volumes: [], smartInfo: { status: 'good', findings: [] } })) }), readSmart: async (x) => x });
  require(path.join(desk, 'main.js'));
  app.whenReady().then(async () => {
    await wait(() => fs.existsSync(path.join(asks, id + '.gotowy')), 'gotowy');
    await wait(() => js("document.querySelectorAll('.drive').length === 2"), 'lista dysków'); const text = () => js("document.querySelector('#benchResult').innerText");
    if (step === 'wyniki') {
      await js("document.querySelector('.drive[data-id=d2]').click(); document.querySelector('#tabs button[data-tab=bench]').click()");
      js("document.querySelector('.pickDir[data-for=benchVol]').click()"); await wait(() => puszczaj, 'wybór folderu'); await refuses('odmowa w czasie wyboru'); const dir = path.join(tmp, 'pomiar'); fs.mkdirSync(dir); puszczaj(dir);
      await wait(() => js(`document.querySelector('#benchVol').value === ${JSON.stringify(dir)}`), 'folder'); await js("(document.querySelector('#benchProfile') || {}).value = 'quick'; document.querySelector('#benchStart').click()"); await sleep(300); await refuses('odmowa w czasie testu');
      await wait(async () => (await text()).length > 60, 'wynik', 4000); await sleep(500); fs.writeFileSync(path.join(tmp, 'wynik'), await text()); await quit();
    } else {
      await wait(async () => (await text()) === fs.readFileSync(path.join(tmp, 'wynik'), 'utf8'), 'wynik testu wrócił'); assert.deepEqual(await js("[document.querySelector('.drive.sel').dataset.id, document.querySelector('#tabs .on').dataset.tab]"), ['d2', 'bench']); await wait(() => !fs.existsSync(path.join(data, 'wznow.json')), 'posprzątane'); app.exit(0);
    }
  }).catch((e) => { console.error(e); app.exit(1); });
}
