'use strict';
// Raport HTML (jeden plik, do wydruku/PDF i do załączenia do reklamacji), JSON i CSV.

const f = require('./fmt');

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const row = (k, v) => `<tr><th>${esc(k)}</th><td>${esc(v == null || v === '' ? '—' : v)}</td></tr>`;
const num = (v, d = 1) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(d).replace('.', ','));
const LEVEL = { good: '#2e7d32', warn: '#ef6c00', bad: '#c62828', info: '#546e7a' };

function driveSection(d) {
  if (!d) return '';
  const s = d.smart || {};
  const vols = (d.volumes || []).map((v) => `${v.mount} ${v.label ? '(' + v.label + ') ' : ''}${v.fs}`).join(', ');
  return `<h2>Dysk</h2><table>
    ${row('Model', d.model)}${row('Numer seryjny', d.serial)}${row('Firmware', d.firmware)}
    ${row('Pojemność', d.sizeBytes ? `${f.bytesSI(d.sizeBytes)} (${f.bytes(d.sizeBytes)})` : '')}
    ${row('Interfejs', d.busType)}${row('Typ', d.mediaType)}${row('Woluminy', vols)}
    ${d.usbId ? row('Identyfikator USB', `${(d.usbId.vid || '').toUpperCase()}:${(d.usbId.pid || '').toUpperCase()} – ${d.usbId.vendorName || 'nieznany producent'}`) : ''}
    ${d.pciId && d.pciId.name ? row('Kontroler (PCI)', `${d.pciId.name} (${(d.pciId.vid || '').toUpperCase()})`) : ''}
    ${row('Producent pamięci NAND', d.nand && d.nand.maker ? `${d.nand.maker} (${d.nand.certainty})` : 'nieustalono – wymaga polecenia producenckiego kontrolera')}
    ${row('Godziny pracy', s.powerOnHours != null ? f.hoursToText(s.powerOnHours) : '')}
    ${row('Temperatura', s.temperatureC != null ? s.temperatureC + ' °C' : '')}
    ${row('Liczba włączeń', s.powerCycles)}
    ${s.percentUsed != null ? row('Zużycie SSD', s.percentUsed + ' %') : ''}
    ${s.dataWrittenBytes != null ? row('Zapisano łącznie', f.bytes(s.dataWrittenBytes)) : ''}
  </table>`;
}

function smartSection(d) {
  const info = d && d.smartInfo;
  if (!info) return '';
  const fi = info.findings.map((x) => `<li style="color:${LEVEL[x.level] || '#000'}"><b>${esc(x.title)}</b> ${esc(x.text)}</li>`).join('');
  const attrs = ((d.smart && d.smart.attributes) || []).map((a) =>
    `<tr${a.failing ? ' class="bad"' : ''}><td>${a.id}</td><td>${esc(a.name)}</td><td>${a.value ?? ''}</td><td>${a.worst ?? ''}</td><td>${a.thresh ?? ''}</td><td>${esc(a.rawText)}</td></tr>`).join('');
  return `<h2>Stan dysku (SMART)${info.score != null ? ` – ocena ${info.score}/100` : ''}</h2><ul>${fi}</ul>` +
    (attrs ? `<table class="grid"><tr><th>ID</th><th>Atrybut</th><th>Wartość</th><th>Najgorsza</th><th>Próg</th><th>Surowa</th></tr>${attrs}</table>` : '');
}

function capacitySection(c, a) {
  if (!c) return '';
  const col = { genuine: '#2e7d32', suspicious: '#ef6c00', fake: '#c62828', defective: '#c62828', unknown: '#546e7a' }[a && a.verdict] || '#000';
  return `<h2>Test pojemności</h2>
    ${a ? `<p class="verdict" style="border-color:${col};color:${col}">${esc(a.title)}</p><ul>${a.reasons.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    <table>${row('Tryb', c.mode === 'full' ? 'pełny (każdy sektor)' : 'szybki (próbkowanie)')}
    ${row('Zadeklarowana pojemność testu', f.bytes(c.size))}
    ${row('Sprawdzone bloki 1 MiB', `${c.testedBlocks} z ${c.totalBlocks}`)}${row('Bloki z błędami', c.badBlockCount)}
    ${row(c.scope === 'free-space' ? (c.verdict === 'ok' ? 'Rozmiar badanego obszaru wolnego miejsca' : 'Szacunkowa granica błędów w badanym obszarze') : 'Szacunkowy prawdziwy rozmiar', c.realBytes != null ? f.bytes(c.realBytes) + (c.verdict === 'ok' ? '' : (c.wrap && !c.wrap.exact ? ' (górna granica)' : '')) : '—')}
    ${row('Średnia prędkość zapisu / odczytu', `${num(c.writeMBps)} / ${num(c.readMBps)} MB/s`)}
    ${row('Czas testu', f.duration(c.elapsedSec))}</table>
    ${c.notes && c.notes.length ? `<ul>${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`;
}

function stabilitySection(s) {
  if (!s) return '';
  const names = { prng: 'losowe', zero: 'zera 0x00', ff: 'jedynki 0xFF', aa55: 'naprzemienne 0xAA/0x55' };
  return `<h2>Test stabilności</h2><table class="grid"><tr><th>Przejście</th><th>Wzór</th><th>Zapis MB/s</th><th>Odczyt MB/s</th><th>Błędy danych</th></tr>
    ${s.passes.map((p, i) => `<tr><td>${i + 1}</td><td>${names[p.kind] || p.kind}</td><td>${num(p.writeMBps)}</td><td>${num(p.readMBps)}</td><td>${p.mismatches + p.errors}</td></tr>`).join('')}</table>
    <p>Wynik: <b>${{ stable: 'stabilny', jittery: 'dane poprawne, ale prędkość niestabilna', unstable: 'niestabilny / błędy danych' }[s.verdict] || s.verdict}</b>. Gwałtownych spadków prędkości: ${s.spikes}.</p>`;
}

function benchSection(b) {
  if (!b) return '';
  const r = (k, v) => row(k, v);
  return `<h2>Prędkość</h2><table>
    ${r('Sekwencyjny 1 MiB Q8 – odczyt / zapis', `${num(b.seq1m && b.seq1m.readMBps)} / ${num(b.seq1m && b.seq1m.writeMBps)} MB/s`)}
    ${r('Sekwencyjny 1 MiB Q1 – odczyt / zapis', `${num(b.seq1mQ1 && b.seq1mQ1.readMBps)} / ${num(b.seq1mQ1 && b.seq1mQ1.writeMBps)} MB/s`)}
    ${r('Metoda pomiaru', b.engine)}
    ${r('Losowy 4K Q32 – odczyt / zapis', `${num(b.rnd4kQ32 && b.rnd4kQ32.readMBps, 2)} / ${num(b.rnd4kQ32 && b.rnd4kQ32.writeMBps, 2)} MB/s (${Math.round(b.rnd4kQ32 ? b.rnd4kQ32.readIops : 0)} / ${Math.round(b.rnd4kQ32 ? b.rnd4kQ32.writeIops : 0)} IOPS)`)}
    ${r('Losowy 4K Q1 – odczyt / zapis', `${num(b.rnd4kQ1 && b.rnd4kQ1.readMBps, 2)} / ${num(b.rnd4kQ1 && b.rnd4kQ1.writeMBps, 2)} MB/s (${Math.round(b.rnd4kQ1 ? b.rnd4kQ1.readIops : 0)} / ${Math.round(b.rnd4kQ1 ? b.rnd4kQ1.writeIops : 0)} IOPS)`)}
    </table>` + (b.files ? `<table class="grid"><tr><th>Rozmiar pliku</th><th>Pliki/s zapis</th><th>Pliki/s odczyt</th><th>Zapis MB/s</th><th>Odczyt MB/s</th></tr>
    ${b.files.map((x) => `<tr><td>${esc(f.bytes(x.size, 0))}</td><td>${Math.round(x.writeFilesPerSec)}</td><td>${Math.round(x.readFilesPerSec)}</td><td>${num(x.writeMBps)}</td><td>${num(x.readMBps)}</td></tr>`).join('')}</table>` : '') +
    (b.notes && b.notes.length ? `<p class="note">${b.notes.map(esc).join(' ')}</p>` : '');
}

function slcSection(s) {
  if (!s || !s.analysis) return '';
  return `<h2>Test wypełnienia (bufor SLC)</h2><p>${esc(s.analysis.text)}</p><p class="note">Zapisano ${f.bytes(s.written)} w ${f.duration(s.elapsedSec)}.</p>`;
}

function surfaceSection(s, v) {
  if (!s) return '';
  const names = ['≤ 5 ms', '≤ 20 ms', '≤ 50 ms', '≤ 200 ms', '≤ 500 ms', '> 500 ms', 'błąd'];
  return `<h2>Skan powierzchni</h2>${v ? `<p style="color:${LEVEL[v.level]}"><b>${esc(v.text)}</b></p>` : ''}
    <table class="grid"><tr>${s.buckets.map((_, i) => `<th>${names[i]}</th>`).join('')}</tr><tr>${s.buckets.map((x) => `<td>${x}</td>`).join('')}</tr></table>
    <p class="note">Średnio ${num(s.avgMBps)} MB/s (min ${num(s.minMBps)}, maks ${num(s.maxMBps)}), blok ${f.bytes(s.block, 0)}, odczytano ${s.blocksRead} bloków.</p>`;
}

function buildHtml(data) {
  const when = new Date(data.generated || Date.now()).toLocaleString('pl-PL');
  return `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><title>${esc(data.title || 'Raport dysku')}</title>
<style>body{font:14px/1.45 "Segoe UI",system-ui,sans-serif;color:#263238;max-width:900px;margin:24px auto;padding:0 16px}
h1{margin:0}h1 small{font-weight:400;color:#607d8b;font-size:14px}h2{margin:26px 0 6px;border-bottom:2px solid #00bfa5;padding-bottom:3px;font-size:17px}
table{border-collapse:collapse;width:100%;margin:6px 0}th,td{border-bottom:1px solid #eceff1;text-align:left;padding:4px 8px}table:not(.grid) th{width:42%;color:#607d8b;font-weight:500}
table.grid th{background:#eceff1}tr.bad td{color:#c62828;font-weight:600}.verdict{font-size:18px;font-weight:700;border:2px solid;border-radius:8px;padding:8px 12px}
.note{color:#607d8b;font-size:12px}footer{margin-top:30px;color:#90a4ae;font-size:12px}</style></head><body>
<h1>${esc(data.title || 'Raport dysku')} <small>${esc(when)}</small></h1>
${driveSection(data.drive)}${smartSection(data.drive)}${capacitySection(data.capacity, data.assessment)}${stabilitySection(data.stability)}${benchSection(data.benchmark)}${slcSection(data.slc)}${surfaceSection(data.surface, data.surfaceVerdict)}
<footer>Raport wygenerowany przez Disk Tools by Paker. Program niczego nie wysyła z komputera.</footer></body></html>`;
}

function benchCsv(b) {
  const lines = ['test;odczyt MB/s;zapis MB/s;odczyt IOPS;zapis IOPS'];
  const c = (x) => (x == null ? '' : String(Math.round(x * 100) / 100).replace('.', ','));
  for (const [n, k] of [['SEQ1M Q8', 'seq1m'], ['SEQ1M Q1', 'seq1mQ1'], ['RND4K Q32', 'rnd4kQ32'], ['RND4K Q1', 'rnd4kQ1']]) {
    const x = b && b[k]; if (x) lines.push([n, c(x.readMBps), c(x.writeMBps), c(x.readIops), c(x.writeIops)].join(';'));
  }
  for (const x of (b && b.files) || []) lines.push([`PLIK ${x.size} B`, c(x.readMBps), c(x.writeMBps), c(x.readFilesPerSec), c(x.writeFilesPerSec)].join(';'));
  return '﻿' + lines.join('\r\n');
}

module.exports = { buildHtml, benchCsv, esc };
