'use strict';
process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || '32';   // głęboka kolejka I/O w benchmarku
const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const drivesLib = require('./lib/drives');
const { FsDevice, freeSpace } = require('./lib/devices');
const capacity = require('./lib/capacity');
const bench = require('./lib/bench');
const slc = require('./lib/slc');
const surface = require('./lib/surface');
const { assess } = require('./lib/verdict');
const { createStore } = require('./lib/store');
const report = require('./lib/report');

const SITE = 'https://jkusa87-art.github.io/';
const MiB = 1024 * 1024, GiB = MiB * 1024;
let win = null, store = null, state = { drives: [], admin: false }, job = null;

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

async function isSystemVolume(dir) {
  try {
    if (process.platform === 'win32') {
      const root = path.parse(path.resolve(dir)).root.toUpperCase();
      return root.startsWith((process.env.SystemDrive || 'C:').toUpperCase());
    }
    return fs.statSync(dir).dev === fs.statSync('/').dev;
  } catch { return false; }
}

async function checkDir(dir) {
  if (!dir) throw new Error('Wybierz wolumin albo folder do testu.');
  const st = await fs.promises.stat(dir).catch(() => null);
  if (!st || !st.isDirectory()) throw new Error('Wskazany folder nie istnieje.');
  const probe = path.join(dir, `.paker_probe_${process.pid}`);
  try { await fs.promises.writeFile(probe, 'x'); await fs.promises.unlink(probe); }
  catch { throw new Error('Nie można zapisywać w tym miejscu (brak uprawnień lub nośnik tylko do odczytu).'); }
}

// ───────── IPC ─────────
ipcMain.handle('drives:list', async () => {
  const r = await drivesLib.listDrives();
  state = { drives: r.drives, admin: r.admin };
  return { drives: r.drives, admin: r.admin, os: r.os, smartctl: r.smartctl, platform: process.platform };
});

ipcMain.handle('drives:smart', async (_e, id) => {
  const d = state.drives.find((x) => x.id === id);
  if (!d) throw new Error('Nie znaleziono dysku. Odśwież listę.');
  const full = await drivesLib.readSmart(d);
  const rec = store.recordSmart(full);
  return { drive: full, history: store.historyFor(full), warnings: rec.warnings };
});

ipcMain.handle('dir:pick', async () => {
  const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], title: 'Wybierz folder na testowanym nośniku' });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle('dir:info', async (_e, dir) => {
  const fsi = await freeSpace(dir);
  return { ...fsi, system: await isSystemVolume(dir) };
});

ipcMain.handle('job:cancel', () => { if (job) job.ctl.cancelled = true; return !!job; });

ipcMain.handle('cap:run', (_e, o) => runJob('cap', async (ctl, progress) => {
  await checkDir(o.dir);
  if (await isSystemVolume(o.dir)) throw new Error('Test pojemności wypełnia całe wolne miejsce, więc nie wolno go uruchamiać na dysku systemowym. Wybierz pendrive, kartę lub dysk zewnętrzny.');
  const { free } = await freeSpace(o.dir);
  const margin = Math.max(8 * MiB, Math.floor(free * 0.004));      // zapas na metadane systemu plików
  const size = Math.floor((free - margin) / MiB) * MiB;
  if (size < 16 * MiB) throw new Error('Za mało wolnego miejsca na nośniku (potrzeba ≥ 16 MiB).');
  const dev = new FsDevice({ dir: o.dir, size, prealloc: o.mode === 'quick' });
  let result, stability = null;
  try {
    result = await capacity.runCapacityTest(dev, { mode: o.mode }, (p) => progress({ stage: 'pojemność', ...p }), ctl);
    if (result.cancelled) return { cancelled: true };
    if (o.stability) {
      await dev.cleanup();
      const sdev = new FsDevice({ dir: o.dir, size: Math.min(size, 512 * MiB), prealloc: false });
      try { stability = await capacity.runStabilityTest(sdev, { passes: 3, regionBlocks: Math.min(256, Math.floor(size / MiB)) }, (p) => progress({ stage: 'stabilność', ...p }), ctl); }
      finally { await sdev.cleanup(); }
      if (stability.cancelled) stability = null;
    }
  } finally { await dev.cleanup(); }
  const drive = state.drives.find((d) => d.id === o.driveId) || null;
  const declaredBytes = o.declaredGB ? Number(String(o.declaredGB).replace(',', '.')) * 1e9 : null;
  const volumeTotal = (await freeSpace(o.dir)).total;
  const assessment = assess({ capacity: result, stability, usb: drive && drive.usbId, declaredBytes: declaredBytes || null, volumeBytes: volumeTotal });
  return { result, stability, assessment };
}));

ipcMain.handle('bench:run', (_e, o) => runJob('bench', async (ctl, progress) => {
  await checkDir(o.dir);
  const { free } = await freeSpace(o.dir);
  const need = ({ quick: 300, normal: 1100, long: 4200 }[o.profile] || 1100) * MiB;
  if (free < need) throw new Error(`Za mało wolnego miejsca: profil wymaga około ${Math.ceil(need / MiB)} MiB, jest ${Math.floor(free / MiB)} MiB.`);
  const r = await bench.runBenchmark(o.dir, { profile: o.profile }, progress, ctl);
  return r;
}));

ipcMain.handle('slc:run', (_e, o) => runJob('slc', async (ctl, progress) => {
  await checkDir(o.dir);
  const { free } = await freeSpace(o.dir);
  const bytes = Math.min(o.gib ? o.gib * GiB : free, Math.floor(free * 0.92));
  if (bytes < 256 * MiB) throw new Error('Za mało wolnego miejsca na ten test.');
  return slc.runFillTest(o.dir, { bytes }, progress, ctl);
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
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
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
  spawn('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  setTimeout(() => app.exit(0), 150);
  return { ok: true };
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    store = createStore(app.getPath('userData'));
    createWindow();
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
  });
  app.on('window-all-closed', () => { if (job) job.ctl.cancelled = true; if (process.platform !== 'darwin') app.quit(); });
}
