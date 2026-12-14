'use strict';
// Drobne funkcje formatowania (polskie liczby, rozmiary, czas).

const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];

function bytes(n, digits = 2) {
  if (n == null || !isFinite(n)) return '—';
  let v = Math.abs(n), i = 0;
  while (v >= 1024 && i < UNITS.length - 1) { v /= 1024; i++; }
  const s = (i === 0 ? String(Math.round(v)) : v.toFixed(digits)).replace('.', ',');
  return `${n < 0 ? '-' : ''}${s} ${UNITS[i]}`;
}

// Rozmiar „handlowy” (dziesiętny), taki jak na opakowaniu: 64 GB, 2 TB.
function bytesSI(n, digits = 1) {
  if (n == null || !isFinite(n)) return '—';
  const u = ['B', 'kB', 'MB', 'GB', 'TB', 'PB'];
  let v = Math.abs(n), i = 0;
  while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; }
  const s = (i === 0 ? String(Math.round(v)) : v.toFixed(digits)).replace('.', ',').replace(/,0$/, '');
  return `${s} ${u[i]}`;
}

function mbps(bytesPerSec, digits = 1) {
  if (bytesPerSec == null || !isFinite(bytesPerSec)) return '—';
  return (bytesPerSec / 1e6).toFixed(digits).replace('.', ',');
}

function duration(sec) {
  if (sec == null || !isFinite(sec)) return '—';
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h} h ${m} min`;
  if (m) return `${m} min ${s} s`;
  return `${s} s`;
}

function hoursToText(h) {
  if (h == null || !isFinite(h)) return '—';
  const d = Math.floor(h / 24);
  if (d >= 365) return `${h.toLocaleString('pl-PL')} h (ok. ${(d / 365).toFixed(1).replace('.', ',')} roku pracy)`;
  if (d >= 1) return `${h.toLocaleString('pl-PL')} h (${d} dni)`;
  return `${h} h`;
}

module.exports = { bytes, bytesSI, mbps, duration, hoursToText };
