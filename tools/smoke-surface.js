'use strict';
// Test środowiska zbudowanej aplikacji na obrazie w osobnym katalogu – bez fizycznego dysku.
const path = require('path');
const fs = require('fs');
const os = require('os');
const assert = require('assert');
const surface = require(path.resolve(__dirname, '../desktop/lib/surface.js'));

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paker-surface-'));
  const file = path.join(dir,'image.bin');
  try {
    fs.writeFileSync(file, Buffer.alloc(8 * 1024 * 1024,1), {flag:'wx'});
    const dev = await surface.openDevice(file);
    try {
      const r = await surface.scanSurface(dev.read, 8 * 1024 * 1024, { block: 1024 * 1024 });
      console.log(JSON.stringify({ blocks: r.blocksRead, errors: r.errorCount, avgMBps: Math.round(r.avgMBps), node: process.versions.node }));
      assert.ok(r.blocksRead === 8 && r.errorCount === 0);
    } finally { await dev.close(); }
  } finally { fs.unlinkSync(file); fs.rmdirSync(dir); }
})().catch((e) => { console.error(e); process.exit(1); });
