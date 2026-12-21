'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const trim=require('../lib/trim');
const target={drive:{id:'lin:nvme0n1',devicePath:'/dev/nvme0n1',serial:'SERIAL1',smartInfo:{status:'good'}},volume:{mount:'/test',dev:'/dev/nvme0n1p1'}};
const opts={tools:{findmnt:'findmnt',lsblk:'lsblk',fstrim:'fstrim',systemctl:'systemctl'},admin:true,realpath:async p=>p,statfs:async()=>({bavail:10,bsize:4096,blocks:100})};
const fixture=()=>({mount:{target:'/test',source:target.volume.dev,fstype:'ext4',options:'rw,relatime','maj:min':'259:1',id:10,fsroot:'/'},
  vol:{path:target.volume.dev,type:'part',pkname:target.drive.devicePath,ro:false,uuid:'UUID1','maj:min':'259:1','disc-max':1024},
  disk:{path:target.drive.devicePath,type:'disk',tran:'nvme',rota:false,rm:false,ro:false,serial:'SERIAL1','disc-max':1024}});
function mock(f=fixture()){
  const calls=[];
  const runner=async (command,args)=>{
    calls.push([command,args]);
    if(command==='findmnt')return {ok:true,stdout:JSON.stringify({filesystems:[f.mount]})};
    if(command==='lsblk')return {ok:true,stdout:JSON.stringify({blockdevices:[args.at(-1)===target.volume.dev?f.vol:f.disk]})};
    if(command==='systemctl')return {ok:false,stdout:'disabled\n'};
    if(command==='fstrim')return {ok:true,stdout:'/test: 0 B (0 bytes) trimmed'};
    throw Error('unexpected command');
  };
  return {calls,runner,f};
}
const mode=m=>({platform:'linux',runner:m.runner,linux:opts});
test('exact selected volume only, no arbitrary folder or duplicate id',()=>{
  const d={...target.drive,volumes:[target.volume]};
  assert.deepEqual(trim.chooseTarget([d],d.id,'/test'),{drive:d,volume:target.volume});
  assert.throws(()=>trim.chooseTarget([d],d.id,'/other'));
  assert.throws(()=>trim.chooseTarget([d,d],d.id,'/test'));
});
test('Linux separates trim capability, continuous discard and timer; inspection is read-only',async()=>{
  const m=mock(),r=await trim.diagnose(target,mode(m));
  assert.equal(r.support,'supported');assert.equal(r.system,'disabled');assert.equal(r.timer,'disabled');
  assert.equal(r.eligible,true);assert.equal(r.free,40960);
  assert.ok(!m.calls.some(([cmd])=>cmd==='fstrim'));
});
test('unknown, unsupported, RAID/removable, changed source, readonly and non-SSD fail closed',async()=>{
  for(const mutate of [
    f=>delete f.vol['disc-max'],f=>f.vol['disc-max']=0,f=>f.disk.rota=true,
    f=>delete f.disk.rota,f=>f.disk.rm=true,f=>f.disk.tran='usb',f=>f.disk.tran='raid',
    f=>f.disk.ro=true,f=>f.mount.options='ro,relatime',f=>f.vol.ro=true,
    f=>f.vol.pkname='/dev/other',f=>f.disk.serial='OTHER',f=>delete f.vol.uuid,
    f=>f.mount.source='/dev/dm-0',f=>f.mount.fsroot='/sub',f=>f.mount.fstype='btrfs'
  ]){
    const m=mock();mutate(m.f);
    const r=await trim.diagnose(target,mode(m));assert.equal(r.eligible,false);
    await assert.rejects(trim.optimize(target,r,true,mode(m)),/NOT_ELIGIBLE/);
    assert.ok(!m.calls.some(([cmd])=>cmd==='fstrim'));
  }
  const m=mock();m.f.vol['disc-max']=0;
  assert.equal((await trim.diagnose(target,mode(m))).support,'unsupported');
  delete m.f.vol['disc-max'];assert.equal((await trim.diagnose(target,mode(m))).support,'unknown');
});
test('no privilege, bad SMART, invalid path or symbolic link are blocked',async()=>{
  const m=mock(),o=mode(m);
  assert.equal((await trim.diagnose(target,{...o,linux:{...opts,admin:false}})).eligible,false);
  assert.equal((await trim.diagnose({...target,drive:{...target.drive,smartInfo:{status:'bad'}}},o)).eligible,false);
  assert.equal((await trim.diagnose({...target,volume:{...target.volume,mount:'/test/../other'}},o)).eligible,false);
  assert.equal((await trim.diagnose(target,{...o,linux:{...opts,realpath:async()=>'/other'}})).eligible,false);
});
test('cancel, swap and native failure never yield a success; only exact confirmed mount invoked',async()=>{
  const m=mock(),o=mode(m),before=await trim.diagnose(target,o);
  assert.deepEqual(await trim.optimize(target,before,false,o),{cancelled:true});
  m.f.mount.id=11; await assert.rejects(trim.optimize(target,before,true,o),/VOLUME_CHANGED/);
  assert.ok(!m.calls.some(([cmd])=>cmd==='fstrim'));
  m.f.mount.id=10;
  assert.equal((await trim.optimize(target,before,true,o)).completed,true);
  assert.deepEqual(m.calls.filter(([cmd])=>cmd==='fstrim'),[['fstrim',['--verbose','--','/test']]]);
  const runner=async(cmd,args)=>cmd==='fstrim'?{ok:false,stdout:''}:m.runner(cmd,args);
  await assert.rejects(trim.optimize(target,before,true,{...o,runner}),/OPTIMIZATION_UNCONFIRMED/);
});
test('closing or cancelling during revalidation stops before native modification',async()=>{
  const m=mock(),before=await trim.diagnose(target,mode(m));
  let cancelled=false;
  const runner=async (cmd,args)=>{const r=await m.runner(cmd,args);cancelled=true;return r;};
  assert.deepEqual(await trim.optimize(target,before,true,{...mode(m),runner,isCancelled:()=>cancelled}),{cancelled:true});
  assert.ok(!m.calls.some(([cmd])=>cmd==='fstrim'));
});
test('Windows: parse strict native result, only matching volume and explicit support; run command stays internal',async()=>{
  const old=process.env.SystemRoot;
  process.env.SystemRoot='C:\\Windows';
  try {
    const t={drive:{id:'win:0',index:0,serial:'S'},volume:{mount:'C:\\'}};
    const identity={volume:'V',disk:'D',serial:'S',diskNumber:0,partition:1,offset:'100',size:'1000',fs:'NTFS'};
    let data={identity,support:'supported',system:'enabled',admin:true,eligible:true,free:'100',size:'1000'};
    const calls=[];
    const runner=async(cmd,args)=>{
      assert.equal(cmd,'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
      assert.deepEqual(args.slice(0,3),['-NoProfile','-NonInteractive','-EncodedCommand']);
      const script=Buffer.from(args[3],'base64').toString('utf16le');
      const p=JSON.parse(Buffer.from(script.match(/^\$Payload = '([^']+)'/)[1],'base64').toString());
      calls.push(p);
      assert.match(script,/Optimize-Volume -InputObject \$s\.volumeObject -ReTrim -ErrorAction Stop/);
      assert.doesNotMatch(script,/\b(?:Clear-Disk|Format-Volume|Remove-Partition|blkdiscard)\b/);
      return {ok:true,stdout:JSON.stringify(p.action==='run'?{completed:true}:data)};
    };
    const mode={platform:'win32',runner};
    const r=await trim.diagnose(t,mode);assert.equal(r.eligible,true);
    data={...data,system:'unknown'};assert.equal((await trim.diagnose(t,mode)).eligible,false);
    await assert.rejects(trim.optimize(t,r,true,mode),/VOLUME_CHANGED/);assert.ok(!calls.some(x=>x.action==='run'));
    data={...data,system:'enabled',identity:{...identity,volume:'DIFFERENT'}};
    await assert.rejects(trim.optimize(t,r,true,mode),/VOLUME_CHANGED/);
    data={...data,identity};
    assert.equal((await trim.optimize(t,r,true,mode)).completed,true);
    assert.deepEqual(calls.filter(x=>x.action==='run'),[{letter:'C',action:'run',identity}]);
  } finally {if(old===undefined)delete process.env.SystemRoot;else process.env.SystemRoot=old;}
});
test('native read-only query on this platform (no actual TRIM)',async t=>{
  if(process.platform==='linux'){
    const tools=await trim.linuxNativeTools();
    assert.ok(tools.findmnt&&tools.lsblk);
    const native=await trim.runNative(tools.findmnt,['--json','--mountpoint','/','--output','TARGET,SOURCE,FSTYPE,OPTIONS,MAJ:MIN,ID,FSROOT']);
    assert.equal(native.ok,true);assert.equal(JSON.parse(native.stdout).filesystems[0].target,'/');
    if(!require('node:fs').existsSync('/sys/dev/block')) {
      t.diagnostic('Native findmnt passed; lsblk cannot enumerate devices without sysfs in this sandbox.');
      return;
    }
    const block=await trim.runNative(tools.lsblk,['--json','--bytes','--paths','--nodeps','--output','PATH,TYPE,PKNAME,TRAN,ROTA,RM,RO,SERIAL,UUID,MAJ:MIN,DISC-MAX']);
    assert.equal(block.ok,true);assert.ok(Array.isArray(JSON.parse(block.stdout).blockdevices));
  } else if(process.platform==='win32'){
    const letter=process.env.SystemDrive[0].toUpperCase();
    const r=await trim.windowsQuery(letter,'inspect',null);
    assert.ok(r.identity);assert.ok(['supported','unsupported','unknown'].includes(r.support));
    assert.ok(['enabled','disabled','unknown'].includes(r.system));assert.equal(typeof r.eligible,'boolean');
  }
});
