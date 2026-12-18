'use strict';
// Test wypełnienia: ciągły zapis i wykres prędkości w funkcji ilości zapisanych danych.
// Pokazuje rozmiar bufora SLC (szybkiej strefy), prędkość po jego wyczerpaniu, kolejne stopnie spadku i wahania (throttling).
// Tego nie robi żaden popularny, darmowy program z graficznym interfejsem.

const { TestFiles } = require('./test-files');
const { alignedBuffer } = require('./pattern');

const now = () => Number(process.hrtime.bigint()) / 1e9;
const MiB = 1024 * 1024;

function movingMedian(a, w) {
  const out = [], h = Math.floor(w / 2);
  for (let i = 0; i < a.length; i++) {
    const s = a.slice(Math.max(0, i - h), Math.min(a.length, i + h + 1)).sort((x, y) => x - y);
    out.push(s[Math.floor(s.length / 2)]);
  }
  return out;
}
const med = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

/**
 * @param {Array<{bytes:number, mbps:number}>} samples  próbki: bajty zapisane do tej pory (koniec próbki) i prędkość w MB/s
 */
function analyzeFillCurve(samples) {
  const n = samples.length;
  const res = { samples: n, burstMBps: null, cacheBytes: null, sustainedMBps: null, dropPct: null, stages: [], throttling: false, verdict: 'unknown', text: '' };
  if (n < 6) { res.text = 'Za mało próbek, zapisz więcej danych.'; return res; }
  const v = movingMedian(samples.map((s) => s.mbps), 5);
  const head = Math.max(3, Math.min(10, Math.floor(n / 10)));
  res.burstMBps = med(v.slice(0, head));

  // stopnie: kolejne trwałe spadki poniżej 60% bieżącego poziomu (trzy próbki z rzędu)
  let level = res.burstMBps;
  const starts = [0];                                // bajty, od których zaczyna się kolejny stopień
  for (let i = head; i < n - 2; i++) {
    if (v[i] < level * 0.6 && v[i + 1] < level * 0.6 && v[i + 2] < level * 0.6) {
      starts.push(i > 0 ? samples[i - 1].bytes : 0);
      level = med(v.slice(i + 1, Math.min(n, i + 12)));
      i += 3;
    }
  }
  const stages = starts.map((from, k) => {
    const to = k + 1 < starts.length ? starts[k + 1] : samples[n - 1].bytes;
    const seg = v.filter((_, i) => samples[i].bytes > from && samples[i].bytes <= to);
    return { fromBytes: from, toBytes: to, mbps: med(seg.slice(Math.min(2, Math.max(0, seg.length - 1)))) };
  });
  res.stages = stages;
  if (stages.length > 1) {
    res.cacheBytes = stages[1].fromBytes;
    res.sustainedMBps = stages[stages.length - 1].mbps;
    res.dropPct = Math.round((1 - res.sustainedMBps / res.burstMBps) * 100);
  } else {
    res.sustainedMBps = med(v.slice(Math.floor(n * 0.6)));
  }
  // wahania w ostatnim stopniu: duży rozrzut względem mediany oznacza throttling lub zwalnianie kontrolera
  const lastFrom = stages[stages.length - 1].fromBytes;
  const tail = samples.filter((s) => s.bytes > lastFrom).map((s) => s.mbps).slice(3);
  const tm = med(tail);
  const jitter = tail.length >= 8 ? tail.filter((x) => x < tm * 0.5 || x > tm * 1.8).length / tail.length : 0;
  res.throttling = jitter > 0.2;

  if (stages.length === 1) {
    res.verdict = 'nocache';
    res.text = `Nie wykryto spadku prędkości w ${(samples[n - 1].bytes / 1073741824).toFixed(1).replace('.', ',')} GiB zapisu. Prędkość stabilna (ok. ${Math.round(res.sustainedMBps)} MB/s) – brak buforu SLC albo większy niż testowany zakres.`;
  } else {
    const gib = (res.cacheBytes / 1073741824).toFixed(1).replace('.', ',');
    res.verdict = res.sustainedMBps < 100 ? 'slow' : (res.dropPct >= 50 ? 'drop' : 'mild');
    res.text = `Szybki bufor ok. ${gib} GiB (${Math.round(res.burstMBps)} MB/s), potem ${Math.round(res.sustainedMBps)} MB/s (spadek o ${res.dropPct}%).` +
      (stages.length > 2 ? ` Wykryto ${stages.length - 1} stopnie spadku.` : '') +
      (res.sustainedMBps < 100 ? ' Po wyczerpaniu bufora dysk zwalnia do poziomu zbliżonego do talerzowego HDD.' : '') +
      (res.throttling ? ' Prędkość mocno faluje: możliwe przegrzewanie (throttling) lub porządkowanie danych w tle.' : '');
  }
  return res;
}

async function runFillTest(dir, opts = {}, onProgress = () => {}, ctl = { cancelled: false }) {
  const total = opts.bytes;
  if (!total || total < 64 * MiB) throw new Error('Za mało danych do testu (min. 64 MiB).');
  const chunk = 16 * MiB, syncEvery = opts.syncEvery || 64 * MiB;
  const files = new TestFiles(dir, 'PAKER_SLC_FILL_', opts.identity);
  const file = 'fill.tmp';
  const buf = alignedBuffer(chunk);
  require('crypto').randomFillSync(buf);
  const samples = [];
  let fh, written = 0, error = null;
  const t0 = now();
  try {
    fh = await files.open(file);
    let winStart = now(), winBytes = 0, lastReport = 0;
    while (written < total) {
      if (ctl.cancelled) break;
      const len = Math.min(chunk, total - written);
      await files.check(file);
      try { const r = await fh.write(buf, 0, len, written); if (r.bytesWritten !== len) throw Object.assign(new Error('Zapis niepełny'), { code: 'EIO' }); }
      catch (e) { error = { code: e.code || 'ERR', message: String(e.message || e) }; break; }
      written += len; winBytes += len;
      if (winBytes >= syncEvery) {
        await fh.datasync();
        const t = now();
        const mbps = winBytes / (t - winStart) / 1e6;
        samples.push({ bytes: written, mbps, t: t - t0 });
        winStart = t; winBytes = 0;
        if (t - lastReport > 0.3) { lastReport = t; onProgress({ bytes: written, total, mbps }); }
      }
    }
    await files.check(file); await fh.datasync();
  } finally {
    if (fh) await fh.close().catch(() => {});
    await files.cleanup();
  }
  const cancelled = !!ctl.cancelled;
  const analysis = analyzeFillCurve(samples);
  return { cancelled, error, written, total, samples, analysis, elapsedSec: now() - t0 };
}

module.exports = { analyzeFillCurve, runFillTest };
