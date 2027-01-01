/* Paker – wspólny baner na dole aplikacji. GPL-3.0, (C) 2026 PakerSoft (pakersoft.com)
   WZORZEC: poprawiamy tylko wspolne/paker-ads.js w repozytorium strony i przenosimy bez zmian do programów.
   Użycie: <script src="paker-ads.js" data-app="ID-z-apps.json" defer></script>
   Opcje: data-css, data-offline, data-token (IP Scanner)
   Treść i grafiki: banners.json i folder banner/ na stronie pakersoft.com – zmiana tam
   działa we wszystkich programach. Bez ciasteczek: tylko pobranie listy i obrazków. */
(function () {
  'use strict';
  var SRC = 'https://pakersoft.com/banners.json';
  var opt = (document.currentScript && document.currentScript.dataset) || {};
  var SITE = 'https://pakersoft.com/';
  var KEY = 'paker-banners';
  var me = (document.currentScript && document.currentScript.dataset.app) || '';
  var ua = navigator.userAgent;
  var tauri = window.__TAURI__;
  var hostSend = window.PakerHost && window.PakerHost.postMessage ? function (m) { window.PakerHost.postMessage(m); }
    : window.external && typeof window.external.sendMessage === 'function' ? function (m) { window.external.sendMessage(m); } : null;
  var os = /; wv\)/.test(ua) ? 'android'
    : tauri || hostSend || /Electron/.test(ua) ? (/Windows/.test(ua) ? 'windows' : 'linux') : 'web';
  var directOpen = window.PakerAndroid && typeof window.PakerAndroid.openUrl === 'function' ? function (u) { window.PakerAndroid.openUrl(u); }
    : window.paker && typeof window.paker.openUrl === 'function' ? function (u) { window.paker.openUrl(u); } : null;
  var store_ = /PakerPlay/.test(ua); /* wydanie ze Sklepu Google Play: tylko pozycje dostępne w Sklepie */
  /* język strony (14 języków), a gdy go nie ma na liście – angielski */
  /* napis przycisku; patrz fit() */
  var SEE_AT = { pl: 'Zobacz na PakerSoft.com', en: 'See on PakerSoft.com', de: 'Auf PakerSoft.com ansehen', fr: 'Voir sur PakerSoft.com', es: 'Ver en PakerSoft.com', it: 'Vedi su PakerSoft.com', pt: 'Ver em PakerSoft.com', nl: 'Bekijk op PakerSoft.com', cs: 'Zobrazit na PakerSoft.com', sk: 'Zobraziť na PakerSoft.com', uk: 'Переглянути на PakerSoft.com', ru: 'Открыть на PakerSoft.com', tr: 'PakerSoft.com’da gör', zh: '在 PakerSoft.com 查看' };
  var lang = function () { var l = (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0]; return SEE_AT[l] ? l : 'en'; };
  var tx = function (v) { return !v ? '' : typeof v === 'string' ? v : v[lang()] || v.en || v.pl || ''; };
  var https = function (u) { return /^https:\/\//.test(u || '') ? u : ''; };

  /* ikony wbudowane: widać je bez internetu */
  var ICONS = {
    'paker': 'data:image/webp;base64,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',
    'pdf-reader': 'data:image/webp;base64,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',
    'office': 'data:image/webp;base64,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',
    'pdf-editor': 'data:image/webp;base64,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',
    'print-to-pdf': 'data:image/webp;base64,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',
    'qr': 'data:image/webp;base64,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',
    'wifi-scanner': 'data:image/webp;base64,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',
    'battery-info': 'data:image/webp;base64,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',
    'hardcheck': 'data:image/webp;base64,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'
  };

  /* lista wbudowana – gdy nie ma internetu (albo program nie ma do niego dostępu) */
  var FALLBACK = [
    ['paker', {"pl": "Paker by Paker", "en": "Paker by Paker", "de": "Paker by Paker", "fr": "Paker by Paker", "es": "Paker by Paker", "it": "Paker by Paker", "pt": "Paker by Paker", "nl": "Paker by Paker", "cs": "Paker by Paker", "sk": "Paker by Paker", "uk": "Paker by Paker", "ru": "Paker by Paker", "tr": "Paker by Paker", "zh": "Paker by Paker"}, {"pl": "spakuje wszystko", "en": "packs everything", "de": "packt alles", "fr": "compresse tout", "es": "lo comprime todo", "it": "comprime tutto", "pt": "compacta tudo", "nl": "pakt alles in", "cs": "zabalí cokoli", "sk": "zabalí čokoľvek", "uk": "запакує все", "ru": "упакует всё", "tr": "her şeyi paketler", "zh": "什么都能打包"}],
    ['pdf-reader', {"pl": "Czytnik PDF by Paker", "en": "PDF Reader by Paker", "de": "PDF-Leser by Paker", "fr": "Lecteur PDF by Paker", "es": "Lector de PDF by Paker", "it": "Lettore PDF by Paker", "pt": "Leitor de PDF by Paker", "nl": "PDF-lezer by Paker", "cs": "Čtečka PDF by Paker", "sk": "Čítačka PDF by Paker", "uk": "Переглядач PDF by Paker", "ru": "Просмотрщик PDF by Paker", "tr": "PDF Okuyucu by Paker", "zh": "PDF 阅读器 by Paker"}, {"pl": "czyta każdy PDF", "en": "reads any PDF", "de": "liest jedes PDF", "fr": "lit tous les PDF", "es": "lee cualquier PDF", "it": "legge ogni PDF", "pt": "lê qualquer PDF", "nl": "leest elke pdf", "cs": "přečte každé PDF", "sk": "prečíta každé PDF", "uk": "відкриє будь-який PDF", "ru": "откроет любой PDF", "tr": "her PDF’i okur", "zh": "打开任何 PDF"}],
    ['office', {"pl": "Office by Paker", "en": "Office by Paker", "de": "Office by Paker", "fr": "Office by Paker", "es": "Office by Paker", "it": "Office by Paker", "pt": "Office by Paker", "nl": "Office by Paker", "cs": "Office by Paker", "sk": "Office by Paker", "uk": "Office by Paker", "ru": "Office by Paker", "tr": "Office by Paker", "zh": "Office by Paker"}, {"pl": "napisze, policzy i pokaże", "en": "writes, calculates and presents", "de": "schreibt, rechnet und präsentiert", "fr": "écrit, calcule et présente", "es": "escribe, calcula y presenta", "it": "scrive, calcola e presenta", "pt": "escreve, calcula e apresenta", "nl": "schrijft, rekent en presenteert", "cs": "napíše, spočítá a odprezentuje", "sk": "napíše, vypočíta a odprezentuje", "uk": "напише, порахує й покаже", "ru": "напишет, посчитает и покажет", "tr": "yazar, hesaplar ve sunar", "zh": "写作、计算、演示"}],
    ['pdf-editor', {"pl": "Edytor PDF by Paker", "en": "PDF Editor by Paker", "de": "PDF-Editor by Paker", "fr": "Éditeur PDF by Paker", "es": "Editor de PDF by Paker", "it": "Editor PDF by Paker", "pt": "Editor de PDF by Paker", "nl": "PDF-editor by Paker", "cs": "Editor PDF by Paker", "sk": "Editor PDF by Paker", "uk": "Редактор PDF by Paker", "ru": "Редактор PDF by Paker", "tr": "PDF Düzenleyici by Paker", "zh": "PDF 编辑器 by Paker"}, {"pl": "przerobi każdy PDF", "en": "reworks every PDF", "de": "bearbeitet jedes PDF", "fr": "retouche tous les PDF", "es": "transforma cualquier PDF", "it": "rielabora ogni PDF", "pt": "refaz qualquer PDF", "nl": "bewerkt elke pdf", "cs": "předělá každé PDF", "sk": "prerobí každé PDF", "uk": "перероблює будь-який PDF", "ru": "переделает любой PDF", "tr": "her PDF’i yeniden düzenler", "zh": "改造任何 PDF"}],
    ['qr', {"pl": "QR Skaner i Generator by Paker", "en": "QR Scanner and Generator by Paker", "de": "QR-Scanner und -Generator by Paker", "fr": "Scanner et générateur QR by Paker", "es": "Escáner y generador QR by Paker", "it": "Scanner e generatore QR by Paker", "pt": "Leitor e gerador de QR by Paker", "nl": "QR-scanner en -generator by Paker", "cs": "Skener a generátor QR by Paker", "sk": "Skener a generátor QR by Paker", "uk": "Сканер і генератор QR by Paker", "ru": "Сканер и генератор QR by Paker", "tr": "QR Tarayıcı ve Oluşturucu by Paker", "zh": "二维码扫描与生成 by Paker"}, {"pl": "zeskanuje i zrobi każdy kod", "en": "scans and makes every code", "de": "scannt und erstellt jeden Code", "fr": "scanne et crée tous les codes", "es": "escanea y crea cualquier código", "it": "scansiona e crea ogni codice", "pt": "lê e cria qualquer código", "nl": "scant en maakt elke code", "cs": "naskenuje a vytvoří každý kód", "sk": "naskenuje a vytvorí každý kód", "uk": "зчитає та створить будь-який код", "ru": "считает и создаст любой код", "tr": "her kodu tarar ve oluşturur", "zh": "扫描并生成任何二维码"}],
    ['hardcheck', {"pl": "HardCheck by Paker", "en": "HardCheck by Paker", "de": "HardCheck by Paker", "fr": "HardCheck by Paker", "es": "HardCheck by Paker", "it": "HardCheck by Paker", "pt": "HardCheck by Paker", "nl": "HardCheck by Paker", "cs": "HardCheck by Paker", "sk": "HardCheck by Paker", "uk": "HardCheck by Paker", "ru": "HardCheck by Paker", "tr": "HardCheck by Paker", "zh": "HardCheck by Paker"}, {"pl": "sprawdzi sprzęt przed zakupem", "en": "checks hardware before you buy", "de": "prüft Hardware vor dem Kauf", "fr": "vérifie le matériel avant l’achat", "es": "revisa el hardware antes de comprar", "it": "controlla l’hardware prima dell’acquisto", "pt": "verifica o hardware antes da compra", "nl": "controleert hardware vóór aankoop", "cs": "prověří hardware před koupí", "sk": "preverí hardvér pred kúpou", "uk": "перевірить обладнання перед покупкою", "ru": "проверит железо перед покупкой", "tr": "satın almadan önce donanımı kontrol eder", "zh": "购买前检查硬件"}]
  ].filter(function (a) { return a[0] !== me; }).map(function (a) {
    return { id: a[0], title: a[1], text: a[2], url: SITE };
  });

  /* obrazki tylko z naszej strony; ścieżki w banners.json są względne */
  var own = function (u) {
    if (!u) return '';
    u = u.replace(/^https:\/\/jkusa87-art\.github\.io\//, SITE);
    u = /^https?:/.test(u) ? u : SITE + u.replace(/^\//, '');
    return u.indexOf(SITE) === 0 ? u : '';
  };

  function items(data) {
    if (!data || !Array.isArray(data.banners)) return store_ ? [] : FALLBACK;
    return data.banners.filter(function (b) {
      if (b.id && b.id === me) return false;
      if (store_) return !!b.play;
      return !b.platforms || b.platforms.indexOf(os) >= 0;
    }).map(function (b) {
      return { id: b.id, title: b.titles || b.title, text: b.text, icon: b.icon, image: b.image, url: store_ ? b.play : b.url };
    }); /* pusta lista w pliku = banera nie ma */
  }

  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  var turn = (store.get(KEY + '-turn') || 0) + 1; /* jedna pozycja na uruchomienie, bez animacji */
  store.set(KEY + '-turn', turn);

  /* programy z surową polityką treści (CSP) podają data-css="paker-ads.css" i data-offline */
  var css = document.createElement(opt.css ? 'link' : 'style');
  if (opt.css) { css.rel = 'stylesheet'; css.href = opt.css; }
  else css.textContent =
    '#paker-fb{position:fixed;right:10px;bottom:9px;z-index:5;box-sizing:border-box;height:30px;display:flex;align-items:center;gap:6px;padding:0 12px;border:1px solid rgba(128,128,128,.6);border-radius:99px;font-size:13px;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap}#paker-fb[hidden]{display:none}#paker-fb:focus-visible{outline:2px solid var(--brand,#f97316);outline-offset:2px}@media (max-width:640px){#paker-fb{padding:0 9px}#paker-fb span{display:none}}@media print{#paker-fb{display:none}}' +
    '#paker-ad{position:fixed;left:0;right:0;bottom:0;z-index:4;height:48px;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;' +
    'border-top:1px solid rgba(128,128,128,.35);font-size:14px;text-decoration:none;white-space:nowrap;overflow:hidden}' +
    '#paker-ad img{width:32px;height:32px;flex:none}#paker-ad img.wide{width:auto;max-width:100%;height:40px;object-fit:contain}#paker-ad b{min-width:0;flex:0 1 auto;overflow:hidden;text-overflow:ellipsis}' +
    '#paker-ad b,#paker-ad em{color:inherit}' +
    '#paker-ad em{flex:none;font-style:normal;font-weight:700;border:1.5px solid var(--brand,#f97316);border-radius:99px;padding:2px 12px}' +
    'html.paker-ad-on{--paker-ad-h:48px}html.paker-ad-on body{box-sizing:border-box;padding-bottom:48px}' +
    '@media (max-width:480px){#paker-ad{gap:6px;padding:0 8px}#paker-ad em{padding:2px 8px}}' +
    '@media print{#paker-ad{display:none}html.paker-ad-on{--paker-ad-h:0px}html.paker-ad-on body{padding-bottom:0}}' +
    /* telefon bokiem: niższy pasek; znika tylko przy otwartej klawiaturze */
    '@media screen and (max-height:420px) and (min-width:560px){#paker-fb{bottom:2px;height:28px}#paker-ad{height:32px;font-size:13px;gap:8px;padding:0 10px}#paker-ad img{width:22px;height:22px}#paker-ad img.wide{width:auto;height:28px}#paker-ad em{padding:0 10px}html.paker-ad-on{--paker-ad-h:32px}html.paker-ad-on body{padding-bottom:32px}}' +
    '@media screen and (max-height:420px) and (max-width:559px),screen and (max-height:230px){#paker-ad,#paker-fb{display:none}html.paker-ad-on{--paker-ad-h:0px}html.paker-ad-on body{padding-bottom:0}}';
  document.head.appendChild(css);

  var bar = document.createElement('a');
  bar.id = 'paker-ad';
  bar.target = '_blank';
  bar.rel = 'noopener';
  document.body.appendChild(bar);
  /* w oknie programu link otwiera przeglądarka systemowa, nie samo okno */
  function follow(e) {
    if ((!tauri && !hostSend && !directOpen) || e.defaultPrevented) return; /* strona sama przekazuje linki */
    e.preventDefault();
    e.stopPropagation();
    if (tauri) tauri.core.invoke('open_url', { url: this.href });
    else if (directOpen) directOpen(this.href);
    else hostSend(JSON.stringify(opt.token !== undefined ? { cmd: 'link', url: this.href, token: location.pathname.split('/')[1] } : { cmd: 'link', url: this.href }));
  }
  bar.addEventListener('click', follow);

  /* „Prześlij uwagi”: Centrum zgłoszeń, skąd e-mail idzie na pakersoft@gmail.com */
  var FEEDBACK = { pl: 'Prześlij uwagi', en: 'Send feedback', de: 'Feedback senden', fr: 'Envoyer un avis', es: 'Enviar comentarios', it: 'Invia feedback', pt: 'Enviar comentários', nl: 'Feedback sturen', cs: 'Poslat připomínky', sk: 'Poslať pripomienky', uk: 'Надіслати відгук', ru: 'Отправить отзыв', tr: 'Geri bildirim gönder', zh: '发送反馈' };
  var fb = document.createElement('a'), fbText = document.createElement('span');
  fb.id = 'paker-fb';
  fb.target = '_blank';
  fb.rel = 'noopener';
  /* koperta rysowana, a nie znak z czcionki: stoi dokładnie w środku kółka na każdym ekranie */
  var NS = 'http://www.w3.org/2000/svg', env = document.createElementNS(NS, 'svg'), line = document.createElementNS(NS, 'path');
  [['viewBox', '0 0 24 24'], ['width', '17'], ['height', '17'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '2'], ['stroke-linejoin', 'round'], ['stroke-linecap', 'round'], ['aria-hidden', 'true'], ['focusable', 'false']].forEach(function (x) { env.setAttribute(x[0], x[1]); });
  line.setAttribute('d', 'M5 5.5h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM3.7 7l8.3 6 8.3-6'); env.appendChild(line);
  fb.append(env, fbText);
  document.body.appendChild(fb);
  fb.addEventListener('click', follow);
  function feedback() {
    var l = (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0], p = new URLSearchParams({ app: me, lang: l === 'pl' ? 'pl' : 'en' });
    var v = /\s[^\s\/]+\/(\d+\.\d+\.\d+[\w.-]*) Chrome\/\S+ Electron\//.exec(ua);
    if (v) p.set('version', v[1]);
    p.set('platform', { android: 'Android', windows: 'Windows', linux: /Mac/.test(ua) ? 'macOS' : 'Linux' }[os] || 'Web');
    fb.href = SITE + 'feedback/index.html#' + p;
    fbText.textContent = fb.title = FEEDBACK[l] || FEEDBACK.en;
    fb.setAttribute('aria-label', fb.title);
    fb.hidden = bar.style.display === 'none';
    fb.style.color = bar.style.color;
  }

  /* kolory bierzemy ze strony, więc pasek pasuje do motywu jasnego i ciemnego */
  function paint() {
    var els = [document.body, document.documentElement], bg = '';
    for (var i = 0; i < els.length && !bg; i++) {
      var c = getComputedStyle(els[i]).backgroundColor;
      if (c && c !== 'transparent' && !/, 0\)$/.test(c)) bg = c;
    }
    bar.style.background = bg || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#fff';
    bar.style.color = getComputedStyle(document.body).color || '#1d1d1f';
  }

  var current = store.get(KEY);
  function render() {
    var list = items(current), it = list[turn % list.length];
    bar.textContent = '';
    if (document.documentElement.classList.contains('paker-ad-on') !== !!it) document.documentElement.classList.toggle('paker-ad-on', !!it);
    bar.hidden = !it;
    bar.style.display = it ? '' : 'none';
    if (!it) return;
    paint();
    /* The catalogue resolves the advertised id even with a stale or offline feed. */
    bar.href = !store_ && it.id
      ? SITE + '?app=' + encodeURIComponent(it.id)
      : https(it.url) || SITE;
    var wide = own(it.image);
    function text() {
      bar.textContent = '';
      var spare = ICONS[it.id], src = own(it.icon) || spare;
      if (src) {
        var img = document.createElement('img');
        img.alt = '';
        img.onerror = function () { if (spare && img.src !== spare) img.src = spare; else img.remove(); };
        img.src = src;
        bar.appendChild(img);
      }
      [['b', tx(it.title)], ['em', SEE_AT[lang()]]].forEach(function (p) {
        var el = document.createElement(p[0]);
        el.textContent = p[1];
        bar.appendChild(el);
      });
    }
    if (!wide) return text();
    var pic = document.createElement('img'); /* własna grafika na cały pasek */
    pic.className = 'wide';
    pic.alt = tx(it.title);
    pic.onerror = text;
    pic.src = wide;
    bar.appendChild(pic);
  }
  /* Ikona, nazwa programu i „Zobacz na PakerSoft.com” razem na środku. Gdy brakuje miejsca: mniejsze litery,
     nazwa bez „by Paker”, a na końcu sam adres. Ikona jest zawsze. */
  function fit() {
    var em = bar.querySelector('em'), b = bar.querySelector('b'), img = bar.querySelector('img'); if (!em) return;
    var full = b.dataset.full || (b.dataset.full = b.textContent), short = full.replace(/ by Paker$/, '');
    var side = fb.offsetWidth ? fb.offsetWidth + 16 : 0, small = bar.offsetHeight < 40;
    var steps = [[14, full, 1], [14, full], [13, full], [12, full], [13, short], [12, short], [11, short], [13, full, 0, 1], [12, short, 0, 1]]; /* ikona zostaje zawsze */
    steps.some(function (s) {
      bar.style.fontSize = (small ? Math.min(13, s[0]) : s[0]) + 'px';
      bar.style.gap = s[0] < 14 ? '5px' : '';
      b.textContent = s[1];
      if (img) img.style.width = img.style.height = s[0] > 13 || small ? '' : s[0] < 12 ? '22px' : '26px';
      bar.style.paddingRight = side ? side + 'px' : '';
      bar.style.paddingLeft = s[2] ? bar.style.paddingRight : side ? '8px' : ''; /* najpierw dokładnie na środku okna */
      em.textContent = s[3] ? 'PakerSoft.com' : SEE_AT[lang()];
      return bar.scrollWidth <= bar.clientWidth + 1 && b.scrollWidth <= b.clientWidth + 1;
    });
  }
  /* krótki opis pod nazwą w górnej belce (telefon); reszta programów ma go w swoim nagłówku */
  var TAGS = {"audio-discs": {"pl": "zgra, przekonwertuje i nagra płytę", "en": "rips, converts and burns discs", "de": "rippt, konvertiert und brennt Discs", "fr": "extrait, convertit et grave des disques", "es": "extrae, convierte y graba discos", "it": "estrae, converte e masterizza dischi", "pt": "extrai, converte e grava discos", "nl": "ript, converteert en brandt schijven", "cs": "zripuje, převede a vypálí disk", "sk": "zripuje, prevedie a napáli disk", "uk": "скопіює, сконвертує й запише диск", "ru": "скопирует, сконвертирует и запишет диск", "tr": "diski aktarır, dönüştürür ve yazar", "zh": "抓取、转换并刻录光盘"}, "music": {"pl": "Spotify, YouTube Music, TIDAL i muzyka z dysku w jednym programie", "en": "Spotify, YouTube Music, TIDAL and your own files in one app", "de": "Spotify, YouTube Music, TIDAL und eigene Dateien in einem Programm", "fr": "Spotify, YouTube Music, TIDAL et vos fichiers dans un seul programme", "es": "Spotify, YouTube Music, TIDAL y tus archivos en un solo programa", "it": "Spotify, YouTube Music, TIDAL e i tuoi file in un solo programma", "pt": "Spotify, YouTube Music, TIDAL e os seus ficheiros num só programa", "nl": "Spotify, YouTube Music, TIDAL en uw eigen bestanden in één programma", "cs": "Spotify, YouTube Music, TIDAL a vaše soubory v jednom programu", "sk": "Spotify, YouTube Music, TIDAL a vaše súbory v jednom programe", "uk": "Spotify, YouTube Music, TIDAL і ваші файли в одній програмі", "ru": "Spotify, YouTube Music, TIDAL и ваши файлы в одной программе", "tr": "Spotify, YouTube Music, TIDAL ve kendi dosyalarınız tek programda", "zh": "Spotify、YouTube Music、TIDAL 和您自己的文件，尽在一个程序"}, "radio": {"pl": "radio z Polski i ze świata", "en": "radio from your country and the world", "de": "Radio aus Ihrem Land und aller Welt", "fr": "la radio de votre pays et du monde", "es": "radio de tu país y del mundo", "it": "radio dal tuo paese e dal mondo", "pt": "rádio do seu país e do mundo", "nl": "radio uit uw land en de wereld", "cs": "rádio z vaší země i ze světa", "sk": "rádio z vašej krajiny aj zo sveta", "uk": "радіо з вашої країни та світу", "ru": "радио вашей страны и всего мира", "tr": "ülkenizden ve dünyadan radyo", "zh": "本国和全球电台"}, "photo": {"pl": "obejrzy i poprawi każde zdjęcie", "en": "views and fixes any photo", "de": "zeigt und verbessert jedes Bild", "fr": "affiche et retouche toute photo", "es": "ve y retoca cualquier foto", "it": "mostra e ritocca ogni foto", "pt": "vê e retoca qualquer foto", "nl": "bekijkt en verbetert elke foto", "cs": "zobrazí a upraví každou fotku", "sk": "zobrazí a upraví každú fotku", "uk": "покаже й виправить будь-яке фото", "ru": "покажет и исправит любое фото", "tr": "her fotoğrafı gösterir ve düzeltir", "zh": "查看并修饰任何照片"}, "recorder": {"pl": "nagra ekran z dźwiękiem i kamerką", "en": "records your screen with sound and webcam", "de": "nimmt den Bildschirm mit Ton und Webcam auf", "fr": "enregistre l’écran avec son et webcam", "es": "graba la pantalla con sonido y cámara", "it": "registra lo schermo con audio e webcam", "pt": "grava o ecrã com som e câmara", "nl": "neemt je scherm op met geluid en webcam", "cs": "nahraje obrazovku se zvukem a kamerou", "sk": "nahrá obrazovku so zvukom a kamerou", "uk": "записує екран зі звуком і вебкамерою", "ru": "записывает экран со звуком и веб-камерой", "tr": "ekranı ses ve kamerayla kaydeder", "zh": "录制屏幕，包含声音和摄像头"}, "iptv": {"pl": "telewizja internetowa z przewodnikiem TV", "en": "internet TV with a TV guide", "de": "Internet-TV mit TV-Guide", "fr": "la TV par Internet avec guide TV", "es": "TV por Internet con guía de TV", "it": "TV via Internet con guida TV", "pt": "TV pela Internet com guia de TV", "nl": "internet-tv met tv-gids", "cs": "internetová televize s TV průvodcem", "sk": "internetová televízia s TV sprievodcom", "uk": "інтернет-телебачення з телепрограмою", "ru": "интернет-телевидение с телепрограммой", "tr": "TV rehberli internet televizyonu", "zh": "带电视指南的网络电视"}};
  function tagline() {
    var el = TAGS[me] && document.querySelector('header .brand span, header.top h1'); if (el && el.dataset.tag !== tx(TAGS[me])) el.dataset.tag = tx(TAGS[me]);
  }
  /* długa nazwa programu ma się zmieścić razem z „by Paker”: na telefonie litery maleją zamiast być ucięte */
  function nameFit() {
    var el = document.querySelector('header .brand > span, header h1'); if (!el) return;
    /* „by Paker” obok nazwy, mniejszą i spokojniejszą czcionką (wzór: Czytnik PDF by Paker) */
    var end = el.lastChild;
    if (end && end.nodeType === 3 && /\S\s+by Paker\s*$/.test(end.data)) {
      var by = document.createElement('span');
      end.data = end.data.replace(/\s+by Paker\s*$/, ' '); by.className = 'by-paker'; by.textContent = 'by Paker';
      by.style.cssText = 'display:inline!important;font-size:.76em!important;font-weight:500!important;opacity:.7;white-space:nowrap'; el.appendChild(by);
    }
    if (!el.dataset.watched) { el.dataset.watched = '1'; new MutationObserver(function () { nameFit(); }).observe(el, { childList: true }); }
    el.style.removeProperty('font-size');
    if (Math.min(innerWidth, innerHeight) > 480 || !el.clientWidth) return;
    for (var z = parseFloat(getComputedStyle(el).fontSize); z > 11.5 && el.scrollWidth > el.clientWidth + 1; z -= .5) el.style.setProperty('font-size', z - .5 + 'px', 'important');
  }
  /* Standard: pas przy aparacie, pasek stanu i przyciski Androida mają kolor programu. Strona podaje kolory, telefon je maluje. */
  function solid(el) { /* pierwszy pełny kolor tła od tego miejsca w górę; z przejścia kolorów bierzemy pierwszy */
    for (; el; el = el.parentElement) {
      var c = getComputedStyle(el), all = [c.backgroundColor].concat(c.backgroundImage.match(/rgba?\([^)]*\)/g) || []);
      for (var i = 0; i < all.length; i++) { var n = (all[i].match(/[\d.]+/g) || []).map(Number); if (n.length >= 3 && (n.length === 3 || n[3] > .9)) return n[0] << 16 | n[1] << 8 | n[2]; }
    }
    return -1;
  }
  var edgeWas = '';
  function edge() {
    var A = window.PakerEdge; if (!A || !A.look) return;
    var page = solid(document.body), head = null, d = window.devicePixelRatio || 1;
    if (page < 0) page = solid(bar); /* IPTV: pod przezroczystą stroną jest film */
    if (page < 0) return;
    function tell(a, b, c, e, f) { var k = [a, b, c, e, f].join(); if (k !== edgeWas) { edgeWas = k; A.look(a, b, c, e, f); } }
    if (window.PakerEdgeOver) { tell.apply(null, window.PakerEdgeOver); return; } /* okno Androida nad stroną (Pomoc Zdalna: Home Assistant) */
    if (document.fullscreenElement || document.documentElement.classList.contains('fsmode')) { tell(0, 0, 0, -1, 0); return; }
    /* pełnoekranowa zasłona, na przykład wybór języka przy pierwszym uruchomieniu */
    for (var o = document.elementFromPoint(3, innerHeight / 2); o && o !== document.body && o !== document.documentElement; o = o.parentElement) {
      var q = o.getBoundingClientRect();
      if (getComputedStyle(o).position === 'fixed' && q.top <= 1 && q.width >= innerWidth - 2 && q.height >= innerHeight - 2) { var n = solid(o); if (n >= 0 && opaque(o)) { tell(n, 0, n, -1, n); return; } break; }
    }
    document.querySelectorAll('header').forEach(function (h) { var r = h.getBoundingClientRect(); if (!head && r.height && r.top < 12 && r.width > innerWidth * .8) head = h; });
    var hc = head ? solid(head) : page, r = bar.getBoundingClientRect(), on = r.height > 0;
    if (hc < 0) hc = page;
    tell(hc, head ? head.getBoundingClientRect().bottom * d : 0, page, on ? r.top * d : -1, on ? solid(bar) : page);
  }
  function opaque(el) { var n = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) || []).map(Number); return n.length === 3 || n[3] > .9 || /gradient/.test(getComputedStyle(el).backgroundImage); }
  if (window.PakerEdge) { document.addEventListener('click', function () { setTimeout(edge, 350); }, true); setInterval(edge, 2000); }
  window.PakerEdgeNow = function () { edge(); };
  var edgeT; function edgeSoon() { if (window.PakerEdge) { clearTimeout(edgeT); edgeT = setTimeout(edge, 60); } }
  function update() { render(); feedback(); fit(); tagline(); nameFit(); edgeSoon(); }
  update();
  window.addEventListener('resize', function () { feedback(); fit(); nameFit(); edgeSoon(); });
  window.addEventListener('load', edgeSoon); document.addEventListener('fullscreenchange', edgeSoon);
  css.addEventListener('load', function () { feedback(); fit(); edgeSoon(); }); /* arkusz może dojść później */
  if (window.ResizeObserver) { var sized = new ResizeObserver(function () { fit(); }); sized.observe(fb); sized.observe(bar); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fit(); nameFit(); });
  var app = document.getElementById('app'); if (app) new MutationObserver(function () { tagline(); nameFit(); edgeSoon(); }).observe(app, { childList: true });
  var watch = new MutationObserver(update);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme', 'class'] });
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  if (window.matchMedia) {
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    if (dark.addEventListener) dark.addEventListener('change', update);
  }
  if (opt.offline === undefined) fetch(SRC, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (d) { current = d; store.set(KEY, d); update(); }
  }).catch(function () {});
})();
/* >>> pilot telewizora (paker-pilot.js) */
/* Klawiatura telewizora – litery pod strzałkami pilota zamiast klawiatury systemowej, taka sama jak w szukaniu w Całe Twoje Wideo.
   Działa tylko na telewizorze (albo gdy ktoś chodzi po programie strzałkami): OK na polu tekstowym ją otwiera, Wstecz zamyka.
   Układ jak w telefonie: pasek z polskimi literami, cztery rzędy, emoji, przecinek, spacja, kropka i Enter. Przytrzymany OK pokazuje odmiany litery.
   Opcje (strzałka na początku paska): układ, przezroczystość i miejsce. Okno przesuwa się palcem albo myszą za pasek z tekstem, a pilotem przyciskiem ✥.
   Pole zostaje zaznaczone, a program dostaje zwykłe zdarzenia „input”, „change” i Enter, więc nic w nim nie trzeba zmieniać.
   Chiński zostaje przy klawiaturze systemowej (znaki wybiera się z listy). Pole albo stronę wyłącza data-klawiatura="off". */
(function () {
  'use strict';
  if (window.PakerKlawiatura || !window.addEventListener) return;
  var H = document.documentElement, UA = navigator.userAgent, D = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  /* spacja, wyczyść, szukaj, gotowe, dalej, układ, przezroczystość, miejsce, opcje */
  var TXT = { pl: 'Spacja|Wyczyść|Szukaj|Gotowe|Dalej|Układ|Przezroczystość|Miejsce|Opcje', en: 'Space|Clear|Search|Done|Next|Layout|Transparency|Position|Options', de: 'Leerzeichen|Leeren|Suchen|Fertig|Weiter|Layout|Transparenz|Position|Optionen', fr: 'Espace|Effacer|Rechercher|OK|Suivant|Disposition|Transparence|Position|Options', es: 'Espacio|Borrar|Buscar|Listo|Siguiente|Distribución|Transparencia|Posición|Opciones', it: 'Spazio|Cancella|Cerca|Fine|Avanti|Disposizione|Trasparenza|Posizione|Opzioni', pt: 'Espaço|Limpar|Pesquisar|Concluir|Seguinte|Disposição|Transparência|Posição|Opções', nl: 'Spatie|Wissen|Zoeken|Klaar|Volgende|Indeling|Doorzichtigheid|Plaats|Opties', cs: 'Mezera|Vymazat|Hledat|Hotovo|Další|Rozložení|Průhlednost|Umístění|Možnosti', sk: 'Medzera|Vymazať|Hľadať|Hotovo|Ďalej|Rozloženie|Priehľadnosť|Umiestnenie|Možnosti', uk: 'Пробіл|Очистити|Шукати|Готово|Далі|Розкладка|Прозорість|Розташування|Параметри', ru: 'Пробел|Очистить|Найти|Готово|Далее|Раскладка|Прозрачность|Расположение|Параметры', tr: 'Boşluk|Temizle|Ara|Bitti|İleri|Düzen|Saydamlık|Konum|Seçenekler' };
  var MORE = { pl: 'ąćęłńóśźż', de: 'äöüß', fr: 'àâæçéèêëîïôœùûüÿ', es: 'áéíñóúü¿¡', it: 'àèéìòù', pt: 'áâãàçéêíóôõú', nl: 'áéëïóöü', cs: 'áčďéěíňóřšťúůýž', sk: 'áäčďéíĺľňóôŕšťúýž', tr: 'çğıöşü' };
  var CYR = { ru: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя', uk: 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя' };
  /* układ jak w telefonie: litery tam, gdzie zawsze, cyfry i znaki na osobnych stronach */
  var QWE = { '': 'qwertyuiop|asdfghjkl|zxcvbnm', de: 'qwertzuiop|asdfghjkl|yxcvbnm', fr: 'azertyuiop|qsdfghjklm|wxcvbn' }, CYQ = { ru: 'йцукенгшщзхъ|фывапролджэё|ячсмитьбю', uk: 'йцукенгшщзхї|фівапролджєґ|ячсмитьбю' }; QWE.cs = QWE.sk = QWE.de;
  var QNUM = '1234567890|@#$&_-()=%|"*\':/!?+', QSYM = '~`|^[]{}<>|€£§°;\\„”«»|–…¿¡•×÷';
  var EMO = '😀😂🙂😉😍😘😎🤔😢😭😡👍👎👏🙏💪👋🤝✌👌🎉🎂🎄🎁🌹🔥⭐✅❤', BRAND = 'Paker';
  /* odmiany po przytrzymaniu: znaki narodowe języka i interpunkcja pod kropką i przecinkiem */
  function kinds(c) { if (c === '.') return ',!?:;…'; if (c === ',') return ';:\'"-'; var m = MORE[lang()] || ''; return Array.from(m).filter(function (x) { return x !== c && ({ 'ł': 'l', 'ß': 's', 'æ': 'a', 'œ': 'o', 'ı': 'i', '¿': '?', '¡': '!' }[x] || x.normalize('NFD').charAt(0)) === c; }).join(''); }
  function addr(e) { return /^(url|email)$/.test(e.type) || /^(url|email)$/.test(e.getAttribute('data-kl')); }
  var ABC = "abcdefghijklmnopqrstuvwxyz-'", NUM = '1234567890@.,:/_-?!&=+#%()"\'', SYM = ';*$~^[]{}<>\\|`€£§°';
  var el = null, host = null, root = null, text = '', page = 'abc', up = 0, sel = null, dpad = false, swallow = false, self = false, undo = null, hand = 0, later = null, view = false, auto = 'bl', vars = null, held = false, mv = false;
  var set = { q: 1, a: 50, at: '', v: 2 }; try { var old = JSON.parse(localStorage.getItem('paker-klawiatura') || '{}'); set.q = old.v === 2 && old.q === 0 ? 0 : 1; /* od wersji 2 układ jak w telefonie jest domyślny */ if (old.a >= 0 && old.a <= 80) set.a = +old.a; if (/^([tb][lcr]|xy)$/.test(old.at)) set.at = old.at; if (Array.isArray(old.xy) && old.xy[0] >= 0 && old.xy[0] <= 1 && old.xy[1] >= 0 && old.xy[1] <= 1) set.xy = old.xy; else if (set.at === 'xy') set.at = ''; } catch (e) { /* brak pamięci */ }
  function keep() { try { localStorage.setItem('paker-klawiatura', JSON.stringify(set)); } catch (e) { /* brak pamięci */ } }

  function lang() { var l = ''; try { l = localStorage.getItem('paker-lang') || ''; } catch (e) { /* brak pamięci */ } l = (/^[a-z]{2}$/.test(l) ? l : H.lang || navigator.language || 'en').slice(0, 2).toLowerCase(); return l; }
  function tv() {
    if (window.PakerTv != null) return !!window.PakerTv;
    if (H.classList.contains('tv') || /Tizen|Web0S|webOS|Smart-?TV|\bTV\b|AFT[A-Z]|BRAVIA|CrKey/i.test(UA)) return true;
    return /Android/.test(UA) && (dpad || (!navigator.maxTouchPoints && !matchMedia('(any-pointer:coarse)').matches));
  }
  function field(e) {
    if (!e || !e.tagName || e.disabled || (e.readOnly && !e.hasAttribute('data-kl-ro')) || !/^(INPUT|TEXTAREA)$/.test(e.tagName)) return false;
    if (e.tagName === 'INPUT' && !/^(text|search|url|email|tel|number|password)$/.test(e.type)) return false;
    return lang() !== 'zh' && !e.closest('[data-klawiatura=off]');
  }
  /* Pole nie wywołuje klawiatury systemowej. Na czas zaznaczenia jest tylko do odczytu: inaczej telewizor uważa, że ktoś pisze, i jego klawiatura zabiera przycisk OK z pilota. */
  function quiet(e) { if (!e.hasAttribute('data-kl')) { e.setAttribute('data-kl', e.getAttribute('inputmode') || ''); e.setAttribute('inputmode', 'none'); } if (!e.readOnly) { e.setAttribute('data-kl-ro', ''); e.readOnly = true; } }
  function free(e) { if (e.hasAttribute && e.hasAttribute('data-kl-ro')) { e.removeAttribute('data-kl-ro'); e.readOnly = false; } }
  function loud(e) { free(e); if (e.hasAttribute && e.hasAttribute('data-kl')) { var m = e.getAttribute('data-kl'); if (m) e.setAttribute('inputmode', m); else e.removeAttribute('inputmode'); e.removeAttribute('data-kl'); } }

  /* ---------- pole ---------- */
  function live() { /* program potrafi narysować pole od nowa w czasie pisania */
    if (el && el.isConnected) return el;
    var a = document.activeElement, n = el && el.id && document.getElementById(el.id); el = field(n) ? n : field(a) ? a : null;
    if (el) { quiet(el); if (document.activeElement !== el) el.focus({ preventScroll: true }); } return el;
  }
  function put(v) {
    var e = live(); if (!e) { close(); return; } var max = e.maxLength; if (max > 0) v = Array.from(v).slice(0, max).join(''); text = v;
    Object.getOwnPropertyDescriptor(e.tagName === 'INPUT' ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype, 'value').set.call(e, v);
    var ev; try { ev = new InputEvent('input', { bubbles: true, inputType: 'insertText' }); } catch (x) { ev = new Event('input', { bubbles: true }); }
    e.dispatchEvent(ev); if (!el) return; e = live(); if (e && e.type !== 'number' && e.value !== text) text = e.value; line();
  }
  function type(c) { put(text + (up ? (lang() === 'tr' && c === 'i' ? 'İ' : c.length === 1 && c !== 'ß' ? c.toUpperCase() : c) : c)); if (up === 1) { up = 0; keys(); } }
  function fields(e) { var b = e.form || e.closest('[role=dialog],dialog,#dlg,.dlg,.modal,.mbox'); return b ? Array.from(b.querySelectorAll('input,textarea')).filter(function (x) { return field(x) && x.getClientRects().length; }) : [e]; }
  function following(e) { var l = fields(e); return l[l.indexOf(e) + 1] || null; }
  function searching(e) { return e.type === 'search' || e.getAttribute('enterkeyhint') === 'search' || /search|szuk|find|query/i.test([e.id, e.name, e.className, e.placeholder, e.getAttribute('role'), e.getAttribute('aria-label')].join(' ')) || /^q$/i.test(e.id || e.name || ''); }
  function done() {
    var e = live(), n = e && following(e); if (!e) { close(); return; } close();
    if (hand) { later = function () { finish(e, n); }; setTimeout(run, 400); } else finish(e, n); /* najpierw cofa się nasz krok w historii, dopiero potem program dostaje Enter */
  }
  function run() { var f = later; later = null; if (f) f(); }
  /* Formularz wysyła się jak po Enter. W okienkach pierwszy bywa „Anuluj” albo „Usuń”, więc tam wciskamy tylko przycisk, który na pewno zatwierdza. */
  function submit(f) {
    if (f.method !== 'dialog') { f.requestSubmit(); return; }
    var b = Array.from(f.elements).filter(function (x) { return x.type === 'submit' && !x.disabled && x.getClientRects().length; }), ok = b.filter(function (x) { return /^(ok|yes|save)$/i.test(x.value) || /(^|\s)(pri|primary)(\s|$)/.test(x.className); })[0] || (b.length === 1 ? b[0] : null); if (ok) f.requestSubmit(ok);
  }
  function finish(e, n) {
    e.dispatchEvent(new Event('change', { bubbles: true }));
    if (n) { quiet(n); n.focus(); if (window.PakerPilot && window.PakerPilot.active()) window.PakerPilot.focus(n); return; }
    if (e.tagName === 'TEXTAREA' || !e.isConnected) return;
    var o = { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }; self = true;
    try { var go = e.dispatchEvent(new KeyboardEvent('keydown', o)); if (go) go = e.dispatchEvent(new KeyboardEvent('keypress', o)); e.dispatchEvent(new KeyboardEvent('keyup', o)); if (go && e.isConnected && e.form && e.form.requestSubmit && !(e.closest('dialog') && !e.closest('dialog').open)) submit(e.form); } finally { self = false; }
  }

  /* ---------- wygląd: osobne drzewo, żeby style programu nic nie psuły ---------- */
  var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:Roboto,"Segoe UI",system-ui,sans-serif}.p{position:fixed;z-index:2147483600;width:max-content;max-width:98vw;padding:.9em;border-radius:1.2em;background:rgba(15,15,15,var(--a));color:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.28),0 1em 3.5em rgba(0,0,0,calc(var(--a)*.75))}i,.q span{text-shadow:0 0 .2em #000,0 0 .45em #000,0 1px 2px #000}svg{filter:drop-shadow(0 0 2px #000)}'
    + '.q{display:flex;align-items:center;height:2.7em;width:0;min-width:100%;padding:0 1.1em;margin-bottom:.7em;border-radius:1.35em;background:rgba(24,24,24,var(--b));color:#d2d2d2;overflow:hidden;touch-action:none}.q span{font-size:1.15em;white-space:pre;flex:none;max-width:100%}.q.v{color:#fff}.q.v.r{justify-content:flex-end}.q.v span:after{content:"";display:inline-block;width:2px;height:1.1em;margin-left:3px;background:#ff7a1a;vertical-align:-.18em}'
    + '.g{display:flex;justify-content:space-between;gap:.7em}.l{display:grid;grid-template-columns:repeat(var(--n),2.9em);grid-auto-rows:2.6em;gap:.22em;align-content:start;min-height:11.06em}.s{display:grid;grid-auto-rows:2.6em;gap:.22em;align-content:start}.b{display:flex;gap:.5em;margin-top:.55em}'
    + 'button{border:0;margin:0;padding:0;border-radius:.6em;background:none;color:inherit;cursor:pointer;outline:0;display:grid;place-items:center}button i{font-style:normal;font-size:1.25em;font-weight:500}.s button,.b button,.o button{background:rgba(48,48,48,var(--b))}.s button{width:4em}.s i{font-size:.95em}.on{box-shadow:inset 0 0 0 2px #ff7a1a}.b button{flex:1;height:2.7em}.b .opt{flex:0 0 2.9em}.b i{font-size:.95em;white-space:nowrap}.b .go{background:#ff7a1a;color:#1b1206}.b .go i{font-weight:600;text-shadow:none}svg{width:1.5em;height:1.5em}'
    + '.t{--u:1.62em;flex-direction:column;gap:.36em;width:calc(var(--n)*var(--u) - .36em)}.r{display:flex;gap:.36em;justify-content:center}.r button{flex:none;font-size:1em;height:2.8em;background:rgba(42,42,42,var(--b));border-radius:.5em}.r i{font-size:1.5em;font-weight:400}.r .sm i{font-size:1.05em;white-space:nowrap}.r .sp{align-items:end;padding-bottom:.45em}.r .sp i{font-size:.72em;opacity:.7}.r .em i{font-size:1.35em;text-shadow:none}.r .dot{position:relative}.r .dot b{position:absolute;top:.35em;left:0;right:0;font-size:.72em;font-weight:400;opacity:.7;text-align:center}.r button.f{background:#fff;color:#0f0f0f}'
    + '.h{display:flex;align-items:center;height:2.3em;margin-bottom:.1em}.h button{flex:1 1 0;min-width:0;height:2.1em;font-size:1em}.h i{font-size:1.35em;font-weight:400}.h .w i{font-size:1em}.h .opt{flex:0 0 2.6em}.h .opt svg{width:1.2em;height:1.2em}.h .vr{background:rgba(70,70,70,var(--b))}.h button.f{background:#fff;color:#0f0f0f}.q{position:relative;padding-right:2.6em}.q svg{position:absolute;right:.8em;top:.85em;width:1em;height:1em;opacity:.7}.mv{outline:3px solid #ff7a1a;outline-offset:2px}'
    + '.o{display:grid;grid-template-columns:max-content auto;gap:.45em 1em;align-items:center;min-height:11.06em;width:100%}.o>span{font-size:.95em;text-shadow:0 0 .2em #000,0 0 .45em #000}.o div{display:flex;gap:.4em;align-items:center;justify-content:flex-end}.o button{height:2.5em;padding:0 .9em;min-width:2.9em}.o i{font-size:.95em}.o b{min-width:3.2em;text-align:center;font-weight:600;text-shadow:0 0 .2em #000,0 0 .45em #000}.o .w{display:grid;grid-template-columns:repeat(4,2.9em);justify-content:end}.o .w button{height:1.9em;padding:0}.o .w .mvb{grid-column:4;grid-row:1}'
    + 'button.f,.s button.f,.b button.f,.o button.f{background:#fff;color:#0f0f0f}button.f i{text-shadow:none}button.f svg{filter:none}';
  function node(tag, cls, into) { var n = document.createElement(tag); if (cls) n.className = cls; if (into) into.appendChild(n); return n; }
  function draw(d) { var N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'), p = document.createElementNS(N, 'path'); s.setAttribute('viewBox', '0 0 24 24'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.8'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); s.appendChild(p); return s; }
  function key(into, id, label, cls) { var b = node('button', cls, into); b.type = 'button'; b.tabIndex = -1; b.setAttribute('data-k', id); if (typeof label === 'string') node('i', '', b).textContent = label; else b.appendChild(label); return b; }
  function pages() { return (CYR[lang()] ? ['cyr'] : []).concat(['abc', 'num', 'sym']); }
  function options(P, t) {
    var o = node('div', 'g', P), a = node('div', 'o', o), now = set.at || auto;
    node('span', '', a).textContent = t[5]; var b = node('div', '', a); key(b, 'q1', (CYR[lang()] ? CYQ : QWE)[lang()] ? (CYR[lang()] ? CYQ : QWE)[lang()].slice(0, 6).toUpperCase() : 'QWERTY', set.q ? 'on' : ''); key(b, 'q0', 'A–Z', set.q ? '' : 'on');
    node('span', '', a).textContent = t[6]; b = node('div', '', a); key(b, 'a-', '−'); node('b', '', b).textContent = set.a + '%'; key(b, 'a+', '+');
    node('span', '', a).textContent = t[7]; b = node('div', 'w', a); ['tl', 'tc', 'tr', 'bl', 'bc', 'br'].forEach(function (k) { key(b, 'p' + k, { tl: '↖', tc: '↑', tr: '↗', bl: '↙', bc: '↓', br: '↘' }[k], now === k ? 'on' : ''); }); key(b, 'mv', '✥', now === 'xy' ? 'on mvb' : 'mvb');
  }
  /* miejsce i przezroczystość okna; litery i zaznaczony klawisz zawsze zostają wyraźne */
  function place() {
    var p = root.querySelector('.p'), k = set.at || auto, a = 1 - set.a / 100, st = p.style; ['left', 'right', 'top', 'bottom', 'transform'].forEach(function (n) { st[n] = ''; });
    if (k === 'xy' && set.xy) { st.left = Math.max(0, innerWidth - p.offsetWidth) * set.xy[0] + 'px'; st.top = Math.max(0, innerHeight - p.offsetHeight) * set.xy[1] + 'px'; } else {
    st[k.charAt(0) === 't' ? 'top' : 'bottom'] = '.9em'; if (k.charAt(1) === 'c') { st.left = '50%'; st.transform = 'translateX(-50%)'; } else st[k.charAt(1) === 'l' ? 'left' : 'right'] = '.9em'; }
    st.setProperty('--a', a); st.setProperty('--b', Math.min(1, a + .12));
  }
  function keys() {
    var l = lang(), t = (TXT[l] || TXT.en).split('|'), P = root.querySelector('.p'), kept = sel && sel.getAttribute('data-k'), pl = pages(), nx = pl[(pl.indexOf(page) + 1) % pl.length], e = el;
    ['.h', '.g', '.b'].forEach(function (c) { var o = P.querySelector(c); if (o) o.remove(); });
    var gear = 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5M8 14.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5', back = 'M9 5h12v14H9l-6-7zM12.5 9.5l5 5M17.5 9.5l-5 5', shift = 'M12 4l8 8h-4.5v7h-7v-7H4z', label = page === 'more' ? (set.q ? '123' : 'abc') : { cyr: 'АБВ', abc: 'ABC', num: '123', sym: '{&=' }[nx], goes = following(e) ? t[4] : searching(e) ? t[2] : t[3];
    if (set.q && !view) { phone(P, l, t, label, goes, [gear, back, shift]); choose(kept); place(); return; }
    if (view) options(P, t); else {
      var g = node('div', 'g', P), L = node('div', 'l', g), S = node('div', 's', g); L.style.setProperty('--n', 7);
      Array.from(page === 'cyr' ? CYR[l] : page === 'num' ? NUM : page === 'sym' ? SYM : page === 'more' ? MORE[l] : ABC).forEach(function (c) { key(L, 'c' + c, up && c !== 'ß' ? c.toUpperCase() : c); });
      key(S, 'del', draw(back)); key(S, 'set', label);
      if (MORE[l] && page !== 'more') key(S, 'more', MORE[l].slice(0, 2)); if (page !== 'num' && page !== 'sym') key(S, 'up', draw(shift), up ? 'on' : '');
    }
    var B = node('div', 'b', P); key(B, 'opt', draw(view ? 'M5 12l5 5L20 7' : gear), 'opt').setAttribute('aria-label', t[8]);
    if (!view) { if (e.tagName === 'TEXTAREA') key(B, 'nl', '↵'); key(B, 'c ', t[0]); key(B, 'clr', t[1]); key(B, 'go', goes, 'go'); }
    choose(kept); place();
  }
  function choose(kept) {
    var all = list(); pick(all.filter(function (b) { return b.getAttribute('data-k').toLowerCase() === (kept || '').toLowerCase(); })[0] || (set.q && !view ? at('ca') || at('cф') || at('c1') || at('c~') || at('c😀') : null) || all[0]);
  }
  /* pasek i cztery rzędy jak w telefonie: litery z wcięciem, Shift i cofanie po bokach, emoji, długa spacja i Enter; szerokości w połówkach klawisza */
  function strip(P, l, t) {
    var h = node('div', 'h', P), web = addr(el), c = vars ? Array.from(vars.of) : web ? ['@', '.com', '.' + (/^(pl|de|fr|es|it|pt|nl|cs|sk|tr|ru)$/.test(l) ? (l === 'cs' ? 'cz' : l) : l === 'uk' ? 'ua' : 'net'), 'www.', '/', '-', '_'] : Array.from(MORE[l] || '-\'"?!:()');
    key(h, 'opt', draw('M6 15l6-6 6 6'), 'opt').setAttribute('aria-label', t[8]); c.forEach(function (x) { key(h, (vars ? 'v' : 'c') + x, up && x !== 'ß' && x.length === 1 ? x.toUpperCase() : x, (vars ? 'vr' : '') + (x.length > 1 ? ' w' : '')); });
  }
  function phone(P, l, t, label, goes, ico) {
    if (page === 'more') page = pages()[0]; strip(P, l, t);
    var g = node('div', 'g', P), W = CYR[l] ? 24 : 20, letters = page === 'abc' || page === 'cyr', emo = page === 'emo', E = Array.from(EMO), rows = emo ? [E.slice(0, 10), E.slice(10, 20), E.slice(20, 29)] : (page === 'cyr' ? CYQ[l] : page === 'num' ? QNUM : page === 'sym' ? QSYM.replace('`|^', '`¦^') : QWE[l] || QWE['']).split('|').map(function (r) { return Array.from(r.replace('¦', '|')); });
    g.className = 'g t'; g.style.setProperty('--n', W);
    function row(n) { var d = node('div', 'r', g); return function (id, lab, w, cls) { var b = key(d, id, lab, cls || ''); b.style.width = 'calc(' + w + ' * var(--u) - .36em)'; return b; }; }
    rows.forEach(function (r, i) {
      var put = row(i), side = Math.min((W - r.length * 2) / 2, 3), wide = Math.min(side, 2.6), gap = 'calc(' + (side - wide) + ' * var(--u))', b;
      if (i === 2 && !emo) { b = letters ? put('up', draw(ico[2]), wide, up ? 'on' : '') : put('set', label, wide, 'sm'); b.style.marginRight = gap; }
      r.forEach(function (c) { put('c' + c, up && c !== 'ß' ? c.toUpperCase() : c, 2, emo ? 'em' : ''); });
      if (i === 2) { b = put('del', draw(ico[1]), emo ? 2 : wide); if (!emo) b.style.marginLeft = gap; }
    });
    var put = row(3), area = el.tagName === 'TEXTAREA', first = pages()[0], b, plain = addr(el) || /^(password|number|tel)$/.test(el.type);
    if (letters) put('set', label, 2, 'sm'); else put('abc', first === 'cyr' ? 'АБВ' : 'abc', 2, 'sm');
    if (plain) put('c@', '@', 2); else put('emo', draw('M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M8.8 9.6v.4M15.2 9.6v.4M7.8 14c1 1.7 2.5 2.5 4.2 2.5s3.2-.8 4.2-2.5'), 2, emo ? 'on' : '');
    put('c,', ',', 2); b = put('c ', BRAND, W - 11 - (area ? 2 : 0), 'sp'); b.setAttribute('aria-label', t[0]); b = put('c.', '.', 2, 'dot'); node('b', '', b).textContent = ',!?'; if (area) put('nl', '↵', 2);
    put('go', draw(goes === t[2] ? 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L20.5 20.5' : goes === t[4] ? 'M4 12h15M13 6l6 6-6 6' : 'M4.5 13l5 4.5L20 6.5'), 3).setAttribute('aria-label', goes);
  }
  /* przytrzymany klawisz: jego odmiany pojawiają się na pasku i zastępują wpisany znak */
  function hold(b, typed) {
    var k = b.getAttribute('data-k'), c = k.slice(1).toLowerCase(), v = set.q && !view && k.charAt(0) === 'c' && c.length === 1 ? kinds(c) : ''; if (!v) return false;
    held = true; vars = { of: v, k: k, typed: typed }; keys(); pick(at('v' + Array.from(v)[0])); return true;
  }
  function variant(c) { var v = vars, was = v.typed ? Array.from(text) : null, big = was && was.length && was[was.length - 1] !== was[was.length - 1].toLowerCase(); vars = null; if (was) text = was.slice(0, -1).join(''); put(text + (big || up ? c.toUpperCase() : c)); if (up === 1) up = 0; keys(); pick(at(v.k)); }
  function line() {
    if (!root || !el) return; var q = root.querySelector('.q'), s = q.firstChild; s.textContent = text ? (el.type === 'password' ? text.replace(/[^]/g, '•') : text.replace(/\n/g, ' ↵ ')) : el.placeholder || el.getAttribute('aria-label') || '';
    q.className = 'q' + (text ? ' v' : ''); s.style.maxWidth = text ? 'none' : ''; if (text && s.offsetWidth > q.clientWidth - 40) q.className += ' r';
  }
  function list() { return Array.from(root.querySelectorAll('button')); }
  function pick(b) { if (!b) return; if (sel) sel.classList.remove('f'); sel = b; b.classList.add('f'); }
  function at(k) { return list().filter(function (b) { return b.getAttribute('data-k') === k; })[0]; }
  function spot(x, y) { var p = root.querySelector('.p'), w = innerWidth - p.offsetWidth, h = innerHeight - p.offsetHeight, f = function (v, m) { return m > 0 ? Math.max(0, Math.min(1, v / m)) : 0; }; set.at = 'xy'; set.xy = [f(x, w), f(y, h)]; }
  function still() { mv = false; root.querySelector('.p').classList.remove('mv'); keep(); keys(); pick(at('mv')); }
  function move(d) {
    if (mv) { var z = root.querySelector('.p').getBoundingClientRect(), n = innerHeight * .04; spot(z.left + d[0] * n, z.top + d[1] * n); place(); return; }
    var r = sel.getBoundingClientRect(), win = null, low = 1e9;
    list().forEach(function (b) {
      if (b === sel) return; var q = b.getBoundingClientRect(), gap, side;
      if (d[0]) { gap = d[0] > 0 ? q.left - r.right : r.left - q.right; side = Math.abs(q.top + q.bottom - r.top - r.bottom) / 2; if (side > r.height * .6) return; }
      else { gap = d[1] > 0 ? q.top - r.bottom : r.top - q.bottom; side = Math.max(0, Math.max(q.left, r.left) - Math.min(q.right, r.right)) + Math.abs(q.left + q.right - r.left - r.right) * .05; }
      if (gap < -4) return; var c = Math.max(0, gap) * 3 + side; if (c < low) { low = c; win = b; }
    });
    pick(win);
  }
  var since = 0;
  function press(b, rep) {
    var k = b.getAttribute('data-k'); if (held && rep) return; held = false; if (!rep) since = Date.now(); else if (k !== 'del') { if (Date.now() - since > 450) hold(b, true); return; }
    if (k.charAt(0) === 'v') { variant(k.slice(1)); return; } if (vars) { vars = null; if (k !== 'opt') { keys(); b = at(k) || b; pick(b); } }
    if (k.charAt(0) === 'c' && k !== 'clr') type(k.slice(1)); else if (k === 'del') put(Array.from(text).slice(0, -1).join('')); else if (k === 'clr') put(''); else if (k === 'nl') put(text + '\n');
    else if (k === 'up') { up = (up + 1) % 3; keys(); } else if (k === 'abc') { page = pages()[0]; keys(); } else if (k === 'more') { if (page === 'more') { page = pages()[0]; keys(); } else { page = 'more'; keys(); pick(list()[0]); } } else if (k === 'set') { var p = pages(); page = page === 'more' ? (set.q ? 'num' : 'abc') : p[(p.indexOf(page) + 1) % p.length]; keys(); } else if (k === 'go') done();
    else if (k === 'emo') { page = page === 'emo' ? pages()[0] : 'emo'; up = 0; keys(); }
    else if (k === 'mv') { mv = true; root.querySelector('.p').classList.add('mv'); }
    else if (k === 'opt') { view = !view; keys(); if (!view) pick(at('opt')); } else if (k === 'q0' || k === 'q1') { set.q = +k.charAt(1); if (page === 'emo') page = pages()[0]; keep(); keys(); }
    else if (k === 'a-' || k === 'a+') { set.a = Math.max(0, Math.min(80, set.a + (k === 'a+' ? 10 : -10))); keep(); keys(); } else if (/^p[tb][lcr]$/.test(k)) { set.at = k.slice(1); keep(); place(); keys(); }
  }

  /* ---------- otwieranie i Wstecz ---------- */
  function open(e) {
    if (el) return; el = e; quiet(e); text = e.value; up = 0; sel = null; view = false; vars = null; held = mv = false; auto = 'bl'; var m = e.getAttribute('data-kl');
    page = /^(number|tel)$/.test(e.type) || /^(numeric|decimal|tel)$/.test(m) ? 'num' : pages()[0]; if (page === 'cyr' && (/^(url|email|password)$/.test(e.type) || /^(url|email)$/.test(m))) page = 'abc';
    host = node('div'); host.setAttribute('data-keys', ''); host.setAttribute('data-klawiatura', 'okno'); root = host.attachShadow({ mode: 'open' });
    try { var s = new CSSStyleSheet(); s.replaceSync(CSS); root.adoptedStyleSheets = [s]; } catch (x) { node('style', '', root).textContent = CSS; }
    var p = node('div', 'p', root); p.setAttribute('role', 'dialog'); p.style.fontSize = Math.max(11, Math.min(innerHeight / 540, innerWidth / 760) * 16) + 'px'; var qq = node('div', 'q', p); node('span', '', qq); qq.appendChild(draw('M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5'));
    var over = e.closest('dialog[open]'); (over || document.fullscreenElement || document.body).appendChild(host); keys(); line();
    /* z lewej, a gdy zasłoniłaby pole – z prawej; miejsce wybrane w opcjach ma pierwszeństwo */
    var r = e.getBoundingClientRect(), k = p.getBoundingClientRect(); if (r.bottom > k.top && r.left < k.width && r.right < innerWidth - k.width) auto = 'br'; place(); slide(p);
    p.addEventListener('mousedown', function (v) { v.preventDefault(); }); p.addEventListener('click', function (v) { var b = v.target.closest('button'); v.stopPropagation(); if (mv) { still(); return; } if (long) { long = false; return; } if (b) { pick(b); press(b); } });
    var tm = 0, long = false; p.addEventListener('pointerdown', function (v) { var b = v.target.closest('button'); long = false; clearTimeout(tm); if (b) tm = setTimeout(function () { if (el && hold(b, false)) { held = false; long = true; } }, 500); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { p.addEventListener(n, function () { clearTimeout(tm); }); });
    undo = back(); tell(true);
  }
  /* myszą, palcem albo kulką: przeciągnięcie za pasek z tekstem przenosi okno dokładnie tam, gdzie je puszczono */
  function slide(p) {
    var q = p.querySelector('.q'), from = null; q.addEventListener('pointerdown', function (v) { from = [v.clientX, v.clientY]; try { q.setPointerCapture(v.pointerId); } catch (x) { /* stara przeglądarka */ } });
    q.addEventListener('pointermove', function (v) { if (from) p.style.translate = (v.clientX - from[0]) + 'px ' + (v.clientY - from[1]) + 'px'; });
    q.addEventListener('pointercancel', function () { from = null; p.style.translate = ''; });
    q.addEventListener('pointerup', function (v) { if (!from) return; var far = Math.abs(v.clientX - from[0]) + Math.abs(v.clientY - from[1]) > 20, r = p.getBoundingClientRect(); from = null; p.style.translate = ''; if (far) { spot(r.left, r.top); keep(); keys(); } });
  }
  /* program, który sam obsługuje strzałki (np. kulka w przeglądarce), oddaje je na ten czas klawiaturze */
  function tell(on) { var e; try { e = new CustomEvent('paker-klawiatura', { detail: on }); } catch (x) { return; } window.dispatchEvent(e); }
  function esc() { if (mv) still(); else if (vars) { var k = vars.k; vars = null; keys(); pick(at(k)); } else if (view) { view = false; keys(); pick(at('opt')); } else close(); }
  function close(popped) { if (!el) return; var u = undo; el = undo = sel = null; if (host) host.remove(); host = root = null; if (u) u(popped); tell(false); }
  /* Programy pytają stronę, czy „Wstecz” coś zamknęło (pakerBack, tvBack i podobne). Gdy strona nie ma takiej funkcji, dokładamy krok w historii. */
  function back() {
    var was = [], known = !!window.PakerKlawiaturaWstecz; /* program sam ją zamyka przyciskiem Wstecz */
    function wrap(o, n, make) { var had = Object.prototype.hasOwnProperty.call(o, n), old = o[n], mine = make(old); try { o[n] = mine; } catch (x) { return; } if (o[n] === mine) was.push(function () { if (o[n] !== mine) return; if (had) o[n] = old; else try { delete o[n]; } catch (x) { o[n] = undefined; } }); }
    function shut() { if (mv || vars || view) esc(); else close(); return true; }
    ['pakerBack', 'tvBack'].forEach(function (n) { if (typeof window[n] === 'function') known = true; wrap(window, n, function () { return shut; }); });
    ['PakerPhone', 'PakerKeys'].forEach(function (n) { if (window[n] && typeof window[n].back === 'function') { known = true; wrap(window[n], 'back', function () { return shut; }); } });
    ['IPTV', 'Radio'].forEach(function (n) { if (window[n] && typeof window[n].key === 'function') { known = true; wrap(window[n], 'key', function (old) { return function (k) { if (k === 'back') { shut(); return 'ok'; } return old.apply(this, arguments); }; }); } });
    var step = false; if (!known) try { history.pushState(history.state, ''); step = true; } catch (x) { /* strona bez historii */ }
    return function (popped) { was.forEach(function (f) { f(); }); if (step && !popped) { hand++; history.back(); setTimeout(function () { hand = 0; }, 1000); } };
  }
  window.addEventListener('popstate', function (e) { if (hand) { hand--; e.stopImmediatePropagation(); setTimeout(run, 0); } else if (el) { e.stopImmediatePropagation(); close(true); } }, true);

  function ok(e) { return e.key === 'Enter' || e.key === 'Select' || e.key === 'Accept' || e.keyCode === 13; }
  function stop(e) { e.preventDefault(); e.stopImmediatePropagation(); }
  window.addEventListener('keydown', function (e) {
    if (self) return; var a = document.activeElement;
    if (el) {
      if (!live()) { close(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (D[e.key]) { stop(e); move(D[e.key]); } else if (ok(e)) { stop(e); swallow = true; if (mv) { if (!e.repeat) still(); } else press(sel, e.repeat); }
      else if (/^(Escape|GoBack|BrowserBack)$/.test(e.key)) { stop(e); esc(); } else if (e.key === 'Backspace') { stop(e); put(Array.from(text).slice(0, -1).join('')); } else if (Array.from(e.key).length === 1) { stop(e); put(text + e.key); }
      return;
    }
    if (D[e.key] && !field(a)) dpad = true; else if (e.key && (e.key.length === 1 || /^(Backspace|Delete|Process|Unidentified)$/.test(e.key) && e.keyCode !== 13) && field(a)) { a.setAttribute('data-kl-hand', ''); free(a); return; } /* prawdziwa klawiatura */
    if (ok(e) && !e.repeat && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && field(a) && !a.hasAttribute('data-kl-hand') && tv()) { stop(e); swallow = true; open(a); }
  }, true);
  /* kliknięcie pola kulką z pilota albo myszą */
  window.addEventListener('click', function (e) { var t = e.target; if (self || !field(t) || t === el || !tv()) return; if (el) close(); t.focus({ preventScroll: true }); open(t); }, true);
  ['keypress', 'keyup'].forEach(function (n) { window.addEventListener(n, function (e) { if (self) return; if (swallow && ok(e)) { if (n === 'keyup') swallow = false; stop(e); } else if (el && !e.ctrlKey) stop(e); }, true); });
  window.addEventListener('focusin', function (e) { if (field(e.target) && tv() && !e.target.hasAttribute('data-kl-hand')) quiet(e.target); }, true);
  window.addEventListener('focusout', function (e) { if (e.target.removeAttribute) e.target.removeAttribute('data-kl-hand'); var t = e.target; setTimeout(function () { if (t !== el && t !== document.activeElement && t.hasAttribute) free(t); if (el && !document.hidden && live() && document.activeElement !== el && field(document.activeElement)) close(); }, 60); }, true);
  window.addEventListener('touchstart', function () { dpad = false; var a = document.activeElement; if (field(a) && !tv()) loud(a); }, { passive: true, capture: true });
  window.PakerKlawiatura = { open: function (e) { if (field(e)) { e.focus(); open(e); } }, close: function () { close(); }, /* klawisz pilota prosto z programu: up, down, left, right, ok */ key: function (k, rep) { if (!el || !live()) return false; var d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[k]; if (d) move(d); else if (k === 'ok') { if (mv) still(); else press(sel, rep); } else return false; return true; }, get active() { return !!el; }, /* true w „popstate”: cofa się klawiatura, a nie program */ get busy() { return !!el || hand > 0; } };
})();
/* Pilot telewizora – wspólna obsługa dla programów Paker na Androidzie (Android TV, przystawki, klawiatura).
   Strzałki przechodzą do najbliższego przycisku, OK go naciska, a pomarańczowa ramka pokazuje, gdzie jesteś.
   Źródło: jkusa87-art.github.io/wspolne/paker-pilot.js; do programów trafia wewnątrz paker-ads.js (scripts/pilot.py).
   Strona, która sama używa strzałek (gry), ustawia data-pilot="after": wtedy pilot działa tylko tam, gdzie ona klawisza nie obsłużyła.
   Kartka książki, dokumentu albo zdjęcie dostaje data-strona: góra i dół ją przewijają, a lewo i prawo zostają dla programu (następna strona).
   Program z własną obsługą pilota wyłącza moduł klasą „tv” albo atrybutem data-pilot="off" na <html>. */
(function () {
  'use strict';
  if (window.PakerPilot || !/Android|Tizen|Web0S|webOS|Smart-?TV|\bTV\b|AFT[A-Z]|BRAVIA|CrKey|PakerPilot/i.test(navigator.userAgent)) return;
  var H = document.documentElement, KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  var SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,label[for],[tabindex]:not([tabindex="-1"]),[role=button],[role=link],[role=tab],[role=option],[role=menuitem],[role=switch],[role=checkbox],[onclick],[data-strona],[data-okno]';
  var on = false, last = null, at = null;
  function off() { return !!window.PakerPilotHold || H.classList.contains('tv') || H.getAttribute('data-pilot') === 'off'; }
  function css() {
    if (css.done || window.PakerPilotCss) return; css.done = true; /* w przeglądarce styl dodaje rozszerzenie */
    var t = 'html.paker-pilot :focus{outline:4px solid #f97316!important;outline-offset:-4px!important;box-shadow:inset 0 0 0 6px #fff!important}html.paker-pilot [data-strona]:focus,html.paker-pilot [data-okno]:focus{outline-offset:-3px!important;box-shadow:none!important}html.paker-pilot{scroll-padding:70px 0}';
    try { var s = new CSSStyleSheet(); s.replaceSync(t); document.adoptedStyleSheets = document.adoptedStyleSheets.concat([s]); }
    catch (e) { var st = document.createElement('style'); st.textContent = t; (document.head || H).appendChild(st); }
  }
  function box(e) { return e.getBoundingClientRect(); }
  function shown(e, r) { if (r.width < 6 || r.height < 6 || e.disabled || e.getAttribute('aria-hidden') === 'true') return false; var c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && c.pointerEvents !== 'none'; }
  /* czy element jest na wierzchu: okno dialogowe zasłania to, co pod nim */
  function onTop(e, r) {
    var x = Math.min(Math.max((r.left + r.right) / 2, 1), innerWidth - 2), y = Math.min(Math.max((r.top + r.bottom) / 2, 1), innerHeight - 2);
    var pts = [[x, y], [Math.max(1, r.left + 5), Math.max(1, r.top + 5)], [Math.min(innerWidth - 2, r.right - 5), Math.min(innerHeight - 2, r.bottom - 5)]];
    for (var i = 0; i < pts.length; i++) { var h = document.elementFromPoint(pts[i][0], pts[i][1]); if (h && (e === h || e.contains(h) || (h.contains(e) && h.tagName === 'LABEL'))) return true; }
    return false;
  }
  function scroller(e) { for (var p = e.parentElement; p && p !== document.body && p !== H; p = p.parentElement) { var c = getComputedStyle(p); if ((/auto|scroll/.test(c.overflowY) && p.scrollHeight > p.clientHeight + 4) || (/auto|scroll/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 4)) return p; } return null; }
  function inView(r) { return r.bottom > 4 && r.top < innerHeight - 4 && r.right > 4 && r.left < innerWidth - 4; }
  function usable(e, r) {
    var s = scroller(e), v = inView(r);
    if (v && s) { var b = box(s); v = r.bottom > b.top + 4 && r.top < b.bottom - 4 && r.right > b.left + 4 && r.left < b.right - 4; }
    if (v) return onTop(e, r);
    /* poza ekranem: tylko to, do czego da się przewinąć, i nie pod otwartym oknem */
    if (s) { var q = box(s); return inView(q) && onTop(s, q); }
    if (document.scrollingElement.scrollHeight <= innerHeight + 4) return false;
    var mid = document.elementFromPoint(innerWidth / 2, innerHeight / 2); for (; mid && mid !== document.body && mid !== H; mid = mid.parentElement) if (getComputedStyle(mid).position === 'fixed') return false;
    return true;
  }
  function list() {
    var out = [], seen = new Set(), all = document.querySelectorAll(SEL), i;
    function add(e) { if (seen.has(e)) return; seen.add(e); if (e.hasAttribute('tabindex') && !e.matches('a,button,input,select,textarea,summary,[role],[data-strona],[data-okno],[onclick]') && e.querySelector('button,a[href],input:not([type=file]):not([type=hidden]),[tabindex]')) return; /* pojemnik na przyciski */ if (e.hasAttribute('data-strona') && hasButton(e)) return; var r = box(e); if (shown(e, r)) out.push({ e: e, r: r }); }
    for (i = 0; i < all.length; i++) { var e = all[i]; if (e.tagName === 'LABEL') { var f = document.getElementById(e.htmlFor); if (f && box(f).width >= 6) continue; } add(e); }
    if (window.PakerPilotFrames) document.querySelectorAll('iframe').forEach(function (f) { if (f.offsetWidth > 120 && f.offsetHeight > 60) add(f); }); /* ramki z naszym pilotem w środku */
    /* klikalne kafelki bez roli: poznajemy po kursorze */
    var any = document.body.getElementsByTagName('*'); if (any.length < 2500) for (i = 0; i < any.length; i++) { var x = any[i]; if (seen.has(x) || !x.offsetWidth || x.closest('a[href],button,select,label,svg,summary')) continue; if (getComputedStyle(x).cursor === 'pointer' && getComputedStyle(x.parentElement).cursor !== 'pointer') add(x); }
    return out;
  }
  /* pole tekstowe: strzałki przechodzą przez nie bez klawiatury ekranowej, otwiera ją dopiero OK */
  var field = null, mode = null;
  function quiet(e) { loud(); field = e; mode = e.getAttribute('inputmode'); e.setAttribute('inputmode', 'none'); e.addEventListener('blur', loud, { once: true }); }
  function loud() { if (!field) return; field.removeEventListener('blur', loud); if (mode === null) field.removeAttribute('inputmode'); else field.setAttribute('inputmode', mode); field = null; }
  function hasButton(e) { var b = e.querySelectorAll('button'); for (var i = 0; i < b.length; i++) if (b[i].offsetWidth) return true; return false; }
  function focus(e) {
    if (!e.matches('a[href],button,input,select,textarea,summary,[tabindex],iframe')) e.setAttribute('tabindex', '-1');
    if (typing(e) && !e.isContentEditable && document.activeElement !== e) quiet(e);
    e.focus({ preventScroll: true }); last = e;
    var r = box(e); if (r.height < innerHeight * .8) e.scrollIntoView({ block: r.top < 100 || r.bottom > innerHeight - 100 ? 'center' : 'nearest', inline: 'nearest' }); /* nie pod przyklejoną belką */ at = box(e);
    if (e.hasAttribute('data-okno') && window.PakerPilotEdge) window.PakerPilotEdge('okno'); /* w tym miejscu leży druga strona (np. serwis z muzyką) */
  }
  function best(from, d, items) {
    var win = null, low = Infinity, cx = (from.left + from.right) / 2, cy = (from.top + from.bottom) / 2;
    for (var i = 0; i < items.length; i++) {
      var r = items[i].r, e = items[i].e; if (e === document.activeElement) continue;
      var main, side, over;
      if (d[0]) { main = d[0] > 0 ? r.left - from.right : from.left - r.right; if (d[0] > 0 ? (r.left + r.right) / 2 <= cx + 2 : (r.left + r.right) / 2 >= cx - 2) continue; over = Math.min(r.bottom, from.bottom) - Math.max(r.top, from.top); side = Math.abs((r.top + r.bottom) / 2 - cy); }
      else { main = d[1] > 0 ? r.top - from.bottom : from.top - r.bottom; if (d[1] > 0 ? (r.top + r.bottom) / 2 <= cy + 2 : (r.top + r.bottom) / 2 >= cy - 2) continue; over = Math.min(r.right, from.right) - Math.max(r.left, from.left); side = Math.abs((r.left + r.right) / 2 - cx); }
      /* przycisk w przycisku, np. trzy kropki w wierszu z plikiem */
      if (d[0] && document.activeElement && (document.activeElement.contains(e) || e.contains(document.activeElement))) { main = 0; over = 1; side = 0; }
      if (main < -Math.max(12, (d[0] ? Math.min(r.width, from.right - from.left) : Math.min(r.height, from.bottom - from.top)) * .6)) continue;
      if (d[0] && over <= 0) { if (side > 260) continue; side *= 4; }
      var cost = Math.max(0, main) * 1.5 + (over > 0 ? side * .07 : side * 2 + 40);
      if (cost < low && usable(e, r)) { low = cost; win = e; }
    }
    return win;
  }
  function start(items) {
    var pick = document.querySelector('[autofocus],[aria-selected=true],[aria-current],[aria-pressed=true]'); if (pick) { var p = box(pick); if (shown(pick, p) && inView(p) && onTop(pick, p) && pick.matches(SEL)) return pick; }
    items = items.filter(function (o) { return inView(o.r) && usable(o.e, o.r); }); items.sort(function (a, b) { return a.r.top - b.r.top || a.r.left - b.r.left; }); var m = document.querySelector('main,[role=main]'), inside = m ? items.filter(function (o) { return m.contains(o.e); }) : []; if (inside.length) items = inside; /* najpierw treść, nie górna belka */ return items.length ? items[0].e : null;
  }
  function typing(e) { return e && (e.tagName === 'TEXTAREA' || e.isContentEditable || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|reset|file|color|image|range)$/i.test(e.type))); }
  /* klawisz należy do pola: przesuwa kursor albo suwak */
  function caret(a, d) {
    if (a && a.tagName === 'INPUT' && a.type === 'range' && d[0]) return true;
    if (!typing(a)) return false;
    if (a.isContentEditable || a.tagName === 'TEXTAREA') return !edge(a, d);
    var n = null; try { n = a.selectionStart; } catch (e) { /* liczba, data */ }
    return !!(d[0] && n !== null && a.value && !(d[0] < 0 ? n === 0 : n === a.value.length));
  }
  /* strona serwisu w oknie programu, film na pełnym ekranie: w bok przewija o 10 s, OK zatrzymuje */
  function film(ev) {
    var f = window.PakerPilotSite && document.fullscreenElement, v = f && (f.tagName === 'VIDEO' ? f : f.querySelector('video')); if (!v) return false;
    if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') v.currentTime += ev.key === 'ArrowLeft' ? -10 : 10; else if (ev.key === 'Enter' && !ev.repeat) { if (v.paused) v.play(); else v.pause(); } else return false;
    ev.preventDefault(); ev.stopImmediatePropagation(); return true;
  }
  /* z pola tekstowego wychodzi się dopiero z pierwszego albo ostatniego wiersza */
  function edge(a, d) {
    if (a.tagName === 'TEXTAREA') { var t = a.value, n = a.selectionStart; if (!t) return true; return d[0] ? (d[0] < 0 ? n === 0 : n === t.length) : d[1] < 0 ? t.lastIndexOf('\n', n - 1) < 0 && n < 80 : t.indexOf('\n', n) < 0 && t.length - n < 80; }
    if (!a.textContent) return true; var g = getSelection(); if (!g.rangeCount) return true; var r = g.getRangeAt(0), b = box(a), c = r.getClientRects()[0] || (r.startContainer.nodeType === 1 ? box(r.startContainer) : null); if (!c || d[0]) return false;
    var pad = 40; return d[1] < 0 ? a.scrollTop < 4 && c.top - b.top < pad : a.scrollTop + a.clientHeight >= a.scrollHeight - 4 && b.bottom - c.bottom < pad + 60;
  }
  function scrollBy(d) { var s = last && last.isConnected && scroller(last); (s || document.scrollingElement).scrollBy({ left: d[0] * innerWidth * .5, top: d[1] * innerHeight * .5 }); }
  function wake() { if (!on) { on = true; css(); H.classList.add('paker-pilot'); } }
  function after() { return H.getAttribute('data-pilot') === 'after'; }
  window.addEventListener('keydown', function (ev) { if (!after()) key(ev); }, true);
  window.addEventListener('keydown', function (ev) { if (after() && !ev.defaultPrevented) key(ev); });
  function key(ev) {
    if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey || film(ev) || off()) return; var d = KEYS[ev.key], a = document.activeElement;
    if (!d) {
      if (ev.key !== 'Enter' || !a || a === document.body) return; wake();
      if (a === field) { ev.preventDefault(); ev.stopImmediatePropagation(); loud(); a.blur(); a.focus({ preventScroll: true }); return; }
      if (a.tagName === 'INPUT' && /^(checkbox|radio)$/i.test(a.type)) { ev.preventDefault(); ev.stopPropagation(); a.click(); }
      else if (!a.matches('a[href],button,input,select,textarea,summary,[data-strona]') && a.tagName !== 'IFRAME') { ev.preventDefault(); ev.stopPropagation(); if (!ev.repeat) a.click(); }
      return;
    }
    if (a && a.closest && a.closest('[data-keys]')) return;
    if (a && a.hasAttribute && a.hasAttribute('data-strona') && !hasButton(a)) {
      if (d[0]) return; var s = a.scrollHeight > a.clientHeight + 4 ? a : scroller(a) || document.scrollingElement;
      if (d[1] > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 4 : s.scrollTop > 4) { ev.preventDefault(); ev.stopImmediatePropagation(); s.scrollBy({ top: d[1] * s.clientHeight * .6, behavior: 'smooth' }); return; }
    }
    if (caret(a, d)) return;
    if (go(d, a)) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    else if (d[1]) { ev.preventDefault(); scrollBy(d); } /* w bok bez celu: klawisz dostaje program, np. następna strona listy */
  }
  /* przejście w bok albo w pionie; false = nie ma dokąd. Program z dwoma oknami (strona w stronie) podaje PakerPilotEdge i przejmuje klawisz na krawędzi */
  function go(d, a) {
    wake(); var items = list(), to = null;
    if (a && a !== document.body && a !== H && (a.tagName !== 'IFRAME' || window.PakerPilotFrames)) to = best(box(a), d, items);
    else if (at) { /* zaznaczony element zniknął po odświeżeniu listy: wracamy w to samo miejsce */ to = near(items); var m = !to && last && !last.isConnected && document.querySelector('main,[role=main]'); if (m) to = start(items.filter(function (o) { return m.contains(o.e); })); /* nowa zawartość, np. inny folder: od początku listy */ if (!to) to = best(at, d, items); }
    else to = start(items);
    if (to) { focus(to); return true; }
    var out = window.PakerPilotEdge; return !!(out && !canScroll(d) && out(d[0] ? (d[0] > 0 ? 'right' : 'left') : d[1] > 0 ? 'down' : 'up'));
  }
  function canScroll(d) { if (!d[1]) return false; var s = (last && last.isConnected && scroller(last)) || document.scrollingElement; return d[1] > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 4 : s.scrollTop > 4; }
  function near(items) { var win = null, low = 90; for (var i = 0; i < items.length; i++) { var r = items[i].r, g = Math.abs(r.left - at.left) + Math.abs(r.top - at.top); if (g < low && usable(items[i].e, r)) { low = g; win = items[i].e; } } return win; }
  /* po przebudowaniu widoku ramka zostaje w tym samym miejscu */
  var wait = 0; new MutationObserver(function () { if (!on || wait || off()) return; wait = setTimeout(function () { wait = 0; var a = document.activeElement; if (at && last && (!a || a === document.body) && !last.isConnected) { var e = near(list()); if (e) focus(e); } }, 140); }).observe(H, { childList: true, subtree: true });
  window.addEventListener('focusin', function (e) { if (on && e.target !== document.body && e.target.getBoundingClientRect) { last = e.target; at = box(last); } }, true);
  window.addEventListener('touchstart', function () { on = false; H.classList.remove('paker-pilot'); }, { passive: true, capture: true });
  window.PakerPilot = { move: function (key) { var d = KEYS[key]; if (caret(document.activeElement, d)) return null; if (go(d, document.activeElement)) return true; if (canScroll(d)) { scrollBy(d); return true; } return false; }, focus: function (e) { if (e && !off()) { wake(); focus(e); } }, active: function () { return on; } };
})();
/* Paker – pytanie o nową wersję: „Aktualizuj” albo „Pomiń”. Wspólne dla programów na Androida, Windows, Linuksa i Maca; strona w przeglądarce aktualizuje się sama.
   Zainstalowaną wersję podaje program: data-wersja przy paker-ads.js, window.PakerVersion, PakerAndroid.version(), a na komputerze przedstawia się nią Electron. Bez niej nic się nie dzieje.
   Najnowsze numery są w versions.json na stronie (bez limitów GitHuba). Własne pytanie programu: data-wersja="nie". */
(function () {
  'use strict';
  var opt = (document.currentScript && document.currentScript.dataset) || {}, me = opt.app || '', A = [window.PakerAndroid, window.PakerUi, window.PakerNative].filter(function (x) { return x && typeof x.version === 'function'; })[0] || window.PakerAndroid, SITE = 'https://pakersoft.com/', KEY = 'paker-wersja-pomin', ua = navigator.userAgent;
  var TX = {
    pl: ['Znaleziono nową wersję', 'Dostępna jest wersja {v}, a masz {m}.', 'Aktualizuj', 'Pomiń'], en: ['New version found', 'Version {v} is available, and you have {m}.', 'Update', 'Skip'],
    de: ['Neue Version gefunden', 'Version {v} ist verfügbar, Sie haben {m}.', 'Aktualisieren', 'Überspringen'], fr: ['Nouvelle version trouvée', 'La version {v} est disponible, vous avez la {m}.', 'Mettre à jour', 'Ignorer'],
    es: ['Hay una versión nueva', 'Está disponible la versión {v} y tienes la {m}.', 'Actualizar', 'Omitir'], it: ['Trovata una nuova versione', 'È disponibile la versione {v}, tu hai la {m}.', 'Aggiorna', 'Salta'],
    pt: ['Nova versão encontrada', 'A versão {v} está disponível e você tem a {m}.', 'Atualizar', 'Ignorar'], nl: ['Nieuwe versie gevonden', 'Versie {v} is beschikbaar, u hebt {m}.', 'Bijwerken', 'Overslaan'],
    cs: ['Nalezena nová verze', 'Je dostupná verze {v}, máte {m}.', 'Aktualizovat', 'Přeskočit'], sk: ['Našla sa nová verzia', 'Dostupná je verzia {v}, máte {m}.', 'Aktualizovať', 'Preskočiť'],
    uk: ['Знайдено нову версію', 'Доступна версія {v}, а у вас {m}.', 'Оновити', 'Пропустити'], ru: ['Найдена новая версия', 'Доступна версия {v}, а у вас {m}.', 'Обновить', 'Пропустить'],
    tr: ['Yeni sürüm bulundu', '{v} sürümü hazır, sizdeki sürüm {m}.', 'Güncelle', 'Atla'], zh: ['发现新版本', '最新版本为 {v}，您当前的版本为 {m}。', '更新', '跳过']
  };
  window.PakerWersja = { ask: function (v, m, run, hand) { if (!hand && skipped() === v) return; if (document.getElementById('paker-wersja')) return; ask(v, m, '', run); } }; /* program z własnym pobieraniem: to samo okno, a „Aktualizuj” robi run() */
  if (!me || opt.wersja === 'nie' || /PakerPlay|PakerStore/.test(ua) || window.top !== window) return; /* w Sklepie aktualizuje Sklep */
  var parts = function (s) { return (/^v?(\d+)\.(\d+)\.(\d+)/.exec(s || '') || []).slice(1).map(Number); };
  function newer(a, b) { a = parts(a); b = parts(b); if (a.length < 3 || b.length < 3) return false; for (var i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; }
  function mine() { var v = opt.wersja || window.PakerVersion || ''; try { if (!v && A && typeof A.version === 'function') v = A.version(); } catch (e) { /* starszy program */ } if (!v) { var e = /Gecko\)(?: \S+)*? \S+\/(\d+\.\d+\.\d+)\S* Chrome\/\S+ (?:\S+ )*?Electron\//.exec(ua); v = e ? e[1] : ''; } v = parts(String(v)); return v.length === 3 ? v.join('.') : ''; }
  var os = /; wv\)/.test(ua) || A ? 'android' : /Windows/.test(ua) ? (/ Electron\/22\./.test(ua) ? 'windows7' : 'windows') : /Mac OS X/.test(ua) ? 'mac' : 'linux';
  function go(url) {
    /* Android: Menedżer aplikacji Paker instaluje bez pobierania pliku ręcznie; gdy go nie ma – plik z wydania */
    try { if (os === 'android' && A && typeof A.openManager === 'function' && A.openManager()) return; } catch (e) { /* brak Menedżera */ }
    if (typeof window.PakerUpdate === 'function') { window.PakerUpdate(url); return; } /* program sam pobiera i uruchamia instalator */
    var H = window.PakerHost, t = window.__TAURI__;
    if (t && t.core) t.core.invoke('open_url', { url: url });
    else if (A && typeof A.openUrl === 'function') A.openUrl(url);
    else if (window.paker && typeof window.paker.openUrl === 'function') window.paker.openUrl(url);
    else if (H && H.postMessage) H.postMessage(JSON.stringify({ cmd: 'link', url: url }));
    else { var a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.appendChild(a); a.click(); a.remove(); }
  }
  function modal() { var l = document.querySelectorAll('dialog[open],[aria-modal=true]'); for (var i = 0; i < l.length; i++) if (l[i].getClientRects().length) return true; return false; } /* ukryte okno, które program trzyma w stronie, nie przeszkadza */
  function skipped() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function busy() { var v = document.querySelectorAll('video,audio'); for (var i = 0; i < v.length; i++) if (v[i].tagName === 'VIDEO' && !v[i].paused) return true; return !!document.fullscreenElement || modal() || document.hidden; }
  function ask(v, m, url, run) {
    var l = (document.documentElement.lang || 'en').toLowerCase().split(/[-_]/)[0], t = TX[l] || TX.en, was = document.activeElement;
    var d = document.createElement('dialog'); d.id = 'paker-wersja'; d.setAttribute('aria-labelledby', 'paker-wersja-t');
    d.style.cssText = 'box-sizing:border-box;width:min(25rem,calc(100vw - 32px));margin:auto;padding:20px;border:1px solid rgba(128,128,128,.5);border-radius:16px;background:#1b1f27;color:#f4f5f7;font:16px/1.45 Roboto,"Segoe UI",system-ui,sans-serif;box-shadow:0 18px 60px rgba(0,0,0,.55);text-align:left';
    var h = document.createElement('h2'), p = document.createElement('p'), row = document.createElement('div'); h.id = 'paker-wersja-t'; h.textContent = t[0]; h.style.cssText = 'margin:0 0 8px;font:700 20px/1.25 inherit;font-size:20px;font-weight:700;color:inherit'; p.textContent = t[1].replace('{v}', v).replace('{m}', m); p.style.cssText = 'margin:0 0 18px;color:#c9ced8';
    row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end';
    function b(text, main, run) { var x = document.createElement('button'); x.type = 'button'; x.textContent = text; x.style.cssText = 'min-height:46px;padding:0 20px;border-radius:12px;font:600 16px/1.2 inherit;font-size:16px;font-weight:600;cursor:pointer;border:1px solid ' + (main ? '#f97316;background:#f97316;color:#110b04' : 'rgba(160,160,160,.6);background:transparent;color:#f4f5f7'); x.onclick = function () { shut(); run(); }; row.appendChild(x); return x; }
    function shut() { if (d.open) d.close(); d.remove(); if (was && was.isConnected && was.focus) was.focus(); }
    b(t[3], false, function () { try { localStorage.setItem(KEY, v); } catch (e) { /* tryb prywatny */ } }); var yes = b(t[2], true, run || function () { go(url); });
    d.addEventListener('cancel', function (e) { e.preventDefault(); shut(); }); /* Wstecz: zapytamy przy następnym uruchomieniu */
    d.appendChild(h); d.appendChild(p); d.appendChild(row); document.body.appendChild(d); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); yes.focus();
  }
  setTimeout(function () {
    var m = mine(); if (!m) return;
    fetch(SITE + 'versions.json', { cache: 'no-cache', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var a = j && j.apps && j.apps[me], url = a && a.files && a.files[os]; if (!a || !url || url.indexOf('https://github.com/jkusa87-art/') !== 0 || !newer(a.version, m)) return;
      if (skipped() === a.version) return;
      var w = setInterval(function () { if (busy()) return; clearInterval(w); ask(a.version, m, url); }, 1500);
    }).catch(function () { /* bez internetu pytamy następnym razem */ });
  }, 6000);
})();
/* <<< pilot telewizora */
