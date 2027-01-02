/* Standard ustawień Paker (menu pod kołem zębatym w prawym górnym rogu). Jeden plik, taki sam w każdym programie: zmieniaj go tylko w jkusa87-art.github.io/wspolne i roześlij skryptem scripts/wspolne.py.
   Menu od góry: Wygląd (jeden przycisk: automatyczny, jasny, ciemny), Język (lista po kliknięciu), Folder zapisu, Ustawienia programu, Jak to działa, Strona programu.
   W przeglądarce obok koła zębatego jest jeszcze „dodaj do ulubionych” (gwiazdka).
   Ustawienia programu: window.PakerProgramSettings = { mount(pole, zamknij) { …; return sprzątanie } } (albo starsze window.PakerMoreSettings = funkcja).
   Jak to działa: window.PakerGuide = funkcja, przycisk programu o id „howTo” albo data-pomoc="id programu" przy dołączaniu tego pliku.
   Inny kolor wyróżnienia: data-kolor="#3b9eff" przy dołączaniu tego pliku. */
/* Paker: przełącznik motywu (jak w systemie / jasny / ciemny). Domyślnie „jak w systemie”.
   Jedna ikona w prawym górnym rogu; kliknięcie przełącza po kolei: system -> jasny -> ciemny.
   Ustawia document.documentElement.dataset.theme = "light" | "dark" (wynik) oraz dataset.themePref = "system" | "light" | "dark".
   Przycisk trafia do elementu z atrybutem data-theme-slot, a gdy go nie ma, do <header> (na końcu), a w ostateczności jest pływający. */
(function () {
  'use strict';
  var KEY = 'paker-theme', root = document.documentElement;
  var ACC = document.currentScript && document.currentScript.getAttribute('data-kolor');
  if (ACC) { root.style.setProperty('--paker-acc', ACC); root.style.setProperty('--paker-acct', 'color-mix(in srgb,' + ACC + ' 60%,CanvasText)'); }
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
    /* Wysoki nagłówek (dwuwierszowa nazwa albo wyszukiwarka pod nią): ikony w jednym poziomie z ikoną programu. */
    if (r && r.height > 84) { var im = h.querySelector('img'), ir = im && im.offsetHeight && im.getBoundingClientRect(); if (ir && ir.top < 70) r = ir; }
    bar.style.top = (r && r.top >= 0 && r.top < 70 && r.height <= 84 ? Math.max(4, Math.round(r.top + (r.height - 36) / 2)) : 8) + 'px';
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

  /* ───── ustawienia (wszędzie, także w przeglądarce): koło zębate z motywem i językiem ───── */
  var SET = {
    en: ['Settings', 'Program website', 'Close'], pl: ['Ustawienia', 'Strona programu', 'Zamknij'], de: ['Einstellungen', 'Programm-Website', 'Schließen'],
    fr: ['Paramètres', 'Site du programme', 'Fermer'], es: ['Ajustes', 'Sitio del programa', 'Cerrar'], it: ['Impostazioni', 'Sito del programma', 'Chiudi'],
    pt: ['Definições', 'Site do programa', 'Fechar'], nl: ['Instellingen', 'Website van het programma', 'Sluiten'], cs: ['Nastavení', 'Web programu', 'Zavřít'],
    sk: ['Nastavenia', 'Web programu', 'Zavrieť'], uk: ['Налаштування', 'Сайт програми', 'Закрити'], ru: ['Настройки', 'Сайт программы', 'Закрыть'],
    tr: ['Ayarlar', 'Program web sitesi', 'Kapat'], zh: ['设置', '程序网站', '关闭']
  };
  var MORE = { en: 'Program settings', pl: 'Ustawienia programu', de: 'Programmeinstellungen', fr: 'Paramètres du programme', es: 'Ajustes del programa', it: 'Impostazioni del programma', pt: 'Definições do programa', nl: 'Programma-instellingen', cs: 'Nastavení programu', sk: 'Nastavenia programu', uk: 'Налаштування програми', ru: 'Настройки программы', tr: 'Program ayarları', zh: '程序设置' };
  var LOOK = { en: ['Appearance', 'Automatic', 'Light', 'Dark'], pl: ['Wygląd', 'Automatyczny', 'Jasny', 'Ciemny'], de: ['Design', 'Automatisch', 'Hell', 'Dunkel'], fr: ['Apparence', 'Automatique', 'Clair', 'Sombre'], es: ['Apariencia', 'Automática', 'Clara', 'Oscura'], it: ['Aspetto', 'Automatico', 'Chiaro', 'Scuro'], pt: ['Aspeto', 'Automático', 'Claro', 'Escuro'], nl: ['Weergave', 'Automatisch', 'Licht', 'Donker'], cs: ['Vzhled', 'Automatický', 'Světlý', 'Tmavý'], sk: ['Vzhľad', 'Automatický', 'Svetlý', 'Tmavý'], uk: ['Вигляд', 'Автоматичний', 'Світлий', 'Темний'], ru: ['Оформление', 'Автоматическое', 'Светлое', 'Тёмное'], tr: ['Görünüm', 'Otomatik', 'Açık', 'Koyu'], zh: ['外观', '自动', '浅色', '深色'] };
  var SYSSHORT = { en: 'System', pl: 'Systemu', de: 'System', fr: 'Système', es: 'Del sistema', it: 'Di sistema', pt: 'Do sistema', nl: 'Systeem', cs: 'Systému', sk: 'Systému', uk: 'Системи', ru: 'Системы', tr: 'Sistem', zh: '跟随系统' };
  var GEAR = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var sbtn, sdlg;
  function setText(i) { return (SET[resolved()] || SET.en)[i]; }
  var profileCleanup = null;
  function closeSettings() {
    if (profileCleanup) { var pc = profileCleanup; profileCleanup = null; pc(); }
    if (sdlg) { var back = sdlg.contains(document.activeElement); sdlg.remove(); sdlg = null; if (back && sbtn) sbtn.focus({ preventScroll: true }); }
    if (sbtn) sbtn.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', setKey, true); window.removeEventListener('resize', spot);
  }
  function setKey(e) { if (e.key === 'Escape') closeSettings(); }
  /* Napisy nigdy nie są ucięte: gdy któryś się nie mieści, cała grupa dostaje trochę mniejszą czcionkę. */
  function fit() {
    if (!sdlg) return;
    var big = parseFloat(getComputedStyle(sdlg).fontSize) / 15 || 1;
    [['.ps-grid button', '.ps-grid button span:last-child', 14 * big], ['.ps-r', '.ps-n', 15 * big]].forEach(function (g) {
      var els = Array.prototype.slice.call(sdlg.querySelectorAll(g[1])), size = g[2], set = Array.prototype.slice.call(sdlg.querySelectorAll(g[0]));
      if (!els.length || !els[0].offsetWidth) return;
      set.forEach(function (x) { x.style.fontSize = size + 'px'; });
      while (size > 11 && els.some(function (x) { return x.scrollWidth > x.clientWidth; })) { size -= 0.5; set.forEach(function (x) { x.style.fontSize = size + 'px'; }); }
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
  /* „Jak to działa”: <script src="paker-theme.js" data-pomoc="id programu"> daje przycisk w ustawieniach. Instrukcja (pakersoft.com/pomoc) otwiera się w oknie programu; CSP musi mieć frame-src https://pakersoft.com. */
  var GUIDE_ID = (document.currentScript && document.currentScript.getAttribute('data-pomoc')) || '';
  var HOW = {
    en: ['How it works', 'You need internet to watch the guide.'], pl: ['Jak to działa', 'Do obejrzenia instrukcji potrzebny jest internet.'], de: ['So funktioniert es', 'Für die Anleitung wird Internet benötigt.'],
    fr: ['Comment ça marche', 'Internet est nécessaire pour voir le guide.'], es: ['Cómo funciona', 'Se necesita internet para ver la guía.'], it: ['Come funziona', 'Per vedere la guida serve Internet.'],
    pt: ['Como funciona', 'É necessária internet para ver o guia.'], nl: ['Zo werkt het', 'Voor de uitleg is internet nodig.'], cs: ['Jak to funguje', 'K zobrazení návodu je potřeba internet.'],
    sk: ['Ako to funguje', 'Na zobrazenie návodu je potrebný internet.'], uk: ['Як це працює', 'Щоб переглянути інструкцію, потрібен інтернет.'], ru: ['Как это работает', 'Для просмотра инструкции нужен интернет.'],
    tr: ['Nasıl çalışır', 'Kılavuzu izlemek için internet gerekir.'], zh: ['使用方法', '观看教程需要联网。']
  };
  function sty(e, o) { for (var k in o) e.style[k] = o[k]; return e; }
  function openGuide() {
    var c = resolved(), w = HOW[c] || HOW.en, off = navigator.onLine === false, back = document.activeElement;
    var d = sty(document.createElement('div'), { position: 'fixed', top: '0', right: '0', bottom: '0', left: '0', zIndex: '2147483200', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.55)', font: '15px/1.4 system-ui,sans-serif' });
    d.id = 'paker-pomoc'; d.setAttribute('data-notr', '');
    var small = innerWidth < 700 || innerHeight < 520;
    var box = sty(document.createElement('div'), { display: 'flex', flexDirection: 'column', boxSizing: 'border-box', width: small ? '100%' : 'min(960px, calc(100% - 48px))', height: small ? '100%' : off ? 'auto' : 'min(760px, calc(100% - 48px))', borderRadius: small ? '0' : '14px', overflow: 'hidden', background: 'Canvas', color: 'CanvasText' });
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', w[0]);
    var h = sty(document.createElement('div'), { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 8px 8px 16px', flex: 'none' }), t = document.createElement('b'); t.textContent = w[0];
    var x = sty(document.createElement('button'), { width: '40px', height: '40px', border: '0', borderRadius: '8px', background: 'transparent', color: 'inherit', fontSize: '26px', lineHeight: '1', cursor: 'pointer' });
    x.type = 'button'; x.textContent = '×'; x.title = x.ariaLabel = setText(2); h.appendChild(t); h.appendChild(x); box.appendChild(h);
    var f = document.createElement(off ? 'p' : 'iframe');
    if (off) { f.textContent = w[1]; sty(f, { margin: '0', padding: '8px 16px 24px' }); }
    else { f.title = w[0]; sty(f, { flex: '1', width: '100%', minHeight: '0', border: '0' }); f.src = 'https://pakersoft.com/pomoc/?app=' + GUIDE_ID + '&embed=1&lang=' + c + '&theme=' + (root.dataset.theme === 'dark' ? 'dark' : 'light'); }
    box.appendChild(f); d.appendChild(box);
    function close() { d.remove(); document.removeEventListener('keydown', key, true); if (back && back.focus) back.focus(); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }
    x.addEventListener('click', close); d.addEventListener('mousedown', function (e) { if (e.target === d) close(); }); document.addEventListener('keydown', key, true);
    document.body.appendChild(d); x.focus();
  }
  /* Instrukcja: najpierw ta z programu (otwiera się na właściwym temacie), a gdy jej nie ma, wspólne okno. */
  function guideRun() {
    var own = document.getElementById('howTo');
    if (typeof window.PakerGuide === 'function') return window.PakerGuide;
    if (window.PakerTv) return null; /* na telewizorze instrukcji nie ma jak obejrzeć */
    if (own) return function () { own.click(); };
    if (!GUIDE_ID) return null;
    return function () {
      if (!/; wv\)/.test(navigator.userAgent)) { openGuide(); return; }
      /* Program na Androidzie: instrukcję otwiera przeglądarka, żeby strona z sieci nie miała dostępu do funkcji programu. */
      var c = resolved(), u = 'https://pakersoft.com/pomoc/?app=' + GUIDE_ID + '&lang=' + c + '&theme=' + (root.dataset.theme === 'dark' ? 'dark' : 'light'), br = window.PakerAndroid;
      if (br && typeof br.openUrl === 'function') { br.openUrl(u); return; }
      var a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    };
  }
  var line = function (d) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var RI = {
    lang: line('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'),
    own: line('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
    how: line('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1.1.9-1.1 1.8M12 16.8v.1"/>'),
    web: line('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    down: line('<path d="M6 9l6 6 6-6"/>'), next: line('<path d="M9 6l6 6-6 6"/>'), back: line('<path d="M15 6l-6 6 6 6"/>')
  };
  function themeIcon(m) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">' + ICON[m] + '</svg>'; }
  function row(tag, cls, icon, name) {
    var r = document.createElement(tag); if (tag === 'button') r.type = 'button';
    r.className = 'ps-r ' + cls; r.setAttribute('data-notr', '');
    r.innerHTML = '<span class="ps-ri">' + icon + '</span><span class="ps-n"></span><span class="ps-v"></span>';
    r.children[1].textContent = name; return r;
  }
  /* Menu wisi pod kołem zębatym; gdy koła nie widać, w prawym górnym rogu. Zawsze mieści się w oknie. */
  function spot() {
    if (!sdlg) return;
    var b = sdlg.firstChild, r = sbtn && sbtn.offsetWidth ? sbtn.getBoundingClientRect() : { bottom: 44, right: root.clientWidth - 12 };
    var wide = b.classList.contains('ps-wide'), w = root.clientWidth, top = Math.max(8, Math.round(r.bottom + 6));
    if (wide && innerHeight - top < 420) top = 8;
    b.style.top = top + 'px'; b.style.right = Math.max(8, Math.min(Math.round(w - r.right), w - b.offsetWidth - 8)) + 'px';
    b.style.maxHeight = (innerHeight - top - 8) + 'px';
  }
  function openSettings() {
    if (sdlg) { closeSettings(); return; }
    var c = resolved(), look = LOOK[c] || LOOK.en, pc = pref(), sys = CODES.indexOf(pc) < 0;
    sdlg = document.createElement('div'); sdlg.id = 'paker-set'; sdlg.setAttribute('data-notr', '');
    var box = document.createElement('div'); box.className = 'ps-box'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', setText(0));
    var own = window.PakerProgramSettings && typeof window.PakerProgramSettings.mount === 'function' ? window.PakerProgramSettings : null, ownClean = null;
    var main = document.createElement('div'), page = document.createElement('div'); main.className = 'ps-main'; page.className = 'ps-own'; page.style.display = 'none';
    /* Nagłówek jest tylko na stronie „Ustawienia programu”: wstecz i zamknij. */
    var h = document.createElement('div'); h.className = 'ps-h'; h.style.display = 'none';
    var bk = document.createElement('button'); bk.type = 'button'; bk.className = 'ps-t'; bk.innerHTML = RI.back + '<b></b>'; bk.lastChild.textContent = MORE[c] || MORE.en; bk.addEventListener('click', function () { show(false); });
    var x = document.createElement('button'); x.type = 'button'; x.className = 'ps-x'; x.textContent = '×'; x.title = x.ariaLabel = setText(2); x.addEventListener('click', closeSettings);
    if (own) h.appendChild(bk);
    h.appendChild(x); box.appendChild(h); box.appendChild(main); box.appendChild(page);
    function show(on) {
      if (on && !page.childNodes.length) { var r = own.mount(page, closeSettings); if (typeof r === 'function') ownClean = r; }
      h.style.display = page.style.display = on ? '' : 'none'; main.style.display = on ? 'none' : '';
      box.classList.toggle('ps-wide', on); box.scrollTop = 0; spot(); (on ? bk : or).focus({ preventScroll: true });
    }
    /* Wygląd: jeden przycisk, każde kliknięcie to następny tryb; menu zostaje otwarte. */
    var tr = row('button', 'ps-look', '', look[0]);
    var paint = function () { var m = get(); tr.firstChild.innerHTML = themeIcon(m); tr.lastChild.textContent = look[1 + ORDER.indexOf(m)]; };
    tr.lastChild.setAttribute('aria-live', 'polite'); paint();
    tr.addEventListener('click', function () { var o = tChk() ? ['light', 'dark'] : ORDER; set(o[(o.indexOf(get()) + 1) % o.length]); paint(); setTimeout(paint, 60); });
    main.appendChild(tr);
    /* Język: domyślnie systemu, lista dopiero po kliknięciu. */
    var lr = row('button', 'ps-lang', RI.lang, LANGLABEL[c]), g = null, A = avail(), items = ((A === PL_FIRST || selEl()) ? [['system', SYSNAME[c]]] : []).concat(A.map(function (k) { return [k, NAMES[k]]; }));
    lr.lastChild.innerHTML = '<span></span>' + RI.down; lr.lastChild.firstChild.textContent = sys ? SYSSHORT[c] : NAMES[pc]; lr.setAttribute('aria-expanded', 'false');
    lr.addEventListener('click', function () {
      if (g) { g.remove(); g = null; } else {
        g = document.createElement('div'); g.className = 'ps-grid';
        items.forEach(function (it) {
          var b = document.createElement('button'), cur = it[0] === pc || (it[0] === 'system' && sys); b.type = 'button'; b.setAttribute('data-notr', ''); b.setAttribute('aria-pressed', String(cur));
          b.className = (cur ? 'on' : '') + (it[0] === 'system' ? ' ps-sys' : '');
          b.innerHTML = (it[0] === 'system' ? '<span class="pl-f pl-g">' + globeSvg + '</span>' : '<span class="pl-f">' + flagSvg(it[0], 22) + '</span>') + '<span>' + it[1] + '</span>';
          b.addEventListener('click', function () { closeSettings(); chooseLang(it[0]); });
          g.appendChild(b);
        });
        main.insertBefore(g, lr.nextSibling);
      }
      lr.setAttribute('aria-expanded', String(!!g)); spot(); fit();
    });
    if (items.length > 1) main.appendChild(lr); /* program w jednym języku nie ma czego wybierać */
    var fb = document.createElement('div'); fb.className = 'ps-part'; folderRow(fb, c); if (fb.firstChild) main.appendChild(fb);
    /* Kopia wyglądu i języka (programy, które ją mają). */
    if (window.PakerProfileUI && window.PakerSettings) {
      try {
        var pb = document.createElement('div'); pb.className = 'ps-part';
        var po = { container: pb, locale: c, storage: window.localStorage, format: function (v) { return (v.language === 'system' ? SYSNAME[c] : NAMES[v.language]) + ' / ' + L[c][ORDER.indexOf(v.theme)]; }, onApplied: function () { closeSettings(); location.reload(); } };
        if (window.PakerDeferredProfile) { po.ui = window.PakerProfileUI; po.doc = document; delete po.onApplied; profileCleanup = window.PakerDeferredProfile.mount(po); } else profileCleanup = window.PakerProfileUI.mount(po);
        main.appendChild(pb);
      } catch (e) { /* reszta menu działa dalej */ }
    }
    var or = null;
    if (own || typeof window.PakerMoreSettings === 'function') {
      or = row('button', 'ps-more' + (own ? ' ps-t' : ''), RI.own, MORE[c] || MORE.en); or.lastChild.innerHTML = RI.next;
      or.addEventListener('click', function () { if (own) show(true); else { closeSettings(); window.PakerMoreSettings(); } }); main.appendChild(or);
    }
    var run = guideRun();
    if (run) { var hr = row('button', 'ps-how', RI.how, (HOW[c] || HOW.en)[0]); hr.addEventListener('click', function () { closeSettings(); run(); }); main.appendChild(hr); }
    var a = row('a', 'ps-a', RI.web, setText(1)); a.href = 'https://pakersoft.com/'; a.target = '_blank'; a.rel = 'noopener'; main.appendChild(a);
    profileCleanup = (function (prev) { return function () { if (prev) prev(); if (ownClean) ownClean(); }; })(profileCleanup);
    sdlg.appendChild(box); sdlg.addEventListener('mousedown', function (e) { if (e.target === sdlg) closeSettings(); });
    document.body.appendChild(sdlg); sbtn.setAttribute('aria-expanded', 'true'); spot(); fit(); document.addEventListener('keydown', setKey, true); window.addEventListener('resize', spot);
  }
  function mountSettings() {
    if (sbtn || !bar) return;
    sbtn = document.createElement('button'); sbtn.id = 'paker-settings'; sbtn.type = 'button'; sbtn.setAttribute('data-notr', ''); sbtn.innerHTML = GEAR;
    var upd = function () { sbtn.title = sbtn.ariaLabel = setText(0); };
    upd(); sbtn.addEventListener('click', openSettings); sbtn.setAttribute('aria-haspopup', 'dialog'); sbtn.setAttribute('aria-expanded', 'false'); bar.appendChild(sbtn);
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
  var css = '#paker-settings{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}#paker-settings:hover{opacity:1;border-color:var(--paker-acc,#f97316)}#paker-settings:focus-visible{outline:2px solid var(--paker-acc,#f97316);outline-offset:1px}#paker-set{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483100;background:rgba(0,0,0,.18);font:15px/1.3 system-ui,sans-serif}#paker-set .ps-box{position:absolute;top:50px;right:12px;width:310px;max-width:calc(100vw - 16px);max-height:calc(100vh - 58px);overflow:auto;box-sizing:border-box;padding:0;border-radius:12px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 12px 40px rgba(0,0,0,.35);text-align:left}#paker-set .ps-box.ps-wide{width:460px}#paker-set .ps-h{display:flex;align-items:center;justify-content:space-between;padding:8px 8px 4px}#paker-set .ps-own{padding:4px 16px 16px;font-size:14px}#paker-set .ps-h .ps-t{display:flex;align-items:center;gap:6px;min-height:40px;padding:0 10px 0 4px;border:0;border-radius:8px;background:none;color:inherit;font:600 16px/1.2 system-ui,sans-serif;cursor:pointer}#paker-set .ps-h .ps-t:hover{background:rgba(127,127,127,.18)}#paker-set .ps-x{margin-left:auto;border:0;background:transparent;color:inherit;font-size:24px;line-height:1;width:40px;height:40px;border-radius:8px;cursor:pointer}#paker-set .ps-x:hover{background:rgba(127,127,127,.2)}#paker-set .ps-r{display:flex;align-items:center;width:100%;min-height:48px;margin:0;padding:0 14px;box-sizing:border-box;border:0;border-radius:0;background:none;color:inherit;font:inherit;line-height:1.25;text-align:left;text-decoration:none;cursor:pointer}#paker-set .ps-main>*+*{border-top:1px solid rgba(127,127,127,.25)}#paker-set .ps-main>.ps-grid{border-top:0}#paker-set .ps-r:hover{background:rgba(127,127,127,.14)}#paker-set .ps-r:focus-visible,#paker-set .ps-grid button:focus-visible,#paker-set .ps-h button:focus-visible{outline:2px solid var(--paker-acc,#f97316);outline-offset:-2px}#paker-set .ps-ri{display:inline-flex;flex:none;width:20px;margin-right:12px;opacity:.75}#paker-set .ps-n{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden}#paker-set .ps-v{display:inline-flex;align-items:center;flex:none;margin-left:10px;white-space:nowrap;font-weight:600;color:var(--paker-acct,light-dark(#9a3412,#fdba74))}#paker-set .ps-v svg{width:16px;height:16px;margin-left:4px}#paker-set [aria-expanded=true] .ps-v svg{transform:rotate(180deg)}#paker-set .ps-part{padding:10px 14px 12px;font-size:14px}#paker-set .ps-part .ps-s{margin:0 0 8px}#paker-set .ps-dir{display:flex;gap:6px}#paker-set .ps-dir button{height:40px;box-sizing:border-box;padding:0 10px;border:1px solid rgba(127,127,127,.4);border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer;white-space:nowrap}#paker-set .ps-dir button:hover:enabled{background:rgba(127,127,127,.18)}#paker-set .ps-dir .ps-path{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;text-align:left;direction:rtl;unicode-bidi:plaintext}#paker-set .ps-dir .ps-path:disabled{cursor:default}#paker-set .ps-seg{display:flex;gap:6px}#paker-set .ps-seg button,#paker-set .ps-grid button{display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid rgba(127,127,127,.4);border-radius:9px;background:transparent;color:inherit;font:inherit;cursor:pointer;text-align:left}#paker-set .ps-seg button,#paker-set .ps-grid button{height:40px;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:hidden;padding:0 8px;gap:7px}#paker-set .ps-seg button span:last-child,#paker-set .ps-grid button span:last-child{overflow:hidden;min-width:0}#paker-set .ps-seg button{flex:1 1 0;justify-content:center}#paker-set button.on{border-color:var(--paker-acc,#f97316);font-weight:600}#paker-set button.on{background:rgba(249,115,22,.18);background:color-mix(in srgb,var(--paker-acc,#f97316) 18%,transparent)}#paker-set .ps-seg button:hover,#paker-set .ps-grid button:hover{background:rgba(127,127,127,.18)}#paker-set .ps-s{margin:16px 0 8px;font-weight:600;opacity:.8}#paker-set .ps-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:2px 10px 10px}#paker-set .ps-grid .ps-sys{grid-column:1/-1}#paker-set .pl-f{display:inline-flex;width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;border:1px solid rgba(127,127,127,.4)}#paker-set .pl-f svg{display:block;width:100%;height:100%}#paker-set .pl-g{align-items:center;justify-content:center;border-color:transparent}@media print{#paker-settings,#paker-set{display:none}}' + '#paker-fav{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}#paker-fav:hover{opacity:1;border-color:var(--paker-acc,#f97316)}#paker-fav:focus-visible{outline:2px solid var(--paker-acc,#f97316);outline-offset:1px}#paker-fav-tip{position:fixed;z-index:2147483000;max-width:min(300px,calc(100vw - 16px));padding:10px 12px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 8px 28px rgba(0,0,0,.35);font:14px/1.35 system-ui,sans-serif}@media print{#paker-fav,#paker-fav-tip{display:none}}' + '#paker-theme{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;box-sizing:border-box;border:2px solid rgba(127,127,127,.45);border-radius:50%;background:transparent;color:inherit;opacity:.85;cursor:pointer}' +
    '#paker-theme:hover{opacity:1;border-color:var(--paker-acc,#f97316)}#paker-theme:focus-visible{outline:2px solid var(--paker-acc,#f97316);outline-offset:1px}' +
    '#paker-bar{position:fixed;top:8px;right:12px;z-index:2000;display:flex;align-items:center;gap:8px;margin:0}html.paker-bar body>header,html.paker-bar body>div>header,html.paker-bar #app>header,html.paker-bar main>header{padding-right:calc(var(--paker-bar-w,88px) + 20px)!important;box-sizing:border-box}@media (max-width:560px){html.paker-bar:not(.paker-head) body{padding-top:52px!important;box-sizing:border-box}html.paker-head body>header,html.paker-head body>div>header,html.paker-head #app>header,html.paker-head main>header{position:sticky;top:0;z-index:1500;min-height:52px;flex-shrink:0}}@media print{#paker-bar{display:none}}@media print{#paker-theme{display:none}}' +
    '#paker-lang{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;margin:0;flex:none;border:2px solid rgba(127,127,127,.45);border-radius:50%;overflow:hidden;background:transparent;color:inherit;cursor:pointer;box-sizing:border-box}#paker-lang svg{display:block;width:100%;height:100%}#paker-lang:hover{border-color:var(--paker-acc,#f97316)}#paker-lang:focus-visible{outline:2px solid var(--paker-acc,#f97316);outline-offset:1px}.paker-has-lang select#lang,.paker-has-lang select#langSel,.paker-has-lang select#langBtn{display:none!important}#paker-lang-pop{position:fixed;z-index:2147483000;max-height:min(90vh,580px);overflow:auto;min-width:190px;padding:4px;border-radius:10px;border:1px solid rgba(127,127,127,.4);background:Canvas;background:light-dark(#fff,#141b2a);color:CanvasText;color:light-dark(#101828,#f3f6fb);box-shadow:0 8px 28px rgba(0,0,0,.35);font:14px/1.2 system-ui,sans-serif}#paker-lang-pop button{display:flex;align-items:center;gap:10px;width:100%;padding:7px 10px;border:0;border-radius:7px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}#paker-lang-pop button:hover{background:rgba(127,127,127,.2)}#paker-lang-pop button.on{background:rgba(249,115,22,.2);font-weight:600}#paker-lang-pop .pl-f{display:inline-flex;width:22px;height:22px;border-radius:50%;overflow:hidden;flex:none;border:1px solid rgba(127,127,127,.4)}#paker-lang-pop .pl-f svg{display:block;width:100%;height:100%}#paker-lang-pop .pl-g{align-items:center;justify-content:center;border-color:transparent}@media print{#paker-lang,#paker-lang-pop{display:none}}';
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
