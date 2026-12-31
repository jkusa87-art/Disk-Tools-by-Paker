'use strict';
process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '32';   // głęboka kolejka I/O w benchmarku
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
/* Program działa jako administrator, a jego odizolowane procesy okna mają obniżone uprawnienia. Bez tego Windows może żądać dla nich ponownej zgody
   administratora: żaden się wtedy nie uruchamia i program zamyka się po 2 sekundach. Izolacja zostaje włączona. */
if (process.platform === 'win32') process.env.__COMPAT_LAYER = 'RunAsInvoker';
require('./menu-pol.js'); // Wklej pod prawym przyciskiem
const idle = require('./zajete.js'); // przed pierwszym ipcMain.handle
const fs = require('fs');
const path = require('path');
const saveDir = require('./paker-folder')('Narzędzia dysków', 'Disk Tools'); // Pulpit/Paker/<nazwa>, do zmiany w ustawieniach
const { spawn } = require('child_process');

const drivesLib = require('./lib/drives');
const { FsDevice, freeSpace } = require('./lib/devices');
const { captureDirectory, assertDirectory } = require('./lib/test-files');
const capacity = require('./lib/capacity');
const bench = require('./lib/bench');
const slc = require('./lib/slc');
const surface = require('./lib/surface');
const { assess } = require('./lib/verdict');
const { createStore } = require('./lib/store');
const report = require('./lib/report');
const trim = require('./lib/trim');
const trimText = require('./lib/trim-text');

const SITE = 'https://pakersoft.com/';
const MiB = 1024 * 1024, GiB = MiB * 1024;
let win = null, store = null, state = { drives: [], admin: false }, job = null, lastTrim = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 900, minHeight: 620, backgroundColor: '#455a64',
    title: 'Disk Tools by Paker', icon: path.join(__dirname, 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.removeMenu();
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url); // baner (adres z naszej listy banerów)
    return { action: 'deny' };
  });
  win.on('closed', () => { win = null; });
}

const send = (ch, payload) => { try { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); } catch { /* okno zamknięte */ } };

// ───────── uruchamianie zadań: jedno naraz, z możliwością anulowania ─────────
async function runJob(kind, fn) {
  if (job) throw new Error('Inne zadanie jeszcze trwa. Zatrzymaj je albo poczekaj.');
  const ctl = { cancelled: false };
  job = { kind, ctl };
  send('job:state', { kind, running: true });
  try {
    return await fn(ctl, (p) => send('job:progress', { kind, ...p }));
  } finally {
    job = null;
    send('job:state', { kind, running: false });
  }
}

async function isSystemVolume(identity) {
  // Niepewność oznacza blokadę, nie pozwolenie na zapełnienie dysku systemowego.
  await assertDirectory(identity);
  const win32 = process.platform === 'win32';
  const root = win32 ? (process.env.SystemDrive || '') : '/';
  if (win32 && !/^[a-z]:$/i.test(root)) throw new Error('Nie można ustalić dysku systemowego.');
  const system = await captureDirectory(win32 ? root + '\\' : root);
  return identity.dev === system.dev ||
    (win32 && path.parse(identity.path).root.toUpperCase() === path.parse(system.path).root.toUpperCase());
}

async function checkDir(dir) {
  const identity = await captureDirectory(dir);
  await fs.promises.access(identity.path, fs.constants.W_OK);
  return identity;
}

// ───────── IPC ─────────
ipcMain.handle('drives:list', async () => {
  const r = await drivesLib.listDrives();
  state = { drives: r.drives, admin: r.admin }; lastTrim = null;
  return { drives: r.drives, admin: r.admin, os: r.os, smartctl: r.smartctl, platform: process.platform };
});

ipcMain.handle('drives:smart', async (_e, id) => {
  const d = state.drives.find((x) => x.id === id);
  if (!d) throw new Error('Nie znaleziono dysku. Odśwież listę.');
  const full = await drivesLib.readSmart(d);
  d.smartInfo = full.smartInfo;
  const rec = store.recordSmart(full);
  return { drive: full, history: store.historyFor(full), warnings: rec.warnings };
});

// The renderer may choose only a volume already discovered by the main process.
ipcMain.handle('trim:inspect', async (_e, o) => {
  if(job) throw new Error('BUSY');
  lastTrim = null;
  const target = trim.chooseTarget(state.drives,o?.driveId,o?.mount);
  const result = await trim.diagnose(target);
  const token = require('node:crypto').randomUUID();
  lastTrim = {token,target,result,until:Date.now()+120000};
  const {identity,tools,...publicResult} = result;
  return {...publicResult,token};
});
ipcMain.handle('trim:run', (_e,o) => runJob('trim',async ctl => {
  const snapshot = lastTrim; lastTrim = null; // one use, even on cancellation
  if(!snapshot||snapshot.token!==o?.token||Date.now()>snapshot.until||!snapshot.result.eligible) throw new Error('NOT_ELIGIBLE');
  const current = trim.chooseTarget(state.drives,o.driveId,o.mount);
  if(current.drive!==snapshot.target.drive||current.volume!==snapshot.target.volume) throw new Error('VOLUME_CHANGED');
  const labels = trimText(o.lang);
  const result = await dialog.showMessageBox(win,{type:'warning',title:labels.title,
    message:labels.message,detail:current.volume.mount+' · '+current.drive.model+'\n'+labels.detail,
    buttons:[labels.cancel,labels.confirm],defaultId:0,cancelId:0,noLink:true});
  if(result.response!==1||ctl.cancelled||Date.now()>snapshot.until) return {cancelled:true};
  return trim.optimize(current,snapshot.result,true,{isCancelled:()=>ctl.cancelled||!win||win.isDestroyed()});
}));

ipcMain.handle('dir:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], title: 'Wybierz folder na testowanym nośniku' });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('dir:info', async (_e, dir) => {
  const identity = await captureDirectory(dir);
  const fsi = await freeSpace(identity.path);
  return { ...fsi, system: await isSystemVolume(identity) };
});

ipcMain.handle('job:cancel', () => { if (job) job.ctl.cancelled = true; return !!job; });

ipcMain.handle('cap:run', (_e, o) => runJob('cap', async (ctl, progress) => {
  const identity = await checkDir(o.dir);
  if (await isSystemVolume(identity)) throw new Error('Test pojemności wypełnia całe wolne miejsce, więc nie wolno go uruchamiać na dysku systemowym. Wybierz pendrive, kartę lub dysk zewnętrzny.');
  const answer = await dialog.showMessageBox(win, {
    type: 'warning', buttons: ['Anuluj', 'Rozpocznij test'], defaultId: 0, cancelId: 0,
    title: 'Potwierdź test pojemności', message: 'Test zapisuje dane w wolnym miejscu wybranego nośnika.',
    detail: `${identity.path}\nNa wadliwym lub fałszywym nośniku istniejące pliki mogą zostać uszkodzone. Przed testem wykonaj kopię danych.`
  });
  if (answer.response !== 1 || ctl.cancelled) return { cancelled: true };
  await assertDirectory(identity);
  if (await isSystemVolume(identity)) throw new Error('Dysk systemowy jest zablokowany.');
  const { free, total: volumeTotal } = await freeSpace(identity.path);
  const margin = Math.max(8 * MiB, Math.floor(free * 0.004));      // zapas na metadane systemu plików
  const size = Math.floor((free - margin) / MiB) * MiB;
  if (size < 16 * MiB) throw new Error('Za mało wolnego miejsca na nośniku (potrzeba ≥ 16 MiB).');
  const dev = new FsDevice({ dir: identity.path, identity, size, prealloc: o.mode === 'quick' });
  let result, stability = null;
  try {
    result = await capacity.runCapacityTest(dev, { mode: o.mode }, (p) => progress({ stage: 'pojemność', ...p }), ctl);
    if (result.cancelled) return { cancelled: true };
    if (o.stability && result.verdict === 'ok') {
      await dev.cleanup();
      await assertDirectory(identity);
      const sdev = new FsDevice({ dir: identity.path, identity, size: Math.min(size, 512 * MiB), prealloc: false });
      try { stability = await capacity.runStabilityTest(sdev, { passes: 3, regionBlocks: Math.min(256, Math.floor(size / MiB)) }, (p) => progress({ stage: 'stabilność', ...p }), ctl); }
      finally { await sdev.cleanup(); }
      if (stability.cancelled) stability = null;
    }
  } finally { await dev.cleanup(); }
  const drive = state.drives.find((d) => d.id === o.driveId) || null;
  const declaredBytes = o.declaredGB ? Number(String(o.declaredGB).replace(',', '.')) * 1e9 : null;
  await assertDirectory(identity);
  const assessment = assess({ capacity: result, stability, usb: drive && drive.usbId, declaredBytes: declaredBytes || null, volumeBytes: volumeTotal });
  return { result, stability, assessment };
}));

ipcMain.handle('bench:run', (_e, o) => runJob('bench', async (ctl, progress) => {
  const identity = await checkDir(o.dir);
  const { free } = await freeSpace(identity.path);
  const need = ({ quick: 300, normal: 1100, long: 4200 }[o.profile] || 1100) * MiB;
  if (free < need) throw new Error(`Za mało wolnego miejsca: profil wymaga około ${Math.ceil(need / MiB)} MiB, jest ${Math.floor(free / MiB)} MiB.`);
  const r = await bench.runBenchmark(identity.path, { profile: o.profile, identity }, progress, ctl);
  return r;
}));

ipcMain.handle('slc:run', (_e, o) => runJob('slc', async (ctl, progress) => {
  const identity = await checkDir(o.dir);
  const { free } = await freeSpace(identity.path);
  const bytes = Math.floor(Math.min(o.gib ? Number(o.gib) * GiB : free, Math.floor(free * 0.92)));
  if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new Error('Nieprawidłowy rozmiar testu.');
  const answer = await dialog.showMessageBox(win, {
    type: 'warning', buttons: ['Anuluj', 'Rozpocznij test'], defaultId: 0, cancelId: 0,
    title: 'Potwierdź test wypełnienia', message: 'Test zapisuje dużą ilość danych na wybranym nośniku.',
    detail: `${identity.path}\nDo zapisu: około ${(bytes / GiB).toFixed(2)} GiB. Przed testem wykonaj kopię danych.`
  });
  if (answer.response !== 1 || ctl.cancelled) return { cancelled: true };
  await assertDirectory(identity);
  if ((await freeSpace(identity.path)).free < bytes) throw new Error('Wolne miejsce zmniejszyło się. Wybierz mniejszy test.');
  if (bytes < 256 * MiB) throw new Error('Za mało wolnego miejsca na ten test.');
  return slc.runFillTest(identity.path, { bytes, identity }, progress, ctl);
}));

ipcMain.handle('surface:run', (_e, o) => runJob('surface', async (ctl, progress) => {
  const d = state.drives.find((x) => x.id === o.driveId);
  if (!d) throw new Error('Wybierz dysk z listy.');
  if (!d.sizeBytes) throw new Error('Nie znam rozmiaru dysku.');
  let dev;
  try { dev = await surface.openDevice(d.devicePath); }
  catch (e) { const hint = e.code === 'EPERM' || e.code === 'EACCES' ? ' Uruchom program jako administrator (Linux: jako root).' : '';
    throw new Error(`Nie można otworzyć dysku do odczytu (${e.code || e.message}).${hint}`); }
  try {
    const r = await surface.scanSurface(dev.read, d.sizeBytes, { block: o.block || MiB, stride: o.stride || 1 }, progress, ctl);
    return { ...r, verdict: surface.verdictFor(r), driveId: d.id };
  } finally { await dev.close(); }
}));

ipcMain.handle('report:save', async (_e, { format, data }) => {
  const ext = { html: 'html', json: 'json', csv: 'csv' }[format] || 'html';
  const name = `Raport-dysku-${new Date().toISOString().slice(0, 10)}.${ext}`;
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(saveDir(), name), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  const body = format === 'json' ? JSON.stringify(data, null, 2) : format === 'csv' ? report.benchCsv(data.benchmark) : report.buildHtml(data);
  await fs.promises.writeFile(r.filePath, body, 'utf8');
  return r.filePath;
});

ipcMain.handle('settings:get', () => store.loadSettings());
ipcMain.handle('settings:set', (_e, s) => store.saveSettings(s));
ipcMain.handle('site:open', () => shell.openExternal(SITE));

ipcMain.handle('admin:relaunch', () => {
  if (process.platform !== 'win32') return { ok: false, message: 'Uruchom program poleceniem sudo (np. sudo ./DiskTools-Linux.AppImage --no-sandbox).' };
  const exe = process.execPath.replace(/'/g, "''");
  const ps = `Start-Sleep -Milliseconds 900; Start-Process -FilePath '${exe}' -Verb RunAs`;
  const env = { ...process.env }; delete env.__COMPAT_LAYER; // tu zgoda administratora ma się pojawić
  spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true, env }).unref();
  setTimeout(() => app.exit(0), 150);
  return { ok: true };
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    store = createStore(app.getPath('userData'));
    createWindow();
    const work = require('./praca.js')({ app, window: () => win, idle, may: () => !job }); work.restore(); // aktualizacja otwartego programu
    require('./wznowienie.js')(app, work.save);
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (job) job.ctl.cancelled = true; if (process.platform !== 'darwin') app.quit(); });
}
