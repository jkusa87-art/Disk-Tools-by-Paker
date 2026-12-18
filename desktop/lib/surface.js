'use strict';
// Skan powierzchni (tylko odczyt): czas odczytu każdego bloku, mapa wolnych i uszkodzonych obszarów, jak w HDD Tune.
// Dla SSD pokazuje obszary o nietypowo długim czasie odczytu (komórki wymagające wielu korekcji ECC).
// Wymaga dostępu do urządzenia blokowego (administrator / root).

const fs = require('fs');
const { alignedBuffer } = require('./pattern');

const now = () => Number(process.hrtime.bigint()) / 1e9;
// progi opóźnień w ms – jak w HDD Tune; ostatni „błąd”
const THRESH = [5, 20, 50, 200, 500];

function bucketOf(ms) { for (let i = 0; i < THRESH.length; i++) if (ms <= THRESH[i]) return i; return THRESH.length; }

/**
 * @param {(offset:number, buf:Buffer)=>Promise<number>} readAt  zwraca liczbę przeczytanych bajtów lub rzuca wyjątek
 * @param {number} size  rozmiar urządzenia
 * @param {{block?:number, stride?:number, cells?:number}} opts  stride > 1: czytamy co N-ty blok (skan próbkowany)
 */
async function scanSurface(readAt, size, opts = {}, onProgress = () => {}, ctl = { cancelled: false }) {
  const block = opts.block || 1024 * 1024;
  const stride = Math.max(1, opts.stride || 1);
  const total = Math.floor(size / block);
  const nCells = Math.max(1, Math.min(opts.cells || 400, Math.ceil(total / Math.max(1, opts.stride || 1))));
  if (total < 1) throw new Error('Urządzenie jest zbyt małe do skanowania.');
  const buf = alignedBuffer(block);
  const cells = Array.from({ length: nCells }, () => ({ maxMs: 0, errors: 0, n: 0 }));
  const buckets = new Array(THRESH.length + 1).fill(0);
  const errors = [];
  const speeds = [];
  let sumMs = 0, maxMs = 0, count = 0, last = 0;
  const t0 = now();
  for (let b = 0; b < total; b += stride) {
    if (ctl.cancelled) break;
    const t = now();
    let ok = true;
    try { if (await readAt(b * block, buf) !== block) throw Object.assign(new Error('Odczyt niepełny'), {code:'EIO'}); } catch (e) { ok = false; if (errors.length < 200) errors.push({ offset: b * block, message: String(e.code || e.message || e) }); }
    const ms = (now() - t) * 1000;
    const cell = cells[Math.min(nCells - 1, Math.floor((b / total) * nCells))];
    cell.n++;
    if (!ok) { buckets[THRESH.length]++; cell.errors++; cell.maxMs = Math.max(cell.maxMs, 1000); }
    else { buckets[bucketOf(ms)]++; cell.maxMs = Math.max(cell.maxMs, ms); sumMs += ms; if (ms > maxMs) maxMs = ms; speeds.push(block / (ms / 1000) / 1e6); }
    count++;
    if (now() - last > 0.3) { last = now(); onProgress({ done: b / total, blocks: count, mbps: speeds[speeds.length - 1], maxMs, ms: ok ? ms : 1000, err: !ok, errors: errors.length }); }
  }
  const okCount = count - buckets[THRESH.length];
  const sortedSp = speeds.slice().sort((a, b) => a - b);
  return {
    cancelled: !!ctl.cancelled, size, block, stride, blocksRead: count, thresholdsMs: THRESH,
    buckets, errors, errorCount: buckets[THRESH.length],
    avgMBps: okCount ? block * okCount / (sumMs / 1000) / 1e6 : 0,
    minMBps: sortedSp[0] || 0, maxMBps: sortedSp[sortedSp.length - 1] || 0,
    avgMs: okCount ? sumMs / okCount : 0, maxMs,
    cells: cells.map((c) => (c.n ? { ms: c.maxMs, err: c.errors } : null)),
    speedSeries: downsample(speeds, 500),
    slowBlocks: buckets[3] + buckets[4] + buckets[5],
    elapsedSec: now() - t0
  };
}

function downsample(arr, max) {
  if (arr.length <= max) return arr.slice();
  const out = [], step = arr.length / max;
  for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
  return out;
}

// Otwarcie urządzenia do odczytu. Windows: \\.\PHYSICALDRIVEn, Linux: /dev/sdX – oba wymagają uprawnień.
// Node potrafi „poprawić” ścieżkę urządzenia (dokleić ukośnik na końcu) i Windows zwraca wtedy EINVAL.
// Ścieżka podana jako Buffer omija tę przeróbkę.
function deviceCandidates(devicePath) {
  if (!devicePath.startsWith('\\\\.\\')) return [devicePath];
  return [Buffer.from(devicePath), Buffer.from(devicePath.replace('\\\\.\\', '\\\\?\\')), devicePath];
}

async function openDevice(devicePath) {
  let fh, error;
  for (const p of deviceCandidates(devicePath)) {
    try { fh = await fs.promises.open(p, 'r'); break; } catch (e) { error = error || e; }
  }
  if (!fh) throw error;
  return {
    read: async (offset, buf) => { const { bytesRead } = await fh.read(buf, 0, buf.length, offset); if (bytesRead === 0) throw Object.assign(new Error('EOF'), { code: 'EIO' }); return bytesRead; },
    close: () => fh.close()
  };
}

function verdictFor(r) {
  if (r.errorCount > 0) return { level: 'bad', text: `Nieczytelne bloki: ${r.errorCount}. Powierzchnia jest uszkodzona: skopiuj dane i wymień dysk.` };
  if (r.cancelled || !r.blocksRead) return { level: 'warn', text: 'Skan niepełny – nie można ocenić całej powierzchni.' };
  if (r.slowBlocks > Math.max(2, r.blocksRead * 0.002)) return { level: 'warn', text: `Bardzo wolne bloki (powyżej 50 ms): ${r.slowBlocks}. Dysk ma słabe sektory lub zbliża się awaria.` };
  return { level: 'good', text: r.stride > 1 ? 'Próbkowane bloki czytelne, bez wolnych bloków. Nie sprawdzono całej powierzchni.' : 'Cała skanowana powierzchnia czytelna, bez wolnych bloków.' };
}

module.exports = { scanSurface, openDevice, deviceCandidates, verdictFor, THRESH };
