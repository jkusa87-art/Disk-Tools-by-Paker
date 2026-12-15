'use strict';
// Lista dysków i odczyt SMART. Windows: WMI/Storage przez PowerShell (+ smartctl, jeśli jest). Linux: lsblk + sysfs + smartctl.

const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const smartLib = require('./smart');
const { toolPath } = require('./tools');
const ids = require('./usbids');

const run = (cmd, args, opts = {}) => new Promise((resolve) => {
  execFile(cmd, args, { windowsHide: true, timeout: opts.timeout || 20000, maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' },
    (err, stdout, stderr) => resolve({ err, stdout: String(stdout || ''), stderr: String(stderr || '') }));
});

// ─────────────── Windows ───────────────
const WIN_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Get-ParentId($id) { try { (Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_Parent' -ErrorAction Stop).Data } catch { $null } }
function Get-Chain($id) { $r = @(); $c = $id; for ($i = 0; $i -lt 7 -and $c; $i++) { $c = Get-ParentId $c; if ($c) { $r += $c } }; ,$r }
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
$pds = @{}; $rel = @{}
foreach ($p in @(Get-PhysicalDisk)) {
  $k = [string]$p.DeviceId
  $pds[$k] = [ordered]@{ MediaType = [string]$p.MediaType; BusType = [string]$p.BusType; SpindleSpeed = $p.SpindleSpeed; HealthStatus = [string]$p.HealthStatus; OperationalStatus = (@($p.OperationalStatus) | ForEach-Object { [string]$_ }) -join ','; FriendlyName = $p.FriendlyName; LogicalSectorSize = $p.LogicalSectorSize; PhysicalSectorSize = $p.PhysicalSectorSize }
  $c = $p | Get-StorageReliabilityCounter
  if ($c) { $rel[$k] = [ordered]@{ Temperature = $c.Temperature; TemperatureMax = $c.TemperatureMax; Wear = $c.Wear; PowerOnHours = $c.PowerOnHours; ReadErrorsUncorrected = $c.ReadErrorsUncorrected; WriteErrorsUncorrected = $c.WriteErrorsUncorrected; StartStopCycleCount = $c.StartStopCycleCount } }
}
$vols = @{}; foreach ($v in @(Get-Volume)) { if ($v.DriveLetter) { $vols[[string]$v.DriveLetter] = $v } }
$parts = @(Get-Partition)
$smart = @(Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_ATAPISmartData)
$thr = @(Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictThresholds)
$pf = @(Get-CimInstance -Namespace root\wmi -ClassName MSStorageDriver_FailurePredictStatus)
$out = @()
foreach ($d in @(Get-CimInstance Win32_DiskDrive)) {
  $idx = [string]$d.Index
  $chain = Get-Chain $d.PNPDeviceID
  $usb = $null; $pci = $null
  foreach ($c in $chain) {
    if (-not $usb -and $c -match '^USB\\VID_([0-9A-Fa-f]{4})&PID_([0-9A-Fa-f]{4})') { $usb = @{ vid = $Matches[1]; pid = $Matches[2] } }
    if (-not $pci -and $c -match '^PCI\\VEN_([0-9A-Fa-f]{4})&DEV_([0-9A-Fa-f]{4})') { $pci = @{ ven = $Matches[1]; dev = $Matches[2] } }
  }
  $dv = @()
  foreach ($p in ($parts | Where-Object { [string]$_.DiskNumber -eq $idx -and $_.DriveLetter })) {
    $v = $vols[[string]$p.DriveLetter]
    if ($v) { $dv += [ordered]@{ letter = [string]$p.DriveLetter; label = $v.FileSystemLabel; fs = $v.FileSystem; size = $v.Size; free = $v.SizeRemaining } }
  }
  $pn = [string]$d.PNPDeviceID
  $sd = $smart | Where-Object { ([string]$_.InstanceName).StartsWith($pn, [StringComparison]::OrdinalIgnoreCase) } | Select-Object -First 1
  $td = $thr | Where-Object { ([string]$_.InstanceName).StartsWith($pn, [StringComparison]::OrdinalIgnoreCase) } | Select-Object -First 1
  $pr = $pf | Where-Object { ([string]$_.InstanceName).StartsWith($pn, [StringComparison]::OrdinalIgnoreCase) } | Select-Object -First 1
  $out += [ordered]@{
    index = $d.Index; model = $d.Model; manufacturer = $d.Manufacturer; serial = $d.SerialNumber; firmware = $d.FirmwareRevision
    size = $d.Size; iface = $d.InterfaceType; media = $d.MediaType; pnp = $pn; partitions = $d.Partitions
    pd = $pds[$idx]; rel = $rel[$idx]; usb = $usb; pci = $pci; volumes = $dv
    ataSmart = if ($sd) { @($sd.VendorSpecific) } else { $null }
    ataThr = if ($td) { @($td.VendorSpecific) } else { $null }
    predictFailure = if ($pr) { [bool]$pr.PredictFailure } else { $null }
  }
}
[ordered]@{ admin = $admin; os = (Get-CimInstance Win32_OperatingSystem).Caption; drives = $out } | ConvertTo-Json -Depth 6 -Compress
`;
const WIN_ENCODED = Buffer.from(WIN_SCRIPT, 'utf16le').toString('base64');

const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
const trim = (s) => (s == null ? '' : String(s).replace(/\u0000/g, '').trim());

function busFrom(raw) {
  const b = trim(raw.pd && raw.pd.BusType).toLowerCase();
  const i = trim(raw.iface).toUpperCase();
  if (raw.usb || b === 'usb' || i === 'USB') return 'USB';
  if (b === 'nvme' || /NVME/i.test(trim(raw.pnp))) return 'NVMe';
  if (b === 'sata' || b === 'ata') return 'SATA';
  if (b === 'sd' || b === 'mmc') return 'SD';
  if (b === 'sas' || b === 'scsi') return 'SCSI';
  if (b === 'virtual' || /VBOX|VMWARE|QEMU|VIRTUAL/i.test(trim(raw.model))) return 'Wirtualny';
  if (b === 'raid') return 'RAID';
  return b ? b.toUpperCase() : (i || '?');
}

function mediaFrom(raw, bus) {
  const m = trim(raw.pd && raw.pd.MediaType).toUpperCase();
  if (m === 'SSD' || m === 'SCM') return 'SSD';
  if (m === 'HDD') return 'HDD';
  if (bus === 'NVMe') return 'SSD';
  if (raw.pd && Number(raw.pd.SpindleSpeed) > 1) return 'HDD';
  if (/SSD|NVME|SOLID/i.test(trim(raw.model))) return 'SSD';
  return bus === 'USB' || bus === 'SD' || /removable/i.test(trim(raw.media)) ? 'Wymienny' : 'Nieznany';
}

function normalizeWindows(root) {
  const out = [];
  for (const r of arr(root && root.drives)) {
    const bus = busFrom(r);
    const model = trim(r.model);
    const d = {
      id: `win:${r.index}`, index: Number(r.index), devicePath: `\\\\.\\PHYSICALDRIVE${r.index}`,
      model, vendor: trim(r.manufacturer) && !/standardowe|standard disk|\(standard/i.test(r.manufacturer) ? trim(r.manufacturer) : '',
      serial: trim(r.serial), firmware: trim(r.firmware), sizeBytes: Number(r.size) || 0,
      busType: bus, mediaType: mediaFrom(r, bus), removable: bus === 'USB' || /removable/i.test(trim(r.media)),
      rotationRpm: r.pd && Number(r.pd.SpindleSpeed) > 1 && Number(r.pd.SpindleSpeed) < 100000 ? Number(r.pd.SpindleSpeed) : null,
      health: r.pd ? trim(r.pd.HealthStatus) : '', logicalSector: r.pd ? r.pd.LogicalSectorSize : null, physicalSector: r.pd ? r.pd.PhysicalSectorSize : null,
      usb: r.usb ? { vid: String(r.usb.vid).toLowerCase(), pid: String(r.usb.pid).toLowerCase() } : null,
      pci: !r.usb && r.pci ? { ven: String(r.pci.ven).toLowerCase(), dev: String(r.pci.dev).toLowerCase() } : null,
      volumes: arr(r.volumes).map((v) => ({ mount: `${v.letter}:\\`, label: trim(v.label), fs: trim(v.fs), size: Number(v.size) || 0, free: Number(v.free) || 0 })),
      smart: null
    };
    // SMART: surowe ATA z WMI → inaczej liczniki Storage (NVMe, część SATA)
    const ata = r.ataSmart ? smartLib.parseWmiAtaSmart(arr(r.ataSmart), arr(r.ataThr)) : null;
    const counters = smartLib.fromStorageCounter(r.rel);
    if (ata && ata.attributes.length) {
      d.smart = ata;
      if (counters) { if (counters.temperatureC != null && ata.temperatureC == null) ata.temperatureC = counters.temperatureC; if (counters.percentUsed != null) { ata.percentUsed = counters.percentUsed; if (ata.lifeLeftPct == null) ata.lifeLeftPct = counters.lifeLeftPct; } }
      if (r.predictFailure === true) ata.passed = false; else if (r.predictFailure === false) ata.passed = true;
    } else if (counters && counters.available) {
      d.smart = counters;
    }
    d.usbId = d.usb ? ids.identifyUsb({ vid: d.usb.vid, pid: d.usb.pid, model, vendor: d.vendor }) : null;
    d.pciId = d.pci ? ids.identifyPci(d.pci.ven) : null;
    d.nand = ids.nandMaker({ model, vendor: d.vendor, pciVendor: d.pci && d.pci.ven });
    out.push(d);
  }
  return out;
}

// Dodatkowe dane urządzeń USB. Osobny skrypt: jeśli się nie uda, lista dysków działa jak dotąd.
const WIN_USB_SCRIPT = String.raw`
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
function Prop($id, $key) { try { (Get-PnpDeviceProperty -InstanceId $id -KeyName $key -ErrorAction Stop).Data } catch { $null } }
function Iso($v) { if ($v -is [datetime]) { $v.ToString('o') } else { $null } }
$blocks = @{}
foreach ($v in @(Get-CimInstance Win32_Volume)) { if ($v.DriveLetter) { $blocks[[string]$v.DriveLetter.TrimEnd(':')] = $v.BlockSize } }
$res = @{}
foreach ($n in @(__INDEXES__)) {
  $o = [ordered]@{}
  try { $g = Get-Disk -Number $n; if ($g) { $o.partitionStyle = [string]$g.PartitionStyle; $o.readOnly = [bool]$g.IsReadOnly } } catch {}
  try {
    $d = Get-CimInstance Win32_DiskDrive -Filter ('Index=' + $n)
    $c = [string]$d.PNPDeviceID
    for ($i = 0; $i -lt 7 -and $c; $i++) {
      $c = Prop $c 'DEVPKEY_Device_Parent'
      if ($c -match '^USB\\VID_') {
        $o.product = [string](Prop $c 'DEVPKEY_Device_BusReportedDeviceDesc')
        $o.manufacturer = [string](Prop $c 'DEVPKEY_Device_Manufacturer')
        $o.firstSeen = Iso (Prop $c 'DEVPKEY_Device_FirstInstallDate')
        $o.lastSeen = Iso (Prop $c 'DEVPKEY_Device_LastArrivalDate')
        break
      }
    }
    $cl = [ordered]@{}
    foreach ($p in @(Get-Partition -DiskNumber $n)) { if ($p.DriveLetter -and $blocks[[string]$p.DriveLetter]) { $cl[[string]$p.DriveLetter] = $blocks[[string]$p.DriveLetter] } }
    $o.clusters = $cl
  } catch {}
  $res[[string]$n] = $o
}
ConvertTo-Json -InputObject $res -Depth 4 -Compress
`;

async function enrichUsbWindows(drives) {
  const idx = drives.filter((d) => d.busType === 'USB').map((d) => d.index);
  if (!idx.length) return;
  try {
    const script = WIN_USB_SCRIPT.replace('__INDEXES__', idx.join(','));
    const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')], { timeout: 20000 });
    const j = JSON.parse(String(stdout || '').trim() || '{}');
    for (const d of drives) {
      const u = j[String(d.index)];
      if (!u) continue;
      d.usbInfo = {
        product: trim(u.product) || null, manufacturer: trim(u.manufacturer) || null, partitionStyle: trim(u.partitionStyle) || null,
        readOnly: typeof u.readOnly === 'boolean' ? u.readOnly : null, firstSeen: u.firstSeen || null, lastSeen: u.lastSeen || null
      };
      const cl = u.clusters || {};
      for (const v of d.volumes) { const c = Number(cl[v.mount.charAt(0)]); if (c > 0) v.cluster = c; }
    }
  } catch { /* dane dodatkowe są opcjonalne */ }
}

async function listWindows() {
  const { err, stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', WIN_ENCODED], { timeout: 45000 });
  if (err && !stdout) throw new Error('Nie udało się odczytać listy dysków: ' + err.message);
  let root;
  try { root = JSON.parse(stdout.trim()); } catch (e) { throw new Error('Nieczytelna odpowiedź PowerShell: ' + e.message); }
  const drives = normalizeWindows(root);
  await enrichUsbWindows(drives);
  return { drives, admin: !!root.admin, os: root.os || '' };
}

// ─────────────── Linux ───────────────
const readFile = (p) => { try { return fs.readFileSync(p, 'utf8').trim(); } catch { return null; } };

function sysIds(blockName, sysRoot = '/sys') {
  let real;
  try { real = fs.realpathSync(path.join(sysRoot, 'block', blockName)); } catch { return {}; }
  const out = {};
  let cur = real;
  for (let i = 0; i < 10 && cur && cur !== path.dirname(cur); i++) {
    if (!out.usb) {
      const v = readFile(path.join(cur, 'idVendor')), p = readFile(path.join(cur, 'idProduct'));
      if (v && p) {
        out.usb = { vid: v.toLowerCase(), pid: p.toLowerCase() };
        const num = (x) => { const n = parseFloat(x); return Number.isFinite(n) ? n : null; };
        out.usbInfo = {
          speedMbps: num(readFile(path.join(cur, 'speed'))), version: trim(readFile(path.join(cur, 'version'))) || null,
          maxPowerMa: num((readFile(path.join(cur, 'bMaxPower')) || '').replace(/mA/i, '')),
          manufacturer: trim(readFile(path.join(cur, 'manufacturer'))) || null, product: trim(readFile(path.join(cur, 'product'))) || null
        };
      }
    }
    if (!out.pci) {
      const v = readFile(path.join(cur, 'vendor')), dv = readFile(path.join(cur, 'device'));
      if (v && dv && /^0x[0-9a-f]{4}$/i.test(v)) out.pci = { ven: v.slice(2).toLowerCase(), dev: dv.slice(2).toLowerCase() };
    }
    cur = path.dirname(cur);
  }
  return out;
}

function parseLsblk(json, sys = sysIds) {
  const out = [];
  let i = 0;
  for (const b of arr(json && json.blockdevices)) {
    if (b.type !== 'disk' || /^(zram|ram|loop|sr|fd)/.test(b.name)) continue;
    const mount = [];
    const walk = (n) => {
      const mp = arr(n.mountpoints || n.mountpoint).filter(Boolean);
      for (const m of mp) mount.push({ mount: m, label: trim(n.label), fs: trim(n.fstype), size: Number(n.size) || 0, free: null, dev: n.path });
      arr(n.children).forEach(walk);
    };
    walk(b);
    const tran = trim(b.tran).toLowerCase();
    const bus = /nvme/.test(b.name) ? 'NVMe' : tran === 'usb' ? 'USB' : tran === 'sata' ? 'SATA' : tran === 'sas' ? 'SCSI' : (tran ? tran.toUpperCase() : '?');
    const rota = b.rota === true || b.rota === '1' || b.rota === 1;
    const s = sys(b.name);
    const d = {
      id: `lin:${b.name}`, index: i++, devicePath: b.path || `/dev/${b.name}`, model: trim(b.model), vendor: trim(b.vendor),
      serial: trim(b.serial), firmware: trim(b.rev), sizeBytes: Number(b.size) || 0, busType: bus,
      mediaType: bus === 'NVMe' ? 'SSD' : (rota ? 'HDD' : 'SSD'), removable: b.rm === true || b.rm === '1' || b.rm === 1 || bus === 'USB',
      rotationRpm: null, health: '', usb: s.usb || null, usbInfo: s.usbInfo || null, pci: !s.usb && s.pci ? s.pci : null, volumes: mount, smart: null
    };
    d.usbId = d.usb ? ids.identifyUsb({ vid: d.usb.vid, pid: d.usb.pid, model: d.model, vendor: d.vendor }) : null;
    d.pciId = d.pci ? ids.identifyPci(d.pci.ven) : null;
    d.nand = ids.nandMaker({ model: d.model, vendor: d.vendor, pciVendor: d.pci && d.pci.ven });
    out.push(d);
  }
  return out;
}

async function listLinux() {
  const { err, stdout } = await run('lsblk', ['-J', '-b', '-p', '-o', 'NAME,PATH,MODEL,VENDOR,SERIAL,SIZE,TYPE,TRAN,ROTA,RM,REV,FSTYPE,LABEL,MOUNTPOINTS']);
  if (err && !stdout) throw new Error('Nie udało się wykonać lsblk: ' + err.message);
  const json = JSON.parse(stdout);
  // -p daje pełne ścieżki w NAME; do sysfs potrzebna jest sama nazwa
  const strip = (n) => { n.name = String(n.name).replace(/^\/dev\//, ''); arr(n.children).forEach(strip); };
  arr(json.blockdevices).forEach(strip);
  const admin = typeof process.getuid === 'function' ? process.getuid() === 0 : false;
  return { drives: parseLsblk(json), admin, os: 'Linux' };
}

// ─────────────── smartctl (opcjonalnie) ───────────────
let smartctlPath;
async function findSmartctl(extra) {
  if (smartctlPath !== undefined) return smartctlPath;
  const cands = [process.env.PAKER_SMARTCTL, extra, toolPath('smartctl'),
    'smartctl', 'C:\\Program Files\\smartmontools\\bin\\smartctl.exe', 'C:\\Program Files (x86)\\smartmontools\\bin\\smartctl.exe',
    '/usr/sbin/smartctl', '/usr/bin/smartctl'].filter(Boolean);
  for (const c of cands) {
    const { err, stdout } = await run(c, ['--version'], { timeout: 5000 });
    if (!err && /smartctl/i.test(stdout)) { smartctlPath = { path: c, version: (stdout.split('\n')[0] || '').trim() }; return smartctlPath; }
  }
  smartctlPath = null;
  return null;
}

const norm = (s) => trim(s).replace(/\s+/g, '').toLowerCase();

async function smartctlFor(drive, sc) {
  // smartctl w Windows zna dyski jako /dev/pdN (N = numer PhysicalDrive)
  const dev = drive.devicePath.startsWith('\\') ? `/dev/pd${drive.index}` : drive.devicePath;
  const tryRun = async (extra) => {
    const { stdout } = await run(sc.path, ['-a', '-l', 'devstat', '-j', ...extra, dev], { timeout: 30000 });
    try { return JSON.parse(stdout); } catch { return null; }
  };
  let j = await tryRun([]);
  const noData = (x) => !x || (!x.ata_smart_attributes && !x.nvme_smart_health_information_log && !(x.smart_status));
  if (noData(j) && drive.busType === 'USB') j = (await tryRun(['-d', 'sat'])) || j;
  if (noData(j) && drive.busType === 'USB') j = (await tryRun(['-d', 'sat,auto'])) || j;
  // obudowy USB z dyskiem NVMe: trzy popularne mostki
  for (const t of ['sntjmicron', 'sntasmedia', 'sntrealtek']) {
    if (noData(j) && drive.busType === 'USB') j = (await tryRun(['-d', t])) || j;
  }
  if (noData(j)) return null;
  const sj = j.serial_number && drive.serial && norm(j.serial_number) !== norm(drive.serial) && drive.serial.length > 4 ? 'mismatch' : 'ok';
  const r = smartLib.parseSmartctl(j);
  if (r) r.matchNote = sj;
  return r;
}

/** Dokłada dane SMART z smartctl (jeśli jest) do dysku. Zwraca zaktualizowany obiekt. */
async function readSmart(drive, opts = {}) {
  const sc = await findSmartctl(opts.bundledSmartctl);
  const d = { ...drive };
  if (sc) {
    const r = await smartctlFor(d, sc);
    if (r && r.smart.available) {
      d.smart = { ...(d.smart || {}), ...r.smart };
      // smartctl daje pełniejszy opis niż system
      if (r.meta.firmware && !d.firmware) d.firmware = r.meta.firmware;
      if (r.meta.serial && !d.serial) d.serial = r.meta.serial;
      if (r.meta.pciVendor != null && !d.pci) { const h = ids.hex4(r.meta.pciVendor); d.pci = { ven: h, dev: null }; d.pciId = ids.identifyPci(h); d.nand = ids.nandMaker({ model: d.model, vendor: d.vendor, pciVendor: h }); }
      d.extra = r.meta;
      d.smartctl = sc.version;
    }
  }
  d.smartInfo = smartLib.interpret(d);
  return d;
}

async function listDrives(opts = {}) {
  const r = process.platform === 'win32' ? await listWindows() : process.platform === 'linux' ? await listLinux() : { drives: [], admin: false, os: process.platform };
  const sc = await findSmartctl(opts.bundledSmartctl);
  for (const d of r.drives) d.smartInfo = smartLib.interpret(d);
  return { ...r, smartctl: sc };
}

module.exports = { listDrives, readSmart, normalizeWindows, parseLsblk, sysIds, findSmartctl, WIN_SCRIPT };
