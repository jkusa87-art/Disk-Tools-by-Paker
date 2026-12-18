'use strict';
// Pomiar przez DiskSpd (Microsoft, licencja MIT) – ten sam silnik, którego używa CrystalDiskMark.
// -Sh wyłącza pamięć podręczną systemu i dysku, więc odczyt nie jest zawyżany przez RAM.

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const sumTag = (xml, tag) => [...xml.matchAll(new RegExp(`<${tag}>([\\d.]+)</${tag}>`, 'g'))].reduce((a, m) => a + Number(m[1]), 0);

function parseXml(xml) {
  const sec = sumTag(xml, 'TestTimeSeconds');
  if (!sec) throw new Error('DiskSpd: brak wyników w odpowiedzi.');
  const lat = (tag) => { const v = sumTag(xml, tag); return v ? v * 1000 : null; };
  return {
    readMBps: sumTag(xml, 'ReadBytes') / sec / 1e6, writeMBps: sumTag(xml, 'WriteBytes') / sec / 1e6,
    readIops: sumTag(xml, 'ReadCount') / sec, writeIops: sumTag(xml, 'WriteCount') / sec,
    readLatencyUs: lat('AverageReadMilliseconds'), writeLatencyUs: lat('AverageWriteMilliseconds')
  };
}

function args(file, t, write, seconds) {
  const a = [`-b${t.block}`, `-o${t.depth}`, '-t1', `-d${seconds}`, '-W1', '-Sh', '-L', '-Rxml', write ? '-w100' : '-w0'];
  if (t.random) a.push('-r');
  if (write) a.push('-Z1M');          // losowe dane, których dysk nie skompresuje
  a.push(file);
  return a;
}

function run(exe, argv, ctl) {
  return new Promise((resolve, reject) => {
    let timer = null;
    const child = execFile(exe, argv, { windowsHide: true, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      clearInterval(timer);
      if (ctl.cancelled) return reject(new Error('cancelled'));
      if (err) return reject(new Error('DiskSpd: ' + (String(stderr || stdout).trim().split('\n')[0] || err.message)));
      resolve(parseXml(String(stdout)));
    });
    timer = setInterval(() => { if (ctl.cancelled) child.kill(); }, 200);
  });
}

// Te same cztery testy, co domyślny zestaw CrystalDiskMark.
const TESTS = [
  { key: 'seq1m', label: 'SEQ1M Q8T1', block: '1M', depth: 8 },
  { key: 'seq1mQ1', label: 'SEQ1M Q1T1', block: '1M', depth: 1 },
  { key: 'rnd4kQ32', label: 'RND4K Q32T1', block: '4K', depth: 32, random: true },
  { key: 'rnd4kQ1', label: 'RND4K Q1T1', block: '4K', depth: 1, random: true }
];

async function runTests(exe, file, seconds, ctl, onProgress, check = async () => {}) {
  const out = {};
  for (let i = 0; i < TESTS.length; i++) {
    const t = TESTS[i];
    onProgress({ test: t.label, phase: 'odczyt', step: i, steps: TESTS.length + 1, frac: 0 });
    await check();
    const r = await run(exe, args(file, t, false, seconds), ctl);
    onProgress({ test: t.label, phase: 'zapis', step: i, steps: TESTS.length + 1, frac: 0.5 });
    await check();
    const w = await run(exe, args(file, t, true, seconds), ctl);
    await check();
    out[t.key] = {
      readMBps: r.readMBps, readIops: r.readIops, readLatencyUs: r.readLatencyUs,
      writeMBps: w.writeMBps, writeIops: w.writeIops, writeLatencyUs: w.writeLatencyUs
    };
  }
  return out;
}

module.exports = { runTests, parseXml, args, TESTS };
