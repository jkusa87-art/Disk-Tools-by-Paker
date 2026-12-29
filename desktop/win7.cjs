/* Osobne wydanie 32-bitowe dla starszych Windows: Electron 22 to ostatni, który działa na Windows 7 i 8.1.
   Narzędzia 32-bitowe pobiera tools/fetch-tools-win7.ps1. Użycie: electron-builder --win dir --ia32 -c win7.cjs */
const b = require('./package.json').build;
module.exports = Object.assign({}, b, { electronVersion: '22.3.27', directories: { output: 'dist-win7' }, win: Object.assign({}, b.win, { extraResources: b.win.extraResources.map((r) => Object.assign({}, r, { from: r.from.replace('vendor/win', 'vendor/win7') })) }) });
