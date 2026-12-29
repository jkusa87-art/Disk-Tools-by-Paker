/* Skrypty PowerShella na starszych Windows: zamienniki dają to samo co prawdziwe polecenia, a skrypty działają w PowerShellu 2.0
   (ten ma Windows 7). Użycie: node tests/stary-ps.cjs [v2] */
const assert = require('assert'), path = require('path'), { spawnSync } = require('child_process');
const S = require('../desktop/lib/stary-ps.js'), V2 = process.argv.includes('v2');
const exe = path.join(process.env.SystemRoot, process.arch === 'ia32' ? 'System32' : 'SysWOW64', 'WindowsPowerShell', 'v1.0', 'powershell.exe'); // 32 bity jak w programie
function run(script, v2) {
  const enc = Buffer.from(script, 'utf16le').toString('base64'); assert(enc.length < 32000, 'skrypt za długi dla wiersza poleceń: ' + enc.length);
  const r = spawnSync(exe, [...(v2 ? ['-Version', '2'] : []), '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { encoding: 'utf8', timeout: 120000 });
  assert.equal(r.status, 0, r.stderr || r.stdout); return r.stdout.trim();
}
const both = (script, o) => [run(script), run(S.force(script, { ...o, version: 99 })), ...(V2 ? [run(S.force(script, o), true)] : [])];
const sample = String.raw`[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$n = $null; $o = [ordered]@{ a = 'zażółć "x" \ й' + [char]10; b = 1; c = 2.5; d = $true; e = $n; f = @(); g = @(1); h = @('x', @{ y = [uint32]7 }); i = [byte[]](1, 2); j = @(New-Object PSObject -Property @{ z = 'q' }) }
ConvertTo-Json -InputObject $o -Depth 5 -Compress`;
if (V2) assert.equal(run('$PSVersionTable.PSVersion.Major', true), '2');
{ const [a, ...rest] = both(sample).map((x) => JSON.parse(S.clean(x))); assert.equal(a.h[1].y, 7); for (const b of rest) assert.deepEqual(b, a); }
module.exports = { both, run, V2 };
if (require.main === module) {
  const { WIN_SCRIPT, assembleParts, normalizeWindows } = require('../desktop/lib/drives.js'), { FREE_SCRIPT, freeSpaceOld, freeSpace } = require('../desktop/lib/devices.js');
  const list = both(WIN_SCRIPT, { parent: true }).map((x) => { const p = x.split(/\r?\n/).map((l) => JSON.parse(l)); assert.equal(p[p.length - 1].k, 'end'); return assembleParts(p); });
  const slim = (r) => ({ admin: r.admin, os: r.os, drives: normalizeWindows(r).map((d) => ({ model: d.model, serial: d.serial, size: d.sizeBytes, usb: d.usb, pci: d.pci, volumes: d.volumes.map((v) => [v.mount, v.label, v.fs, v.size]) })) });
  console.log(JSON.stringify(slim(list[0]))); assert(slim(list[0]).drives.some((d) => d.volumes.some((v) => v[0] === 'C:\\')));
  for (const b of list.slice(1)) assert.deepEqual(slim(b), slim(list[0]));
  process.env.PAKER_DIR = 'C:\\'; for (const v2 of V2 ? [false, true] : [false]) assert(/^\d+ \d+$/.test(run(FREE_SCRIPT, v2)));
  Promise.all([freeSpaceOld('C:\\Windows'), freeSpace('C:\\Windows')]).then(([a, b]) => { assert.equal(a.total, b.total); assert(Math.abs(a.free - b.free) < 2 ** 30);
  console.log('PowerShell starszych Windows: OK' + (V2 ? ' (także 2.0)' : '')); }).catch((e) => { console.error(e); process.exit(1); });
}
