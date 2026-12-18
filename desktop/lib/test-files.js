'use strict';
// Pliki testowe są tworzone wyłącznie w unikalnym katalogu danego przebiegu.
// Nigdy nie usuwamy rekurencyjnie katalogu ani pliku o niepotwierdzonej tożsamości.
const fs = require('fs').promises;
const path = require('path');
const changed = () => Object.assign(new Error('Nośnik, folder lub plik testowy zmienił się. Przerwano operację.'), { code: 'DEVICE_CHANGED' });
const same = (a, b) => a.dev === b.dev && a.ino === b.ino;

async function captureDirectory(dir) {
  if (typeof dir !== 'string' || !dir || !path.isAbsolute(dir)) throw new Error('Wybierz prawidłowy folder.');
  const real = await fs.realpath(dir);
  const st = await fs.lstat(real, { bigint: true });
  if (!st.isDirectory() || st.isSymbolicLink() || (st.dev === 0n && st.ino === 0n)) throw changed();
  return { path: real, dev: st.dev, ino: st.ino };
}

async function assertDirectory(identity) {
  try {
    const st = await captureDirectory(identity.path);
    if (st.path !== identity.path || !same(st, identity)) throw changed();
  } catch { throw changed(); }
}

class TestFiles {
  constructor(dir, prefix, identity) {
    if (!/^[a-zA-Z0-9_-]+$/.test(prefix)) throw new Error('Nieprawidłowa nazwa katalogu testowego.');
    this.dir = dir;
    this.prefix = prefix;
    this.identity = identity;
    this.files = new Map();
    this.workspace = null;
  }
  async init() {
    this.identity ||= await captureDirectory(this.dir);
    await assertDirectory(this.identity);
    if (!this.workspace) {
      const dir = await fs.mkdtemp(path.join(this.identity.path, this.prefix));
      this.workspace = await captureDirectory(dir);
      await assertDirectory(this.identity);
    }
    await assertDirectory(this.workspace);
  }
  async assert() {
    await assertDirectory(this.identity);
    await assertDirectory(this.workspace);
  }
  name(name) {
    if (!/^[a-zA-Z0-9_.-]+$/.test(name) || name === '.' || name === '..') throw new Error('Nieprawidłowa nazwa pliku testowego.');
    return path.join(this.workspace.path, name);
  }
  async check(name) {
    await this.assert();
    const st = await fs.lstat(this.name(name), { bigint: true }).catch(() => { throw changed(); });
    const old = this.files.get(name);
    if (!old || !st.isFile() || st.isSymbolicLink() || st.nlink !== 1n || !same(st, old)) throw changed();
    return st;
  }
  async open(name, flags = 'r+') {
    if (!['r', 'r+'].includes(flags)) throw new Error('Nieprawidłowy tryb pliku testowego.');
    await this.init();
    const existing = this.files.has(name);
    if (existing) await this.check(name);
    const fh = await fs.open(this.name(name), existing ? flags : 'wx+');
    try {
      const st = await fh.stat({ bigint: true });
      if (!st.isFile() || st.nlink !== 1n || st.ino === 0n || (existing && !same(st, this.files.get(name)))) throw changed();
      if (!existing) this.files.set(name, { dev: st.dev, ino: st.ino });
      await this.check(name);
      return fh;
    } catch (e) { await fh.close().catch(() => {}); throw e; }
  }
  async remove(name) {
    await this.check(name);
    await fs.unlink(this.name(name));
    this.files.delete(name);
  }
  async cleanup() {
    if (!this.workspace) return;
    // Jeśli nośnik/katalog został zastąpiony, nie dotykamy nowego obiektu.
    try { await this.assert(); } catch { return; }
    for (const name of this.files.keys()) {
      try { await this.remove(name); } catch { /* pozostaw obiekt niepewny */ }
    }
    try { await this.assert(); await fs.rmdir(this.workspace.path); } catch { /* nigdy rm -r */ }
  }
}
module.exports = { TestFiles, captureDirectory, assertDirectory, changed };
