'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const pattern = require('../lib/pattern');
const { SimDevice, FsDevice } = require('../lib/devices');
const cap = require('../lib/capacity');
const slc = require('../lib/slc');
const surface = require('../lib/surface');
const smart = require('../lib/smart');
const ids = require('../lib/usbids');
const drives = require('../lib/drives');
const { assess } = require('../lib/verdict');
const { createStore } = require('../lib/store');
const report = require('../lib/report');
const bench = require('../lib/bench');
const f = require('../lib/fmt');

const MiB = 1048576, GiB = 1073741824;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dt-'));
let passed = 0;
async function t(name, fn) {
  try { await fn(); passed++; console.log('  ok   ' + name); }
  catch (e) { console.error('  FAIL ' + name + '\n', e); process.exitCode = 1; }
}

(async () => {
  console.log('Wzór danych');
  await t('sektor zgadza się sam ze sobą i wykrywa cudze dane', () => {
    const b = pattern.alignedBuffer(8192);
    pattern.fillSector(b, 0, 7, 100); pattern.fillSector(b, 4096, 7, 5000000000);
    assert.strictEqual(pattern.checkSector(b, 0, 7, 100).status, 'ok');
    const o = pattern.checkSector(b, 0, 7, 140);
    assert.deepStrictEqual(o, { status: 'other', idx: 100 });
    assert.strictEqual(pattern.checkSector(b, 4096, 7, 5000000000).status, 'ok');   // numer sektora > 2^32
    b.fill(0); assert.strictEqual(pattern.checkSector(b, 0, 7, 1).status, 'zero');
    b.fill(0xff); assert.strictEqual(pattern.checkSector(b, 0, 7, 1).status, 'ff');
    pattern.fillSector(b, 0, 7, 9); b[2000] ^= 1; assert.strictEqual(pattern.checkSector(b, 0, 7, 9).status, 'corrupt');
  });

  console.log('Test pojemności (symulowane nośniki)');
  const cases = [
    ['prawdziwy', { declared: 256 * MiB }, 'ok', null],
    ['zawijanie (32 MiB z 256)', { declared: 256 * MiB, real: 32 * MiB, mode: 'wrap' }, 'fake', 32 * MiB],
    ['ucięty, zera (64 MiB z 256)', { declared: 256 * MiB, real: 64 * MiB, mode: 'drop' }, 'fake', 64 * MiB],
    ['ucięty, śmieci (100 MiB z 256)', { declared: 256 * MiB, real: 100 * MiB, mode: 'garbage' }, 'fake', 100 * MiB],
    ['ucięty, 0xFF (128 MiB z 256)', { declared: 256 * MiB, real: 128 * MiB, mode: 'ff' }, 'fake', 128 * MiB],
    ['uszkodzone komórki', { declared: 256 * MiB, badRanges: [[10 * MiB, 11 * MiB], [200 * MiB, 201 * MiB]] }, 'defective', null]
  ];
  for (const mode of ['full', 'quick']) {
    for (const [name, o, verdict, real] of cases) {
      await t(`${mode}: ${name}`, async () => {
        const r = await cap.runCapacityTest(new SimDevice(o), { mode, seed: 5 });
        assert.strictEqual(r.verdict, verdict);
        if (real) assert.strictEqual(r.realBytes, real);
      });
    }
  }
  const big = [
    ['4 GiB z 700 MiB, zawijanie', { declared: 4 * GiB, real: 700 * MiB, mode: 'wrap' }, 700 * MiB],
    ['8 GiB z 1900 MiB, zawijanie', { declared: 8 * GiB, real: 1900 * MiB, mode: 'wrap' }, 1900 * MiB],
    ['4 GiB z 512 MiB, zawijanie', { declared: 4 * GiB, real: 512 * MiB, mode: 'wrap' }, 512 * MiB]
  ];
  for (const [name, o, real] of big) {
    await t(`quick (próbkowanie) ${name}`, async () => {
      const r = await cap.runCapacityTest(new SimDevice(o), { mode: 'quick', seed: 11 });
      assert.strictEqual(r.verdict, 'fake');
      assert.strictEqual(r.realBytes, real);
      assert.ok(r.testedBlocks < o.declared / MiB / 2, 'próbkowanie testuje mniej niż połowę');
    });
  }
  await t('quick: ucięty nośnik daje przedział pojemności', async () => {
    const r = await cap.runCapacityTest(new SimDevice({ declared: 4 * GiB, real: 3000 * MiB, mode: 'drop' }), { mode: 'quick', seed: 3 });
    assert.strictEqual(r.verdict, 'fake');
    assert.ok(r.realRange.min <= 3000 * MiB && r.realRange.max >= 3000 * MiB);
  });
  await t('pliki w prawdziwym systemie plików (pełny i szybki)', async () => {
    for (const mode of ['full', 'quick']) {
      const d = new FsDevice({ dir: tmp, size: 48 * MiB, segSize: 16 * MiB, prealloc: mode === 'quick' });
      const r = await cap.runCapacityTest(d, { mode });
      assert.strictEqual(r.verdict, 'ok');
      await d.cleanup();
      assert.deepStrictEqual(fs.readdirSync(tmp).filter((x) => x.startsWith('PAKER_DISKTEST_')), []);
    }
  });
  await t('anulowanie testu', async () => {
    const ctl = { cancelled: false };
    const p = cap.runCapacityTest(new SimDevice({ declared: 256 * MiB }), { mode: 'full' }, (pr) => { if (pr.done > 3) ctl.cancelled = true; }, ctl);
    ctl.cancelled = true;
    assert.deepStrictEqual(await p, { cancelled: true });
  });
  await t('brak miejsca: test kończy się częściowo, bez wyjątku', async () => {
    const dev = new SimDevice({ declared: 100 * MiB });
    dev.size = 200 * MiB;               // system obiecuje więcej, niż urządzenie zapisze
    const w = dev.write.bind(dev);
    dev.write = async (o, b) => { if (o >= 100 * MiB) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' }); return w(o, b); };
    const r = await cap.runCapacityTest(dev, { mode: 'full' });
    assert.strictEqual(r.writeError.code, 'ENOSPC');
    assert.ok(['incomplete', 'ok'].includes(r.verdict));
  });
  await t('stabilność: poprawny i uszkodzony nośnik', async () => {
    const good = await cap.runStabilityTest(new SimDevice({ declared: 64 * MiB }), { passes: 4, regionBlocks: 8 });
    assert.strictEqual(good.mismatches, 0); assert.notStrictEqual(good.verdict, 'unstable');
    const badr = await cap.runStabilityTest(new SimDevice({ declared: 64 * MiB, badRanges: [[3 * MiB, 4 * MiB]] }), { passes: 2, regionBlocks: 8 });
    assert.strictEqual(badr.verdict, 'unstable');
  });

  console.log('Bufor SLC');
  const curve = (stages, step, total) => {
    const out = []; let b = 0, seed = 1;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    while (b < total) { b += step; const g = b / GiB; const s = stages.find((x) => g <= x[0]) || stages[stages.length - 1]; out.push({ bytes: b, mbps: s[1] * (1 + (r() - 0.5) * 0.1) }); }
    return out;
  };
  await t('wykrywa rozmiar bufora i prędkość po jego wyczerpaniu', () => {
    const a = slc.analyzeFillCurve(curve([[30, 3000], [1e9, 600]], GiB, 100 * GiB));
    assert.ok(Math.abs(a.cacheBytes / GiB - 30) <= 2, 'cache ' + a.cacheBytes / GiB);
    assert.ok(Math.abs(a.sustainedMBps - 600) < 60);
    assert.strictEqual(a.verdict, 'drop');
  });
  await t('dysk zwalniający do poziomu HDD', () => {
    const a = slc.analyzeFillCurve(curve([[12, 500], [1e9, 60]], 0.25 * GiB, 100 * GiB));
    assert.strictEqual(a.verdict, 'slow');
  });
  await t('brak spadku = brak bufora', () => {
    assert.strictEqual(slc.analyzeFillCurve(curve([[100, 450]], 0.5 * GiB, 100 * GiB)).verdict, 'nocache');
  });
  await t('dwa stopnie spadku, bez fałszywego throttlingu', () => {
    const a = slc.analyzeFillCurve(curve([[50, 5000], [200, 1800], [1e9, 700]], GiB, 300 * GiB));
    assert.strictEqual(a.stages.length, 3); assert.strictEqual(a.throttling, false);
  });
  await t('prawdziwy zapis do pliku (64 MiB) i sprzątanie', async () => {
    const r = await slc.runFillTest(tmp, { bytes: 192 * MiB, syncEvery: 32 * MiB });
    assert.strictEqual(r.written, 192 * MiB);
    assert.ok(r.samples.length >= 5);
    assert.strictEqual(fs.existsSync(path.join(tmp, 'PAKER_SLC_FILL.tmp')), false);
  });

  console.log('Skan powierzchni');
  await t('mapa opóźnień, błędy i wolne bloki', async () => {
    const size = 64 * MiB;
    const read = async (off, buf) => {
      const blk = off / MiB;
      if (blk === 10) throw Object.assign(new Error('x'), { code: 'EIO' });
      if (blk === 20) await new Promise((r) => setTimeout(r, 70));
      return buf.length;
    };
    const r = await surface.scanSurface(read, size, { block: MiB, cells: 64 });
    assert.strictEqual(r.blocksRead, 64);
    assert.strictEqual(r.errorCount, 1);
    assert.strictEqual(r.errors[0].offset, 10 * MiB);
    assert.ok(r.buckets[3] >= 1, 'blok 70 ms w przedziale ≤200 ms');
    assert.strictEqual(r.cells.length, 64);
    assert.strictEqual(surface.verdictFor(r).level, 'bad');
    const r2 = await surface.scanSurface(async (o, b) => b.length, size, { block: MiB, stride: 4 });
    assert.strictEqual(r2.blocksRead, 16);
    assert.strictEqual(surface.verdictFor(r2).level, 'good');
  });
  await t('odczyt z pliku jak z urządzenia', async () => {
    const file = path.join(tmp, 'img.bin'); fs.writeFileSync(file, Buffer.alloc(4 * MiB, 1));
    const dev = await surface.openDevice(file);
    const r = await surface.scanSurface(dev.read, 4 * MiB, { block: MiB });
    await dev.close();
    assert.strictEqual(r.errorCount, 0); assert.strictEqual(r.blocksRead, 4);
  });

  console.log('SMART');
  await t('smartctl NVMe → model i ocena', () => {
    const j = {
      model_name: 'Samsung SSD 980 PRO 1TB', serial_number: 'S1', firmware_version: '5B2QGXA7', user_capacity: { bytes: 1000204886016 },
      device: { protocol: 'NVMe' }, smart_status: { passed: true }, nvme_pci_vendor: { id: 5197, subsystem_id: 5197 },
      temperature: { current: 41 }, power_on_time: { hours: 1234 }, power_cycle_count: 321,
      nvme_smart_health_information_log: { critical_warning: 0, temperature: 41, available_spare: 100, available_spare_threshold: 10, percentage_used: 3, data_units_read: 1000000, data_units_written: 2000000, power_cycles: 321, power_on_hours: 1234, unsafe_shutdowns: 12, media_errors: 0, num_err_log_entries: 0 }
    };
    const r = smart.parseSmartctl(j);
    assert.strictEqual(r.smart.percentUsed, 3);
    assert.strictEqual(r.smart.dataWrittenBytes, 2000000 * 512000);
    assert.strictEqual(r.meta.pciVendor, 5197);
    const info = smart.interpret({ smart: r.smart, mediaType: 'SSD', busType: 'NVMe' });
    assert.strictEqual(info.status, 'good'); assert.strictEqual(info.lifeLeftPct, 97);
    r.smart.nvme.percentUsed = 95;
    assert.strictEqual(smart.interpret({ smart: r.smart, mediaType: 'SSD' }).status, 'bad');
  });
  await t('smartctl SATA HDD z sektorami oczekującymi', () => {
    const attr = (id, name, v, w, th, raw) => ({ id, name, value: v, worst: w, thresh: th, raw: { value: raw, string: String(raw) } });
    const j = {
      device: { protocol: 'ATA' }, smart_status: { passed: true }, rotation_rate: 7200,
      ata_smart_attributes: { table: [attr(5, 'Reallocated_Sector_Ct', 100, 100, 36, 0), attr(9, 'Power_On_Hours', 90, 90, 0, 43000), attr(194, 'Temperature_Celsius', 30, 40, 0, 30), attr(197, 'Current_Pending_Sector', 100, 100, 0, 8), attr(199, 'UDMA_CRC_Error_Count', 200, 200, 0, 3)] }
    };
    const r = smart.parseSmartctl(j);
    assert.strictEqual(r.smart.pending, 8); assert.strictEqual(r.smart.powerOnHours, 43000); assert.strictEqual(r.smart.temperatureC, 30);
    const info = smart.interpret({ smart: r.smart, mediaType: 'HDD' });
    assert.strictEqual(info.status, 'bad');
    assert.ok(info.findings.some((x) => /oczekujące/.test(x.title)));
    assert.ok(info.findings.some((x) => /CRC/.test(x.title)));
  });
  await t('atrybut poniżej progu = awaria', () => {
    const s = { available: true, passed: true, attributes: [{ id: 5, name: 'x', desc: '', weight: 'crit', value: 20, worst: 20, thresh: 36, raw: 0, failing: true }] };
    assert.strictEqual(smart.interpret({ smart: s, mediaType: 'HDD' }).status, 'bad');
  });
  await t('surowe dane WMI (362 bajty)', () => {
    const v = new Array(362).fill(0); const th = new Array(362).fill(0);
    const put = (slot, id, value, worst, raw) => {
      const o = 2 + slot * 12; v[o] = id; v[o + 3] = value; v[o + 4] = worst;
      for (let k = 0; k < 6; k++) { v[o + 5 + k] = raw % 256; raw = Math.floor(raw / 256); }
    };
    put(0, 5, 100, 100, 0); put(1, 9, 95, 95, 300000 % 4294967296); put(2, 194, 66, 50, 34); put(3, 197, 100, 100, 2);
    th[2] = 5; th[3] = 36; th[2 + 12] = 9; th[3 + 12] = 0;
    const s = smart.parseWmiAtaSmart(v, th);
    assert.strictEqual(s.attributes.length, 4);
    assert.strictEqual(s.powerOnHours, 300000); assert.strictEqual(s.temperatureC, 34); assert.strictEqual(s.pending, 2);
    assert.strictEqual(s.attributes[0].thresh, 36);
  });
  await t('brak SMART w pendrive: spokojny komunikat zamiast błędu', () => {
    const info = smart.interpret({ smart: null, busType: 'USB' });
    assert.strictEqual(info.status, 'unknown'); assert.ok(/pendrive/i.test(info.findings[0].text));
  });
  await t('liczniki Windows Storage dla NVMe', () => {
    const s = smart.fromStorageCounter({ Temperature: 38, Wear: 4, PowerOnHours: 900 });
    assert.strictEqual(s.lifeLeftPct, 96); assert.strictEqual(s.available, true);
  });

  console.log('Identyfikacja producentów');
  await t('podróbka SanDisk z cudzym VID', () => {
    const r = ids.identifyUsb({ vid: '058F', pid: '6387', model: 'SanDisk Ultra USB Device' });
    assert.strictEqual(r.vendorName, 'Alcor Micro'); assert.strictEqual(r.mismatch.level, 'high');
    assert.strictEqual(ids.identifyUsb({ vid: '0781', pid: '5581', model: 'SanDisk Ultra' }).mismatch, null);
  });
  await t('Samsung z kontrolerem Silicon Motion jest dopuszczalny', () => {
    assert.strictEqual(ids.identifyUsb({ vid: '090c', pid: '1000', model: 'Samsung Flash Drive FIT' }).mismatch, null);
  });
  await t('nazwa ogólna i nieznany VID', () => {
    const r = ids.identifyUsb({ vid: 'abcd', pid: '1', model: 'USB Flash Disk' });
    assert.strictEqual(r.generic, true); assert.strictEqual(r.vendorName, null);
  });
  await t('kontroler NVMe i NAND', () => {
    assert.strictEqual(ids.identifyPci('0x1987').name, 'Phison');
    assert.strictEqual(ids.nandMaker({ model: 'Samsung SSD 970', pciVendor: '144d' }).maker, 'Samsung');
    assert.strictEqual(ids.nandMaker({ model: 'XYZ 512GB', pciVendor: '1987' }).maker, null);
  });

  console.log('Lista dysków');
  await t('Windows: normalizacja (USB, NVMe, HDD)', () => {
    const root = {
      admin: true, drives: [
        { index: 0, model: 'Samsung SSD 980 PRO 1TB', serial: 'S1', firmware: '5B2Q', size: 1000204886016, iface: 'SCSI', pnp: 'SCSI\\DISK&VEN_NVME', pd: { MediaType: 'SSD', BusType: 'NVMe', HealthStatus: 'Healthy', SpindleSpeed: 0 }, rel: { Temperature: 40, Wear: 2, PowerOnHours: 500 }, pci: { ven: '144D', dev: 'A80A' }, volumes: [{ letter: 'C', label: '', fs: 'NTFS', size: 999000000000, free: 500000000000 }] },
        { index: 1, model: 'SanDisk Ultra USB Device', serial: 'AA', size: 62008590336, iface: 'USB', pd: { MediaType: 'Unspecified', BusType: 'USB' }, usb: { vid: '058F', pid: '6387' }, volumes: { letter: 'E', label: 'USB', fs: 'exFAT', size: 61000000000, free: 61000000000 } },
        { index: 2, model: 'ST2000DM008', size: 2000396321280, iface: 'IDE', pd: { MediaType: 'HDD', BusType: 'SATA', SpindleSpeed: 7200 }, ataSmart: null }
      ]
    };
    const d = drives.normalizeWindows(root);
    assert.strictEqual(d.length, 3);
    assert.strictEqual(d[0].busType, 'NVMe'); assert.strictEqual(d[0].pciId.name, 'Samsung'); assert.strictEqual(d[0].smart.lifeLeftPct, 98); assert.strictEqual(d[0].nand.maker, 'Samsung');
    assert.strictEqual(d[1].busType, 'USB'); assert.strictEqual(d[1].usbId.mismatch.level, 'high'); assert.strictEqual(d[1].volumes[0].mount, 'E:\\'); assert.strictEqual(d[1].pci, null);
    assert.strictEqual(d[2].mediaType, 'HDD'); assert.strictEqual(d[2].rotationRpm, 7200);
  });
  await t('Linux: lsblk → dyski', () => {
    const json = { blockdevices: [
      { name: 'sda', path: '/dev/sda', model: 'Ultra', vendor: 'SanDisk ', serial: 'X', size: 62008590336, type: 'disk', tran: 'usb', rota: false, rm: true, rev: '1.00', children: [{ name: 'sda1', type: 'part', size: 62000000000, fstype: 'exfat', label: 'USB', mountpoints: ['/media/usb'] }] },
      { name: 'nvme0n1', path: '/dev/nvme0n1', model: 'WD Black SN770', size: 500107862016, type: 'disk', tran: 'nvme', rota: false, rm: false },
      { name: 'loop0', type: 'loop', size: 1000 }, { name: 'sdb', path: '/dev/sdb', model: 'WDC WD10', size: 1000204886016, type: 'disk', tran: 'sata', rota: true, rm: false }
    ] };
    const d = drives.parseLsblk(json, (n) => (n === 'sda' ? { usb: { vid: '0781', pid: '5581' } } : n === 'nvme0n1' ? { pci: { ven: '15b7', dev: '5017' } } : {}));
    assert.strictEqual(d.length, 3);
    assert.strictEqual(d[0].busType, 'USB'); assert.strictEqual(d[0].volumes[0].mount, '/media/usb'); assert.strictEqual(d[0].usbId.mismatch, null);
    assert.strictEqual(d[1].mediaType, 'SSD'); assert.strictEqual(d[1].pciId.name, 'SanDisk / Western Digital');
    assert.strictEqual(d[2].mediaType, 'HDD');
  });
  await t('skrypt PowerShell ma poprawną liczbę nawiasów i nie zawiera cudzysłowów Node', () => {
    const s = drives.WIN_SCRIPT;
    for (const [a, b] of [['{', '}'], ['(', ')'], ['[', ']']]) assert.strictEqual(s.split(a).length, s.split(b).length, a + b);
    assert.ok(!s.includes('`'));
  });

  await t('lista dysków: częściowa odpowiedź Windows wystarcza, a zawieszone pytanie jej nie psuje', async () => {
    const lines = [{ k: 'admin', v: true }, { k: 'drives', v: [{ index: 0, model: 'SSDPR-PX500-512-80', size: 512105932800, pnp: 'SCSI\\DISK&VEN_NVME', iface: 'SCSI' }] }, { k: 'volumes', v: [{ disk: 0, letter: 'C', label: '', fs: 'NTFS', size: 5e11, free: 1e11 }] }, { k: 'pd', v: { disk: '0', pd: { BusType: 'NVMe', MediaType: 'SSD' } } }];
    const code = `for(const x of ${JSON.stringify(lines)})console.log(JSON.stringify(x));console.log('smieci');setTimeout(()=>{},60000)`;
    const r = await drives.readParts(process.execPath, ['-e', code], { first: 15000, rest: 800 });
    assert.strictEqual(r.why, 'czas'); assert.strictEqual(r.parts.length, 4);
    const root = drives.assembleParts(r.parts), [d] = drives.normalizeWindows(root);
    assert.strictEqual(root.admin, true); assert.strictEqual(d.busType, 'NVMe'); assert.strictEqual(d.volumes[0].mount, 'C:\\');
    assert.strictEqual((await drives.readParts('nie-ma-takiego-programu', [])).why, 'start');
  });
  await t('lista dysków z dołączonego smartctl, gdy WMI nie działa', () => {
    const [d] = drives.normalizeWindows({ drives: drives.fromSmartctl([{ index: 0, j: { device: { protocol: 'NVMe' }, model_name: 'SSDPR-PX500-512-80', serial_number: 'X1', firmware_version: 'V1.0.5', user_capacity: { bytes: 512110190592 } } }, { index: 1, j: { smartctl: { exit_status: 2 } } }]) });
    assert.strictEqual(d.model, 'SSDPR-PX500-512-80'); assert.strictEqual(d.busType, 'NVMe'); assert.strictEqual(d.mediaType, 'SSD');
  });
  if (process.platform === 'win32') await t('lista dysków na prawdziwym Windows', async () => {
    const t0 = Date.now(), r = await drives.listDrives(); console.log(JSON.stringify({ ms: Date.now() - t0, partial: r.partial, admin: r.admin, os: r.os, drives: r.drives.map((d) => [d.model, d.busType, d.sizeBytes, d.volumes.map((v) => v.mount + v.fs + v.size)]) }));
    assert.ok(r.drives.length > 0 && !r.partial && r.os); assert.ok(r.drives.some((d) => d.volumes.some((v) => v.mount === 'C:\\')));
  });

  console.log('Ocena zbiorcza');
  await t('podróbka, uszkodzony, podejrzany, prawdziwy', () => {
    assert.strictEqual(assess({ capacity: { verdict: 'fake', realBytes: 8e9, mode: 'quick' } }).verdict, 'fake');
    assert.strictEqual(assess({ capacity: { verdict: 'defective' } }).verdict, 'defective');
    assert.strictEqual(assess({ capacity: { verdict: 'ok', mode: 'full' }, stability: { verdict: 'unstable', mismatches: 3, errors: 0 } }).verdict, 'defective');
    const s = assess({ capacity: { verdict: 'ok', mode: 'quick' }, usb: { mismatch: { level: 'high', text: 'x' } } });
    assert.strictEqual(s.verdict, 'suspicious');
    const g = assess({ capacity: { verdict: 'ok', mode: 'full' }, stability: { verdict: 'stable' } });
    assert.strictEqual(g.verdict, 'genuine'); assert.strictEqual(g.confidence, 'wysoka');
  });
  await t('pojemność z opakowania: 128 GB wobec 64 GB rzeczywistych', () => {
    const a = assess({ capacity: { verdict: 'ok', mode: 'full', realBytes: 64e9 }, declaredBytes: 128e9 });
    assert.strictEqual(a.verdict, 'fake');
    assert.strictEqual(assess({ capacity: { verdict: 'ok', mode: 'full', realBytes: 59.6e9 }, declaredBytes: 64e9 }).verdict, 'genuine');
  });

  console.log('Historia, raport, benchmark');
  await t('historia: wykrywa wzrost liczby złych sektorów', () => {
    const st = createStore(path.join(tmp, 'store'));
    const d = { model: 'ST1000', serial: 'Z1', sizeBytes: 1e12, smart: { available: true, reallocated: 0, pending: 0, powerOnHours: 100 } };
    assert.deepStrictEqual(st.recordSmart(d, 1000 * 86400000).warnings, []);
    d.smart.pending = 4;
    const w = st.recordSmart(d, 1003 * 86400000).warnings;
    assert.strictEqual(w.length, 1); assert.ok(/Sektory oczekujące/.test(w[0].text));
    assert.strictEqual(st.historyFor(d).length, 2);
    st.recordSmart(d, 1003 * 86400000 + 5000);          // ta sama doba: nadpisuje, nie dubluje
    assert.strictEqual(st.historyFor(d).length, 2);
    assert.strictEqual(st.saveSettings({ slcGiB: 20 }).slcGiB, 20);
  });
  await t('raport HTML: poprawny, ucieka znaki specjalne', () => {
    const html = report.buildHtml({
      title: 'Raport <x>', drive: { model: '<script>alert(1)</script>', sizeBytes: 64e9, busType: 'USB', smartInfo: { findings: [{ level: 'info', title: 'T', text: 'x' }], score: null }, smart: null },
      capacity: { mode: 'quick', size: 64e9, testedBlocks: 10, totalBlocks: 100, badBlockCount: 1, realBytes: 8e9, verdict: 'fake', writeMBps: 20, readMBps: 30, elapsedSec: 12, notes: [] },
      assessment: assess({ capacity: { verdict: 'fake', realBytes: 8e9 } })
    });
    assert.ok(!html.includes('<script>')); assert.ok(html.includes('PODRÓBKA'));
  });
  await t('benchmark: pliki tymczasowe zawsze usuwane', async () => {
    const dir = fs.mkdtempSync(path.join(tmp, 'b-'));
    const s = await bench.seqTest(dir, { size: 16 * MiB, block: MiB, depth: 4 }, { cancelled: false });
    assert.ok(s.writeMBps > 0 && s.readMBps > 0);
    const r = await bench.randTest(dir, { fileSize: 8 * MiB, io: 4096, depth: 8, seconds: 0.4 }, { cancelled: false });
    assert.ok(r.readIops > 0 && r.writeIops > 0);
    const rows = await bench.fileSizeMatrix(dir, { sizes: [4096, 65536, MiB], budget: 4 * MiB, maxFiles: 50 }, { cancelled: false });
    assert.strictEqual(rows.length, 3); assert.ok(rows[0].writeFilesPerSec > 0);
    assert.deepStrictEqual(fs.readdirSync(dir), []);
    assert.ok(report.benchCsv({ seq1m: s, rnd4kQ1: r, files: rows }).includes('RND4K Q1'));
  });
  await t('DiskSpd: odczyt wyników XML', () => {
    const diskspd = require('../lib/diskspd');
    const r = diskspd.parseXml('<Results><TimeSpan><TestTimeSeconds>2.00</TestTimeSeconds><Latency><AverageReadMilliseconds>0.050</AverageReadMilliseconds></Latency>'
      + '<Thread><Target><ReadBytes>4000000000</ReadBytes><ReadCount>4000</ReadCount><WriteBytes>0</WriteBytes><WriteCount>0</WriteCount></Target></Thread></TimeSpan></Results>');
    assert.strictEqual(r.readMBps, 2000); assert.strictEqual(r.readIops, 2000); assert.strictEqual(r.readLatencyUs, 50); assert.strictEqual(r.writeMBps, 0);
    assert.ok(diskspd.args('f', { block: '4K', depth: 32, random: true }, false, 5).includes('-Sh'));
  });
  await t('statystyki urządzenia ATA: zapisane dane', () => {
    const r = smart.parseSmartctl({ logical_block_size: 512, rotation_rate: 0, ata_smart_attributes: { table: [] },
      ata_device_statistics: { pages: [{ table: [{ name: 'Logical Sectors Written', value: 2000, flags: { valid: true } }] }] } });
    assert.strictEqual(r.smart.dataWrittenBytes, 1024000);
  });
  await t('statystyki ATA z pustymi wpisami (przejściówka USB) nie wywracają odczytu', () => {
    const r = smart.parseSmartctl({ logical_block_size: 512, rotation_rate: 0, ata_smart_attributes: { table: [] },
      ata_device_statistics: { pages: [null, {}, { table: null }, { table: [null, { name: 'Logical Sectors Written', value: 10 }] }] } });
    assert.strictEqual(r.smart.dataWrittenBytes, 5120);
  });
  await t('NVMe: pełny dziennik trafia do wyniku', () => {
    const r = smart.parseSmartctl({ nvme_smart_health_information_log: { temperature: 30, warning_temp_time: 2, temperature_sensors: [31, 40] } });
    assert.strictEqual(r.smart.nvme.raw.warning_temp_time, 2);
  });
  await t('ocena: ten sam zestaw wierszy dla SATA i NVMe', () => {
    const titles = (d) => smart.interpret(d).findings.map((f) => f.title.split(':')[0]);
    const sata = { mediaType: 'SSD', busType: 'USB', smart: { available: true, passed: true, temperatureC: 28, percentUsed: 5, reallocated: 0, pending: 0, attributes: [] } };
    const nvme = { mediaType: 'SSD', busType: 'NVMe', smart: { available: true, passed: true, temperatureC: 27, nvme: { percentUsed: 1, mediaErrors: 0 } } };
    assert.deepStrictEqual(titles(sata), titles(nvme));
    assert.deepStrictEqual(titles(nvme), ['Samoocena SMART', 'Zużycie SSD', 'Temperatura', 'Błędy nośnika']);
  });
  await t('USB: prędkość i zasilanie z sysfs', () => {
    if (process.platform === 'win32') return; // dowiązania symboliczne wymagają uprawnień; sysfs istnieje tylko w Linuxie
    const root = fs.mkdtempSync(path.join(tmp, 'sys-'));
    const dev = path.join(root, 'devices', 'usb1', '1-1');
    const blk = path.join(dev, '1-1:1.0', 'host0', 'block', 'sdb');
    fs.mkdirSync(blk, { recursive: true }); fs.mkdirSync(path.join(root, 'block'), { recursive: true });
    fs.symlinkSync(blk, path.join(root, 'block', 'sdb'));
    for (const [k, v] of Object.entries({ idVendor: '13fe', idProduct: '4300', speed: '480', version: ' 2.00', bMaxPower: '200mA', manufacturer: 'Kingston', product: 'USB DISK 2.0' })) fs.writeFileSync(path.join(dev, k), v + '\n');
    const r = drives.sysIds('sdb', root);
    assert.strictEqual(r.usb.vid, '13fe'); assert.strictEqual(r.usbInfo.speedMbps, 480); assert.strictEqual(r.usbInfo.version, '2.00');
    assert.strictEqual(r.usbInfo.maxPowerMa, 200); assert.strictEqual(r.usbInfo.product, 'USB DISK 2.0');
  });
  await t('pendrive z samymi licznikami Windows nie dostaje oceny punktowej', () => {
    const r = smart.interpret({ busType: 'USB', mediaType: 'Wymienny', removable: true, smart: { source: 'storage', available: true, percentUsed: 0, attributes: [] } });
    assert.strictEqual(r.score, null); assert.strictEqual(r.status, 'unknown');
    assert.ok(/Pendrive i karty/.test(r.findings[0].text));
  });
  await t('formatowanie', () => {
    assert.strictEqual(f.bytes(1536), '1,50 KiB'); assert.strictEqual(f.bytesSI(64e9), '64 GB'); assert.strictEqual(f.duration(3700), '1 h 1 min');
  });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`\nZaliczono: ${passed}${process.exitCode ? '  (są błędy)' : ''}`);
})();
