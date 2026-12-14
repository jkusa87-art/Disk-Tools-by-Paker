'use strict';
// Skan powierzchni na prawdziwym dysku, uruchamiany środowiskiem zbudowanej aplikacji (wymaga administratora).
const path = require('path');
const assert = require('assert');
const surface = require(path.resolve(__dirname, '../desktop/lib/surface.js'));

(async () => {
  const dev = await surface.openDevice('\\\\.\\PHYSICALDRIVE0');
  try {
    const r = await surface.scanSurface(dev.read, 8 * 1024 * 1024 * 1024, { block: 1024 * 1024, stride: 256 });
    console.log(JSON.stringify({ blocks: r.blocksRead, errors: r.errorCount, first: r.errors[0] || null, avgMBps: Math.round(r.avgMBps), node: process.versions.node }));
    assert.ok(r.blocksRead > 0 && r.errorCount === 0);
  } finally { await dev.close(); }
})().catch((e) => { console.error(e); process.exit(1); });
