'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { TestFiles, captureDirectory } = require('../lib/test-files');
const { FsDevice, SimDevice } = require('../lib/devices');
const cap = require('../lib/capacity');
const bench = require('../lib/bench');
const slc = require('../lib/slc');
const { assess } = require('../lib/verdict');
const smart = require('../lib/smart');
const MiB = 1048576;

(async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'paker-safety-'));
  try {
    const dir = path.join(root, 'vol'); await fs.mkdir(dir);
    // Dawne stałe nazwy: dane użytkownika muszą przeżyć wszystkie testy.
    const originals = ['PAKER_DISKTEST_00000.tmp', 'PAKER_BENCH_SEQ.tmp', 'PAKER_BENCH_RND.tmp', 'PAKER_SLC_FILL.tmp'];
    for (const f of originals) await fs.writeFile(path.join(dir, f), 'keep');
    const old = path.join(dir,'PAKER_BENCH_FILES'); await fs.mkdir(old); await fs.writeFile(path.join(old,'keep.txt'),'keep');
    const dev = new FsDevice({dir,size:2*MiB,segSize:MiB});
    try { assert.equal((await cap.runCapacityTest(dev,{mode:'full'})).verdict,'ok'); } finally { await dev.cleanup(); }
    const ctl = {cancelled:false};
    await bench.seqTest(dir,{size:MiB},ctl);
    await bench.randTest(dir,{fileSize:MiB,seconds:.02,depth:2},ctl);
    await bench.fileSizeMatrix(dir,{sizes:[4096],budget:8192,maxFiles:2},ctl);
    await slc.runFillTest(dir,{bytes:64*MiB},()=>{},ctl);
    for (const f of originals) assert.equal(await fs.readFile(path.join(dir,f),'utf8'),'keep');
    assert.equal(await fs.readFile(path.join(old,'keep.txt'),'utf8'),'keep');
    assert.equal((await fs.readdir(dir)).length,5);
    // Plik wewnątrz katalogu przebiegu, którego program nie stworzył, nie jest usuwany.
    const w = new TestFiles(dir,'PAKER_TEST_'); await w.init();
    await fs.writeFile(w.name('existing'),'keep');
    await assert.rejects(w.open('existing'),{code:'EEXIST'});
    await w.cleanup();
    assert.equal(await fs.readFile(w.name('existing'),'utf8'),'keep');
    // Podmiana katalogu pomiędzy zapisem a odczytem (bez prawdziwego odłączania dysku).
    const id = await captureDirectory(dir);
    const swap = new FsDevice({dir,identity:id,size:2*MiB,segSize:MiB});
    await swap.write(0,Buffer.alloc(MiB));
    await swap.reopen();
    const moved = path.join(root,'removed'); await fs.rename(dir,moved); await fs.mkdir(dir);
    await fs.writeFile(path.join(dir,'keep.txt'),'keep');
    await assert.rejects(swap.write(MiB,Buffer.alloc(MiB)),{code:'DEVICE_CHANGED'});
    await swap.cleanup();
    assert.deepEqual(await fs.readdir(dir),['keep.txt']);
    // Przerwana rezerwacja, błąd I/O i pusta próbka nie są dowodem pojemności.
    for (const size of [0,MiB]) {
      const d = new SimDevice({declared:2*MiB});
      d.prepare = async () => { d.size = size; };
      const r = await cap.runCapacityTest(d,{mode:'quick'});
      assert.equal(r.verdict,'incomplete'); assert.equal(r.realBytes,null);
    }
    const d = new SimDevice({declared:2*MiB});
    d.read = async () => { throw Object.assign(new Error('I/O'),{code:'EIO'}); };
    assert.equal((await cap.runCapacityTest(d,{mode:'full'})).verdict,'incomplete');
    const a=assess({capacity:{scope:'free-space',verdict:'ok',mode:'full',realBytes:8e9},declaredBytes:128e9,volumeBytes:127e9});
    assert.notEqual(a.verdict,'fake'); assert.notEqual(a.confidence,'wysoka');
    for (const j of [{ata_smart_attributes:{table:[]}},{nvme_smart_health_information_log:{}},{nvme_smart_health_information_log:{temperature:30}}]) {
      const s=smart.interpret({smart:smart.parseSmartctl(j).smart,mediaType:'SSD'});
      assert.equal(s.status,'unknown'); assert.equal(s.score,null);
    }
    const surface = require('../lib/surface');
    const short = await surface.scanSurface(async (_,b) => b.length - 1, MiB);
    assert.equal(short.errorCount,1);
    console.log('OK: kolizje, podmiana nośnika, anulowanie oceny, SMART i testy plikowe');
  } finally { await fs.rm(root,{recursive:true,force:true}); }
})().catch(e=>{console.error(e);process.exitCode=1;});
