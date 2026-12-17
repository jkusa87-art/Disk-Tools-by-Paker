/* Paker: przełącznik motywu (jak w systemie / jasny / ciemny). Domyślnie „jak w systemie”.
   Jedna ikona w prawym górnym rogu; kliknięcie przełącza po kolei: system -> jasny -> ciemny.
   Ustawia document.documentElement.dataset.theme = "light" | "dark" (wynik) oraz dataset.themePref = "system" | "light" | "dark".
   Przycisk trafia do elementu z atrybutem data-theme-slot, a gdy go nie ma, do <header> (na końcu), a w ostateczności jest pływający. */
(function () {
  'use strict';
  var KEY = 'paker-theme', root = document.documentElement;
  var L = {
    en: ['Theme: follow system', 'Theme: light', 'Theme: dark'],
    pl: ['Motyw: jak w systemie', 'Motyw: jasny', 'Motyw: ciemny'],
    de: ['Design: wie System', 'Design: hell', 'Design: dunkel'],
    fr: ['Thème : comme le système', 'Thème : clair', 'Thème : sombre'],
    es: ['Tema: como el sistema', 'Tema: claro', 'Tema: oscuro'],
    it: ['Tema: come il sistema', 'Tema: chiaro', 'Tema: scuro'],
    pt: ['Tema: como o sistema', 'Tema: claro', 'Tema: escuro'],
    nl: ['Thema: zoals systeem', 'Thema: licht', 'Thema: donker'],
    cs: ['Motiv: podle systému', 'Motiv: světlý', 'Motiv: tmavý'],
    sk: ['Motív: podľa systému', 'Motív: svetlý', 'Motív: tmavý'],
    uk: ['Тема: як у системі', 'Тема: світла', 'Тема: темна'],
    ru: ['Тема: как в системе', 'Тема: светлая', 'Тема: тёмная'],
    tr: ['Tema: sistem gibi', 'Tema: açık', 'Tema: koyu'],
    zh: ['主题：跟随系统', '主题：浅色', '主题：深色']
  };
  var ORDER = ['system', 'light', 'dark'];
  var ICON = {
    system: '<path d="M12 3a9 9 0 1 0 0 18V3z"/><circle cx="12" cy="12" r="9" fill="none"/>',
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" fill="none"/>',
    dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'
  };
  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null, btn;
  function lang() { var c = (root.lang || navigator.language || 'en').slice(0, 2).toLowerCase(); return L[c] ? c : 'en'; }
  function get() { var v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* brak dostępu do pamięci */ } return ORDER.indexOf(v) >= 0 ? v : 'system'; }
  function apply(pref) {
    var res = pref === 'system' ? (mq && mq.matches ? 'dark' : 'light') : pref;
    root.dataset.themePref = pref; root.dataset.theme = res;
    root.style.colorScheme = res;
    if (btn) {
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[pref] + '</svg>';
      btn.title = btn.ariaLabel = L[lang()][ORDER.indexOf(pref)];
    }
  }
  function set(pref) { try { localStorage.setItem(KEY, pref); } catch (e) { /* ignoruj */ } apply(pref); }
  function mount() {
    if (document.getElementById('paker-theme')) { btn = document.getElementById('paker-theme'); }
    else {
      btn = document.createElement('button'); btn.id = 'paker-theme'; btn.type = 'button';
      var slot = document.querySelector('[data-theme-slot]') || document.querySelector('header');
      if (slot) slot.appendChild(btn); else btn.className = 'floating', document.body.appendChild(btn);
    }
    btn.addEventListener('click', function () { set(ORDER[(ORDER.indexOf(get()) + 1) % 3]); });
    apply(get());
  }
  /* Gdy strona ma CSP bez 'unsafe-inline', dołącz paker-theme.css; inaczej style wstrzykujemy sami. */
  var css = '#paker-theme{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin-left:8px;flex:none;border:0;border-radius:8px;background:transparent;color:inherit;opacity:.8;cursor:pointer}' +
    '#paker-theme:hover{opacity:1;background:rgba(127,127,127,.18)}#paker-theme:focus-visible{outline:2px solid #3b9eff;outline-offset:1px}' +
    '#paker-theme.floating{position:fixed;top:8px;right:8px;z-index:30}@media print{#paker-theme{display:none}}';
  if (!document.querySelector('link[href$="paker-theme.css"]')) { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }
  apply(get()); /* od razu, żeby nie mignęło złym motywem */
  if (mq) (mq.addEventListener ? mq.addEventListener('change', function () { if (get() === 'system') apply('system'); }) : mq.addListener(function () { if (get() === 'system') apply('system'); }));
  new MutationObserver(function () { apply(get()); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.PakerTheme = { get: get, set: set };
})();
