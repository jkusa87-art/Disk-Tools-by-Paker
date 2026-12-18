'use strict';
// Zbiorcza ocena „czy to oryginał”: łączy wyniki testu pojemności, stabilności i identyfikacji USB.

const GB = 1e9;

/**
 * @param {{capacity?:object, stability?:object, usb?:object, declaredBytes?:number|null, volumeBytes?:number|null}} i
 * @returns {{verdict:'genuine'|'suspicious'|'fake'|'defective'|'unknown', title:string, reasons:string[], confidence:'wysoka'|'średnia'|'niska'}}
 */
function assess(i = {}) {
  const reasons = [];
  const { capacity: c, stability: s, usb, declaredBytes, volumeBytes } = i;
  let verdict = 'unknown', conf = 'niska';

  if (c && c.verdict === 'fake') {
    if (c.scope === 'free-space') {
      verdict = c.wrap ? 'fake' : 'suspicious'; conf = c.wrap ? 'średnia' : 'niska';
      reasons.push(c.wrap ? 'W obszarze wolnego miejsca wykryto zawijanie zapisanych znaczników – typowy objaw fałszywej pojemności.' : 'W końcowej części badanego obszaru wystąpiły błędy danych. Przyczyną może być uszkodzenie albo fałszywa pojemność.');
      reasons.push('Test plikowy nie wyznacza dokładnego fizycznego rozmiaru pamięci.');
    } else {
      verdict = 'fake'; conf = 'wysoka';
      reasons.push(`Test pojemności wykazał, że nośnik ma mniej pamięci niż deklaruje${c.realBytes ? ` (rzeczywiście ok. ${(c.realBytes / GB).toFixed(1).replace('.', ',')} GB)` : ''}.`);
    }
  } else if (c && c.verdict === 'defective') {
    verdict = 'defective'; conf = 'wysoka';
    reasons.push('Test wykrył rozproszone błędy danych: nośnik ma uszkodzone komórki lub zawodny kontroler.');
  } else if (c && c.verdict === 'ok') {
    verdict = 'genuine'; conf = c.scope === 'free-space' ? (c.mode === 'full' ? 'średnia' : 'niska') : (c.mode === 'full' ? 'wysoka' : 'średnia');
    reasons.push(`Cała zapisana i odczytana próbka zgadza się (${c.mode === 'full' ? 'pełny test' : 'test szybki, próbkowanie'}).`);
    if (c.scope === 'free-space') reasons.push('Sprawdzono tylko wolne miejsce wybranego woluminu, nie całą pamięć fizyczną ani zajęte sektory.');
  } else if (c && c.verdict === 'incomplete') {
    verdict = 'unknown'; reasons.push('Test pojemności nie został ukończony (brak miejsca lub błąd zapisu/odczytu) – wynik niepełny.');
  }

  if (s) {
    if (s.verdict === 'unstable') {
      verdict = verdict === 'fake' ? 'fake' : 'defective'; conf = 'wysoka';
      reasons.push(`Test stabilności: ${s.mismatches} błędów danych i ${s.errors} błędów operacji – nośnik jest zawodny.`);
    } else if (s.verdict === 'jittery') {
      reasons.push(`Test stabilności: dane poprawne, ale ${s.spikes} gwałtownych spadków prędkości – kontroler lub pamięć słabej jakości.`);
      if (verdict === 'genuine') verdict = 'suspicious';
    } else if (s.verdict === 'stable') reasons.push('Test stabilności: dane poprawne w kilku przejściach różnymi wzorami, prędkość stabilna.');
  }

  if (declaredBytes && c && c.realBytes != null && c.verdict !== 'incomplete' && c.scope !== 'free-space') {
    // „1 TB” z opakowania to 1000 GB (≈ 931 GiB); dopuszczamy 7% różnicy na system plików i rezerwy
    if (c.realBytes < declaredBytes * 0.93) {
      verdict = 'fake'; conf = 'wysoka';
      reasons.push(`Na opakowaniu: ${(declaredBytes / GB).toFixed(0)} GB, a faktycznie dostępne ok. ${(c.realBytes / GB).toFixed(1).replace('.', ',')} GB.`);
    }
  }
  if (declaredBytes && volumeBytes && volumeBytes < declaredBytes * 0.93 && c && c.verdict === 'ok') {
    reasons.push(`System widzi ${(volumeBytes / GB).toFixed(1).replace('.', ',')} GB przy deklaracji ${(declaredBytes / GB).toFixed(0)} GB: różnica większa niż zwykły narzut systemu plików.`);
    if (verdict === 'genuine') verdict = 'suspicious';
  }

  if (usb && usb.mismatch) {
    reasons.push(usb.mismatch.text);
    if (verdict === 'genuine' && usb.mismatch.level === 'high') { verdict = 'suspicious'; conf = 'średnia'; }
    else if (verdict === 'unknown') verdict = 'suspicious';
  }
  if (usb && usb.generic && verdict === 'genuine') reasons.push('Brak oznaczenia marki – pojemność jest prawdziwa, ale nie ma gwarancji jakości.');

  const titles = {
    genuine: c && c.scope === 'free-space' ? 'Nie wykryto błędów w sprawdzonym obszarze' : 'Wygląda na prawdziwy – pojemność się zgadza',
    suspicious: 'Podejrzany – wykryto niepokojące sygnały',
    fake: 'PODRÓBKA – pojemność jest zawyżona',
    defective: 'Uszkodzony lub zawodny nośnik',
    unknown: 'Za mało danych do oceny'
  };
  return { verdict, title: titles[verdict], reasons, confidence: conf };
}

module.exports = { assess };
