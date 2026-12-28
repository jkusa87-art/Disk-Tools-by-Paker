/* Menu pod prawym przyciskiem myszy w polach tekstowych: Wytnij, Kopiuj, Wklej, Zaznacz wszystko.
   Electron sam go nie pokazuje. Wspólny plik rodziny Paker, włączany raz na początku main.js. Język bierze ze strony programu (<html lang>), a na obcych stronach z systemu. */
const { app, Menu, BrowserWindow } = require('electron');
const TXT = {
  pl: ['Wytnij', 'Kopiuj', 'Wklej', 'Zaznacz wszystko'], en: ['Cut', 'Copy', 'Paste', 'Select all'], de: ['Ausschneiden', 'Kopieren', 'Einfügen', 'Alles auswählen'],
  fr: ['Couper', 'Copier', 'Coller', 'Tout sélectionner'], es: ['Cortar', 'Copiar', 'Pegar', 'Seleccionar todo'], it: ['Taglia', 'Copia', 'Incolla', 'Seleziona tutto'],
  pt: ['Recortar', 'Copiar', 'Colar', 'Selecionar tudo'], nl: ['Knippen', 'Kopiëren', 'Plakken', 'Alles selecteren'], cs: ['Vyjmout', 'Kopírovat', 'Vložit', 'Vybrat vše'],
  sk: ['Vystrihnúť', 'Kopírovať', 'Vložiť', 'Vybrať všetko'], uk: ['Вирізати', 'Копіювати', 'Вставити', 'Вибрати все'], ru: ['Вырезать', 'Копировать', 'Вставить', 'Выделить всё'],
  tr: ['Kes', 'Kopyala', 'Yapıştır', 'Tümünü seç'], zh: ['剪切', '复制', '粘贴', '全选'],
};
async function words(wc) {
  let l = '';
  if (!/^https?:/i.test(wc.getURL())) { try { l = await Promise.race([wc.executeJavaScript('document.documentElement.lang'), new Promise((ok) => setTimeout(ok, 300, ''))]); } catch { /* język systemu */ } }
  const code = (s) => String(s || '').toLowerCase().split(/[-_]/)[0];
  return TXT[code(l)] || TXT[code(app.getLocale())] || TXT.en;
}
app.on('web-contents-created', (_e, wc) => wc.on('context-menu', async (_ev, p) => {
  if (!p.isEditable && !String(p.selectionText || '').trim()) return;
  const t = await words(wc); if (wc.isDestroyed()) return;
  const f = p.editFlags || {}, copy = { label: t[1], enabled: !!f.canCopy, click: () => wc.copy() };
  Menu.buildFromTemplate(p.isEditable ? [{ label: t[0], enabled: !!f.canCut, click: () => wc.cut() }, copy, { label: t[2], enabled: !!f.canPaste, click: () => wc.paste() },
    { type: 'separator' }, { label: t[3], enabled: !!f.canSelectAll, click: () => wc.selectAll() }] : [copy]).popup({ window: BrowserWindow.fromWebContents(wc) || undefined });
}));
