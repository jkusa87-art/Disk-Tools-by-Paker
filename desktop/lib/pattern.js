'use strict';
// Deterministyczne dane testowe. Każdy sektor (4 KiB) ma nagłówek z numerem sektora i ziarnem,
// a reszta to strumień pseudolosowy zależny od (ziarno, numer sektora).
// Dzięki temu po odczycie wiemy nie tylko, że dane są złe, ale też CZYJE dane dostaliśmy –
// to pozwala wykryć „zawijanie” pojemności w podróbkach (adres X zwraca dane adresu X − rozmiar rzeczywisty).

const SECTOR = 4096;
const HEADER = 32;
const MAGIC = Buffer.from('PKDTEST1', 'latin1');

function mix32(a, b, c) {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b >>> 0), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h ^ (c >>> 0), 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function split64(n) { return [n % 4294967296 >>> 0, Math.floor(n / 4294967296) >>> 0]; }

// Wypełnia jeden sektor w buf od pozycji off.
function fillSector(buf, off, seed, sectorIdx) {
  const [lo, hi] = split64(sectorIdx);
  MAGIC.copy(buf, off);
  buf.writeUInt32LE(seed >>> 0, off + 8);
  buf.writeUInt32LE(0, off + 12);
  buf.writeUInt32LE(lo, off + 16);
  buf.writeUInt32LE(hi, off + 20);
  buf.writeUInt32LE((seed ^ lo ^ hi ^ 0x50414b45) >>> 0, off + 24);
  buf.writeUInt32LE(0, off + 28);
  let x = mix32(seed, lo, hi) || 0x1badf00d;
  const u = new Uint32Array(buf.buffer, buf.byteOffset + off + HEADER, (SECTOR - HEADER) >> 2);
  // Uint32Array wymaga wyrównania do 4 – bufory przydzielane przez nas są wyrównane
  for (let i = 0; i < u.length; i++) {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    u[i] = x;
  }
}

function fillBlock(buf, seed, firstSector, sectors) {
  for (let i = 0; i < sectors; i++) fillSector(buf, i * SECTOR, seed, firstSector + i);
}

// Wynik sprawdzenia sektora: { status: 'ok'|'other'|'corrupt'|'zero'|'ff'|'garbage', idx? }
const scratch = Buffer.allocUnsafeSlow(SECTOR);
function checkSector(buf, off, seed, expectedIdx) {
  fillSector(scratch, 0, seed, expectedIdx);
  if (buf.compare(scratch, 0, SECTOR, off, off + SECTOR) === 0) return { status: 'ok' };
  if (buf.compare(MAGIC, 0, 8, off, off + 8) === 0 && buf.readUInt32LE(off + 8) === (seed >>> 0)) {
    const lo = buf.readUInt32LE(off + 16), hi = buf.readUInt32LE(off + 20);
    const idx = hi * 4294967296 + lo;
    if (idx === expectedIdx) return { status: 'corrupt' };
    return { status: 'other', idx };
  }
  let allZero = true, allFF = true;
  for (let i = 0; i < SECTOR; i += 4) {
    const w = buf.readUInt32LE(off + i);
    if (w !== 0) allZero = false;
    if (w !== 0xffffffff) allFF = false;
    if (!allZero && !allFF) break;
  }
  if (allZero) return { status: 'zero' };
  if (allFF) return { status: 'ff' };
  return { status: 'garbage' };
}

// Bufor wyrównany do 4 bajtów (Buffer.allocUnsafeSlow gwarantuje własny ArrayBuffer od offsetu 0).
function alignedBuffer(n) { return Buffer.allocUnsafeSlow(n); }

module.exports = { SECTOR, fillSector, fillBlock, checkSector, alignedBuffer };
