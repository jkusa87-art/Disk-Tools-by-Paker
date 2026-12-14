'use strict';
// Identyfikacja producentów: USB VID, PCI VID kontrolerów NVMe, marki w nazwie modelu, producent pamięci NAND.
// To WSKAZÓWKI, nie dowód: producent kontrolera często różni się od marki na obudowie, i to jest normalne.
// Dokładny układ pamięci (NAND) da się odczytać tylko poleceniami producenta kontrolera – program mówi wtedy wprost „nieustalono”.

// kind: brand = firma sprzedająca nośniki pod własną marką, ctrl = producent układów kontrolera (na ogół bez własnej marki)
const USB_VENDORS = {
  '0781': { name: 'SanDisk', kind: 'brand' },
  '0951': { name: 'Kingston Technology', kind: 'brand' },
  '13fe': { name: 'Kingston / Phison (pendrive)', kind: 'brand' },
  '0d7d': { name: 'Phison Electronics', kind: 'ctrl' },
  '090c': { name: 'Silicon Motion', kind: 'ctrl', note: 'Kontrolery Silicon Motion stosuje m.in. Samsung w pendrive\'ach' },
  '058f': { name: 'Alcor Micro', kind: 'ctrl' },
  '1307': { name: 'USBest Technology (Skymedi)', kind: 'ctrl' },
  '0bda': { name: 'Realtek', kind: 'ctrl' },
  '048d': { name: 'Integrated Technology Express (ITE)', kind: 'ctrl' },
  '1f75': { name: 'Innostor Technology', kind: 'ctrl' },
  '1e3d': { name: 'Chipsbank Microelectronics', kind: 'ctrl' },
  '0204': { name: 'Chipsbank Microelectronics', kind: 'ctrl' },
  '0c76': { name: 'JMTek', kind: 'ctrl' },
  '152d': { name: 'JMicron', kind: 'ctrl' },
  '174c': { name: 'ASMedia', kind: 'ctrl' },
  '04b4': { name: 'Cypress', kind: 'ctrl' },
  '04e8': { name: 'Samsung Electronics', kind: 'brand' },
  '0930': { name: 'Toshiba (Kioxia)', kind: 'brand' },
  '0480': { name: 'Toshiba America', kind: 'brand' },
  '154b': { name: 'PNY Technologies', kind: 'brand' },
  '125f': { name: 'A-DATA Technology', kind: 'brand' },
  '1005': { name: 'Apacer Technology', kind: 'brand' },
  '8564': { name: 'Transcend Information', kind: 'brand' },
  '18a5': { name: 'Verbatim', kind: 'brand' },
  '1b1c': { name: 'Corsair', kind: 'brand' },
  '05dc': { name: 'Lexar Media', kind: 'brand' },
  '0718': { name: 'Imation', kind: 'brand' },
  '1058': { name: 'Western Digital', kind: 'brand' },
  '0bc2': { name: 'Seagate', kind: 'brand' },
  '3538': { name: 'Power Quotient International (PQI)', kind: 'brand' },
  '0dd8': { name: 'Netac Technology', kind: 'brand' },
  '059f': { name: 'LaCie', kind: 'brand' }
};

// Marki, które program rozpoznaje w nazwie modelu, i identyfikatory USB, jakich należy się po nich spodziewać.
// level: jak mocny jest sygnał podejrzenia, gdy VID nie pasuje.
const BRANDS = [
  { re: /sandisk/i, name: 'SanDisk', vids: ['0781'], level: 'high', nand: 'Kioxia / Western Digital (BiCS)' },
  { re: /kingston/i, name: 'Kingston', vids: ['0951', '13fe', '0d7d'], level: 'medium', nand: null },
  { re: /samsung/i, name: 'Samsung', vids: ['04e8', '090c'], level: 'medium', nand: 'Samsung' },
  { re: /toshiba|kioxia/i, name: 'Toshiba / Kioxia', vids: ['0930', '0480', '13fe'], level: 'medium', nand: 'Kioxia (Toshiba)' },
  { re: /transcend|jetflash/i, name: 'Transcend', vids: ['8564'], level: 'medium', nand: null },
  { re: /verbatim/i, name: 'Verbatim', vids: ['18a5', '058f', '090c', '13fe', '1307'], level: 'low', nand: null },
  { re: /\bpny\b/i, name: 'PNY', vids: ['154b'], level: 'medium', nand: null },
  { re: /a-?data/i, name: 'ADATA', vids: ['125f'], level: 'medium', nand: null },
  { re: /apacer/i, name: 'Apacer', vids: ['1005'], level: 'medium', nand: null },
  { re: /lexar/i, name: 'Lexar', vids: ['05dc'], level: 'low', nand: null },
  { re: /corsair/i, name: 'Corsair', vids: ['1b1c'], level: 'low', nand: null },
  { re: /crucial|micron/i, name: 'Crucial / Micron', vids: [], level: null, nand: 'Micron' },
  { re: /solidigm|sk\s?hynix|\bhynix\b/i, name: 'SK hynix / Solidigm', vids: [], level: null, nand: 'SK hynix' },
  { re: /\bwd\b|western digital|wdc/i, name: 'Western Digital', vids: ['1058', '0781'], level: null, nand: 'Kioxia / Western Digital (BiCS)' },
  { re: /seagate/i, name: 'Seagate', vids: ['0bc2'], level: null, nand: null },
  { re: /goodram/i, name: 'Goodram', vids: [], level: null, nand: null },
  { re: /silicon\s?power/i, name: 'Silicon Power', vids: [], level: null, nand: null },
  { re: /patriot/i, name: 'Patriot', vids: [], level: null, nand: null },
  { re: /team\s?group|\bteam\b/i, name: 'TeamGroup', vids: [], level: null, nand: null },
  { re: /netac/i, name: 'Netac', vids: ['0dd8'], level: 'low', nand: null },
  { re: /intel/i, name: 'Intel', vids: [], level: null, nand: 'Intel / Micron' }
];

// Producent PCI kontrolera NVMe
const PCI_VENDORS = {
  '144d': { name: 'Samsung', nand: 'Samsung' },
  '15b7': { name: 'SanDisk / Western Digital', nand: 'Kioxia / Western Digital (BiCS)' },
  '1987': { name: 'Phison', nand: null },
  '126f': { name: 'Silicon Motion', nand: null },
  '1b4b': { name: 'Marvell', nand: null },
  '1e4b': { name: 'MAXIO', nand: null },
  '1cc1': { name: 'ADATA', nand: null },
  '1344': { name: 'Micron', nand: 'Micron' },
  'c0a9': { name: 'Micron / Crucial', nand: 'Micron' },
  '1e0f': { name: 'KIOXIA', nand: 'Kioxia' },
  '1179': { name: 'Toshiba', nand: 'Toshiba (Kioxia)' },
  '1c5c': { name: 'SK hynix', nand: 'SK hynix' },
  '8086': { name: 'Intel', nand: 'Intel / Micron' },
  '1cc4': { name: 'Union Memory', nand: null },
  '10ec': { name: 'Realtek', nand: null },
  '1bb1': { name: 'Seagate', nand: null },
  '2646': { name: 'Kingston', nand: null },
  '1e49': { name: 'YMTC (Yangtze Memory)', nand: 'YMTC' },
  '1d1d': { name: 'CNEX Labs', nand: null },
  '1b36': { name: 'Wirtualny dysk (QEMU)', nand: null },
  '15ad': { name: 'Wirtualny dysk (VMware)', nand: null }
};

const hex4 = (v) => (v == null ? null : (typeof v === 'number' ? v.toString(16) : String(v).replace(/^0x/i, '')).toLowerCase().padStart(4, '0'));

function claimedBrand(text) {
  for (const b of BRANDS) if (b.re.test(text || '')) return b;
  return null;
}

/** Identyfikacja pendrive'a/dysku USB po VID/PID i nazwie. */
function identifyUsb({ vid, pid, model, vendor } = {}) {
  const v = hex4(vid);
  const info = v ? USB_VENDORS[v] : null;
  const text = `${vendor || ''} ${model || ''}`;
  const brand = claimedBrand(text);
  const out = {
    vid: v, pid: hex4(pid), vendorName: info ? info.name : null, role: info ? info.kind : 'unknown',
    claimedBrand: brand ? brand.name : null, nandHint: brand && brand.nand ? brand.nand : null,
    generic: /\b(generic|usb ?disk|flash ?disk|mass storage|usb ?flash|storage device)\b/i.test(text) && !brand,
    mismatch: null, notes: []
  };
  if (info && info.note) out.notes.push(info.note);
  if (brand && brand.vids.length && v && !brand.vids.includes(v) && brand.level) {
    const owner = info ? info.name : `nieznany producent (VID ${v.toUpperCase()})`;
    out.mismatch = {
      level: brand.level,
      text: brand.level === 'high'
        ? `Nazwa wskazuje markę ${brand.name}, ale identyfikator USB należy do: ${owner}. Oryginalne nośniki ${brand.name} zgłaszają własny identyfikator (${brand.vids.map((x) => x.toUpperCase()).join(', ')}) – to silny sygnał podróbki.`
        : `Nazwa wskazuje markę ${brand.name}, ale identyfikator USB należy do: ${owner}. Zdarza się to w podróbkach, ale i w legalnych modelach z cudzym kontrolerem – traktuj jako wskazówkę.`
    };
  }
  if (out.generic) out.notes.push('Nośnik nie ma oznaczenia marki (nazwa ogólna). Tak wyglądają „no-name”, a także wiele podróbek.');
  if (!info && v) out.notes.push(`Nieznany producent o identyfikatorze USB ${v.toUpperCase()}.`);
  return out;
}

/** Producent kontrolera NVMe po PCI Vendor ID. */
function identifyPci(ven) {
  const v = hex4(ven);
  const i = v ? PCI_VENDORS[v] : null;
  return { vid: v, name: i ? i.name : null, nandHint: i ? i.nand : null };
}

/** Producent pamięci NAND – tylko tam, gdzie wynika z marki; w pozostałych wypadkach null (nie zgadujemy). */
function nandMaker({ model, vendor, pciVendor } = {}) {
  const p = pciVendor ? identifyPci(pciVendor) : null;
  if (p && p.nandHint) return { maker: p.nandHint, certainty: 'wynika z producenta kontrolera/marki' };
  const b = claimedBrand(`${vendor || ''} ${model || ''}`);
  if (b && b.nand) return { maker: b.nand, certainty: 'wynika z marki' };
  return { maker: null, certainty: 'nieustalono' };
}

module.exports = { USB_VENDORS, PCI_VENDORS, BRANDS, identifyUsb, identifyPci, nandMaker, claimedBrand, hex4 };
