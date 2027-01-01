'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const T = (s) => (window.T ? window.T(s) : s);
  // nazwa w języku programu
  $('#appName').textContent = ({"pl": "Narzędzia dysków", "en": "Disk Tools", "de": "Laufwerkstools", "fr": "Outils disque", "es": "Herramientas de disco", "it": "Strumenti disco", "pt": "Ferramentas de disco", "nl": "Schijfhulpmiddelen", "cs": "Diskové nástroje", "sk": "Diskové nástroje", "uk": "Інструменти дисків", "ru": "Инструменты дисков", "tr": "Disk Araçları", "zh": "磁盘工具"})[window.PakerI18n ? window.PakerI18n.lang : 'pl'] || 'Disk Tools';
  document.title = $('#appName').textContent + ' by Paker';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ───────── formatowanie ─────────
  const U = ['B', 'KiB', 'MiB', 'GiB', 'TiB'];
  const fb = (n, d = 2) => { if (n == null || !isFinite(n)) return '—'; let v = Math.abs(n), i = 0; while (v >= 1024 && i < 4) { v /= 1024; i++; } return (i ? v.toFixed(d) : Math.round(v)).toString().replace('.', ',') + ' ' + U[i]; };
  const SI = ['B', 'kB', 'MB', 'GB', 'TB'];
  const fsi = (n) => { if (n == null || !isFinite(n)) return '—'; let v = n, i = 0; while (v >= 1000 && i < 4) { v /= 1000; i++; } return (i ? v.toFixed(1).replace(/\.0$/, '') : Math.round(v)).toString().replace('.', ',') + ' ' + SI[i]; };
  const fn = (v, d = 1) => (v == null || !isFinite(v) ? '—' : Number(v).toFixed(d).replace('.', ','));
  const fdur = (s) => { if (s == null) return '—'; s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h} h ${m} min` : m ? `${m} min ${s % 60} s` : `${s} s`; };
  const fhours = (h) => { if (h == null) return '—'; const d = Math.floor(h / 24); return d >= 365 ? `${h.toLocaleString('pl-PL')} h (${(d / 365).toFixed(1).replace('.', ',')} roku)` : d >= 1 ? `${h.toLocaleString('pl-PL')} h (${d} dni)` : `${h} h`; };

  // ───────── stan ─────────
  const state = { drives: [], sel: null, platform: '', admin: false, smartctl: null, smart: {}, customDirs: [], running: null, res: {}, live: {} };
  const cur = () => state.drives.find((d) => d.id === state.sel) || null;
  const curFull = () => (state.sel && state.smart[state.sel] && state.smart[state.sel].drive) || cur();

  function applyDyn(root) {
    $$('[data-w]', root).forEach((e) => { e.style.width = e.dataset.w + '%'; });
    $$('[data-left]', root).forEach((e) => { e.style.left = e.dataset.left + '%'; e.style.width = (e.dataset.tw || 0.4) + '%'; });
    $$('[data-ring]', root).forEach((e) => { const [col, pct] = e.dataset.ring.split(','); e.style.background = `conic-gradient(${col} ${pct * 3.6}deg, #cfd8dc 0)`; });
  }

  // ───────── wykres liniowy na canvas ─────────
  function chart(cv, series, o = {}) {
    // cv.height = … nadpisuje atrybut height, więc wysokość z HTML zapamiętujemy przed pierwszym rysowaniem,
    // inaczej przy skalowaniu ekranu 125–200% wykres rósłby przy każdym odświeżeniu
    if (!cv.dataset.h) cv.dataset.h = cv.getAttribute('height') || '160';
    const dpr = window.devicePixelRatio || 1, W = cv.clientWidth || 800, H = parseInt(cv.dataset.h, 10);
    cv.style.height = H + 'px';
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    c.clearRect(0, 0, W, H);
    const L = 48, R = 10, T = 8, B = 22;
    let xmax = 0, ymax = 0;
    for (const s of series) { s.x.forEach((v) => { if (v > xmax) xmax = v; }); s.y.forEach((v) => { if (v > ymax) ymax = v; }); }
    if (o.xmax) xmax = o.xmax;
    if (!xmax) xmax = 1;
    const nice = (v) => { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
    ymax = nice(ymax * 1.05);
    c.font = '11px "Segoe UI", sans-serif'; c.fillStyle = '#607d8b'; c.strokeStyle = '#eceff1'; c.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = T + (H - T - B) * (1 - i / 4);
      c.beginPath(); c.moveTo(L, y); c.lineTo(W - R, y); c.stroke();
      c.textAlign = 'right'; c.fillText(String(Math.round(ymax * i / 4)), L - 6, y + 4);
    }
    c.textAlign = 'center';
    for (let i = 0; i <= 5; i++) { const x = L + (W - L - R) * i / 5; c.textAlign = i === 5 ? 'right' : 'center'; c.fillText((o.xFmt || ((v) => v.toFixed(0)))(xmax * i / 5), x, H - 6); }
    const px = (v) => L + (W - L - R) * (v / xmax), py = (v) => T + (H - T - B) * (1 - v / ymax);
    for (const s of series) {
      c.strokeStyle = s.color; c.lineWidth = 1.6; c.beginPath();
      s.x.forEach((xv, i) => { const X = px(xv), Y = py(s.y[i]); if (i) c.lineTo(X, Y); else c.moveTo(X, Y); });
      c.stroke();
    }
    (o.hlines || []).forEach((h) => { c.strokeStyle = h.color; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(L, py(h.y)); c.lineTo(W - R, py(h.y)); c.stroke(); c.setLineDash([]); c.fillStyle = h.color; c.textAlign = 'left'; c.fillText(h.label, L + 6, py(h.y) - 4); });
    (o.vlines || []).forEach((v) => { c.strokeStyle = v.color; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(px(v.x), T); c.lineTo(px(v.x), H - B); c.stroke(); c.setLineDash([]); c.fillStyle = v.color; c.textAlign = 'left'; c.fillText(v.label, px(v.x) + 4, T + 12); });
    if (series.length > 1 || o.legend) {
      let x = L + 8;
      series.forEach((s) => { if (!s.name) return; c.fillStyle = s.color; c.fillRect(x, T + 2, 10, 10); c.fillStyle = '#455a64'; c.textAlign = 'left'; c.fillText(s.name, x + 14, T + 11); x += 24 + c.measureText(s.name).width; });
    }
  }

  // ───────── baner, lista dysków ─────────
  function renderBanner() {
    const b = $('#banner'); const parts = [];
    if (state.platform === 'win32' && !state.admin) parts.push('<div class="banner-row">Program działa bez uprawnień administratora. Do pełnych danych SMART i skanu powierzchni uruchom go jako administrator. <button data-act="admin">Uruchom jako administrator</button></div>');
    else if (state.platform === 'linux' && !state.admin) parts.push('<div class="banner-row">Bez uprawnień roota nie odczytamy SMART ani nie przeskanujemy powierzchni. Uruchom program przez sudo.</div>');
    b.className = 'banner'; b.innerHTML = parts.join('');
    b.hidden = !parts.length;
  }

  function badge(d) {
    const s = d.smartInfo && d.smartInfo.status;
    return s === 'good' ? '<span class="pill good">zdrowy</span>' : s === 'warn' ? '<span class="pill warn">uwaga</span>' : s === 'bad' ? '<span class="pill bad">zły stan</span>' : '';
  }

  // Kto to naprawdę zrobił: kontroler, NAND i (dla USB) identyfikator
  function makerRows(d) {
    const rows = [];
    if (d.usbId) {
      rows.push(['Identyfikator USB', `${d.usbId.vid.toUpperCase()}:${(d.usbId.pid || '').toUpperCase()}`]);
      rows.push([d.usbId.role === 'ctrl' ? 'Kontroler (USB)' : 'Marka (USB)', d.usbId.vendorName || 'nieznana']);
    }
    if (d.pciId && d.pciId.name) rows.push(['Kontroler', d.pciId.name]);
    rows.push(['Pamięć NAND', d.nand && d.nand.maker ? `${d.nand.maker} (${d.nand.certainty})` : 'nieustalona']);
    return rows;
  }

  function volumeHtml(v) {
    const used = v.size && v.free != null ? v.size - v.free : null;
    return `<div class="vol">
      <div class="vh"><b>${esc(v.mount.replace(/\\$/, '') || v.mount)}</b> ${esc(v.label || '')} <span>${esc(v.fs || '')}${v.cluster ? ` · klaster ${fb(v.cluster)}` : ''}</span></div>
      ${used != null ? `<div class="usage"><i data-w="${Math.round((used / v.size) * 100)}"></i></div>
      <div class="vs"><span>zajęte ${fb(used)} z ${fb(v.size)}</span><span>wolne ${fb(v.free)}</span></div>` : v.size ? `<div class="vs"><span>${fb(v.size)}</span></div>` : ''}
    </div>`;
  }

  function renderDriveList() {
    const el = $('#driveList');
    if (!state.drives.length) { el.innerHTML = '<div class="empty">Nie znaleziono dysków.</div>'; return; }
    el.innerHTML = state.drives.map((d) => {
      const sel = d.id === state.sel;
      const full = sel && state.smart[d.id] && state.smart[d.id].drive;
      return `
      <div class="drive${sel ? ' sel' : ''}" data-id="${esc(d.id)}">
        <div class="nm">${esc(d.model || 'Dysk ' + d.index)}</div>
        <div class="mt"><span class="pill${d.busType === 'USB' ? ' usb' : ''}">${esc(d.busType)}</span><span class="pill">${esc(d.mediaType)}</span><b>${fsi(d.sizeBytes)}</b>${badge(d)}</div>
        ${(d.volumes || []).map(volumeHtml).join('')}
        ${full ? `<div class="mk">${makerRows(full).map(([k, v]) => `<div><span>${esc(k)}</span> ${esc(v)}</div>`).join('')}</div>` : ''}
      </div>`;
    }).join('');
    applyDyn(el);
  }

  // Sam powód, bez nazwy kanału i polecenia
  const why = (e) => String((e && e.message) || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '').split('\n')[0].slice(0, 300);

  async function refreshDrives(keepSel) {
    $('#driveList').innerHTML = '<div class="empty">Odczytuję dyski…</div>';
    try {
      const r = await window.paker.listDrives();
      state.drives = r.drives; state.platform = r.platform; state.admin = r.admin; state.smartctl = r.smartctl;
      renderBanner();
      const keep = keepSel && state.drives.find((d) => d.id === state.sel);
      state.sel = keep ? state.sel : (state.drives.find((d) => d.removable) || state.drives[0] || {}).id || null;
      renderDriveList();
      onSelect();
    } catch (e) {
      $('#driveList').innerHTML = `<div class="empty">${esc(why(e))}</div>`;
    }
  }

  function onSelect() {
    fillVolSelects();
    fillTrimSelect();
    const d = cur();
    $('#surfDrive').textContent = d ? `${d.model} (${fsi(d.sizeBytes)})` : '—';
    if (d) loadSmart(); else $('#infoBody').innerHTML = '<div class="empty">Wybierz dysk z listy po lewej.</div>';
  }

  // ───────── zakładka: stan dysku ─────────
  async function loadSmart() {
    const id = state.sel;
    $('#infoBody').innerHTML = '<div class="empty">Odczytuję dane SMART…</div>';
    try {
      const r = await window.paker.readSmart(id);
      state.smart[id] = r;
      const i = state.drives.findIndex((d) => d.id === id);
      if (i >= 0) { state.drives[i] = { ...state.drives[i], smartInfo: r.drive.smartInfo }; renderDriveList(); }
      if (id === state.sel) renderInfo(r);
    } catch (e) {
      $('#infoBody').innerHTML = `<div class="empty">${esc(why(e))}</div>`;
    }
  }

  function metric(k, v, unit, lv) { if (v == null || v === '') return ''; return `<div class="card"><div class="k">${lv ? `<i class="dot ${lv}"></i>` : ''}${esc(k)}</div><div class="v${v == null || v === '' ? ' na' : ''}">${v == null || v === '' ? '—' : esc(v)}${unit && v != null ? ` <small>${esc(unit)}</small>` : ''}</div></div>`; }

  function summaryText(d) {
    const s = d.smart || {}, info = d.smartInfo || { findings: [] };
    const lines = [`${d.model} · ${d.busType} · ${fsi(d.sizeBytes)}`, `Nr seryjny: ${d.serial || '—'} · firmware: ${d.firmware || '—'}`];
    if (info.score != null) lines.push(`Ocena: ${info.score}/100`);
    for (const x of info.findings) lines.push(`• ${x.title}`);
    if (s.temperatureC != null) lines.push(`Temperatura: ${s.temperatureC} °C`);
    if (s.powerOnHours != null) lines.push(`Godziny pracy: ${fhours(s.powerOnHours)}`);
    if (s.dataWrittenBytes != null) lines.push(`Zapisano łącznie: ${fb(s.dataWrittenBytes)}`);
    return lines.join('\n');
  }



  const USB_SPEED = { 1.5: 'Low-Speed (USB 1.x)', 12: 'Full-Speed (USB 1.1)', 480: 'High-Speed (USB 2.0)', 5000: 'SuperSpeed 5 Gb/s (USB 3.0)', 10000: 'SuperSpeed+ 10 Gb/s (USB 3.1)', 20000: 'SuperSpeed+ 20 Gb/s (USB 3.2)' };
  const fdate = (iso) => { const t = iso ? new Date(iso) : null; return t && !isNaN(t) ? t.toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' }) : null; };
  function usbPanel(d) {
    const u = d.usbInfo; if (!u) return '';
    const rows = [
      metric('Produkt zgłaszany przez urządzenie', u.product),
      metric('Producent zgłaszany przez urządzenie', u.manufacturer),
      metric('Prędkość łącza USB', u.speedMbps != null ? `${u.speedMbps} Mb/s${USB_SPEED[u.speedMbps] ? ' · ' + USB_SPEED[u.speedMbps] : ''}` : null),
      metric('Wersja USB', u.version),
      metric('Maksymalny pobór prądu', u.maxPowerMa != null ? u.maxPowerMa : null, 'mA'),
      metric('Tablica partycji', u.partitionStyle && u.partitionStyle !== 'Unknown' ? u.partitionStyle : null),
      metric('Ochrona przed zapisem', u.readOnly == null ? null : u.readOnly ? 'włączona (tylko do odczytu)' : 'wyłączona'),
      metric('Pierwsze podłączenie do tego komputera', fdate(u.firstSeen)),
      metric('Ostatnie podłączenie', fdate(u.lastSeen))
    ].join('');
    return rows ? `<div class="grid"><h3 class="sect">Dane urządzenia USB</h3>${rows}</div>` : '';
  }

  function renderInfo(r) {
    const d = r.drive, s = (d.busType === 'USB' && d.smart && d.smart.source === 'storage' ? null : d.smart) || {}, n = s.nvme || {}, info = d.smartInfo || { findings: [], status: 'unknown' };
    const col = { good: '#43a047', warn: '#fb8c00', bad: '#e53935', unknown: '#90a4ae' }[info.status];
    const score = info.score == null ? 0 : info.score;
    const statusText = { good: 'Dobry stan', warn: 'Wymaga uwagi', bad: 'Zły stan', unknown: 'Brak danych' }[info.status];
    const notes = []; if (d.usbId) { if (d.usbId.mismatch) notes.push(`<li class="${d.usbId.mismatch.level === 'high' ? 'bad' : 'warn'}">${esc(d.usbId.mismatch.text)}</li>`); (d.usbId.notes || []).forEach((t) => notes.push(`<li class="info">${esc(t)}</li>`)); }
    const warns = (r.warnings || []).map((w) => `<li class="bad">Pogorszenie: ${esc(w.text)}</li>`).join('');
    const attrs = (s.attributes || []);
    const rankLv = { info: 0, good: 1, warn: 2, bad: 3 };
    const lvOf = {};
    info.findings.forEach((f) => { if (f.key && (!lvOf[f.key] || rankLv[f.level] > rankLv[lvOf[f.key]])) lvOf[f.key] = f.level; });
    const lv = (k) => (lvOf[k] && lvOf[k] !== 'info' ? lvOf[k] : '');
    const KEYNAME = { smart: 'samoocena SMART', wear: 'zużycie SSD', temp: 'temperatura', errors: 'błędy nośnika' };
    // Ocena: werdykt bez powtarzania liczb; szczegóły tylko przy ostrzeżeniach
    const problems = info.findings.filter((f) => f.level === 'warn' || f.level === 'bad' || (f.level === 'info' && !f.key));
    const okKeys = Object.keys(KEYNAME).filter((k) => lvOf[k] === 'good');
    const noData = Object.keys(KEYNAME).filter((k) => lvOf[k] === 'info');
    const verdict = [];
    if (okKeys.length) verdict.push(`<li class="good"><b>${problems.some((f) => f.level !== 'info') ? 'Pozostałe kontrole w porządku' : 'Wszystkie kontrole w porządku'}</b><small>${okKeys.map((k) => T(KEYNAME[k])).join(', ')}</small></li>`);
    if (noData.length) verdict.push(`<li class="info"><b>Dysk nie podaje</b><small>${noData.map((k) => T(KEYNAME[k])).join(', ')}</small></li>`);
    $('#infoBody').innerHTML = `
      <div class="panel hero">
        <div class="ring" data-ring="${col},${score}"><b>${info.score == null ? '—' : score}</b></div>
        <div class="grow">
          <div class="nm">${esc(d.model)} <span class="pill ${info.status}">${statusText}</span></div>
          <div class="sb">Nr seryjny ${esc(d.serial || '—')} · firmware ${esc(d.firmware || '—')}</div>
          <div class="sb">${d.smartctl ? 'Źródło SMART: smartctl' : (s.source === 'wmi' ? 'Źródło SMART: Windows (WMI)' : (s.source === 'storage' ? 'Źródło: liczniki Windows Storage' : ''))}</div>
        </div>
        <button id="btnCopy" title="Skopiuj krótkie podsumowanie, np. dla klienta">Kopiuj</button><button id="btnSmart">Odśwież SMART</button>
      </div>
      ${warns ? `<div class="panel"><ul class="findings">${warns}</ul></div>` : ''}
      <div class="panel"><h3>Ocena</h3><ul class="findings">${problems.map((f) => `<li class="${f.level}"><b>${esc(f.title)}</b><small>${esc(f.text)}</small></li>`).join('')}${verdict.join('')}${notes.join('')}</ul></div>
      ${usbPanel(d)}
      <div class="grid">
        <h3 class="sect">Dane SMART odczytane z dysku</h3>
        ${metric('Temperatura', s.temperatureC, '°C', lv('temp'))}
        ${metric('Godziny pracy', s.powerOnHours != null ? fhours(s.powerOnHours) : null)}
        ${metric('Liczba włączeń', s.powerCycles)}
        ${metric(n.percentUsed != null || s.percentUsed != null ? 'Zużycie SSD' : 'Pozostała żywotność', n.percentUsed != null ? n.percentUsed : s.percentUsed != null ? s.percentUsed : s.lifeLeftPct, '%', lv('wear'))}
        ${metric('Zapas komórek', n.availableSpare, '%')}
        ${metric('Zapisano łącznie', s.dataWrittenBytes != null ? fb(s.dataWrittenBytes) : null)}
        ${metric('Odczytano łącznie', s.dataReadBytes != null ? fb(s.dataReadBytes) : null)}
        ${metric('Przeniesione sektory', s.reallocated, '', n.mediaErrors == null ? lv('errors') : '')}
        ${metric('Sektory oczekujące', s.pending)}
        ${metric('Błędy CRC interfejsu', s.crcErrors)}
        ${metric('Nagłe wyłączenia', n.unsafeShutdowns)}
        ${metric('Błędy nośnika', n.mediaErrors, '', lv('errors'))}
        ${metric('Prędkość obrotowa', d.rotationRpm ? d.rotationRpm + ' obr/min' : null)}
        ${metric('Łącze', d.extra && (d.extra.linkSpeed || d.extra.sataVersion))}
        ${metric('Krytyczne ostrzeżenia', n.criticalWarning == null ? null : n.criticalWarning ? '0x' + n.criticalWarning.toString(16) : 'brak')}
        ${metric('Próg alarmowy zapasu komórek', n.spareThreshold, '%')}
        ${metric('Polecenia odczytu', n.hostReads != null ? n.hostReads.toLocaleString('pl-PL') : null)}
        ${metric('Polecenia zapisu', n.hostWrites != null ? n.hostWrites.toLocaleString('pl-PL') : null)}
        ${metric('Wpisy w dzienniku błędów', n.errorLogEntries)}
        ${metric('Czas w temperaturze ostrzegawczej', n.raw && n.raw.warning_temp_time, 'min')}
        ${metric('Czas w temperaturze krytycznej', n.raw && n.raw.critical_comp_time, 'min')}
        ${metric('Czas zajętości kontrolera', n.raw && n.raw.controller_busy_time && (n.raw.controller_busy_time.n != null ? n.raw.controller_busy_time.n : n.raw.controller_busy_time), 'min')}
        ${metric('Czujniki temperatury', n.raw && Array.isArray(n.raw.temperature_sensors) ? n.raw.temperature_sensors.filter((x) => x != null).join(' / ') : null, '°C')}
      </div>
      ${info.score != null || r.history.length ? `<p class="note">Zapisanych pomiarów SMART tego dysku: ${r.history.length} (jeden na dobę, służą do wykrywania pogorszenia).</p>` : ''}`;
    $('#infoBody').querySelectorAll('.grid').forEach((g) => { if (!g.querySelector('.card')) g.remove(); });
    applyDyn($('#infoBody'));
    renderSmartTab(d, s, n);
    $('#btnSmart').onclick = loadSmart;
    $('#btnCopy').onclick = async () => { await navigator.clipboard.writeText(summaryText(d)); $('#btnCopy').textContent = 'Skopiowano'; };
  }

  // ───────── Odczyt SMART: klasyczna tabela surowych atrybutów (SATA) lub dziennik zdrowia NVMe ─────────
  function hex(v, w) { if (v == null || !isFinite(v)) return ''; return Number(v).toString(16).toUpperCase().padStart(w, '0'); }
  function renderSmartTab(d, s, n) {
    const el = $('#smartBody'); if (!el) return;
    const attrs = s.attributes || [];
    const num = (v) => (v && typeof v === 'object' ? (v.n != null ? v.n : v.value) : v);
    let body = '';
    if (attrs.length) {
      body = `<div class="panel tbl"><h3>Atrybuty SMART <small>(najedź na nazwę, aby zobaczyć opis)</small></h3><table><tr><th></th><th>ID</th><th>Atrybut</th><th>Wartość</th><th>Najgorsza</th><th>Próg</th><th>Surowa (hex)</th><th>Surowa</th></tr>
        ${attrs.map((a) => `<tr class="${a.failing ? 'badrow' : ''}"><td><i class="dot ${a.failing ? 'bad' : (a.weight === 'info' ? '' : 'good')}"></i></td><td>${hex(a.id, 2)}</td><td title="${esc(a.desc)}">${esc(a.name)}</td><td class="num">${a.value ?? ''}</td><td class="num">${a.worst ?? ''}</td><td class="num">${a.thresh ?? ''}</td><td class="num mono">${a.raw != null ? hex(a.raw, 12) : ''}</td><td class="num">${esc(a.rawText || (a.raw != null ? a.raw : ''))}</td></tr>`).join('')}</table></div>`;
    } else if (n && n.raw) {
      const r = n.raw, cb = num(r.critical_warning);
      const rows = [
        ['01', 'Ostrzeżenie krytyczne', r.critical_warning, cb ? 'bad' : 'good'],
        ['02', 'Temperatura złożona', r.temperature, r.temperature != null && r.temperature >= 70 ? 'warn' : 'good', r.temperature != null ? r.temperature + ' °C' : ''],
        ['03', 'Dostępny zapas komórek', r.available_spare, r.available_spare != null && r.available_spare_threshold != null && r.available_spare <= r.available_spare_threshold ? 'bad' : 'good', r.available_spare != null ? r.available_spare + ' %' : ''],
        ['04', 'Próg zapasu komórek', r.available_spare_threshold, '', r.available_spare_threshold != null ? r.available_spare_threshold + ' %' : ''],
        ['05', 'Zużycie (percentage used)', r.percentage_used, r.percentage_used >= 100 ? 'bad' : r.percentage_used >= 90 ? 'warn' : 'good', r.percentage_used != null ? r.percentage_used + ' %' : ''],
        ['06', 'Odczytane jednostki danych', r.data_units_read, '', n.dataReadBytes != null ? fb(n.dataReadBytes) : ''],
        ['07', 'Zapisane jednostki danych', r.data_units_written, '', n.dataWrittenBytes != null ? fb(n.dataWrittenBytes) : ''],
        ['08', 'Polecenia odczytu', r.host_reads, ''],
        ['09', 'Polecenia zapisu', r.host_writes, ''],
        ['0A', 'Czas zajętości kontrolera (min)', r.controller_busy_time, ''],
        ['0B', 'Liczba włączeń', r.power_cycles, ''],
        ['0C', 'Godziny pracy', r.power_on_hours, '', r.power_on_hours != null ? fhours(num(r.power_on_hours)) : ''],
        ['0D', 'Nagłe wyłączenia', r.unsafe_shutdowns, ''],
        ['0E', 'Błędy nośnika i integralności danych', r.media_errors, num(r.media_errors) > 0 ? 'bad' : 'good'],
        ['0F', 'Wpisy w dzienniku błędów', r.num_err_log_entries, ''],
        ['10', 'Czas w temperaturze ostrzegawczej (min)', r.warning_temp_time, num(r.warning_temp_time) > 0 ? 'warn' : ''],
        ['11', 'Czas w temperaturze krytycznej (min)', r.critical_comp_time, num(r.critical_comp_time) > 0 ? 'bad' : '']
      ].filter((x) => x[2] != null);
      (Array.isArray(r.temperature_sensors) ? r.temperature_sensors : []).forEach((t, i) => { if (t != null) rows.push([hex(0x12 + i, 2), 'Czujnik temperatury ' + (i + 1), t, '', t + ' °C']); });
      body = `<div class="panel tbl"><h3>Dziennik zdrowia NVMe <small>(odpowiednik atrybutów SMART dla dysków NVMe)</small></h3><table><tr><th></th><th>ID</th><th>Parametr</th><th>Surowa (hex)</th><th>Surowa</th><th>Opis</th></tr>
        ${rows.map((x) => { const v = num(x[2]); return `<tr class="${x[3] === 'bad' ? 'badrow' : ''}"><td><i class="dot ${x[3] || ''}"></i></td><td>${x[0]}</td><td>${esc(x[1])}</td><td class="num mono">${hex(v, 12)}</td><td class="num">${Number(v).toLocaleString('pl-PL')}</td><td>${esc(x[4] || '')}</td></tr>`; }).join('')}</table></div>`;
    } else {
      body = '<div class="empty">Ten dysk nie udostępnia surowych danych SMART. Uruchom program jako administrator albo odśwież SMART w zakładce Stan dysku.</div>';
    }
    el.className = '';
    el.innerHTML = `<div class="panel"><div class="sb">${esc(d.model)} · ${d.smartctl ? 'Źródło: smartctl' : (s.source === 'wmi' ? 'Źródło: Windows (WMI)' : (s.source === 'storage' ? 'Źródło: liczniki Windows Storage' : ''))}</div></div>${body}`;
  }

  // ───────── wybór woluminu ─────────
  function fillVolSelects() {
    const d = cur();
    $$('.volSel').forEach((sel) => {
      const prev = sel.value;
      const opts = [];
      (d ? d.volumes : []).forEach((v) => opts.push([v.mount, `${v.mount} ${v.label ? '(' + v.label + ') ' : ''}${v.fs || ''}`]));
      state.customDirs.forEach((p) => opts.push([p, `Folder: ${p}`]));
      sel.innerHTML = opts.length ? opts.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('') : '<option value="">(brak zamontowanych woluminów: wybierz folder)</option>';
      if (opts.some(([v]) => v === prev)) sel.value = prev;
      showVolInfo(sel);
    });
  }

  async function showVolInfo(sel) {
    const info = $('#' + sel.id + 'Info');
    if (!info) return;
    if (!sel.value) { info.textContent = ''; return; }
    try {
      const r = await window.paker.dirInfo(sel.value);
      info.textContent = `Wolne ${fb(r.free)} z ${fb(r.total)}${r.system ? ' · to dysk systemowy' : ''}`;
    } catch { info.textContent = ''; }
  }

  // TRIM does not accept a custom folder or a default-selected volume.
  let trimSnapshot=null,trimReading=false,trimEpoch=0;
  function resetTrim() {
    trimEpoch++; trimSnapshot=null; $('#trimStart').disabled=true; $('#trimResult').textContent='';
  }
  function fillTrimSelect() {
    const d=cur(), sel=$('#trimVol');
    sel.innerHTML='<option value="">Wybierz wolumin</option>'+((d?.volumes||[]).map(v=>'<option value="'+esc(v.mount)+'">'+esc(v.mount+' '+(v.label||'')+' '+(v.fs||''))+'</option>').join(''));
    resetTrim();
  }
  const trimStatus = s => ({supported:'Obsługiwany',unsupported:'Nieobsługiwany',enabled:'Włączone',disabled:'Wyłączone'}[s]||'Nieznany');
  function trimRender(r) {
    const row=(k,v)=>'<div class="card"><div class="k">'+esc(k)+'</div><div class="v">'+esc(v)+'</div></div>';
    const d=curFull(), key=state.platform==='linux'?'Ciągły discard':'TRIM w systemie';
    $('#trimResult').innerHTML='<div class="grid">'+row('Wsparcie TRIM',trimStatus(r.support))+row(key,trimStatus(r.system))+
      (state.platform==='linux'?row('Harmonogram fstrim.timer',trimStatus(r.timer)):'')+
      row('Wolne miejsce',fb(r.free))+row('Interfejs',r.bus||d?.busType||'—')+
      row('Temperatura',d?.smart?.temperatureC!=null?fn(d.smart.temperatureC)+' °C':'—')+
      row('SMART',d?.smartInfo?.status||'—')+'</div>'+
      (r.eligible?'':'<p class="note">Optymalizacja niedostępna: uprawnienia, stan nośnika lub zgodność woluminu nie zostały potwierdzone.</p>');
  }
  async function checkTrim() {
    const d=cur(),mount=$('#trimVol').value;
    if(!d||!mount||trimReading||state.running)return;
    resetTrim();const epoch=trimEpoch;
    trimReading=true;$('#trimCheck').disabled=true;
    try {
      const r=await window.paker.inspectTrim({driveId:d.id,mount});
      if(epoch!==trimEpoch||cur()?.id!==d.id||$('#trimVol').value!==mount)return;
      trimSnapshot={driveId:d.id,mount,token:r.token,eligible:r.eligible};
      trimRender(r);$('#trimStart').disabled=!r.eligible||!!state.running;
    } catch { if(epoch===trimEpoch)$('#trimResult').textContent='Nie udało się potwierdzić stanu TRIM.'; }
    finally {trimReading=false;$('#trimCheck').disabled=!!state.running;}
  }
  async function runTrim() {
    const s=trimSnapshot;
    if(!s?.eligible||state.running||trimReading||s.driveId!==cur()?.id||s.mount!==$('#trimVol').value)return;
    trimSnapshot=null;
    await guard('trim',async()=>{
      const r=await window.paker.runTrim({...s,lang:window.PakerI18n?.lang});
      $('#trimResult').textContent=r.cancelled?'Anulowano.':r.completed?'System zakończył optymalizację TRIM. Nie potwierdza to wzrostu prędkości.':'Nie udało się potwierdzić stanu TRIM.';
    },$('#trimResult'));
  }

  // ───────── zadania: pasek i postęp ─────────
  function setRunning(kind) {
    state.running = kind;
    ['capStart', 'benchStart', 'slcStart', 'surfStart'].forEach((id) => { $('#' + id).disabled = !!kind; });
    $('#trimCheck').disabled=!!kind||trimReading; $('#trimStart').disabled=!!kind||!trimSnapshot?.eligible;
    $('#trimVol').disabled=!!kind; $('#btnRefresh').disabled=!!kind; $('#jobStop').hidden=kind==='trim';
    $('#job').hidden = !kind;
    if (!kind) $('#jobBar').style.width = '0';
  }
  const JOB_NAMES = { cap: 'Test pojemności', bench: 'Pomiar prędkości', slc: 'Test wypełnienia', surface: 'Skan powierzchni', trim: 'TRIM SSD' };

  function jobUi(title, text, frac) {
    $('#jobTitle').textContent = title; $('#jobText').textContent = text || '';
    if (frac != null) $('#jobBar').style.width = Math.max(0, Math.min(100, frac * 100)) + '%';
  }

  async function guard(kind, fn, outEl) {
    if (state.running) return;
    setRunning(kind);
    jobUi(JOB_NAMES[kind], 'start…', 0);
    try { await fn(); }
    catch (e) {
      const msg = String((e && e.message) || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
      $$('.errbox', outEl).forEach((x) => x.remove());
      outEl.insertAdjacentHTML('afterbegin', `<div class="panel errbox"><div class="verdict bad">Nie udało się: ${esc(msg)}</div></div>`);
      outEl.hidden = false;
    }
    finally { setRunning(null); updateReport(); }
  }

  window.paker.onProgress((p) => {
    if (p.kind === 'cap') {
      const stage = p.stage === 'stabilność' ? `stabilność (przejście ${p.pass}/${p.passes})` : (p.phase === 'write' ? 'zapis' : 'weryfikacja');
      const base = p.stage === 'stabilność' ? 0 : (p.phase === 'write' ? 0 : 0.5);
      jobUi(JOB_NAMES.cap, `${stage}: ${fn(p.mbps || 0)} MB/s${p.badBlocks ? ` · błędnych bloków: ${p.badBlocks}` : ''}`, p.stage === 'stabilność' ? ((p.pass - 1 + p.done / p.total) / p.passes) : base + 0.5 * p.done / p.total);
      if (state.live.cap && p.mbps != null) { (p.phase === 'write' ? state.live.cap.w : state.live.cap.r).push(p.mbps); drawCapLive(); }
    } else if (p.kind === 'bench') {
      jobUi(JOB_NAMES.bench, `${p.test} ${p.phase === 'start' ? '' : p.phase}`, p.steps ? (p.step || 0) / p.steps + (p.frac || 0) / p.steps : null);
    } else if (p.kind === 'slc') {
      jobUi(JOB_NAMES.slc, `${fb(p.bytes, 1)} z ${fb(p.total, 0)} · ${fn(p.mbps, 0)} MB/s`, p.bytes / p.total);
      if (state.live.slc) { state.live.slc.x.push(p.bytes / 1073741824); state.live.slc.y.push(p.mbps); drawSlcLive(); }
    } else if (p.kind === 'surface') {
      jobUi(JOB_NAMES.surface, `${fn(p.mbps, 0)} MB/s · maks. ${fn(p.maxMs, 0)} ms · błędy: ${p.errors}`, p.done);
      if (state.live.surf) liveSurface(p);
    }
  });
  window.paker.onState((s) => { if (!s.running && state.running === s.kind) { /* sprzątanie robi guard() */ } });

  // ───────── test pojemności ─────────
  function drawCapLive() {
    const L = state.live.cap;
    chart($('#capChart'), [
      { x: L.w.map((_, i) => i), y: L.w, color: '#f97316', name: 'zapis' },
      { x: L.r.map((_, i) => i), y: L.r, color: '#fb8c00', name: 'odczyt' }
    ], { xmax: Math.max(L.w.length, L.r.length, 10), xFmt: (v) => Math.round(v) + ' blk' });
  }

  async function runCap() {
    const dir = $('#capVol').value;
    $('#capResult').innerHTML = '';
    state.live.cap = { w: [], r: [] };
    $('#capLive').hidden = false; drawCapLive();
    await guard('cap', async () => {
      const r = await window.paker.runCapacity({
        dir, mode: $('input[name=capMode]:checked').value, stability: $('#capStab').checked, declaredGB: $('#capDecl').value, driveId: state.sel
      });
      if (r.cancelled) { $('#capResult').innerHTML = '<div class="panel">Test zatrzymano.</div>'; return; }
      state.res.cap = r; renderCap(r);
    }, $('#capResult'));
  }

  function renderCap({ result: c, stability: s, assessment: a }) {
    const cls = { genuine: 'good', suspicious: 'warn', fake: 'bad', defective: 'bad', unknown: 'info' }[a.verdict];
    const real = c.realBytes;
    let bar = '';
    if (c.verdict === 'ok') bar = '<div class="capbar"><i class="ok" data-w="100"></i></div>';
    else if (c.verdict === 'fake' && real != null) {
      const frac = Math.min(100, Math.max(0, real / c.size * 100));
      bar = `<div class="capbar"><i class="ok" data-w="${frac}"></i><i class="no" data-w="${100 - frac}"></i></div>`;
    } else {
      bar = `<div class="capbar"><i class="ok" data-w="100"></i>${(c.badRanges || []).map((r) => `<span class="tick" data-left="${r.from / c.totalBlocks * 100}" data-tw="${Math.max(0.3, (r.to - r.from + 1) / c.totalBlocks * 100)}"></span>`).join('')}</div>`;
    }
    const stab = s ? `<div class="panel tbl"><h3>Test stabilności</h3><table><tr><th>Przejście</th><th>Wzór</th><th>Zapis</th><th>Odczyt</th><th>Błędy danych</th></tr>
      ${s.passes.map((p, i) => `<tr class="${p.mismatches + p.errors ? 'badrow' : ''}"><td>${i + 1}</td><td>${{ prng: 'losowe', zero: 'zera', ff: 'jedynki', aa55: '0xAA / 0x55' }[p.kind]}</td><td class="num">${fn(p.writeMBps)} MB/s</td><td class="num">${fn(p.readMBps)} MB/s</td><td class="num">${p.mismatches + p.errors}</td></tr>`).join('')}</table>
      <p class="note">Wynik: <b>${{ stable: 'stabilny', jittery: 'dane poprawne, ale prędkość gwałtownie spada', unstable: 'niestabilny: błędy danych' }[s.verdict]}</b> · gwałtownych spadków prędkości: ${s.spikes}</p></div>` : '';
    $('#capResult').innerHTML = `
      <div class="panel"><div class="verdict ${cls}">${esc(a.title)}</div>
        <ul class="findings">${a.reasons.map((t) => `<li class="${cls}">${esc(t)}</li>`).join('')}</ul>
        <p class="note">Pewność oceny: ${esc(a.confidence)}${c.mode !== 'full' && a.verdict === 'genuine' ? '. Tryb szybki nie jest dowodem pojemności całego nośnika; pełny test sprawdzi wolne miejsce.' : ''}</p>
      </div>
      <div class="panel"><h3>Mapa pojemności</h3>${bar}
        <div class="capleg"><span>0</span><span>${real != null && c.verdict !== 'ok' ? `szacunek granicy błędów ≈ ${fb(real)}${c.wrap && !c.wrap.exact ? ' (górna granica)' : ''}` : c.verdict === 'ok' ? 'sprawdzony obszar bez błędów' : 'brak pełnej oceny'}</span><span>${fb(c.size)}</span></div>
        <div class="grid"><div class="card"><div class="k">Sprawdzone bloki</div><div class="v">${c.testedBlocks} <small>z ${c.totalBlocks}</small></div></div>
        <div class="card"><div class="k">Bloki z błędami</div><div class="v">${c.badBlockCount}</div></div>
        <div class="card two"><div class="k">Prędkość (zapis / odczyt)</div><div class="v"><div>${fn(c.writeMBps)}<small>MB/s</small></div><div>${fn(c.readMBps)}<small>MB/s</small></div></div></div>
        <div class="card"><div class="k">Czas</div><div class="v">${fdur(c.elapsedSec)}</div></div></div>
        ${c.notes && c.notes.length ? `<ul class="findings">${c.notes.map((t) => `<li class="info">${esc(t)}</li>`).join('')}</ul>` : ''}
      </div>${stab}`;
    applyDyn($('#capResult'));
  }

  // ───────── benchmark ─────────
  async function runBench() {
    $('#benchResult').innerHTML = '';
    await guard('bench', async () => {
      const r = await window.paker.runBenchmark({ dir: $('#benchVol').value, profile: $('#benchProfile').value });
      if (r.cancelled) { $('#benchResult').innerHTML = '<div class="panel">Pomiar zatrzymano.</div>'; return; }
      state.res.bench = r; renderBench(r);
    }, $('#benchResult'));
  }

  function renderBench(b) {
    const two = (t, rd, wr, d = 1, extra) => `<div class="card two"><div class="k">${t}</div><div class="v"><div>${fn(rd, d)}<small>odczyt MB/s</small></div><div>${fn(wr, d)}<small>zapis MB/s</small></div></div>${extra ? `<div class="note center">${extra}</div>` : ''}</div>`;
    const maxMB = b.files ? Math.max(...b.files.map((x) => Math.max(x.readMBps, x.writeMBps))) : 1;
    const nm = (s) => (s >= 1048576 ? s / 1048576 + ' MiB' : s >= 1024 ? s / 1024 + ' KiB' : s + ' B');
    $('#benchResult').innerHTML = `<p class="note">Metoda: ${esc(b.engine)}</p><div class="grid">
      ${two('SEQ 1 MiB · Q8', b.seq1m.readMBps, b.seq1m.writeMBps)}
      ${two('SEQ 1 MiB · Q1', b.seq1mQ1.readMBps, b.seq1mQ1.writeMBps)}
      ${two('RND 4K · Q32', b.rnd4kQ32.readMBps, b.rnd4kQ32.writeMBps, 2, `${Math.round(b.rnd4kQ32.readIops).toLocaleString('pl-PL')} / ${Math.round(b.rnd4kQ32.writeIops).toLocaleString('pl-PL')} IOPS`)}
      ${two('RND 4K · Q1', b.rnd4kQ1.readMBps, b.rnd4kQ1.writeMBps, 2, `${Math.round(b.rnd4kQ1.readIops).toLocaleString('pl-PL')} / ${Math.round(b.rnd4kQ1.writeIops).toLocaleString('pl-PL')} IOPS · opóźnienie ${fn(b.rnd4kQ1.readLatencyUs, 0)} µs`)}
    </div>
    ${b.files ? `<div class="panel tbl bars"><h3>Pliki różnej wielkości <small>(jak kopiowanie w Eksploratorze)</small></h3><table><tr><th>Rozmiar pliku</th><th>Plików</th><th>Zapis</th><th></th><th>Odczyt</th><th></th></tr>
      ${b.files.map((x) => `<tr><td>${nm(x.size)}</td><td class="num">${x.count}</td><td class="num">${fn(x.writeMBps)} MB/s<br><small>${Math.round(x.writeFilesPerSec)} plików/s</small></td><td class="b"><div class="bb" data-w="${x.writeMBps / maxMB * 100}"></div></td><td class="num">${fn(x.readMBps)} MB/s<br><small>${Math.round(x.readFilesPerSec)} plików/s</small></td><td class="b"><div class="bb" data-w="${x.readMBps / maxMB * 100}"></div></td></tr>`).join('')}</table></div>` : ''}
    ${(b.notes || []).map((t) => `<p class="note">${esc(t)}</p>`).join('')}`;
    applyDyn($('#benchResult'));
  }

  // ───────── bufor SLC ─────────
  function drawSlcLive() { const L = state.live.slc; chart($('#slcChart'), [{ x: L.x, y: L.y, color: '#f97316' }], { xFmt: (v) => v.toFixed(0) + ' GiB' }); }

  async function runSlc() {
    $('#slcPanel').hidden = false; $('#slcText').textContent = '';
    state.live.slc = { x: [], y: [] }; drawSlcLive();
    await guard('slc', async () => {
      const r = await window.paker.runFill({ dir: $('#slcVol').value, gib: Number($('#slcGiB').value) });
      state.res.slc = r; renderSlc(r);
      state.live.slc = null;
    }, $('#slcPanel'));
  }
  function renderSlc(r) {
      const a = r.analysis, G = 1073741824;
      const hl = [], vl = [];
      if (a.burstMBps) hl.push({ y: a.burstMBps, color: '#43a047', label: `szczyt ${Math.round(a.burstMBps)} MB/s` });
      if (a.cacheBytes != null) { vl.push({ x: a.cacheBytes / G, color: '#e53935', label: `koniec bufora ≈ ${fn(a.cacheBytes / G, 1)} GiB` }); hl.push({ y: a.sustainedMBps, color: '#e53935', label: `po buforze ${Math.round(a.sustainedMBps)} MB/s` }); }
      chart($('#slcChart'), [{ x: r.samples.map((s) => s.bytes / G), y: r.samples.map((s) => s.mbps), color: '#f97316' }], { xFmt: (v) => v.toFixed(0) + ' GiB', hlines: hl, vlines: vl });
      $('#slcText').textContent = (r.cancelled ? 'Zatrzymano wcześniej. ' : '') + (r.error ? `Zapis przerwany (${r.error.code}). ` : '') + a.text;
  }

  // ───────── skan powierzchni ─────────
  const MS_COL = ['#43a047', '#9ccc65', '#fdd835', '#fb8c00', '#e53935', '#8e24aa', '#000000'];
  const MS_NAMES = ['≤ 5 ms', '≤ 20 ms', '≤ 50 ms', '≤ 200 ms', '≤ 500 ms', '> 500 ms', 'błąd'];
  const msIdx = (ms, err) => (err ? 6 : ms <= 5 ? 0 : ms <= 20 ? 1 : ms <= 50 ? 2 : ms <= 200 ? 3 : ms <= 500 ? 4 : 5);

  function drawMap(cells) {
    const cv = $('#surfMap'), cols = 100, rows = Math.ceil(cells.length / cols);
    const W = cv.clientWidth || 900, cw = W / cols, ch = 120 / rows;
    cv.width = W; cv.height = 120;
    const c = cv.getContext('2d');
    c.fillStyle = '#eceff1'; c.fillRect(0, 0, W, 120);
    cells.forEach((cell, i) => { if (!cell) return; c.fillStyle = MS_COL[msIdx(cell.ms, cell.err > 0)]; c.fillRect((i % cols) * cw, Math.floor(i / cols) * ch, cw - 1, ch - 1); });
  }

  function liveSurface(p) {
    const L = state.live.surf; const idx = Math.min(L.cells.length - 1, Math.floor(p.done * L.cells.length));
    const c = L.cells[idx];
    if (!c) L.cells[idx] = { ms: p.ms, err: p.err ? 1 : 0 }; else { c.ms = Math.max(c.ms, p.ms); if (p.err) c.err++; }
    L.x.push(p.done * 100); L.y.push(p.mbps || 0);
    drawMap(L.cells); chart($('#surfChart'), [{ x: L.x, y: L.y, color: '#f97316' }], { xmax: 100, xFmt: (v) => v.toFixed(0) + '%' });
  }

  async function runSurface() {
    const d = cur();
    if (!d) return;
    openSurface();
    state.live.surf = { cells: new Array(400).fill(null), x: [], y: [] };
    await guard('surface', async () => {
      const r = await window.paker.runSurface({ driveId: d.id, block: Number($('#surfBlock').value), stride: Number($('#surfStride').value) });
      state.res.surface = r; renderSurface(r);
      state.live.surf = null;
    }, $('#surfResult'));
  }
  function openSurface() {
    $('#surfPanel').hidden = false; $('#surfResult').innerHTML = '';
    $('#surfLegend').innerHTML = MS_NAMES.map((n, i) => `<span class="lg${i}">${n}</span>`).join('');
    $$('#surfLegend span').forEach((s, i) => s.style.setProperty('--c', MS_COL[i]));
  }
  function renderSurface(r) {
      drawMap(r.cells);
      chart($('#surfChart'), [{ x: r.speedSeries.map((_, i) => i / r.speedSeries.length * 100), y: r.speedSeries, color: '#f97316' }], { xmax: 100, xFmt: (v) => v.toFixed(0) + '%' });
      $('#surfResult').innerHTML = `<div class="verdict ${r.verdict.level}">${esc((r.cancelled ? 'Zatrzymano. ' : '') + r.verdict.text)}</div>
        <div class="grid"><div class="card"><div class="k">Średnia prędkość</div><div class="v">${fn(r.avgMBps)} <small>MB/s</small></div></div>
        <div class="card"><div class="k">Min / maks.</div><div class="v">${fn(r.minMBps, 0)} / ${fn(r.maxMBps, 0)} <small>MB/s</small></div></div>
        <div class="card"><div class="k">Najdłuższy odczyt</div><div class="v">${fn(r.maxMs, 0)} <small>ms</small></div></div>
        <div class="card"><div class="k">Nieczytelne bloki</div><div class="v">${r.errorCount}</div></div></div>
        <div class="panel tbl"><table><tr>${MS_NAMES.map((n) => `<th>${n}</th>`).join('')}</tr><tr>${r.buckets.map((x) => `<td class="num">${x}</td>`).join('')}</tr></table></div>`;
  }

  // ───────── raport ─────────
  function reportData() {
    const d = curFull();
    const cap = state.res.cap;
    return {
      title: 'Raport dysku – Disk Tools by Paker', generated: Date.now(), drive: d,
      capacity: cap && cap.result, stability: cap && cap.stability, assessment: cap && cap.assessment,
      benchmark: state.res.bench, slc: state.res.slc && { analysis: state.res.slc.analysis, written: state.res.slc.written, elapsedSec: state.res.slc.elapsedSec },
      surface: state.res.surface, surfaceVerdict: state.res.surface && state.res.surface.verdict
    };
  }

  function updateReport() {
    const r = state.res, parts = [];
    if (state.sel && state.smart[state.sel]) parts.push('stan SMART');
    if (r.cap) parts.push('test pojemności' + (r.cap.stability ? ' i stabilności' : ''));
    if (r.bench) parts.push('pomiar prędkości');
    if (r.slc) parts.push('test wypełnienia SLC');
    if (r.surface) parts.push('skan powierzchni');
    $('#repSummary').textContent = parts.length ? `W raporcie: ${parts.map(T).join(', ')}.` : 'Nie wykonano jeszcze żadnych testów. Raport będzie zawierał to, co zostało zmierzone w tej sesji.';
  }

  async function saveReport(format) {
    const data = reportData();
    if (format === 'csv' && !data.benchmark) { $('#repMsg').textContent = 'Najpierw wykonaj pomiar prędkości.'; return; }
    const p = await window.paker.saveReport({ format, data: JSON.parse(JSON.stringify(data)) });
    $('#repMsg').textContent = p ? `Zapisano: ${p}` : '';
  }

  // ───────── podpięcie ─────────
  function bind() {
    $('#tabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]'); if (!b) return;
      $$('#tabs button').forEach((x) => x.classList.toggle('on', x === b));
      $$('.tab').forEach((t) => { t.hidden = t.id !== 'tab-' + b.dataset.tab; });
      if (b.dataset.tab === 'report') updateReport();
    });
    $('#driveList').addEventListener('click', (e) => { const el = e.target.closest('.drive'); if (!el || state.running) return; state.sel = el.dataset.id; renderDriveList(); onSelect(); });
    $('#banner').addEventListener('click', async (e) => {
      const a = e.target.dataset.act;
      if (a === 'admin') { const r = await window.paker.relaunchAdmin(); if (!r.ok) alert(r.message); }
    });
    $('#btnRefresh').onclick = () => refreshDrives(true);
    $('#btnSite').onclick = () => window.paker.openSite();
    $('#jobStop').onclick = () => { window.paker.cancel(); $('#jobText').textContent = 'zatrzymuję…'; };
    $$('.volSel').forEach((s) => s.addEventListener('change', () => showVolInfo(s)));
    $$('.pickDir').forEach((b) => b.addEventListener('click', async () => {
      const p = await window.paker.pickDir(); if (!p) return;
      if (!state.customDirs.includes(p)) state.customDirs.push(p);
      fillVolSelects(); $('#' + b.dataset.for).value = p; showVolInfo($('#' + b.dataset.for));
    }));
    $('#capStart').onclick = runCap; $('#benchStart').onclick = runBench; $('#slcStart').onclick = runSlc; $('#surfStart').onclick = runSurface;
    $('#trimVol').onchange=resetTrim; $('#trimCheck').onclick=checkTrim; $('#trimStart').onclick=runTrim;
    $('#repHtml').onclick = () => saveReport('html'); $('#repJson').onclick = () => saveReport('json'); $('#repCsv').onclick = () => saveReport('csv');
    let f = 0; const SEQ = [0, 1, 2, 3, 4, 3, 2, 1]; setInterval(() => { f = (f + 1) % SEQ.length; $('#logo').src = `frames/f${SEQ[f]}.png`; }, 200);
    window.addEventListener('resize', () => { if (state.live.cap) drawCapLive(); if (state.live.slc) drawSlcLive(); });
  }

  /* aktualizacja otwartego programu (praca.js): wyniki testów, wybrany dysk i zakładka wracają po ponownym uruchomieniu */
  window.pakerZapiszPrace = () => (state.running ? false : { sel: state.sel, tab: $('#tabs .on').dataset.tab, res: state.res });
  window.pakerWroc = async (k) => {
    await first;
    if (state.drives.some((d) => d.id === k.sel) && k.sel !== state.sel) { state.sel = k.sel; renderDriveList(); onSelect(); }
    state.res = k.res || {}; $(`#tabs button[data-tab="${k.tab}"]`)?.click();
    const show = (id, f) => { const t = $('#tab-' + id), was = t.hidden; t.hidden = false; try { f(); } finally { t.hidden = was; } }, r = state.res; // wykres mierzy szerokość widocznej zakładki
    if (r.cap) show('cap', () => renderCap(r.cap)); if (r.bench) show('bench', () => renderBench(r.bench));
    if (r.slc) show('slc', () => { $('#slcPanel').hidden = false; renderSlc(r.slc); }); if (r.surface) show('surface', () => { openSurface(); renderSurface(r.surface); });
  };

  bind();
  const first = refreshDrives(false);
})();

/* instrukcja „Jak to działa” (wspólna dla programów: pakersoft.com/pomoc) */
(function () {
  var b = document.getElementById('howTo'); if (!b) return;
  var T = window.T || function (s) { return s; }, root = document.documentElement;
  b.addEventListener('click', function () {
    var title = T('Jak to działa'), off = !navigator.onLine, d = document.createElement('div'), g = { cap: 1, bench: 2, slc: 2, trim: 2, surface: 3, report: 4 }[document.querySelector('#tabs .on').dataset.tab] || 0;
    d.className = 'guide'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', title); d.setAttribute('data-notr', '');
    d.innerHTML = '<div class="gbox"><div class="ghead"><b></b><button type="button" class="gx">×</button></div></div>';
    d.querySelector('b').textContent = title; var x = d.querySelector('.gx'); x.title = x.ariaLabel = T('Zamknij');
    var f = document.createElement(off ? 'p' : 'iframe'); f.title = title;
    if (off) f.textContent = T('Do obejrzenia instrukcji potrzebny jest internet.');
    else f.src = 'https://pakersoft.com/pomoc/?app=disk-tools&embed=1&g=' + g + '&lang=' + ((window.PakerI18n && PakerI18n.lang) || 'pl') + '&theme=' + (root.dataset.theme || 'light');
    d.firstChild.appendChild(f);
    function close() { d.remove(); document.removeEventListener('keydown', key); b.focus(); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key); d.addEventListener('click', function (e) { if (e.target === d || e.target === x) close(); });
    document.body.appendChild(d); x.focus();
  });
})();
