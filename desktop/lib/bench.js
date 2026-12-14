'use strict';
// Benchmark: sekwencyjny odczyt/zapis, losowy 4K (Q1 i Q32), pliki różnych rozmiarów, wiele małych plików.
// Pliki testowe leżą w wybranym folderze (na testowanym dysku) i są zawsze usuwane.
//
// UWAGA o pamięci podręcznej: system trzyma świeżo zapisane dane w RAM. Dlatego zapis jest kończony synchronizacją na dysk,
// a plik testowy domyślnie ma 1 GiB (jak w CrystalDiskMark). Przy małych plikach odczyty mogą być zawyżone – wynik podajemy z adnotacją.

const fs = require('fs');
const path = require('path');
const { alignedBuffer } = require('./pattern');
const diskspd = require('./diskspd');
const { toolPath } = require('./tools');

const now = () => Number(process.hrtime.bigint()) / 1e9;
const MiB = 1024 * 1024;

function randomBuf(n) {
  const b = alignedBuffer(n);
  // losowe (nie dające się skompresować) dane; wystarczy jeden raz
  require('crypto').randomFillSync(b);
  return b;
}

async function writeFileSeq(fh, total, block, depth, ctl, onBytes) {
  const buf = randomBuf(block);
  let pos = 0, inflight = [];
  while (pos < total) {
    if (ctl.cancelled) throw new Error('cancelled');
    const len = Math.min(block, total - pos);
    inflight.push(fh.write(buf, 0, len, pos).then((r) => { onBytes && onBytes(r.bytesWritten); }));
    pos += len;
    if (inflight.length >= depth) { await Promise.all(inflight); inflight = []; }
  }
  await Promise.all(inflight);
}

async function readFileSeq(fh, total, block, depth, ctl) {
  const bufs = Array.from({ length: depth }, () => alignedBuffer(block));
  let pos = 0;
  while (pos < total) {
    if (ctl.cancelled) throw new Error('cancelled');
    const jobs = [];
    for (let i = 0; i < depth && pos < total; i++) {
      const len = Math.min(block, total - pos);
      jobs.push(fh.read(bufs[i], 0, len, pos));
      pos += len;
    }
    await Promise.all(jobs);
  }
}

async function seqTest(dir, o, ctl, report) {
  const size = o.size || 1024 * MiB;
  const block = o.block || MiB;
  const depth = o.depth || 4;
  const file = path.join(dir, 'PAKER_BENCH_SEQ.tmp');
  const out = { size, block, depth };
  let fh;
  try {
    fh = await fs.promises.open(file, 'w+');
    let t = now(), done = 0;
    await writeFileSeq(fh, size, block, depth, ctl, (n) => { done += n; report && report({ test: o.label || 'SEQ', phase: 'zapis', frac: done / size }); });
    await fh.sync();
    out.writeMBps = size / (now() - t) / 1e6;
    await fh.close();
    fh = await fs.promises.open(file, 'r');
    t = now();
    await readFileSeq(fh, size, block, depth, ctl);
    out.readMBps = size / (now() - t) / 1e6;
  } finally {
    if (fh) await fh.close().catch(() => {});
    await fs.promises.unlink(file).catch(() => {});
  }
  return out;
}

async function randTest(dir, o, ctl, report) {
  const fileSize = o.fileSize || 1024 * MiB;
  const io = o.io || 4096;
  const depth = o.depth || 1;
  const sec = o.seconds || 5;
  const file = path.join(dir, 'PAKER_BENCH_RND.tmp');
  const out = { fileSize, io, depth };
  let fh;
  try {
    fh = await fs.promises.open(file, 'w+');
    await writeFileSeq(fh, fileSize, 4 * MiB, 4, ctl);
    await fh.sync();
    const slots = Math.floor(fileSize / io);
    const rnd = () => Math.floor(Math.random() * slots) * io;
    const rbufs = Array.from({ length: depth }, () => alignedBuffer(io));
    const wbuf = randomBuf(io);

    // odczyt losowy
    let ops = 0, lat = 0;
    let t0 = now(), end = t0 + sec;
    await Promise.all(Array.from({ length: depth }, async (_, w) => {
      while (now() < end && !ctl.cancelled) { const t = now(); await fh.read(rbufs[w], 0, io, rnd()); lat += now() - t; ops++; }
    }));
    const el = now() - t0;
    out.readIops = ops / el; out.readMBps = ops * io / el / 1e6; out.readLatencyUs = ops ? lat / ops * 1e6 : null;
    report && report({ test: o.label, phase: 'odczyt', frac: 0.5 });

    // zapis losowy, z synchronizacją co partię – mierzymy tempo trwałego zapisu
    ops = 0; lat = 0;
    t0 = now(); end = t0 + sec;
    const batch = Math.max(16, depth * 8);
    while (now() < end && !ctl.cancelled) {
      const t = now();
      const jobs = [];
      for (let i = 0; i < batch; i++) jobs.push(fh.write(wbuf, 0, io, rnd()));
      // ograniczamy współbieżność do głębokości kolejki
      for (let i = 0; i < jobs.length; i += depth) await Promise.all(jobs.slice(i, i + depth));
      await fh.datasync();
      lat += now() - t; ops += batch;
    }
    const el2 = now() - t0;
    out.writeIops = ops / el2; out.writeMBps = ops * io / el2 / 1e6; out.writeLatencyUs = ops ? lat / ops * 1e6 : null;
  } finally {
    if (fh) await fh.close().catch(() => {});
    await fs.promises.unlink(file).catch(() => {});
  }
  return out;
}

// Pliki o różnych rozmiarach: ile plików/s i jaka przepustowość, jak przy kopiowaniu w Eksploratorze.
async function fileSizeMatrix(dir, o, ctl, report) {
  const sizes = o.sizes || [4 * 1024, 64 * 1024, MiB, 16 * MiB, 256 * MiB];
  const budget = o.budget || 128 * MiB;
  const sub = path.join(dir, 'PAKER_BENCH_FILES');
  await fs.promises.mkdir(sub, { recursive: true });
  const rows = [];
  try {
    for (const sz of sizes) {
      if (ctl.cancelled) break;
      const count = Math.max(2, Math.min(o.maxFiles || 3000, Math.floor(Math.max(budget, sz * 2) / sz)));
      const data = randomBuf(Math.max(sz, 4096)).subarray(0, sz);
      let t = now();
      for (let i = 0; i < count; i++) {
        if (ctl.cancelled) throw new Error('cancelled');
        const fh = await fs.promises.open(path.join(sub, `f${sz}_${i}.bin`), 'w');
        await fh.write(data, 0, sz, 0);
        await fh.close();
      }
      // jedna synchronizacja całej partii (przez ponowne otwarcie ostatniego pliku)
      try { const l = await fs.promises.open(path.join(sub, `f${sz}_${count - 1}.bin`), 'r+'); await l.sync(); await l.close(); } catch { /* ignoruj */ }
      const w = now() - t;
      t = now();
      for (let i = 0; i < count; i++) {
        const fh = await fs.promises.open(path.join(sub, `f${sz}_${i}.bin`), 'r');
        const b = alignedBuffer(sz);
        await fh.read(b, 0, sz, 0);
        await fh.close();
      }
      const r = now() - t;
      rows.push({ size: sz, count, writeFilesPerSec: count / w, readFilesPerSec: count / r, writeMBps: count * sz / w / 1e6, readMBps: count * sz / r / 1e6 });
      report && report({ test: 'PLIKI', phase: `${sz} B`, frac: rows.length / sizes.length });
      for (let i = 0; i < count; i++) await fs.promises.unlink(path.join(sub, `f${sz}_${i}.bin`)).catch(() => {});
    }
  } finally {
    await fs.promises.rm(sub, { recursive: true, force: true }).catch(() => {});
  }
  return rows;
}

/**
 * Zestaw „jak CrystalDiskMark”. profile: 'quick' (256 MiB, 3 s) | 'normal' (1 GiB, 5 s) | 'long' (4 GiB, 8 s)
 */
async function runBenchmark(dir, opts = {}, onProgress = () => {}, ctl = { cancelled: false }) {
  const prof = { quick: [256 * MiB, 3], normal: [1024 * MiB, 5], long: [4096 * MiB, 8] }[opts.profile || 'normal'];
  const [size, sec] = prof;
  const res = { dir, size, profile: opts.profile || 'normal', startedAt: new Date().toISOString(), notes: [] };
  const exe = opts.diskspd !== undefined ? opts.diskspd : (process.platform === 'win32' ? toolPath('diskspd') : null);
  const steps = [
    ['SEQ1M Q8T1', () => seqTest(dir, { size, block: MiB, depth: 8, label: 'SEQ1M Q8' }, ctl, onProgress), 'seq1m'],
    ['SEQ1M Q1T1', () => seqTest(dir, { size, block: MiB, depth: 1, label: 'SEQ1M Q1' }, ctl, onProgress), 'seq1mQ1'],
    ['RND4K Q32T1', () => randTest(dir, { fileSize: size, io: 4096, depth: 32, seconds: sec, label: 'RND4K Q32' }, ctl, onProgress), 'rnd4kQ32'],
    ['RND4K Q1T1', () => randTest(dir, { fileSize: size, io: 4096, depth: 1, seconds: sec, label: 'RND4K Q1' }, ctl, onProgress), 'rnd4kQ1']
  ];
  let measured = false;
  if (exe) {
    const file = path.join(dir, 'PAKER_BENCH_DSPD.tmp');
    let fh;
    try {
      onProgress({ test: 'Plik testowy', phase: 'start', step: 0, steps: 5 });
      fh = await fs.promises.open(file, 'w');
      await writeFileSeq(fh, size, 4 * MiB, 4, ctl);
      await fh.sync(); await fh.close(); fh = null;
      Object.assign(res, await diskspd.runTests(exe, file, sec, ctl, onProgress));
      res.engine = 'DiskSpd (bez pamięci podręcznej)';
      measured = true;
    } catch (e) {
      if (e.message === 'cancelled') return { cancelled: true };
      if (e.code === 'ENOSPC') throw e;
      res.notes.push(`${e.message} Użyto pomiaru wbudowanego.`);
    } finally {
      if (fh) await fh.close().catch(() => {});
      await fs.promises.unlink(file).catch(() => {});
    }
  }
  if (!measured) {
    res.engine = 'pomiar wbudowany';
    res.notes.push('Odczyty mogą być zawyżone przez pamięć podręczną systemu.');
    for (let i = 0; i < steps.length; i++) {
      if (ctl.cancelled) return { cancelled: true };
      onProgress({ test: steps[i][0], phase: 'start', step: i, steps: steps.length + 1 });
      try { res[steps[i][2]] = await steps[i][1](); } catch (e) { if (e.message === 'cancelled') return { cancelled: true }; throw e; }
    }
  }
  if (opts.files !== false) {
    onProgress({ test: 'PLIKI', phase: 'start', step: steps.length, steps: steps.length + 1 });
    try { res.files = await fileSizeMatrix(dir, { budget: opts.profile === 'quick' ? 32 * MiB : 128 * MiB }, ctl, onProgress); }
    catch (e) { if (e.message === 'cancelled') return { cancelled: true }; throw e; }
  }
  if (res.files) res.notes.push('Test plików różnej wielkości mierzy kopiowanie przez system plików, więc odczyt może pochodzić z pamięci RAM.');
  res.finishedAt = new Date().toISOString();
  return res;
}

module.exports = { runBenchmark, seqTest, randTest, fileSizeMatrix };
