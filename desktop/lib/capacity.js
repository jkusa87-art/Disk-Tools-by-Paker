'use strict';
// Test prawdziwej pojemności (pendrive, karta, dysk zewnętrzny) i test stabilności.
// Tryby:
//  - quick: próbkowanie całej deklarowanej pojemności (kilkaset regionów po 1 MiB + sondy na granicach 2^n),
//           kilka minut nawet dla dużych nośników;
//  - full:  zapis i weryfikacja KAŻDEGO sektora (jak H2testw / F3), dokładny, ale długi.
// Oprócz „zgadza się / nie zgadza” program wykrywa zawijanie adresów (typowa podróbka) i szacuje prawdziwy rozmiar.

const { SECTOR, fillBlock, checkSector, alignedBuffer } = require('./pattern');

const BLOCK = 1024 * 1024;
const SPB = BLOCK / SECTOR;          // sektorów w bloku
const MAX_SERIES = 400;

const now = () => Number(process.hrtime.bigint()) / 1e9;

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function downsample(arr, max) {
  if (arr.length <= max) return arr.slice();
  const out = [], step = arr.length / max;
  for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
  return out;
}

// Plan: które bloki (po 1 MiB) zapisać i sprawdzić.
function planBlocks(totalBlocks, mode, seed, segBlocks = 1) {
  if (mode === 'full') return Array.from({ length: totalBlocks }, (_, i) => i);
  const set = new Set([0, totalBlocks - 1]);
  // Ciągłe „okno” na początku nośnika: zawinięte adresy z dalszych próbek trafią w nie i zdradzą zawijanie
  // (próbki rozproszone same rzadko wpadają na ten sam adres fizyczny).
  const prefix = Math.max(1, Math.min(1024, Math.floor(totalBlocks / 4)));
  for (let i = 0; i < prefix; i++) set.add(i);
  // próbki leżą na początkach segmentów plików (tam zapis nie wymaga zerowania luk przez system plików)
  const snap = (b) => Math.floor(b / segBlocks) * segBlocks;
  const K = Math.min(Math.ceil(totalBlocks / segBlocks), 768);
  const r = rng(seed ^ 0x5eed);
  for (let i = 0; i < K; i++) set.add(snap(Math.min(totalBlocks - 1, Math.floor(((i + r()) / K) * totalBlocks))));
  // sondy na granicach potęg dwójki: fałszywe nośniki mają zwykle rzeczywisty rozmiar 2^n (np. 8, 16, 32, 64 GiB)
  for (let p = 64; p < totalBlocks; p *= 2) { set.add(p - 1); set.add(p); }
  return Array.from(set).filter((b) => b >= 0 && b < totalBlocks).sort((a, b) => a - b);
}

function shuffle(arr, r) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function mergeRanges(blocks) {
  const out = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (last && b === last.to + 1) last.to = b; else out.push({ from: b, to: b });
  }
  return out;
}

function gcd(a, b) { while (b) { [a, b] = [b, a % b]; } return a; }

function median(a) {
  if (!a.length) return null;
  const s = a.slice().sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

/**
 * Analiza wyników weryfikacji. Wydzielona, żeby dało się ją testować bez urządzenia.
 * @param {Array<{block:number, bad:number, statuses:Object, diffs:Object}>} results  wyniki dla sprawdzonych bloków
 */
function analyze(results, o) {
  const { totalBlocks, size, mode } = o;
  const badBlocks = results.filter((r) => r.bad > 0 || r.error).map((r) => r.block).sort((a, b) => a - b);
  const goodBlocks = results.filter((r) => r.bad === 0 && !r.error).map((r) => r.block).sort((a, b) => a - b);
  const statusCounts = {};
  const diffHist = new Map();
  let otherSectors = 0;
  for (const r of results) {
    for (const [k, v] of Object.entries(r.statuses || {})) statusCounts[k] = (statusCounts[k] || 0) + v;
    for (const [d, c] of Object.entries(r.diffs || {})) { diffHist.set(d, (diffHist.get(d) || 0) + c); otherSectors += c; }
  }
  const res = {
    mode, size, totalBlocks, testedBlocks: results.length,
    badBlockCount: badBlocks.length, goodBlockCount: goodBlocks.length,
    statusCounts, badRanges: mergeRanges(badBlocks).slice(0, 200),
    verdict: 'ok', realBytes: null, realRange: null, wrap: null, notes: []
  };
  if (!results.length || results.some((r) => r.error)) {
    res.verdict = 'incomplete';
    res.notes.push('Brak pełnych danych odczytu (błąd wejścia/wyjścia lub brak próbek). Nie można wiarygodnie ocenić pojemności.');
    return res;
  }
  if (!badBlocks.length) { res.realBytes = size; return res; }

  // 1) zawijanie adresów: różnice „oczekiwany − zwrócony” numer sektora są wielokrotnościami rzeczywistej pojemności,
  //    więc jej (górną) ocenę daje NWD istotnych różnic.
  if (otherSectors > 0) {
    let g = 0;
    for (const [d, c] of diffHist) if (c >= 0.01 * otherSectors) g = gcd(g, Math.abs(Number(d)));
    let covered = 0;
    for (const [d, c] of diffHist) if (g && Math.abs(Number(d)) % g === 0) covered += c;
    if (g >= SPB && g * SECTOR < size * 0.995 && covered >= 0.8 * otherSectors) {
      res.verdict = 'fake';
      res.wrap = { periodSectors: g, realBytes: g * SECTOR, share: covered / otherSectors, exact: mode === 'full' };
      res.realBytes = g * SECTOR;
      res.notes.push('Adresy powyżej rzeczywistej pojemności „zawijają się” na początek nośnika – typowa podróbka.');
      if (mode !== 'full') res.notes.push('Prawdziwy rozmiar to szacunek (górna granica). Pełny test podaje go dokładnie.');
      return res;
    }
  }

  // 2) ogon uszkodzony: wszystkie bloki od pierwszego złego w górę są złe → pojemność mniejsza od deklarowanej
  const firstBad = badBlocks[0];
  const goodAfter = goodBlocks.filter((b) => b > firstBad).length;
  const lastGoodBefore = goodBlocks.filter((b) => b < firstBad).pop();
  if (goodAfter === 0) {
    res.verdict = 'fake';
    if (mode === 'full') res.realBytes = firstBad * BLOCK;
    else res.realRange = { min: ((lastGoodBefore == null ? -1 : lastGoodBefore) + 1) * BLOCK, max: firstBad * BLOCK };
    if (mode !== 'full') res.realBytes = res.realRange.min;
    res.notes.push('Odczyt od pewnego adresu w górę zwraca złe dane – nośnik ma mniej pamięci, niż deklaruje.');
    return res;
  }

  // 3) rozproszone błędy przy dobrych blokach dalej: pamięć uszkodzona (nie podróbka rozmiaru)
  res.verdict = 'defective';
  res.notes.push('Błędy są rozproszone, a dalsze obszary działają – nośnik ma uszkodzone komórki lub niestabilny kontroler.');
  return res;
}

async function writeVerify(device, plan, seed, ctl, onProgress, labelPhase) {
  const writeSpeeds = [], readSpeeds = [];
  const buf = alignedBuffer(BLOCK);
  const t0 = now();
  let last = 0, wrote = 0, writeError = null;
  const okPlan = [];
  // --- zapis ---
  for (let i = 0; i < plan.length; i++) {
    if (ctl.cancelled) return { cancelled: true };
    const b = plan[i];
    fillBlock(buf, seed, b * SPB, SPB);
    const t = now();
    try {
      await device.write(b * BLOCK, buf);
    } catch (e) {
      if (e.code === 'DEVICE_CHANGED') throw e;
      writeError = { block: b, code: e.code || 'ERR', message: String((e && e.message) || e) };
      break;
    }
    writeSpeeds.push(BLOCK / (now() - t));
    wrote++; okPlan.push(b);
    if (now() - last > 0.25) {
      last = now();
      onProgress({ phase: 'write', done: i + 1, total: plan.length, mbps: writeSpeeds[writeSpeeds.length - 1] / 1e6 });
    }
  }
  await device.flush();
  await device.reopen();
  return { writeSpeeds, okPlan, writeError, buf, t0, wrote, labelPhase };
}

async function verifyBlocks(device, order, seed, ctl, onProgress) {
  const results = [], readSpeeds = [];
  let last = 0, badSoFar = 0;
  for (let i = 0; i < order.length; i++) {
    if (ctl.cancelled) return { cancelled: true };
    const b = order[i];
    const t = now();
    let data = null, err = null;
    try { data = await device.read(b * BLOCK, BLOCK); } catch (e) { if (e.code === 'DEVICE_CHANGED') throw e; err = e; }
    readSpeeds.push(BLOCK / (now() - t));
    const r = { block: b, bad: 0, statuses: {}, diffs: {}, error: err ? String(err.message || err) : null };
    if (err) { r.bad = SPB; r.statuses.error = SPB; }
    else {
      for (let s = 0; s < SPB; s++) {
        const exp = b * SPB + s;
        const c = checkSector(data, s * SECTOR, seed, exp);
        r.statuses[c.status] = (r.statuses[c.status] || 0) + 1;
        if (c.status !== 'ok') {
          r.bad++;
          if (c.status === 'other') { const d = exp - c.idx; r.diffs[d] = (r.diffs[d] || 0) + 1; }
        }
      }
    }
    if (r.bad) badSoFar++;
    results.push(r);
    if (now() - last > 0.25) {
      last = now();
      onProgress({ phase: 'verify', done: i + 1, total: order.length, mbps: readSpeeds[readSpeeds.length - 1] / 1e6, badBlocks: badSoFar });
    }
  }
  return { results, readSpeeds };
}

/**
 * @param device  obiekt z devices.js
 * @param {{mode:'quick'|'full', seed?:number}} opts
 * @param {(p:object)=>void} onProgress
 * @param {{cancelled:boolean}} ctl
 */
async function runCapacityTest(device, opts = {}, onProgress = () => {}, ctl = { cancelled: false }) {
  const mode = opts.mode === 'full' ? 'full' : 'quick';
  const seed = (opts.seed != null ? opts.seed : (Date.now() & 0x7fffffff)) >>> 0;
  const totalBlocks = Math.floor(device.size / BLOCK);
  if (totalBlocks < 1) throw new Error('Za mało miejsca do testu (potrzeba co najmniej 1 MiB).');
  const t0 = now();
  if (mode === 'quick' && typeof device.prepare === 'function') {
    await device.prepare((p) => onProgress({ ...p, phase: 'prepare' }), ctl);
    if (ctl.cancelled) return { cancelled: true };
  }
  const totalBlocksEff = Math.floor(device.size / BLOCK);
  const plan = totalBlocksEff > 0 ? planBlocks(totalBlocksEff, mode, seed, device.segSize ? Math.max(1, Math.floor(device.segSize / BLOCK)) : 1) : [];
  const w = await writeVerify(device, plan, seed, ctl, onProgress);
  if (w.cancelled) return { cancelled: true };

  const notes = [];
  let verifyOrder = w.okPlan;
  if (w.writeError) {
    notes.push(`Zapis przerwany na ${(w.writeError.block * BLOCK / 1048576).toFixed(0)} MiB (${w.writeError.code}). Sprawdzono tylko zapisany fragment.`);
  }
  // odczyt w innej kolejności niż zapis, żeby nie trafiać w pamięć podręczną
  verifyOrder = mode === 'full' ? verifyOrder.slice().reverse() : shuffle(verifyOrder, rng(seed));
  const v = await verifyBlocks(device, verifyOrder, seed, ctl, onProgress);
  if (v.cancelled) return { cancelled: true };

  const res = analyze(v.results, { totalBlocks: totalBlocksEff, size: device.size, mode });
  res.scope = device.scope || 'device';
  res.requestedBlocks = totalBlocks;
  if (totalBlocksEff < totalBlocks) {
    res.notes.push('Nie udało się zarezerwować całego planowanego obszaru. Wynik niepełny.');
    res.verdict = 'incomplete'; res.realBytes = null; res.realRange = null;
  }
  res.notes.unshift(...notes);
  if (w.writeError) {
    res.writeError = w.writeError;
    res.verdict = 'incomplete'; res.realBytes = null; res.realRange = null;
  }
  if (res.verdict === 'incomplete') { res.wrap = null; res.realBytes = null; }
  res.seed = seed;
  res.elapsedSec = now() - t0;
  res.writeMBps = median(w.writeSpeeds) / 1e6;
  res.readMBps = median(v.readSpeeds) / 1e6;
  res.writeSeries = downsample(w.writeSpeeds.map((x) => x / 1e6), MAX_SERIES);
  res.readSeries = downsample(v.readSpeeds.map((x) => x / 1e6), MAX_SERIES);
  return res;
}

// ───────────────────────── test stabilności ─────────────────────────
// Kilka przejść zapis+odczyt różnymi wzorami na tym samym obszarze. Szuka błędów danych,
// gwałtownych spadków prędkości (typowe dla tanich kontrolerów i zużytych komórek) i rozrzutu opóźnień.
const KINDS = ['prng', 'zero', 'ff', 'aa55', 'prng'];

function uniform(kind) {
  const b = alignedBuffer(BLOCK);
  if (kind === 'zero') b.fill(0);
  else if (kind === 'ff') b.fill(0xff);
  else if (kind === 'aa55') for (let i = 0; i < BLOCK; i += 2) { b[i] = 0xaa; b[i + 1] = 0x55; }
  return b;
}

async function runStabilityTest(device, opts = {}, onProgress = () => {}, ctl = { cancelled: false }) {
  const passes = Math.max(1, Math.min(opts.passes || 3, KINDS.length));
  const regionBlocks = Math.max(1, Math.min(Math.floor(device.size / BLOCK), opts.regionBlocks || 256));
  const seedBase = (opts.seed != null ? opts.seed : Date.now() & 0x7fffffff) >>> 0;
  const t0 = now();
  const out = { passes: [], errors: 0, mismatches: 0, spikes: 0, regionBytes: regionBlocks * BLOCK };
  const buf = alignedBuffer(BLOCK);
  const allW = [], allR = [];
  for (let p = 0; p < passes; p++) {
    const kind = KINDS[p];
    const seed = (seedBase + p * 7919) >>> 0;
    const fixed = kind === 'prng' ? null : uniform(kind);
    const ws = [], rs = [];
    let mism = 0, errs = 0;
    for (let b = 0; b < regionBlocks; b++) {
      if (ctl.cancelled) return { cancelled: true };
      if (fixed) fixed.copy(buf); else fillBlock(buf, seed, b * SPB, SPB);
      const t = now();
      try { await device.write(b * BLOCK, buf); } catch (e) { if (e.code === 'DEVICE_CHANGED') throw e; errs++; continue; }
      ws.push(BLOCK / (now() - t));
      onProgress({ phase: 'write', pass: p + 1, passes, done: b + 1, total: regionBlocks, kind });
    }
    await device.flush(); await device.reopen();
    const order = shuffle(Array.from({ length: regionBlocks }, (_, i) => i), rng(seed));
    for (let i = 0; i < order.length; i++) {
      if (ctl.cancelled) return { cancelled: true };
      const b = order[i];
      const t = now();
      let data;
      try { data = await device.read(b * BLOCK, BLOCK); } catch (e) { if (e.code === 'DEVICE_CHANGED') throw e; errs++; continue; }
      rs.push(BLOCK / (now() - t));
      if (fixed) { if (data.compare(fixed) !== 0) mism++; }
      else for (let s = 0; s < SPB; s++) { if (checkSector(data, s * SECTOR, seed, b * SPB + s).status !== 'ok') { mism++; break; } }
      onProgress({ phase: 'verify', pass: p + 1, passes, done: i + 1, total: regionBlocks, kind });
    }
    out.passes.push({ kind, writeMBps: (median(ws) || 0) / 1e6, readMBps: (median(rs) || 0) / 1e6, mismatches: mism, errors: errs });
    out.mismatches += mism; out.errors += errs;
    allW.push(...ws); allR.push(...rs);
  }
  const mw = median(allW), mr = median(allR);
  out.spikes = allW.filter((x) => x < mw * 0.25).length + allR.filter((x) => x < mr * 0.25).length;
  out.writeSeries = downsample(allW.map((x) => x / 1e6), MAX_SERIES);
  out.readSeries = downsample(allR.map((x) => x / 1e6), MAX_SERIES);
  const spread = (a, m) => { const s = a.slice().sort((x, y) => x - y); return m ? s[Math.floor(s.length * 0.05)] / m : 1; };
  out.writeP5Ratio = allW.length ? spread(allW, mw) : 1;
  out.verdict = out.mismatches || out.errors ? 'unstable'
    : (out.spikes > Math.max(3, (allW.length + allR.length) * 0.05) ? 'jittery' : 'stable');
  out.elapsedSec = now() - t0;
  return out;
}

module.exports = { BLOCK, SPB, planBlocks, analyze, runCapacityTest, runStabilityTest, mergeRanges };
