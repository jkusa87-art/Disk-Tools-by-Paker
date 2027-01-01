/* Standard paska: w programach (Android, Windows, Linux) w prawym górnym rogu jest tylko ikona ustawień, a tryb i język są w ustawieniach.
   W przeglądarce zostają: tryb, język i „dodaj do ulubionych”.
   Program z własnymi ustawieniami ustawia window.PakerProgramSettings = { mount(pole, zamknij) { …; return sprzątanie } }; obok „Ustawienia” jest wtedy zakładka „Ustawienia programu”.
   (Starszy sposób: window.PakerMoreSettings = funkcja – sam odnośnik otwierający okno programu.) */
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
  function tSel() { var e = document.getElementById('setTheme') || document.getElementById('theme'); return e && e.tagName === 'SELECT' ? e : null; }
  function tChk() { var e = document.getElementById('dark'); return e && e.tagName === 'INPUT' && e.type === 'checkbox' ? e : null; }
  function get() {
    var tc = tChk(); if (tc) return tc.checked ? 'dark' : 'light';
    var ts = tSel(); if (ts) { var tv = ts.value; return tv === 'light' || tv === 'dark' ? tv : 'system'; }
    return get0();
  }
  function get0() { var v = null; try { v = localStorage.getItem(KEY); } catch (e) { /* brak dostępu do pamięci */ } return ORDER.indexOf(v) >= 0 ? v : 'system'; }
  function apply(pref) {
    if (tSel() || tChk()) { if (btn) { btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[pref] + '</svg>'; btn.title = btn.ariaLabel = L[lang()][ORDER.indexOf(pref)]; } return; }
    var res = pref === 'system' ? (mq && mq.matches ? 'dark' : 'light') : pref;
    root.dataset.themePref = pref; root.dataset.theme = res;
    root.style.colorScheme = res;
    if (btn) {
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[pref] + '</svg>';
      btn.title = btn.ariaLabel = L[lang()][ORDER.indexOf(pref)];
    }
  }
  function set(pref) {
    var tc = tChk();
    if (tc) { tc.checked = pref === 'dark'; tc.dispatchEvent(new Event('change', { bubbles: true })); apply(get()); return; }
    var ts = tSel();
    if (ts) {
      var has = function (v) { return Array.prototype.some.call(ts.options, function (o) { return o.value === v; }); };
      var want = pref === 'system' ? (has('auto') ? 'auto' : 'system') : pref;
      ts.value = want; ts.dispatchEvent(new Event('change', { bubbles: true })); apply(get()); return;
    } try { localStorage.setItem(KEY, pref); } catch (e) { /* ignoruj */ } apply(pref); }
  var bar;
  function place() {
    if (!bar) return;
    var h = Array.prototype.filter.call(document.querySelectorAll('body>header,body>div>header,#app>header,main>header'), function (e) { return e.offsetHeight > 0; })[0], r = h && h.getBoundingClientRect();
    /* Nagłówek: ikony na stałe na prawo od nazwy, w jednym poziomie z nią. Program bez nagłówka dostaje na telefonie własny pas. */
    root.classList.toggle('paker-head', !!h);
    bar.style.top = (r && r.top >= 0 && r.top < 24 && r.height <= 84 ? Math.max(4, Math.round(r.top + (r.height - 36) / 2)) : 8) + 'px';
    root.style.setProperty('--paker-bar-w', bar.offsetWidth + 'px');
  }
  function mount() {
    bar = document.getElementById('paker-bar');
    if (!bar) { bar = document.createElement('div'); bar.id = 'paker-bar'; document.body.appendChild(bar); }
    root.classList.add('paker-bar');
    if (document.getElementById('paker-theme')) { btn = document.getElementById('paker-theme'); }
    else { btn = document.createElement('button'); btn.id = 'paker-theme'; btn.type = 'button'; }
    bar.appendChild(btn);
    btn.addEventListener('click', function () { var o = tChk() ? ['light', 'dark'] : ORDER; set(o[(o.indexOf(get()) + 1) % o.length]); });
    apply(get());
    var ts0 = tSel() || tChk(); if (ts0) ts0.addEventListener('change', function () { apply(get()); });
    mountLang();
    mountFav();
    mountSettings();
    if (typeof ResizeObserver === 'function') new ResizeObserver(place).observe(bar);
    place(); window.addEventListener('resize', place); setTimeout(place, 0); setTimeout(place, 300); setTimeout(place, 1500);
  }

  /* ───── wybór języka: kółko z flagą obok ikony motywu, po kliknięciu lista języków ───── */
  var CODES = ['en','pl','de','fr','es','it','pt','nl','cs','sk','uk','ru','tr','zh'];
  var NAMES = { en: 'English', pl: 'Polski', de: 'Deutsch', fr: 'Français', es: 'Español', it: 'Italiano', pt: 'Português', nl: 'Nederlands', cs: 'Čeština', sk: 'Slovenčina', uk: 'Українська', ru: 'Русский', tr: 'Türkçe', zh: '中文' };
  var SYSNAME = { en: 'System language', pl: 'Język systemu', de: 'Systemsprache', fr: 'Langue du système', es: 'Idioma del sistema', it: 'Lingua di sistema', pt: 'Idioma do sistema', nl: 'Systeemtaal', cs: 'Jazyk systému', sk: 'Jazyk systému', uk: 'Мова системи', ru: 'Язык системы', tr: 'Sistem dili', zh: '系统语言' };
  var SYSTHEME = { en: 'System', pl: 'System', de: 'System', fr: 'Système', es: 'Sistema', it: 'Sistema', pt: 'Sistema', nl: 'Systeem', cs: 'Systém', sk: 'Systém', uk: 'Система', ru: 'Система', tr: 'Sistem', zh: '系统' };
  var LANGLABEL = { en: 'Language', pl: 'Język', de: 'Sprache', fr: 'Langue', es: 'Idioma', it: 'Lingua', pt: 'Idioma', nl: 'Taal', cs: 'Jazyk', sk: 'Jazyk', uk: 'Мова', ru: 'Язык', tr: 'Dil', zh: '语言' };
  var star = function (cx, cy, r, f) { var p = []; for (var i = 0; i < 10; i++) { var a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.4 : r; p.push((cx + rr * Math.cos(a)).toFixed(1) + ',' + (cy + rr * Math.sin(a)).toFixed(1)); } return '<polygon fill="' + f + '" points="' + p.join(' ') + '"/>'; };
  var H = function (a, b, c) { return '<rect width="60" height="14" fill="' + a + '"/><rect y="13" width="60" height="14" fill="' + b + '"/><rect y="26" width="60" height="14" fill="' + c + '"/>'; };
  var Vt = function (a, b, c) { return '<rect width="21" height="40" fill="' + a + '"/><rect x="20" width="21" height="40" fill="' + b + '"/><rect x="39" width="21" height="40" fill="' + c + '"/>'; };
  var FLAG = {
    pl: '<rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#dc143c"/>',
    en: '<rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#c8102e" stroke-width="7"/>',
    de: H('#000', '#d00', '#ffce00'),
    fr: Vt('#0055a4', '#fff', '#ef4135'),
    es: '<rect width="60" height="40" fill="#c60b1e"/><rect y="10" width="60" height="20" fill="#ffc400"/>',
    it: Vt('#009246', '#fff', '#ce2b37'),
    pt: '<rect width="60" height="40" fill="#ff0000"/><rect width="24" height="40" fill="#006600"/><circle cx="24" cy="20" r="7" fill="#ffd400"/><circle cx="24" cy="20" r="4" fill="#fff"/>',
    nl: H('#ae1c28', '#fff', '#21468b'),
    cs: '<rect width="60" height="20" fill="#fff"/><rect y="20" width="60" height="20" fill="#d7141a"/><path d="M0 0L34 20L0 40z" fill="#11457e"/>',
    sk: H('#fff', '#0b4ea2', '#ee1c25') + '<path d="M20 9h12v13c0 5-6 8-6 8s-6-3-6-8z" fill="#ee1c25" stroke="#fff" stroke-width="1.2"/><path d="M26 12v13M22 17h8" stroke="#fff" stroke-width="2.2"/>',
    uk: '<rect width="60" height="20" fill="#0057b7"/><rect y="20" width="60" height="20" fill="#ffd700"/>',
    ru: H('#fff', '#0039a6', '#d52b1e'),
    tr: '<rect width="60" height="40" fill="#e30a17"/><circle cx="27" cy="20" r="10" fill="#fff"/><circle cx="30" cy="20" r="8" fill="#e30a17"/>' + star(38, 20, 5, '#fff'),
    zh: '<rect width="60" height="40" fill="#de2910"/>' + star(22, 13, 7, '#ffde00') + star(33, 5, 2.2, '#ffde00') + star(37, 11, 2.2, '#ffde00') + star(37, 18, 2.2, '#ffde00') + star(33, 24, 2.2, '#ffde00')
  };
  var flagSvg = function (c, px) { return '<svg viewBox="10 0 40 40" width="' + px + '" height="' + px + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + FLAG[c] + '</svg>'; };
  var globeSvg = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>';
  var lbtn, pop;
  function selEl() { var ids = ['lang', 'langSel', 'langBtn', 'setLang', 'language']; for (var i = 0; i < ids.length; i++) { var s = document.getElementById(ids[i]); if (s && s.tagName === 'SELECT') return s; } return null; }
  function selCodes(s) { return Array.prototype.map.call(s.options, function (o) { return o.value; }).filter(function (c) { return CODES.indexOf(c) >= 0; }); }
  function stored() { var v = null; try { v = localStorage.getItem('paker-lang') || localStorage.getItem('lang'); } catch (e) { /* brak dostępu */ } return v; }
  function sysCode() { var c = (navigator.language || 'en').slice(0, 2).toLowerCase(); return CODES.indexOf(c) >= 0 ? c : 'en'; }
  function langBtns() { return Array.prototype.slice.call(document.querySelectorAll('.lang button[data-lang]')); }
  function avail() { var se = selEl(); if (se) { var sc = selCodes(se); return sc.length ? PL_FIRST.filter(function (c) { return sc.indexOf(c) >= 0; }) : PL_FIRST; } var b = langBtns(); return b.length ? b.map(function (x) { return x.getAttribute('data-lang'); }).filter(function (c) { return CODES.indexOf(c) >= 0; }) : PL_FIRST; }
  /* „Język systemu” jest domyślny. Programy pamiętają tylko kod języka, więc osobno zapisujemy, czy wybrano go ręcznie. */
  var MODE = 'paker-lang-mode', PL_FIRST = ['pl'].concat(CODES.filter(function (c) { return c !== 'pl'; }));
  function mode(v) { try { if (v) localStorage.setItem(MODE, v); return localStorage.getItem(MODE); } catch (e) { return null; } }
  function hasSys(s) { return Array.prototype.some.call(s.options, function (o) { return o.value === 'system' || o.value === 'auto'; }); }
  function pref() { var s = selEl(); if (s) { var sv = s.value; return CODES.indexOf(sv) < 0 || (!hasSys(s) && sv === sysCode() && mode() !== 'manual') ? 'system' : sv; } var b = langBtns().filter(function (x) { return x.getAttribute('aria-pressed') === 'true'; }); if (b.length) return b[0].getAttribute('data-lang'); return stored() || 'system'; }
  function resolved() { var v = pref(); if (CODES.indexOf(v) >= 0) return v; var d = (root.lang || '').slice(0, 2).toLowerCase(); return CODES.indexOf(d) >= 0 && v !== 'system' ? d : sysCode(); }
  function chooseLang(code) {
    closePop(); mode(code === 'system' ? 'system' : 'manual');
    var s = selEl(), bl = s ? [] : langBtns();
    if (bl.length) {
      var av = avail(), tgt = code === 'system' ? (av.indexOf(sysCode()) >= 0 ? sysCode() : av[av.length - 1]) : code;
      bl.forEach(function (x) { if (x.getAttribute('data-lang') === tgt) x.click(); });
      setTimeout(updLang, 0); return;
    }
    if (s) {
      var want = code === 'system' ? (Array.prototype.some.call(s.options, function (o) { return o.value === 'system' || o.value === 'auto'; }) ? (Array.prototype.some.call(s.options, function (o) { return o.value === 'auto'; }) ? 'auto' : 'system') : sysCode()) : code;
      s.value = want;
      if (s.value === want) { s.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(updLang, 0); return; }
    }
    try { localStorage.setItem('paker-lang', code); localStorage.setItem('lang', code === 'system' ? sysCode() : code); } catch (e) { /* ignoruj */ }
    location.reload();
  }
  function updLang() {
    if (!lbtn) return;
    var c = resolved();
    lbtn.innerHTML = flagSvg(c, 36);
    lbtn.title = lbtn.ariaLabel = LANGLABEL[c] + ': ' + (pref() === 'system' || CODES.indexOf(pref()) < 0 ? SYSNAME[c] + ' – ' : '') + NAMES[c];
  }
  function closePop() { if (pop) { pop.remove(); pop = null; } document.removeEventListener('mousedown', outside, true); document.removeEventListener('keydown', onKey, true); }
  function outside(e) { if (pop && !pop.contains(e.target) && e.target !== lbtn && !lbtn.contains(e.target)) closePop(); }
  function onKey(e) { if (e.key === 'Escape') { closePop(); lbtn.focus(); } }
  function openPop() {
    if (pop) { closePop(); return; }
    var c = resolved(), cur = pref();
    pop = document.createElement('div'); pop.id = 'paker-lang-pop'; pop.setAttribute('role', 'listbox');
    var A = avail(), items = ((A === PL_FIRST || selEl()) ? [['system', SYSNAME[c], globeSvg]] : []).concat(A.map(function (k) { return [k, NAMES[k], '<span class="pl-f">' + flagSvg(k, 22) + '</span>']; }));
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.setAttribute('data-notr', '');
      if (it[0] === cur || (it[0] === 'system' && CODES.indexOf(cur) < 0)) b.className = 'on';
      b.innerHTML = (it[0] === 'system' ? '<span class="pl-f pl-g">' + it[2] + '</span>' : it[2]) + '<span>' + it[1] + '</span>';
      b.addEventListener('click', function () { chooseLang(it[0]); });
      pop.appendChild(b);
    });
    document.body.appendChild(pop);
    var r = lbtn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
    var left = Math.max(4, Math.min(innerWidth - w - 4, r.right - w));
    var top = r.bottom + 6; if (top + h > innerHeight - 4) top = Math.max(4, r.top - h - 6);
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
    document.addEventListener('mousedown', outside, true); document.addEventListener('keydown', onKey, true);
  }

  /* ───── „Dodaj do ulubionych”: gwiazdka w tym samym pasku (tylko w przeglądarce) ───── */
  var FAV = {
    pl: ['Dodaj do ulubionych', 'Naciśnij {k}, aby dodać tę stronę do ulubionych.', 'Otwórz menu przeglądarki i wybierz „Dodaj do zakładek”.'],
    en: ['Add to favorites', 'Press {k} to add this page to your favorites.', 'Open the browser menu and choose “Add bookmark”.'],
    de: ['Zu Favoriten hinzufügen', 'Drücke {k}, um diese Seite zu den Favoriten hinzuzufügen.', 'Öffne das Browsermenü und wähle „Lesezeichen hinzufügen“.'],
    fr: ['Ajouter aux favoris', 'Appuyez sur {k} pour ajouter cette page aux favoris.', 'Ouvrez le menu du navigateur et choisissez « Ajouter un favori ».'],
    es: ['Añadir a favoritos', 'Pulsa {k} para añadir esta página a favoritos.', 'Abre el menú del navegador y elige «Añadir marcador».'],
    it: ['Aggiungi ai preferiti', 'Premi {k} per aggiungere questa pagina ai preferiti.', 'Apri il menu del browser e scegli «Aggiungi segnalibro».'],
    pt: ['Adicionar aos favoritos', 'Prima {k} para adicionar esta página aos favoritos.', 'Abra o menu do navegador e escolha «Adicionar marcador».'],
    nl: ['Toevoegen aan favorieten', 'Druk op {k} om deze pagina aan je favorieten toe te voegen.', 'Open het browsermenu en kies “Bladwijzer toevoegen”.'],
    cs: ['Přidat do oblíbených', 'Stiskněte {k} a přidejte tuto stránku do oblíbených.', 'Otevřete nabídku prohlížeče a zvolte „Přidat záložku“.'],
    sk: ['Pridať do obľúbených', 'Stlačte {k} a pridajte túto stránku do obľúbených.', 'Otvorte ponuku prehliadača a vyberte „Pridať záložku“.'],
    uk: ['Додати до обраного', 'Натисніть {k}, щоб додати цю сторінку до обраного.', 'Відкрийте меню браузера та виберіть «Додати закладку».'],
    ru: ['Добавить в избранное', 'Нажмите {k}, чтобы добавить эту страницу в избранное.', 'Откройте меню браузера и выберите «Добавить закладку».'],
    tr: ['Sık kullanılanlara ekle', 'Bu sayfayı sık kullanılanlara eklemek için {k} tuşlarına basın.', 'Tarayıcı menüsünü açıp “Yer imi ekle” seçeneğini seçin.'],
    zh: ['添加到收藏夹', '按 {k} 将此页面添加到收藏夹。', '打开浏览器菜单，选择“添加书签”。']
  };
  var STAR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 17.1l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
  function inBrowser() {
    if (!/^https?:$/.test(location.protocol)) return false;
    if (/Electron|; wv\)|\bwv\b/i.test(navigator.userAgent) || (window.chrome && window.chrome.webview)) return false;
    try { if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return false; } catch (e) { /* ignoruj */ }
    return true;
  }
  var favTip = null;
  function favText(i) { var c = resolved(); return (FAV[c] || FAV.en)[i]; }
  function favKeys() {
    if (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) return null;
    return /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘ + D' : 'Ctrl + D';
  }
  function favClick() {
    if (favTip) { favTip.remove(); favTip = null; return; }
    var k = favKeys(), r = fbtn.getBoundingClientRect();
    favTip = document.createElement('div'); favTip.id = 'paker-fav-tip'; favTip.setAttribute('data-notr', ''); favTip.setAttribute('role', 'status');
    favTip.textContent = k ? favText(1).replace('{k}', k) : favText(2);
    document.body.appendChild(favTip);
    var w = favTip.offsetWidth; favTip.style.top = (r.bottom + 8) + 'px'; favTip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
    var off = function () { if (favTip) { favTip.remove(); favTip = null; } document.removeEventListener('mousedown', off, true); };
    setTimeout(off, 5000); document.addEventListener('mousedown', off, true);
  }
  var fbtn;
  function mountFav() {
    if (fbtn || !inBrowser() || !bar) return;
    fbtn = document.createElement('button'); fbtn.id = 'paker-fav'; fbtn.type = 'button'; fbtn.setAttribute('data-notr', '');
    fbtn.innerHTML = STAR; bar.insertBefore(fbtn, bar.firstChild);
    var upd = function () { fbtn.title = fbtn.ariaLabel = favText(0); };
    upd(); fbtn.addEventListener('click', favClick);
    new MutationObserver(upd).observe(root, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('storage', upd);
    place();
  }

  /* ───── ustawienia programu (tylko w programach, nie w przeglądarce): koło zębate z motywem i językiem ───── */
  var SET = {
    en: ['Settings', 'Program website', 'Close'], pl: ['Ustawienia', 'Strona programu', 'Zamknij'], de: ['Einstellungen', 'Programm-Website', 'Schließen'],
    fr: ['Paramètres', 'Site du programme', 'Fermer'], es: ['Ajustes', 'Sitio del programa', 'Cerrar'], it: ['Impostazioni', 'Sito del programma', 'Chiudi'],
    pt: ['Definições', 'Site do programa', 'Fechar'], nl: ['Instellingen', 'Website van het programma', 'Sluiten'], cs: ['Nastavení', 'Web programu', 'Zavřít'],
    sk: ['Nastavenia', 'Web programu', 'Zavrieť'], uk: ['Налаштування', 'Сайт програми', 'Закрити'], ru: ['Настройки', 'Сайт программы', 'Закрыть'],
    tr: ['Ayarlar', 'Program web sitesi', 'Kapat'], zh: ['设置', '程序网站', '关闭']
  };
  var MORE = { en: 'Program settings', pl: 'Ustawienia programu', de: 'Programmeinstellungen', fr: 'Paramètres du programme', es: 'Ajustes del programa', it: 'Impostazioni del programma', pt: 'Definições do programa', nl: 'Programma-instellingen', cs: 'Nastavení programu', sk: 'Nastavenia programu', uk: 'Налаштування програми', ru: 'Настройки программы', tr: 'Program ayarları', zh: '程序设置' };
  var GEAR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var sbtn, sdlg;
  function setText(i) { return (SET[resolved()] || SET.en)[i]; }
  var profileCleanup = null;
  function closeSettings() { if (profileCleanup) { var pc = profileCleanup; profileCleanup = null; pc(); } if (sdlg) { sdlg.remove(); sdlg = null; } document.removeEventListener('keydown', setKey, true); }
  function setKey(e) { if (e.key === 'Escape') closeSettings(); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  /* Napisy nigdy nie są ucięte: gdy któryś się nie mieści, cała grupa dostaje trochę mniejszą czcionkę. */
  function fit() {
    if (!sdlg) return;
    [['.ps-seg button', '.ps-seg button span:last-child', 14], ['.ps-grid button', '.ps-grid button span:last-child', 14], ['.ps-h', '.ps-h', 15]].forEach(function (g) {
      var els = Array.prototype.slice.call(sdlg.querySelectorAll(g[1])), size = g[2], set = Array.prototype.slice.call(sdlg.querySelectorAll(g[1] === '.ps-h' ? '.ps-t' : g[0]));
      if (!set.length || !els[0].offsetWidth) return;
      set.forEach(function (x) { x.style.fontSize = size + 'px'; });
      while (size > 10 && els.some(function (x) { return x.scrollWidth > x.clientWidth; })) { size -= 0.5; set.forEach(function (x) { x.style.fontSize = size + 'px'; }); }
    });
  }
  /* Folder zapisu: Windows/Linux – window.pakerFolder (paker-folder.js), Android – PakerFolderAndroid (PakerFolder.kt). W przeglądarce miejsce zapisu wybiera przeglądarka. */
  var FOLDER = { en: ['Save folder', 'Change', 'Default'], pl: ['Folder zapisu', 'Zmień', 'Domyślny'], de: ['Speicherordner', 'Ändern', 'Standard'], fr: ['Dossier d’enregistrement', 'Modifier', 'Par défaut'], es: ['Carpeta de guardado', 'Cambiar', 'Predeterminada'], it: ['Cartella di salvataggio', 'Cambia', 'Predefinita'], pt: ['Pasta de gravação', 'Alterar', 'Predefinida'], nl: ['Opslagmap', 'Wijzigen', 'Standaard'], cs: ['Složka pro ukládání', 'Změnit', 'Výchozí'], sk: ['Priečinok na ukladanie', 'Zmeniť', 'Predvolený'], uk: ['Папка збереження', 'Змінити', 'Типова'], ru: ['Папка сохранения', 'Изменить', 'По умолчанию'], tr: ['Kayıt klasörü', 'Değiştir', 'Varsayılan'], zh: ['保存文件夹', '更改', '默认'] };
  function folderApi() {
    var an = window.PakerFolderAndroid;
    if (an) return function (a) { if (a === 'pick') an.pick(); else if (a === 'reset') an.reset(); return Promise.resolve({ dir: String(an.dir()), standard: !!an.standard(), fixed: true }); };
    return typeof window.pakerFolder === 'function' ? window.pakerFolder : null;
  }
  function folderRow(box, c) {
    var api = folderApi(); if (!api) return;
    var w = FOLDER[c] || FOLDER.en, row = document.createElement('div'), p = document.createElement('button'), b = document.createElement('button'), d = document.createElement('button');
    row.className = 'ps-dir'; [p, b, d].forEach(function (x) { x.type = 'button'; row.appendChild(x); });
    p.className = 'ps-path'; b.textContent = w[1]; d.textContent = w[2]; d.style.display = 'none';
    var show = function (s) { if (!s) return; p.textContent = p.title = s.dir; p.disabled = !!s.fixed; d.style.display = s.standard ? 'none' : ''; };
    var ask = function (a) { api(a).then(show, function () { /* program nie odpowiada */ }); };
    p.addEventListener('click', function () { ask('open'); }); b.addEventListener('click', function () { ask('pick'); }); d.addEventListener('click', function () { ask('reset'); });
    var back = function () { if (document.body.contains(row)) { if (!document.hidden) ask('get'); } else { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); } };
    document.addEventListener('visibilitychange', back); window.addEventListener('focus', back);
    var t = document.createElement('div'); t.className = 'ps-s'; t.textContent = w[0]; box.appendChild(t); box.appendChild(row); ask('get');
  }
  function openSettings() {
    if (sdlg) { closeSettings(); return; }
    var c = resolved(), cur = get();
    sdlg = document.createElement('div'); sdlg.id = 'paker-set'; sdlg.setAttribute('data-notr', '');
    var box = document.createElement('div'); box.className = 'ps-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', setText(0));
    var h = document.createElement('div'); h.className = 'ps-h'; h.innerHTML = '<b>' + setText(0) + '</b>';
    /* Program z własnymi ustawieniami: druga zakładka obok „Ustawienia”; kliknięcie zmienia całą treść okna. */
    var own = window.PakerProgramSettings && typeof window.PakerProgramSettings.mount === 'function' ? window.PakerProgramSettings : null, tabs = [], pages = [], ownClean = null;
    if (own) {
      h.firstChild.remove(); h.setAttribute('role', 'tablist');
      [setText(0), MORE[c] || MORE.en].forEach(function (name, i) {
        var tb = document.createElement('button'); tb.type = 'button'; tb.className = 'ps-t'; tb.setAttribute('role', 'tab'); tb.textContent = name;
        tb.addEventListener('click', function () { showTab(i); }); tabs.push(tb); h.appendChild(tb);
      });
      profileCleanup = (function (prev) { return function () { if (prev) prev(); if (ownClean) ownClean(); }; })(profileCleanup);
    }
    function showTab(i) {
      if (i) box.style.minHeight = box.offsetHeight + 'px'; /* okno nie skacze przy zmianie zakładki */
      if (i && !pages[1].childNodes.length) { var r = own.mount(pages[1], closeSettings); if (typeof r === 'function') ownClean = r; }
      tabs.forEach(function (x, k) { x.classList.toggle('on', k === i); x.setAttribute('aria-selected', String(k === i)); });
      pages.forEach(function (x, k) { x.style.display = k === i ? '' : 'none'; });
    }
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ps-x'; x.textContent = '×'; x.title = x.ariaLabel = setText(2); x.addEventListener('click', closeSettings); h.appendChild(x); box.appendChild(h);
    var th = document.createElement('div'); th.className = 'ps-seg';
    ORDER.forEach(function (m, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = m === cur ? 'on' : '';
      b.innerHTML = '<span class="ps-i">' + '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[m] + '</svg></span><span>' + cap(m === 'system' ? (SYSTHEME[lang()] || SYSTHEME.en) : (L[lang()][i]).replace(/^[^:：]*[:：]\s*/, '')) + '</span>';
      b.addEventListener('click', function () { set(m); closeSettings(); });
      th.appendChild(b);
    });
    box.appendChild(th);
    var lh = document.createElement('div'); lh.className = 'ps-s'; lh.textContent = LANGLABEL[c]; box.appendChild(lh);
    var g = document.createElement('div'); g.className = 'ps-grid'; var pc = pref();
    var A = avail(), items = ((A === PL_FIRST || selEl()) ? [['system', SYSNAME[c]]] : []).concat(A.map(function (k) { return [k, NAMES[k]]; }));
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-notr', '');
      if (it[0] === pc || (it[0] === 'system' && CODES.indexOf(pc) < 0)) b.className = 'on';
      b.innerHTML = (it[0] === 'system' ? '<span class="pl-f pl-g">' + globeSvg + '</span>' : '<span class="pl-f">' + flagSvg(it[0], 22) + '</span>') + '<span>' + it[1] + '</span>';
      b.addEventListener('click', function () { chooseLang(it[0]); closeSettings(); });
      g.appendChild(b);
    });
    box.appendChild(g);
    folderRow(box, c);
    if (!own && typeof window.PakerMoreSettings === 'function') {
      var mo = document.createElement('a'); mo.className = 'ps-a ps-more'; mo.href = '#'; mo.setAttribute('role', 'button'); mo.textContent = (MORE[c] || MORE.en); mo.style.marginRight = '20px';
      mo.addEventListener('click', function (e) { e.preventDefault(); closeSettings(); window.PakerMoreSettings(); }); box.appendChild(mo);
    }
    var a = document.createElement('a'); a.className = 'ps-a'; a.href = 'https://pakersoft.com/'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = setText(1); box.appendChild(a);
    if (own) {
      pages = [document.createElement('div'), document.createElement('div')]; pages[1].className = 'ps-own';
      while (h.nextSibling) pages[0].appendChild(h.nextSibling);
      box.appendChild(pages[0]); box.appendChild(pages[1]); showTab(0);
    }
    sdlg.appendChild(box); sdlg.addEventListener('mousedown', function (e) { if (e.target === sdlg) closeSettings(); });
    document.body.appendChild(sdlg); fit(); document.addEventListener('keydown', setKey, true);
  }
  function mountSettings() {
    if (sbtn || inBrowser() || !bar) return;
    sbtn = document.createElement('button'); sbtn.id = 'paker-settings'; sbtn.type = 'button'; sbtn.setAttribute('data-notr', ''); sbtn.innerHTML = GEAR;
    var upd = function () { sbtn.title = sbtn.ariaLabel = setText(0); };
    upd(); sbtn.addEventListener('click', openSettings); bar.appendChild(sbtn);
    new MutationObserver(upd).observe(root, { attributes: true, attributeFilter: ['lang'] });
    root.classList.add('paker-app');
    [btn, lbtn].forEach(function (b) { if (b) { b.style.setProperty('display', 'none', 'important'); b.tabIndex = -1; } });
    place();
  }
  /* przy „Język systemu” program podąża za zmianą języka w systemie */
  function followSystem() {
    var s = selEl(); if (!s || hasSys(s) || mode() !== 'system' || s.value === sysCode() || avail().indexOf(sysCode()) < 0) return;
    try { if (sessionStorage.getItem(MODE)) return; sessionStorage.setItem(MODE, '1'); } catch (e) { return; }
    chooseLang('system');
  }
  function mountLang() {
    setTimeout(followSystem, 0);
    if (!btn || document.getElementById('paker-lang')) return;
    lbtn = document.createElement('button'); lbtn.id = 'paker-lang'; lbtn.type = 'button'; lbtn.setAttribute('data-notr', '');
    bar.insertBefore(lbtn, btn);
    lbtn.addEventListener('click', openPop);
    root.classList.add('paker-has-lang');
    langBtns().forEach(function (x) { if (x.parentNode && !selEl()) x.parentNode.style.display = 'none'; });
    updLang();
    new MutationObserver(updLang).observe(root, { attributes: true, attributeFilter: ['lang'] });
    window.addEventListener('storage', updLang);
  }

  /* Gdy strona ma CSP bez 'unsafe-inline', dołącz paker-theme.css; inaczej style wstrzykujemy sami. */
  var css = '#paker-set .ps-t{padding:7px 10px;white-space:nowrap;border:0;border-bottom:2px solid transparent;border-radius:0;background:none;color:inherit;opacity:.7;font:600 15px/1.2 system-ui,sans-serif;cursor:pointer}#paker-set .ps-t.on{opacity:1;border-bottom-color:#f97316}#paker-set .ps-t+.ps-x{margin-left:auto}' +
    '#paker-settings{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}#paker-settings:hover{opacity:1;border-color:#f97316}#paker-settings:focus-visible{outline:2px solid #f97316;outline-offset:1px}#paker-set{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483100;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.45);font:14px/1.3 system-ui,sans-serif}#paker-set .ps-box{width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;padding:16px;border-radius:14px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 12px 40px rgba(0,0,0,.45)}#paker-set .ps-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:17px}#paker-set .ps-x{border:0;background:transparent;color:inherit;font-size:24px;line-height:1;width:32px;height:32px;border-radius:8px;cursor:pointer}#paker-set .ps-x:hover{background:rgba(127,127,127,.2)}#paker-set .ps-dir{display:flex;gap:6px}#paker-set .ps-dir button{height:40px;box-sizing:border-box;padding:0 10px;border:1px solid rgba(127,127,127,.4);border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}#paker-set .ps-dir button:hover:enabled{background:rgba(127,127,127,.18)}#paker-set .ps-dir .ps-path{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left;direction:rtl;unicode-bidi:plaintext}#paker-set .ps-dir .ps-path:disabled{cursor:default}#paker-set .ps-seg{display:flex;gap:6px}#paker-set .ps-seg button,#paker-set .ps-grid button{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid rgba(127,127,127,.4);border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}#paker-set .ps-seg button,#paker-set .ps-grid button{height:40px;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:hidden;padding:0 8px;gap:7px}#paker-set .ps-seg button span:last-child,#paker-set .ps-grid button span:last-child{overflow:hidden;min-width:0}#paker-set .ps-i{display:inline-flex;flex:none}#paker-set .ps-seg button{flex:1 1 0;justify-content:center}#paker-set button.on{border-color:#f97316;background:rgba(249,115,22,.18);font-weight:600}#paker-set .ps-seg button:hover,#paker-set .ps-grid button:hover{background:rgba(127,127,127,.18)}#paker-set .ps-s{margin:16px 0 8px;font-weight:600;opacity:.8}#paker-set .ps-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}#paker-set .pl-f{display:inline-flex;width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;border:1px solid rgba(127,127,127,.4)}#paker-set .pl-f svg{display:block;width:100%;height:100%}#paker-set .pl-g{align-items:center;justify-content:center;border-color:transparent}#paker-set .ps-a{display:inline-block;margin-top:16px;color:#c2560c;color:light-dark(#9a3412,#fdba74)}@media print{#paker-settings,#paker-set{display:none}}' + '#paker-fav{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}#paker-fav:hover{opacity:1;border-color:#f97316}#paker-fav:focus-visible{outline:2px solid #f97316;outline-offset:1px}#paker-fav-tip{position:fixed;z-index:2147483000;max-width:min(300px,calc(100vw - 16px));padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 8px 28px rgba(0,0,0,.35);font:14px/1.35 system-ui,sans-serif}@media print{#paker-fav,#paker-fav-tip{display:none}}' + '#paker-theme{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}' +
    '#paker-theme:hover{opacity:1;border-color:#f97316}#paker-theme:focus-visible{outline:2px solid #f97316;outline-offset:1px}' +
    '#paker-bar{position:fixed;top:8px;right:12px;z-index:2000;display:flex;align-items:center;gap:8px;margin:0}html.paker-bar body>header,html.paker-bar body>div>header,html.paker-bar #app>header,html.paker-bar main>header{padding-right:calc(var(--paker-bar-w,88px) + 20px)!important;box-sizing:border-box}@media (max-width:560px){html.paker-bar:not(.paker-head) body{padding-top:52px!important;box-sizing:border-box}html.paker-head body>header,html.paker-head body>div>header,html.paker-head #app>header,html.paker-head main>header{position:sticky;top:0;z-index:1500;min-height:52px;flex-shrink:0}}@media print{#paker-bar{display:none}}@media print{#paker-theme{display:none}}' +
    '#paker-lang{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;border:2px solid rgba(127,127,127,.45);border-radius:50%;overflow:hidden;background:transparent;color:inherit;cursor:pointer;box-sizing:border-box}#paker-lang svg{display:block;width:100%;height:100%}#paker-lang:hover{border-color:#f97316}#paker-lang:focus-visible{outline:2px solid #f97316;outline-offset:1px}.paker-has-lang select#lang,.paker-has-lang select#langSel,.paker-has-lang select#langBtn{display:none!important}#paker-lang-pop{position:fixed;z-index:2147483000;max-height:min(90vh,580px);overflow:auto;min-width:190px;padding:4px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 8px 28px rgba(0,0,0,.35);font:14px/1.2 system-ui,sans-serif}#paker-lang-pop button{display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}#paker-lang-pop button:hover{background:rgba(127,127,127,.2)}#paker-lang-pop button.on{background:rgba(249,115,22,.22);font-weight:600}#paker-lang-pop .pl-f{display:inline-flex;width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;border:1px solid rgba(127,127,127,.4)}#paker-lang-pop .pl-f svg{display:block;width:100%;height:100%}#paker-lang-pop .pl-g{align-items:center;justify-content:center;border-color:transparent}@media print{#paker-lang,#paker-lang-pop{display:none}}';
  if (!document.querySelector('link[href$="paker-theme.css"]')) { var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st); }
  apply(get()); /* od razu, żeby nie mignęło złym motywem */
  if (mq) (mq.addEventListener ? mq.addEventListener('change', function () { if (get() === 'system') apply('system'); }) : mq.addListener(function () { if (get() === 'system') apply('system'); }));
  new MutationObserver(function () { apply(get()); }).observe(root, { attributes: true, attributeFilter: ['lang'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  window.PakerTheme = { get: get, set: set };
})();

/* Ikony w rogu zawsze czytelne: kolor dobieramy do tła, na którym naprawdę leżą (np. ciemny nagłówek w jasnym motywie). */
(function () {
  'use strict';
  function rgb(s) { var m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,\/ ]+([\d.]+))?\)/.exec(s || ''); return m && (m[4] === undefined || +m[4] > 0.6) ? [+m[1], +m[2], +m[3]] : null; }
  function lum(c) { var l = c.map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function under(el) {
    var r = el.getBoundingClientRect(); if (!r.width) return null;
    var list = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    for (var i = 0; i < list.length; i++) { if (el.contains(list[i]) || /^paker-(bar|settings|theme|lang|fav)$/.test(list[i].id)) continue; var s = getComputedStyle(list[i]), c = (s.backgroundImage.indexOf('gradient') >= 0 && rgb(s.backgroundImage)) || rgb(s.backgroundColor); if (c) return c; }
    return rgb(getComputedStyle(document.documentElement).backgroundColor);
  }
  function fix() {
    ['paker-settings', 'paker-theme', 'paker-fav'].forEach(function (id) {
      var b = document.getElementById(id); if (!b || document.getElementById('paker-set')) return;
      b.style.removeProperty('color'); b.style.removeProperty('border-color'); var bg = under(b), c = rgb(getComputedStyle(b).color); if (!bg || !c || ratio(bg, c) >= 4.5) return;
      var ink = lum(bg) < 0.3 ? '#fff' : '#101828'; b.style.setProperty('color', ink, 'important'); if (lum(bg) < 0.3) b.style.setProperty('border-color', 'rgba(255,255,255,.55)');
    });
  }
  var t = 0; function soon() { clearTimeout(t); t = setTimeout(fix, 60); }
  function start() { fix(); setTimeout(fix, 400); setTimeout(fix, 1500); new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] }); }
  window.addEventListener('resize', soon); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); }); else setTimeout(start, 0);
})();
