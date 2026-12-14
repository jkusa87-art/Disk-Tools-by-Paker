'use strict';
// Ustawienia i historia SMART (jeden zapis dziennie na dysk), żeby pokazać TREND: czy liczba złych sektorów rośnie.

const fs = require('fs');
const path = require('path');

const DEFAULTS = { benchProfile: 'normal', slcGiB: 50, surfaceStride: 1, lastDir: '', declaredGB: '' };

function readJson(file, fallback) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } }
function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  fs.renameSync(tmp, file);
}

function driveKey(d) {
  const s = (d.serial || '').replace(/\s+/g, '');
  return `${(d.model || 'dysk').replace(/\s+/g, '_')}|${s || d.sizeBytes}`;
}

function snapshotOf(d, t = Date.now()) {
  const s = d.smart || {};
  const n = s.nvme || {};
  return {
    t, poh: s.powerOnHours ?? null, temp: s.temperatureC ?? null,
    realloc: s.reallocated ?? null, pending: s.pending ?? null, uncorr: s.uncorrectable ?? null,
    used: s.percentUsed ?? n.percentUsed ?? null, life: s.lifeLeftPct ?? null, media: n.mediaErrors ?? null
  };
}

const TRACKED = [
  ['realloc', 'Przeniesione sektory'], ['pending', 'Sektory oczekujące'], ['uncorr', 'Nienaprawialne sektory'],
  ['media', 'Błędy nośnika NVMe']
];

function createStore(dir) {
  const settingsFile = path.join(dir, 'settings.json');
  const historyFile = path.join(dir, 'history.json');
  return {
    dir,
    loadSettings() { return { ...DEFAULTS, ...readJson(settingsFile, {}) }; },
    saveSettings(s) { const m = { ...DEFAULTS, ...s }; writeJson(settingsFile, m); return m; },
    loadHistory() { return readJson(historyFile, {}); },
    /** Zapisuje próbkę (max raz na dobę) i zwraca ostrzeżenia o pogorszeniu względem poprzedniej doby. */
    recordSmart(d, now = Date.now()) {
      if (!d.smart || !d.smart.available) return { warnings: [], snapshots: 0 };
      const h = readJson(historyFile, {});
      const key = driveKey(d);
      const list = h[key] || [];
      const snap = snapshotOf(d, now);
      const day = (t) => Math.floor(t / 86400000);
      const last = list[list.length - 1];
      const warnings = [];
      const prev = last && day(last.t) === day(now) ? list[list.length - 2] : last;
      if (prev) {
        for (const [k, name] of TRACKED) {
          if (snap[k] != null && prev[k] != null && snap[k] > prev[k]) {
            warnings.push({ key: k, text: `${name}: wzrost z ${prev[k]} do ${snap[k]} od ${new Date(prev.t).toLocaleDateString('pl-PL')}.` });
          }
        }
      }
      if (last && day(last.t) === day(now)) list[list.length - 1] = snap; else list.push(snap);
      h[key] = list.slice(-400);
      writeJson(historyFile, h);
      return { warnings, snapshots: h[key].length };
    },
    historyFor(d) { return readJson(historyFile, {})[driveKey(d)] || []; }
  };
}

module.exports = { createStore, driveKey, snapshotOf, DEFAULTS };
