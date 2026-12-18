'use strict';
// Próba dołączonych narzędzi na prawdziwym Windows (uruchamiana w GitHub Actions).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const diskspd = require('../desktop/lib/diskspd');

(async () => {
  const dir = path.resolve(process.argv[2]);
  const version = execFileSync(path.join(dir, 'smartctl.exe'), ['--version'], { encoding: 'utf8' }).split('\n')[0];
  assert.ok(/smartctl 7\./.test(version), version);
  console.log(version.trim());

  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'paker_smoke_'));
  const file = path.join(workspace, 'test.tmp');
  fs.writeFileSync(file, require('crypto').randomBytes(64 * 1024 * 1024), {flag:'wx'});
  try {
    const r = await diskspd.runTests(path.join(dir, 'diskspd.exe'), file, 1, { cancelled: false }, () => {});
    console.log(r);
    for (const t of diskspd.TESTS) assert.ok(r[t.key].readMBps > 0 && r[t.key].writeMBps > 0 && r[t.key].readIops > 0, t.key);
  } finally { fs.unlinkSync(file); fs.rmdirSync(workspace); }
})().catch((e) => { console.error(e); process.exit(1); });
