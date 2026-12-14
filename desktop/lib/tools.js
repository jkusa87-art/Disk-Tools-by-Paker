'use strict';
// Narzędzia dołączone do programu (smartctl, DiskSpd). W wersji zainstalowanej leżą w resources/tools,
// przy uruchamianiu z kodu w desktop/vendor/<system> (pobiera je tools/fetch-tools).

const fs = require('fs');
const path = require('path');

function toolPath(name) {
  const file = process.platform === 'win32' ? `${name}.exe` : name;
  const dirs = [
    process.resourcesPath && path.join(process.resourcesPath, 'tools'),
    path.join(__dirname, '..', 'vendor', process.platform === 'win32' ? 'win' : 'linux')
  ].filter(Boolean);
  return dirs.map((d) => path.join(d, file)).find((p) => fs.existsSync(p)) || null;
}

module.exports = { toolPath };
