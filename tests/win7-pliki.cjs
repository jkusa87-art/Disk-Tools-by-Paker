/* Zbudowany program dla starszych Windows: każdy plik .exe, .dll i .node ma być 32-bitowy, dopuszczać Windows 7
   i nie wołać przy starcie funkcji, których Windows 7 nie ma. Nie zastępuje próby na prawdziwym Windows 7.
   Użycie: node tests/win7-pliki.cjs <folder programu> */
const fs = require('fs'), path = require('path');
const NEW = new Set(['WaitOnAddress', 'WakeByAddressSingle', 'WakeByAddressAll', 'GetSystemTimePreciseAsFileTime', 'CreateFile2', 'SetProcessMitigationPolicy', 'GetProcessMitigationPolicy', 'GetPackageFamilyName', 'GetCurrentPackageFullName', 'SetThreadDescription', 'GetThreadDescription', 'PrefetchVirtualMemory', 'GetOverlappedResultEx', 'DiscardVirtualMemory', 'VirtualAlloc2', 'MapViewOfFile3', 'GetDpiForWindow', 'GetDpiForSystem', 'SetProcessDpiAwarenessContext', 'GetPointerInfo', 'ProcessPrng', 'CreatePseudoConsole']);
const DLL = /^(api-ms-win-core-(synch-l1-2|path|winrt|file-l2-1-[1-9]|processthreads-l1-1-[2-9]|sysinfo-l1-2)|bcryptprimitives|combase|shcore|d3d12)/i;
function check(f) {
  const b = fs.readFileSync(f), pe = b.readUInt32LE(0x3c), bad = []; if (b.toString('latin1', pe, pe + 2) !== 'PE') return ['to nie jest program'];
  if (b.readUInt16LE(pe + 4) !== 0x14c) bad.push('nie jest 32-bitowy');
  const o = pe + 24, sub = b.readUInt16LE(o + 48) * 100 + b.readUInt16LE(o + 50); if (sub > 601) bad.push('wymaga Windows ' + sub / 100); if (b.readUInt16LE(o) !== 0x10b) return bad;
  const n = b.readUInt16LE(pe + 6), t = o + b.readUInt16LE(pe + 20), S = Array.from({ length: n }, (_, i) => { const s = t + i * 40; return { va: b.readUInt32LE(s + 12), size: Math.max(b.readUInt32LE(s + 8), b.readUInt32LE(s + 16)), raw: b.readUInt32LE(s + 20) }; });
  const at = (rva) => { const s = S.find((x) => rva >= x.va && rva < x.va + x.size); return s ? rva - s.va + s.raw : -1; }, str = (p) => b.toString('latin1', p, b.indexOf(0, p));
  const dir = b.readUInt32LE(o + 96 + 8); if (!dir) return bad;
  for (let p = at(dir); b.readUInt32LE(p + 12); p += 20) {
    const dll = str(at(b.readUInt32LE(p + 12))); if (DLL.test(dll)) bad.push('biblioteka ' + dll);
    for (let q = at(b.readUInt32LE(p) || b.readUInt32LE(p + 16)), v; (v = b.readUInt32LE(q)); q += 4) if (!(v & 0x80000000)) { const name = str(at(v) + 2); if (NEW.has(name)) bad.push(dll + ' → ' + name); }
  }
  return bad;
}
const root = path.resolve(process.argv[2]); let count = 0, wrong = 0;
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(exe|dll|node)$/i.test(e.name)) { count++; const r = check(f); if (r.length) { wrong++; console.error(path.relative(root, f) + ': ' + r.join(', ')); } } } })(root);
if (!count || wrong) { console.error(count ? 'Pliki nie dla Windows 7: ' + wrong : 'Brak plików'); process.exit(1); }
console.log('32 bity i Windows 7: ' + count + ' plików OK');
