'use strict';
// Abstrakcja „urządzenia do testu”: rozmiar + zapis/odczyt pod dowolnym przesunięciem.
// - FsDevice: pliki testowe w wolnym miejscu woluminu (bezpieczne, działa na każdym systemie plików).
// - SimDevice: symulacja prawdziwych i fałszywych nośników (testy automatyczne i tryb demo).

const fs = require('fs');
const path = require('path');
const { SECTOR } = require('./pattern');

class SimDevice {
  /**
   * @param {{declared:number, real?:number, mode?:'ok'|'wrap'|'drop'|'garbage'|'ff', badRanges?:Array<[number,number]>}} o
   * mode opisuje, co się dzieje z adresami powyżej rzeczywistej pojemności:
   *  wrap – dane zawijają się (adres mod real), drop – zapis ginie, odczyt daje zera,
   *  garbage – odczyt daje śmieci, ff – odczyt daje same 0xFF.
   */
  constructor(o) {
    this.size = o.declared;
    this.real = o.real == null ? o.declared : o.real;
    this.mode = o.mode || 'ok';
    this.badRanges = o.badRanges || [];
    this.store = Buffer.alloc(this.real);
    this.reads = 0; this.writes = 0;
  }
  _bad(off, len) { return this.badRanges.some(([a, b]) => off < b && off + len > a); }
  async write(offset, buf) {
    this.writes++;
    if (offset + buf.length > this.size) throw Object.assign(new Error('ENOSPC'), { code: 'ENOSPC' });
    let pos = 0;
    while (pos < buf.length) {
      let at = offset + pos;
      let n = buf.length - pos;
      if (this.mode === 'wrap') { at = at % this.real; n = Math.min(n, this.real - at); }
      else if (at >= this.real) break;
      else n = Math.min(n, this.real - at);
      if (!this._bad(at, n)) buf.copy(this.store, at, pos, pos + n);
      pos += n;
    }
  }
  async read(offset, length) {
    this.reads++;
    const out = Buffer.alloc(length);
    let pos = 0;
    while (pos < length) {
      let at = offset + pos;
      let n = length - pos;
      if (this.mode === 'wrap') { at = at % this.real; n = Math.min(n, this.real - at); this.store.copy(out, pos, at, at + n); }
      else if (at >= this.real) {
        if (this.mode === 'ff') out.fill(0xff, pos, length);
        else if (this.mode === 'garbage') { for (let i = pos; i < length; i++) out[i] = (i * 2654435761 + at) & 0xff; }
        break;
      } else { n = Math.min(n, this.real - at); this.store.copy(out, pos, at, at + n); }
      pos += n;
    }
    if (this._bad(offset, length)) {
      for (const [a, b] of this.badRanges) {
        const s = Math.max(a, offset), e = Math.min(b, offset + length);
        if (s < e) out.fill(0, s - offset, e - offset);
      }
    }
    return out;
  }
  async flush() {}
  async reopen() {}
  async close() {}
  async cleanup() {}
}

class FsDevice {
  /** @param {{dir:string, size:number, segSize?:number, prefix?:string, prealloc?:boolean}} o */
  constructor(o) {
    this.dir = o.dir;
    this.size = o.size;
    this.segSize = o.segSize || 1024 * 1024 * 1024;   // ≤ 4 GiB, żeby FAT32 też dał radę
    this.prefix = o.prefix || 'PAKER_DISKTEST_';
    this.prealloc = !!o.prealloc;
    this.handles = new Map();
    this.created = new Set();
  }
  _name(i) { return path.join(this.dir, `${this.prefix}${String(i).padStart(5, '0')}.tmp`); }
  async _fh(i) {
    let fh = this.handles.get(i);
    if (fh) return fh;
    const name = this._name(i);
    const exists = this.created.has(i);
    fh = await fs.promises.open(name, exists ? 'r+' : 'w+');
    if (!exists) {
      this.created.add(i);
      if (this.prealloc) {
        const len = Math.min(this.segSize, this.size - i * this.segSize);
        await fh.truncate(len);
      }
    }
    this.handles.set(i, fh);
    return fh;
  }
  /**
   * Rezerwuje całe miejsce plikami-segmentami (SetEndOfFile przydziela klastry bez zapisu na NTFS/exFAT),
   * żeby próbki w trybie szybkim trafiły fizycznie w różne miejsca nośnika, a nie tylko na jego początek.
   * Zwraca liczbę zarezerwowanych bajtów; gdy zabraknie miejsca, skraca urządzenie.
   */
  async prepare(onProgress) {
    const n = Math.ceil(this.size / this.segSize);
    let last = 0;
    for (let i = 0; i < n; i++) {
      try { await this._fh(i); }
      catch (e) { this.size = i * this.segSize; break; }
      if (Date.now() - last > 300) { last = Date.now(); onProgress && onProgress({ phase: 'prepare', done: i + 1, total: n }); }
    }
    return this.size;
  }
  async write(offset, buf) {
    const i = Math.floor(offset / this.segSize);
    const fh = await this._fh(i);
    const { bytesWritten } = await fh.write(buf, 0, buf.length, offset - i * this.segSize);
    if (bytesWritten !== buf.length) throw Object.assign(new Error('Zapis niepełny'), { code: 'ENOSPC' });
  }
  async read(offset, length) {
    const i = Math.floor(offset / this.segSize);
    if (!this.created.has(i)) return Buffer.alloc(length);
    const fh = await this._fh(i);
    const out = Buffer.allocUnsafeSlow(length);
    let got = 0;
    while (got < length) {
      const { bytesRead } = await fh.read(out, got, length - got, offset - i * this.segSize + got);
      if (bytesRead === 0) { out.fill(0, got); break; }
      got += bytesRead;
    }
    return out;
  }
  async flush() { for (const fh of this.handles.values()) { try { await fh.sync(); } catch { /* ignoruj */ } } }
  async reopen() { await this.flush(); await this.close(); }
  async close() {
    for (const fh of this.handles.values()) { try { await fh.close(); } catch { /* ignoruj */ } }
    this.handles.clear();
  }
  async cleanup() {
    await this.close();
    for (const i of this.created) { try { await fs.promises.unlink(this._name(i)); } catch { /* ignoruj */ } }
    this.created.clear();
  }
}

// Wolne miejsce woluminu zawierającego folder (bajty). Node ≥ 18.15.
async function freeSpace(dir) {
  const s = await fs.promises.statfs(dir);
  return { free: Number(s.bavail) * Number(s.bsize), total: Number(s.blocks) * Number(s.bsize) };
}

module.exports = { SimDevice, FsDevice, freeSpace, SECTOR };
