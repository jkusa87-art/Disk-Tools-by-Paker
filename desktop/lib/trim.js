'use strict';
// Diagnostics are read-only; the sole modifying actions are OS filesystem-level ReTrim / fstrim.
const {execFile} = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const WIN_SCRIPT = "\n$ErrorActionPreference = 'Stop'\n[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\n$p = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Payload)) | ConvertFrom-Json\nif ($p.letter -notmatch '^[A-Z]$') { throw 'INVALID_TARGET' }\nfunction Read-Snapshot {\n  $letter = [char]$p.letter\n  $part = @(Get-Partition -DriveLetter $letter -ErrorAction Stop)\n  $vol = @(Get-Volume -DriveLetter $letter -ErrorAction Stop)\n  if ($part.Count -ne 1 -or $vol.Count -ne 1) { throw 'AMBIGUOUS_VOLUME' }\n  $part = $part[0]; $vol = $vol[0]\n  $disk = Get-Disk -Number $part.DiskNumber -ErrorAction Stop\n  $serial = ([string]$disk.SerialNumber).Trim()\n  $physical = @(Get-PhysicalDisk -ErrorAction SilentlyContinue | Where-Object { $serial -and ([string]$_.SerialNumber).Trim() -eq $serial })\n  $media = if ($physical.Count -eq 1) { [string]$physical[0].MediaType } else { '' }\n  $native = Join-Path $env:SystemRoot 'System32\\fsutil.exe'\n  $sector = @(& $native fsinfo sectorinfo ($p.letter + ':') 2>$null)\n  $sectorOk = ($LASTEXITCODE -eq 0)\n  $policy = @(& $native behavior query DisableDeleteNotify 2>$null)\n  $policyOk = ($LASTEXITCODE -eq 0)\n  $support = 'unknown'; $system = 'unknown'\n  if ($sectorOk) {\n    $yes = @($sector | Where-Object { $_ -match '^\\s*Trim Supported\\s*$' })\n    $no = @($sector | Where-Object { $_ -match '^\\s*Trim Not Supported\\s*$' })\n    if ($yes.Count -eq 1 -and $no.Count -eq 0) { $support = 'supported' }\n    if ($no.Count -eq 1 -and $yes.Count -eq 0) { $support = 'unsupported' }\n  }\n  if ($policyOk -and $vol.FileSystem -eq 'NTFS') {\n    $lines = @($policy | Where-Object { $_ -match '^\\s*NTFS\\s+DisableDeleteNotify\\s*=\\s*[01](?:\\s|$)' })\n    if ($lines.Count -eq 1 -and $lines[0] -match '^\\s*NTFS\\s+DisableDeleteNotify\\s*=\\s*([01])(?:\\s|$)') {\n      $system = if ($Matches[1] -eq '0') { 'enabled' } else { 'disabled' }\n    }\n  }\n  $admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)\n  $id = [ordered]@{ volume = [string]$vol.UniqueId; disk = [string]$disk.UniqueId; serial = $serial; diskNumber = [int]$disk.Number; partition = [int]$part.PartitionNumber; offset = [string]$part.Offset; size = [string]$part.Size; fs = [string]$vol.FileSystem }\n  $allowed = $admin -and $support -eq 'supported' -and $system -eq 'enabled' -and\n    $media -eq 'SSD' -and ([string]$disk.BusType -in @('NVMe','SATA','ATA')) -and\n    ([string]$vol.DriveType -eq 'Fixed') -and $vol.FileSystem -eq 'NTFS' -and\n    ([string]$vol.HealthStatus -eq 'Healthy') -and ([string]$disk.HealthStatus -eq 'Healthy') -and\n    $disk.IsReadOnly -eq $false -and $disk.IsOffline -eq $false -and $part.IsReadOnly -eq $false -and\n    $id.volume -and $id.disk -and $id.serial\n  return [pscustomobject]@{ identity=$id; support=$support; system=$system; admin=$admin; eligible=[bool]$allowed; free=[string]$vol.SizeRemaining; size=[string]$vol.Size; bus=[string]$disk.BusType; media=$media; volumeObject=$vol }\n}\n$s = Read-Snapshot\nif ($p.action -eq 'run') {\n  if (-not $s.eligible) { throw 'NOT_ELIGIBLE' }\n  $expected = $p.identity\n  foreach ($k in @('volume','disk','serial','diskNumber','partition','offset','size','fs')) {\n    if ([string]$s.identity[$k] -cne [string]$expected.$k) { throw 'VOLUME_CHANGED' }\n  }\n  # Pass the identified volume instance rather than a drive letter.\n  Optimize-Volume -InputObject $s.volumeObject -ReTrim -ErrorAction Stop | Out-Null\n  [ordered]@{ completed=$true } | ConvertTo-Json -Compress\n} elseif ($p.action -eq 'inspect') {\n  $s.PSObject.Properties.Remove('volumeObject')\n  $s | ConvertTo-Json -Depth 4 -Compress\n} else { throw 'INVALID_ACTION' }\n";
const clean = value => String(value ?? '').trim();
const tri = (value, yes, no) => value === true || value === 1 || value === '1' ? yes :
  value === false || value === 0 || value === '0' ? no : 'unknown';
const safeMount = s => typeof s === 'string' && s.startsWith('/') && s.length <= 4096 && !/[\x00-\x1f\x7f]/.test(s) && path.posix.normalize(s) === s;
const validDev = s => typeof s === 'string' && /^\/dev\/[a-zA-Z0-9._-]+$/.test(s);
const numeric = v => (typeof v === 'number' || typeof v === 'string' && /^\d+$/.test(v)) && Number.isSafeInteger(Number(v)) && Number(v) >= 0 ? Number(v) : null;
function sameIdentity(a,b) { return !!a && !!b && JSON.stringify(a) === JSON.stringify(b); }
function runNative(command,args,timeout=20000) {
  return new Promise(resolve => execFile(command,args,{windowsHide:true,timeout,maxBuffer:2*1024*1024,
    encoding:'utf8',env:{...process.env,LC_ALL:'C',LANG:'C'}},(error,stdout,stderr)=>resolve({ok:!error,stdout:String(stdout||''),stderr:String(stderr||'')})));
}
function fail(reason='unknown') { return {support:'unknown',system:'unknown',eligible:false,reason,identity:null}; }
function checkedJson(r) { if (!r.ok) throw new Error('NATIVE_QUERY_FAILED'); return JSON.parse(r.stdout); }
function exactlyOne(array) {
  if (!Array.isArray(array) || array.length !== 1 || !array[0] || array[0].children?.length) throw new Error('AMBIGUOUS_VOLUME');
  return array[0];
}
function chooseTarget(drives,id,mount) {
  if (typeof id !== 'string' || typeof mount !== 'string') throw new Error('INVALID_TARGET');
  const matches = drives.filter(d=>d.id===id);
  if(matches.length!==1) throw new Error('INVALID_TARGET');
  const d=matches[0], found=(d.volumes||[]).filter(v=>v.mount===mount);
  if(found.length!==1) throw new Error('INVALID_TARGET');
  return {drive:d,volume:found[0]};
}
async function windowsQuery(letter,action,identity,runner=runNative) {
  if (!/^[A-Z]$/.test(letter) || !['inspect','run'].includes(action)) throw new Error('INVALID_TARGET');
  const payload=Buffer.from(JSON.stringify({letter,action,identity}),'utf8').toString('base64');
  const script="$Payload = '"+payload+"'\n"+WIN_SCRIPT;
  const root=process.env.SystemRoot;
  if (!root || !/^[a-zA-Z]:\\[^\r\n]+$/.test(root)) throw new Error('NATIVE_QUERY_FAILED');
  const exe=path.win32.join(root,'System32','WindowsPowerShell','v1.0','powershell.exe');
  const r=await runner(exe,['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],action==='run'? 600000:30000);
  return checkedJson(r);
}
async function inspectWindows(target,runner=runNative) {
  const {drive,volume}=target;
  if(!/^[A-Za-z]:\\$/.test(volume.mount)) return fail('target');
  const letter=volume.mount[0].toUpperCase();
  const r=await windowsQuery(letter,'inspect',null,runner);
  const i=r.identity;
  const matches=!!i && Number.isSafeInteger(i.diskNumber) && i.diskNumber===drive.index &&
    !!clean(drive.serial) && clean(drive.serial)===clean(i.serial) && !!i.volume && !!i.disk && !!i.size && !!i.fs;
  return {support:['supported','unsupported'].includes(r.support)?r.support:'unknown',
    system:['enabled','disabled'].includes(r.system)?r.system:'unknown',admin:r.admin===true,
    eligible:r.eligible===true && matches && r.admin===true && r.support==='supported' && r.system==='enabled',
    reason:matches?'limits':'target',identity:matches?i:null,free:numeric(r.free),size:numeric(r.size),bus:r.bus,media:r.media};
}
async function linuxNativeTools() {
  const access = async (candidates) => {
    for(const p of candidates) try { await fs.access(p,1); return p; } catch {}
    return null;
  };
  return {findmnt:await access(['/usr/bin/findmnt','/bin/findmnt']),lsblk:await access(['/usr/bin/lsblk','/bin/lsblk']),
    fstrim:await access(['/usr/sbin/fstrim','/sbin/fstrim']),systemctl:await access(['/usr/bin/systemctl','/bin/systemctl'])};
}
async function inspectLinux(target,runner=runNative,options={}) {
  const {drive,volume}=target, mount=volume.mount;
  if(!safeMount(mount)||!validDev(volume.dev)||!validDev(drive.devicePath)) return fail('target');
  const tools=options.tools||await linuxNativeTools(), realpath=options.realpath||fs.realpath;
  const admin=options.admin??(typeof process.getuid==='function'&&process.getuid()===0);
  if(!tools.findmnt||!tools.lsblk) return fail('tools');
  if(await realpath(mount)!==mount) return fail('target');
  const m=exactlyOne(checkedJson(await runner(tools.findmnt,['--json','--mountpoint',mount,'--output','TARGET,SOURCE,FSTYPE,OPTIONS,MAJ:MIN,ID,FSROOT'])).filesystems);
  if(m.target!==mount||m.source!==volume.dev||!validDev(m.source)) return fail('target');
  const query=async dev=>exactlyOne(checkedJson(await runner(tools.lsblk,['--json','--bytes','--paths','--nodeps','--output','PATH,TYPE,PKNAME,TRAN,ROTA,RM,RO,SERIAL,UUID,MAJ:MIN,DISC-MAX',dev])).blockdevices);
  const v=await query(m.source);
  const disk=m.source===drive.devicePath?v:await query(drive.devicePath);
  const mountOptions=typeof m.options==='string'?m.options.split(','):[];
  let system='unknown';
  if(mountOptions.includes('discard')||mountOptions.some(x=>x.startsWith('discard='))) system='enabled';
  else if(mountOptions.length) system='disabled'; // continuous discard only; scheduled trim is separate.
  let timer='unknown';
  if(tools.systemctl) {
    const t=await runner(tools.systemctl,['is-enabled','fstrim.timer']);
    const state=clean(t.stdout);
    if(t.ok && state==='enabled') timer='enabled';
    else if(['disabled','masked'].includes(state)) timer='disabled';
  }
  const max=numeric(v['disc-max']), diskMax=numeric(disk['disc-max']);
  const support=max===null||diskMax===null?'unknown':max>0&&diskMax>0?'supported':'unsupported';
  const direct=v.path===m.source&&disk.path===drive.devicePath&&disk.type==='disk'&&
    (v.type==='disk'&&v.path===disk.path || v.type==='part'&&(v.pkname===disk.path||'/dev/'+v.pkname===disk.path)) &&
    clean(v['maj:min'])===clean(m['maj:min'])&&!!clean(m['maj:min'])&&!!clean(m.id)&&
    !!clean(v.uuid)&&!!clean(disk.serial)&&clean(disk.serial)===clean(drive.serial);
  const solid=tri(disk.rota,'rotating','solid')==='solid';
  const writable=tri(disk.ro,'no','yes')==='yes'&&tri(v.ro,'no','yes')==='yes'&&mountOptions.includes('rw')&&!mountOptions.includes('ro');
  const fixed=tri(disk.rm,'no','yes')==='yes';
  const eligible=!!(admin&&tools.fstrim&&direct&&solid&&writable&&fixed&&support==='supported'&&
    ['nvme','sata','ata'].includes(clean(disk.tran).toLowerCase())&&['ext4','xfs'].includes(m.fstype)&&m.fsroot==='/'&&
    !mountOptions.includes('X-fstrim.notrim'));
  let free=null,size=null;
  try {const x=await (options.statfs||fs.statfs)(mount); free=numeric(x.bavail*x.bsize);size=numeric(x.blocks*x.bsize);}catch{}
  const identity=direct?{mount,source:m.source,mountId:String(m.id),majorMinor:String(m['maj:min']),uuid:v.uuid,disk:disk.path,serial:disk.serial,fs:m.fstype,root:m.fsroot}:null;
  return {support,system,timer,admin,eligible,identity,reason:direct?'limits':'target',free,size,bus:disk.tran,media:solid?'SSD':tri(disk.rota,'HDD','SSD'),tools};
}
async function diagnose(target,{platform=process.platform,runner=runNative,linux={}}={}) {
  try {
    const result=platform==='win32'?await inspectWindows(target,runner):platform==='linux'?await inspectLinux(target,runner,linux):fail('tools');
    if(target.drive.smartInfo?.status==='bad') {result.eligible=false; result.reason='health';}
    return result;
  } catch {return fail('query');}
}
// No modifying command is issued on a stale/unknown target or without confirmation.
// Run native inspection again after the user has accepted the precisely identified volume.
async function optimize(target,before,confirmed,{platform=process.platform,runner=runNative,linux={},isCancelled=()=>false}={}) {
  if(!confirmed||isCancelled()) return {cancelled:true};
  if(!before?.eligible||!before.identity) throw new Error('NOT_ELIGIBLE');
  const fresh=await diagnose(target,{platform,runner,linux});
  if(isCancelled()) return {cancelled:true};
  if(!fresh.eligible||!sameIdentity(before.identity,fresh.identity)) throw new Error('VOLUME_CHANGED');
  if(platform==='win32') {
    const r=await windowsQuery(target.volume.mount[0].toUpperCase(),'run',fresh.identity,runner);
    if(r.completed!==true) throw new Error('OPTIMIZATION_UNCONFIRMED');
    return {completed:true};
  }
  if(platform==='linux') {
    const r=await runner(fresh.tools.fstrim,['--verbose','--',fresh.identity.mount],600000);
    if(!r.ok||!r.stdout.trim()) throw new Error('OPTIMIZATION_UNCONFIRMED');
    return {completed:true,detail:r.stdout.trim().slice(0,1000)};
  }
  throw new Error('NOT_ELIGIBLE');
}
module.exports={chooseTarget,diagnose,optimize,inspectLinux,inspectWindows,windowsQuery,sameIdentity,runNative,linuxNativeTools};
