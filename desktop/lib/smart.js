'use strict';
// SMART: parsowanie (smartctl JSON, surowe dane WMI), słownik atrybutów po polsku i ocena stanu dysku „po ludzku”.

// id → [nazwa, opis, waga]  waga: 'crit' = niezerowa wartość surowa to zły znak, 'warn' = ostrzeżenie, 'info'
const ATTRS = {
  1: ['Częstość błędów odczytu', 'Błędy odczytu z talerza. U Seagate i części dysków wartość surowa bywa duża i jest normalna.', 'info'],
  3: ['Czas rozkręcania', 'Czas rozpędzania talerzy. Rosnący może oznaczać zużyte łożyska.', 'info'],
  4: ['Liczba startów/zatrzymań', 'Ile razy dysk startował i się zatrzymywał.', 'info'],
  5: ['Przeniesione sektory', 'Uszkodzone sektory zastąpione zapasowymi. Każdy kolejny to zła wiadomość, liczba rosnąca w czasie oznacza zbliżającą się awarię.', 'crit'],
  7: ['Błędy pozycjonowania', 'Błędy ustawienia głowicy.', 'info'],
  9: ['Czas pracy (godziny)', 'Łączny czas, przez jaki dysk był włączony.', 'info'],
  10: ['Ponowne próby rozkręcenia', 'Dysk miał kłopot z rozpędzeniem talerzy.', 'crit'],
  11: ['Ponowne kalibracje', 'Liczba ponownych kalibracji dysku.', 'warn'],
  12: ['Liczba włączeń', 'Ile razy dysk był włączany.', 'info'],
  168: ['Błędy SATA Phy', 'Błędy łącza SATA.', 'info'],
  170: ['Zapasowe bloki (dostępne)', 'Pozostała rezerwa zapasowych bloków SSD.', 'info'],
  171: ['Błędy programowania (zapis)', 'Nieudane zapisy komórek SSD.', 'warn'],
  172: ['Błędy kasowania', 'Nieudane kasowania komórek SSD.', 'warn'],
  173: ['Wyrównywanie zużycia (średnie)', 'Średnia liczba kasowań komórek SSD.', 'info'],
  174: ['Nagłe utraty zasilania', 'SSD wyłączony bez poprawnego zamknięcia.', 'info'],
  175: ['Awarie kondensatorów zasilania', 'Awaria kondensatorów zabezpieczających zasilanie.', 'warn'],
  177: ['Wyrównywanie zużycia', 'Pozostały zapas żywotności komórek (wartość znormalizowana, 100 = nowy).', 'info'],
  179: ['Zapasowe bloki (użyte)', 'Ile zapasowych bloków SSD zużyto.', 'info'],
  181: ['Błędy programowania', 'Nieudane zapisy.', 'warn'],
  182: ['Błędy kasowania', 'Nieudane kasowania.', 'warn'],
  183: ['Błędy łącza SATA', 'Spadki prędkości łącza SATA.', 'info'],
  184: ['Błędy ścieżki danych', 'Wykryte błędy w wewnętrznej ścieżce danych dysku (End-to-End).', 'warn'],
  187: ['Nienaprawialne błędy odczytu', 'Błędy, których nie udało się naprawić korekcją.', 'crit'],
  188: ['Przekroczenia czasu poleceń', 'Polecenia, które dysk przerwał po czasie. Zwykle kabel lub zasilanie.', 'warn'],
  189: ['Loty głowicy', 'Głowica poza bezpieczną wysokością.', 'info'],
  190: ['Temperatura (przepływ powietrza)', 'Temperatura dysku.', 'info'],
  191: ['Wstrząsy', 'Wykryte wstrząsy mechaniczne.', 'info'],
  192: ['Awaryjne wyłączenia', 'Nagłe odcięcia zasilania (głowice parkowane awaryjnie).', 'info'],
  193: ['Cykle parkowania głowic', 'Liczba parkowań głowic (zużycie mechaniczne).', 'info'],
  194: ['Temperatura', 'Aktualna temperatura dysku.', 'info'],
  195: ['Korekcja ECC', 'Błędy naprawione sprzętowo. U wielu dysków duże wartości są normalne.', 'info'],
  196: ['Zdarzenia przenoszenia', 'Liczba prób przeniesienia sektorów.', 'warn'],
  197: ['Sektory oczekujące', 'Niestabilne sektory czekające na przeniesienie. Dodatnia wartość to ostrzeżenie.', 'crit'],
  198: ['Nienaprawialne sektory', 'Sektory, których nie dało się odczytać podczas testu offline. Zła wiadomość.', 'crit'],
  199: ['Błędy CRC interfejsu', 'Błędy transmisji danych kablem SATA/USB. Zwykle zły kabel lub gniazdo, nie sam dysk.', 'warn'],
  200: ['Błędy zapisu', 'Błędy podczas zapisu.', 'warn'],
  201: ['Nienaprawialne błędy programowe', 'Błędy odczytu niemożliwe do naprawienia.', 'warn'],
  202: ['Zużycie SSD (procent)', 'Procent zużycia żywotności SSD (u części producentów).', 'info'],
  206: ['Wysokość lotu głowicy', 'Parametr mechaniczny.', 'info'],
  231: ['Pozostała żywotność SSD', 'Procent żywotności SSD, który jeszcze został (100 = nowy).', 'info'],
  232: ['Pozostałe zapasowe bloki', 'Pozostała rezerwa SSD.', 'info'],
  233: ['Zużycie nośnika (Media Wearout)', 'Zużycie komórek flash (Intel i inni): 100 = nowy, 1 = koniec żywotności.', 'info'],
  235: ['Zapasowe bloki POR', 'Zapasowe bloki po awarii zasilania.', 'info'],
  241: ['Zapisane dane (LBA)', 'Łączna ilość danych zapisanych przez system.', 'info'],
  242: ['Odczytane dane (LBA)', 'Łączna ilość danych odczytanych przez system.', 'info'],
  245: ['Zużycie SSD (Samsung)', 'Zużycie komórek.', 'info'],
  246: ['Zapisane sektory (łącznie)', 'Całkowita liczba zapisanych sektorów.', 'info'],
  247: ['Zapisy hosta', 'Zapisy zlecone przez system.', 'info'],
  248: ['Zapisy NAND', 'Zapisy faktycznie wykonane przez kontroler (do liczenia „write amplification”).', 'info']
};

function attrInfo(id) { return ATTRS[id] || [`Atrybut ${id}`, 'Atrybut specyficzny dla producenta.', 'info']; }

// ─────────────── smartctl --json ───────────────
function parseSmartctl(j) {
  if (!j || typeof j !== 'object') return null;
  const s = { source: 'smartctl', available: false, attributes: [] };
  const proto = (j.device && j.device.protocol) || '';
  s.protocol = proto;
  if (j.smart_status && typeof j.smart_status.passed === 'boolean') { s.passed = j.smart_status.passed; s.available = true; }
  if (j.temperature && j.temperature.current != null) s.temperatureC = j.temperature.current;
  if (j.power_on_time && j.power_on_time.hours != null) s.powerOnHours = j.power_on_time.hours;
  if (j.power_cycle_count != null) s.powerCycles = j.power_cycle_count;
  if (j.rotation_rate != null) s.rotationRpm = j.rotation_rate;

  const table = j.ata_smart_attributes && j.ata_smart_attributes.table;
  if (Array.isArray(table) && table.length) {
    s.available = true;
    for (const a of table) {
      s.attributes.push({
        id: a.id, name: attrInfo(a.id)[0], desc: attrInfo(a.id)[1], weight: attrInfo(a.id)[2], rawName: a.name,
        value: a.value, worst: a.worst, thresh: a.thresh,
        raw: a.raw ? a.raw.value : null, rawText: a.raw ? a.raw.string : '',
        failing: a.thresh > 0 && a.value <= a.thresh
      });
    }
    fillFromAttributes(s);
  }
  const n = j.nvme_smart_health_information_log;
  if (n && typeof n === 'object') {
    if (['critical_warning', 'available_spare', 'percentage_used', 'media_errors', 'temperature'].some(k => Number.isFinite(n[k]))) s.available = true;
    s.nvme = {
      criticalWarning: n.critical_warning, temperatureC: n.temperature, availableSpare: n.available_spare,
      spareThreshold: n.available_spare_threshold, percentUsed: n.percentage_used,
      dataUnitsRead: n.data_units_read, dataUnitsWritten: n.data_units_written,
      hostReads: n.host_reads, hostWrites: n.host_writes, powerCycles: n.power_cycles, powerOnHours: n.power_on_hours,
      unsafeShutdowns: n.unsafe_shutdowns, mediaErrors: n.media_errors, errorLogEntries: n.num_err_log_entries,
      tempSensors: n.temperature_sensors || null, raw: n
    };
    if (s.temperatureC == null) s.temperatureC = n.temperature;
    if (s.powerOnHours == null) s.powerOnHours = n.power_on_hours;
    if (s.powerCycles == null) s.powerCycles = n.power_cycles;
    s.percentUsed = n.percentage_used;
    s.dataWrittenBytes = n.data_units_written != null ? n.data_units_written * 512000 : null;
    s.dataReadBytes = n.data_units_read != null ? n.data_units_read * 512000 : null;
  }
  readDeviceStatistics(j, s);
  const meta = {};
  if (j.model_name) meta.model = j.model_name;
  if (j.serial_number) meta.serial = j.serial_number;
  if (j.firmware_version) meta.firmware = j.firmware_version;
  if (j.user_capacity && j.user_capacity.bytes) meta.sizeBytes = j.user_capacity.bytes;
  if (j.nvme_pci_vendor && j.nvme_pci_vendor.id != null) meta.pciVendor = j.nvme_pci_vendor.id;
  if (j.nvme_ieee_oui_identifier != null) meta.oui = j.nvme_ieee_oui_identifier;
  if (j.ata_version && j.ata_version.string) meta.ataVersion = j.ata_version.string;
  if (j.sata_version && j.sata_version.string) meta.sataVersion = j.sata_version.string;
  if (j.interface_speed && j.interface_speed.current) meta.linkSpeed = j.interface_speed.current.string;
  if (j.form_factor && j.form_factor.name) meta.formFactor = j.form_factor.name;
  if (j.logical_block_size) meta.logicalBlock = j.logical_block_size;
  if (j.physical_block_size) meta.physicalBlock = j.physical_block_size;
  if (j.trim && typeof j.trim.supported === 'boolean') meta.trim = j.trim.supported;
  return { smart: s, meta };
}

// Statystyki urządzenia ATA (log 0x04) są ujednolicone między producentami, w przeciwieństwie do atrybutów 241/242.
function readDeviceStatistics(j, s) {
  const pages = j.ata_device_statistics && j.ata_device_statistics.pages;
  if (!Array.isArray(pages)) return;
  const all = pages.flatMap((p) => (p && Array.isArray(p.table) ? p.table : []));
  const get = (name) => { const e = all.find((x) => x && x.name === name); return e && e.value != null && (!e.flags || e.flags.valid !== false) ? Number(e.value) : null; };
  const block = j.logical_block_size || 512;
  const w = get('Logical Sectors Written'), r = get('Logical Sectors Read'), used = get('Percentage Used Endurance Indicator');
  if (w != null) s.dataWrittenBytes = w * block;
  if (r != null) s.dataReadBytes = r * block;
  if (used != null && j.rotation_rate === 0) { s.percentUsed = used; s.lifeLeftPct = Math.max(0, 100 - used); }
}

function fillFromAttributes(s) {
  const by = (id) => s.attributes.find((a) => a.id === id);
  const raw32 = (a) => (a && a.raw != null ? Number(a.raw) % 4294967296 : null);
  const t = by(194) || by(190);
  if (s.temperatureC == null && t && t.raw != null) s.temperatureC = Number(t.raw) & 0xff;
  const h = by(9);
  if (s.powerOnHours == null && h) s.powerOnHours = raw32(h);
  const c = by(12);
  if (s.powerCycles == null && c) s.powerCycles = raw32(c);
  const r = by(5); if (r) s.reallocated = raw32(r);
  const p = by(197); if (p) s.pending = raw32(p);
  const u = by(198); if (u) s.uncorrectable = raw32(u);
  const crc = by(199); if (crc) s.crcErrors = raw32(crc);
  const rep = by(187); if (rep) s.reportedUncorrect = raw32(rep);
  // żywotność SSD z atrybutów znormalizowanych
  const life = by(231) || by(233) || by(177) || by(202) || by(245);
  if (life && life.value != null && life.value <= 100 && life.value > 0) {
    s.lifeLeftPct = by(202) && life === by(202) ? 100 - Number(by(202).raw) : life.value;
  }
  const w241 = by(241); if (w241 && w241.raw != null) s.hostWritesLba = Number(w241.raw);
}

// ─────────────── surowe dane WMI (MSStorageDriver_ATAPISmartData) ───────────────
// 2 bajty wersji + do 30 wpisów po 12 bajtów: id, flagi(2), wartość, najgorsza, surowe(6), rezerwa.
function parseWmiAtaSmart(vendorSpecific, thresholds) {
  if (!vendorSpecific || vendorSpecific.length < 14) return null;
  const th = new Map();
  if (thresholds && thresholds.length >= 14) {
    for (let o = 2; o + 12 <= thresholds.length; o += 12) { if (thresholds[o]) th.set(thresholds[o], thresholds[o + 1]); }
  }
  const s = { source: 'wmi', available: true, attributes: [] };
  for (let o = 2; o + 12 <= vendorSpecific.length; o += 12) {
    const id = vendorSpecific[o];
    if (!id) continue;
    let raw = 0;
    for (let k = 5; k >= 0; k--) raw = raw * 256 + vendorSpecific[o + 5 + k];
    const value = vendorSpecific[o + 3], worst = vendorSpecific[o + 4], thresh = th.get(id) || 0;
    s.attributes.push({
      id, name: attrInfo(id)[0], desc: attrInfo(id)[1], weight: attrInfo(id)[2], rawName: '',
      value, worst, thresh, raw, rawText: String(raw), failing: thresh > 0 && value <= thresh
    });
  }
  fillFromAttributes(s);
  return s;
}

// Zliczenia z Windows Storage (MSFT_StorageReliabilityCounter) – działa też dla NVMe bez smartctl.
function fromStorageCounter(c) {
  if (!c) return null;
  const s = { source: 'storage', available: false, attributes: [] };
  const num = (v) => (v == null || v === '' ? null : Number(v));
  if (num(c.Temperature) != null && c.Temperature > 0) { s.temperatureC = num(c.Temperature); s.available = true; }
  if (num(c.PowerOnHours) != null) { s.powerOnHours = num(c.PowerOnHours); s.available = true; }
  if (num(c.Wear) != null) { s.percentUsed = num(c.Wear); s.lifeLeftPct = Math.max(0, 100 - num(c.Wear)); s.available = true; }
  if (num(c.StartStopCycleCount) != null) s.powerCycles = num(c.StartStopCycleCount);
  if (num(c.ReadErrorsUncorrected) != null) s.readErrorsUncorrected = num(c.ReadErrorsUncorrected);
  if (num(c.WriteErrorsUncorrected) != null) s.writeErrorsUncorrected = num(c.WriteErrorsUncorrected);
  if (num(c.TemperatureMax) != null) s.temperatureMaxC = num(c.TemperatureMax);
  return s;
}

// ─────────────── ocena stanu ───────────────
function interpret(d) {
  // Pendrive i karty nie mają SMART; liczniki Windows Storage bywają dla nich wartościami domyślnymi, więc ich nie oceniamy
  const s = d.busType === 'USB' && d.smart && d.smart.source === 'storage' ? null : d.smart;
  const out = { status: 'unknown', score: null, findings: [], lifeLeftPct: null };
  const add = (level, title, text, key) => out.findings.push({ level, title, text, key });
  if (!s || !s.available) {
    if (d.health && d.health !== 'Healthy') add(d.health === 'Unhealthy' ? 'bad' : 'warn', 'Stan z systemu Windows', `Windows zgłasza stan: ${d.health}.`);
    else add('info', 'Brak danych SMART', d.busType === 'USB'
      ? 'Pendrive, karty i wiele tanich obudów USB nie mają SMART, więc nie da się ocenić ich zdrowia z odczytu. Sprawdź je testem pojemności i stabilności w zakładce „Pendrive i karty”.'
      : 'Dysk albo jego sterownik nie udostępnia danych SMART. Zdarza się to przy kontrolerach RAID (np. Intel RST/VMD w laptopach) i dyskach wirtualnych.');
    out.status = d.health === 'Unhealthy' ? 'bad' : 'unknown';
    return out;
  }
  let score = 100;
  let worst = 'good';
  const rank = { good: 0, warn: 1, bad: 2 };
  const lift = (lv) => { if (rank[lv] > rank[worst]) worst = lv; };

  if (s.passed === false) { add('bad', 'Dysk zgłasza awarię (SMART FAILED)', 'Samoocena dysku wskazuje na zbliżającą się awarię. Zrób kopię zapasową natychmiast.', 'smart'); score -= 60; lift('bad'); }
  else if (s.passed === true) add('good', 'Samoocena SMART: w porządku', 'Dysk nie zgłasza progu awarii.', 'smart');

  const hot = d.mediaType === 'HDD' ? [50, 60] : [70, 80];
  if (s.temperatureC != null) {
    if (s.temperatureC >= hot[1]) { add('bad', `Bardzo wysoka temperatura: ${s.temperatureC} °C`, 'Zapewnij chłodzenie, wysoka temperatura skraca życie dysku i może wyłączać SSD.', 'temp'); score -= 20; lift('bad'); }
    else if (s.temperatureC >= hot[0]) { add('warn', `Wysoka temperatura: ${s.temperatureC} °C`, 'Warto poprawić przepływ powietrza.', 'temp'); score -= 8; lift('warn'); }
  }

  const n = s.nvme;
  if (n) {
    if (n.criticalWarning) { add('bad', 'Krytyczne ostrzeżenie NVMe', `Flagi ostrzeżeń: 0x${Number(n.criticalWarning).toString(16)} (rezerwa, temperatura, niezawodność lub tryb tylko do odczytu).`); score -= 50; lift('bad'); }
    if (n.percentUsed != null) {
      if (n.percentUsed >= 90) { add('bad', `Zużycie SSD: ${n.percentUsed}%`, 'Dysk jest bliski końca deklarowanej żywotności. Zaplanuj wymianę.', 'wear'); score -= 35; lift('bad'); }
      else if (n.percentUsed >= 70) { add('warn', `Zużycie SSD: ${n.percentUsed}%`, 'Większość deklarowanej żywotności wykorzystana.', 'wear'); score -= 12; lift('warn'); }
      else add('good', `Zużycie SSD: ${n.percentUsed}%`, 'Dużo zapasu żywotności.', 'wear');
      out.lifeLeftPct = Math.max(0, 100 - n.percentUsed);
    }
    if (n.availableSpare != null && n.spareThreshold != null && n.availableSpare < n.spareThreshold) { add('bad', `Zapas komórek poniżej progu (${n.availableSpare}%)`, 'Dostępna rezerwa spadła poniżej progu producenta.'); score -= 40; lift('bad'); }
    else if (n.availableSpare != null && n.availableSpare < 30) { add('warn', `Mała rezerwa zapasowych komórek (${n.availableSpare}%)`, ''); score -= 10; lift('warn'); }
    if (n.mediaErrors > 0) { add('warn', `Błędy nośnika: ${n.mediaErrors}`, 'Kontroler zgłosił błędy integralności danych.', 'errors'); score -= 15; lift('warn'); }
  }

  const bad = [];
  for (const a of s.attributes || []) {
    if (a.failing) { add('bad', `Atrybut ${a.id} „${a.name}” poniżej progu`, `Wartość ${a.value} ≤ próg ${a.thresh}. ${a.desc}`); score -= 40; lift('bad'); }
    else if (a.weight === 'crit' && a.raw > 0 && [5, 187, 197, 198, 10].includes(a.id)) bad.push(a);
  }
  for (const a of bad) {
    const raw = Number(a.raw) % 4294967296;
    if (!raw) continue;
    const lv = (a.id === 5 && raw < 5) ? 'warn' : (a.id === 197 || a.id === 198 || raw >= 50 ? 'bad' : 'warn');
    add(lv, `${a.name}: ${raw}`, a.desc, 'errors'); score -= lv === 'bad' ? 25 : 10; lift(lv);
  }
  if (s.crcErrors > 0) { add('warn', `Błędy CRC interfejsu: ${s.crcErrors}`, attrInfo(199)[1]); score -= 4; lift('warn'); }

  if (s.lifeLeftPct != null && !n) {
    out.lifeLeftPct = s.lifeLeftPct;
    if (s.lifeLeftPct <= 10) { add('bad', `Pozostała żywotność SSD: ${s.lifeLeftPct}%`, 'Dysk jest bliski końca żywotności.', 'wear'); score -= 35; lift('bad'); }
    else if (s.lifeLeftPct <= 30) { add('warn', `Pozostała żywotność SSD: ${s.lifeLeftPct}%`, '', 'wear'); score -= 10; lift('warn'); }
  }
  if (s.powerOnHours != null && d.mediaType === 'HDD' && s.powerOnHours > 40000) {
    add('info', 'Dysk jest bardzo wyeksploatowany', `Ponad ${Math.round(s.powerOnHours / 8760 * 10) / 10} roku pracy – statystycznie rośnie ryzyko awarii. Trzymaj kopię zapasową.`);
  }
  const healthEvidence = typeof s.passed === 'boolean' || Number.isFinite(s.lifeLeftPct) ||
    Number.isFinite(s.reallocated) || Number.isFinite(s.pending) ||
    (n && [n.criticalWarning, n.availableSpare, n.percentUsed, n.mediaErrors].some(Number.isFinite)) ||
    (s.attributes || []).some(a => Number.isFinite(a.raw) && [5, 187, 197, 198, 10].includes(a.id));
  out.status = !healthEvidence && worst === 'good' ? 'unknown' : worst;
  out.score = out.status === 'unknown' ? null : Math.max(0, Math.min(100, score));
  if (out.status === 'unknown') add('info', 'Niepełne dane o stanie dysku', 'Dostępne liczniki nie wystarczają do oceny zdrowia nośnika.');
  // Stały zestaw czterech wierszy dla każdego dysku z SMART, zawsze w tej samej kolejności
  const has = (k) => out.findings.some((f) => f.key === k);
  if (!has('smart')) add('info', 'Samoocena SMART: brak danych', 'Dysk nie podaje ogólnej oceny.', 'smart');
  if (d.mediaType !== 'HDD' && !has('wear')) {
    const used = n && n.percentUsed != null ? n.percentUsed : s.percentUsed != null ? s.percentUsed : s.lifeLeftPct != null ? 100 - s.lifeLeftPct : null;
    if (used != null) { add('good', `Zużycie SSD: ${used}%`, 'Dużo zapasu żywotności.', 'wear'); if (out.lifeLeftPct == null) out.lifeLeftPct = Math.max(0, 100 - used); }
    else add('info', 'Zużycie SSD: brak danych', 'Dysk nie podaje wskaźnika zużycia.', 'wear');
  }
  if (!has('temp')) {
    if (s.temperatureC != null) add('good', `Temperatura: ${s.temperatureC} °C`, 'W normie.', 'temp');
    else add('info', 'Temperatura: brak danych', 'Dysk nie podaje temperatury.', 'temp');
  }
  if (!has('errors')) {
    const known = n ? n.mediaErrors != null : (s.reallocated != null || s.pending != null);
    if (known) add('good', 'Błędy nośnika: brak', n ? 'Kontroler nie zgłasza błędów integralności danych.' : 'Brak przeniesionych i oczekujących sektorów.', 'errors');
    else add('info', 'Błędy nośnika: brak danych', 'Dysk nie podaje liczników błędów.', 'errors');
  }
  const order = ['smart', 'wear', 'temp', 'errors'];
  const pos = (f) => { const i = order.indexOf(f.key); return i < 0 ? 99 : i; };
  out.findings = out.findings.map((f, i) => ({ f, i })).sort((a, b) => pos(a.f) - pos(b.f) || a.i - b.i).map((x) => x.f);
  return out;
}

module.exports = { ATTRS, attrInfo, parseSmartctl, parseWmiAtaSmart, fromStorageCounter, interpret };
