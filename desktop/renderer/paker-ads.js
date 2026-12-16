/* Paker – wspólny baner na dole aplikacji. GPL-3.0, (C) 2026 jkusa87-art
   Użycie: <script src="paker-ads.js" data-app="ID-z-apps.json" defer></script>
   Treść: lista programów z apps.json; pole "banner" w tym pliku (jeśli jest) ją zastępuje.
   Bez śledzenia i ciasteczek: tylko pobranie listy i ikony. */
(function () {
  'use strict';
  var SRC = 'https://jkusa87-art.github.io/apps.json';
  var opt = (document.currentScript && document.currentScript.dataset) || {};
  var SITE = 'https://jkusa87-art.github.io/';
  var KEY = 'paker-ads';
  var me = (document.currentScript && document.currentScript.dataset.app) || '';
  var ua = navigator.userAgent;
  var tauri = window.__TAURI__;
  var hostSend = window.PakerHost && window.PakerHost.postMessage ? function (m) { window.PakerHost.postMessage(m); }
    : window.external && typeof window.external.sendMessage === 'function' ? function (m) { window.external.sendMessage(m); } : null;
  var os = /; wv\)/.test(ua) ? 'android'
    : tauri || hostSend || /Electron/.test(ua) ? (/Windows/.test(ua) ? 'windows' : 'linux') : 'web';
  var store_ = /PakerPlay/.test(ua); /* wydanie ze Sklepu Google Play: tylko pozycje dostępne w Sklepie */
  var pl = function () { return (document.documentElement.lang || 'pl').indexOf('pl') === 0; };
  var tx = function (v) { return !v ? '' : typeof v === 'string' ? v : v[pl() ? 'pl' : 'en'] || v.en || v.pl || ''; };
  var https = function (u) { return /^https:\/\//.test(u || '') ? u : ''; };

  /* lista wbudowana – gdy nie ma internetu (albo program nie ma do niego dostępu) */
  var FALLBACK = [
    ['paker', 'Paker by Paker', 'spakuje wszystko', 'packs everything'],
    ['pdf-reader', 'PDF Reader by Paker', 'czyta każdy PDF', 'reads any PDF'],
    ['office', 'Office by Paker', 'napisze, policzy i pokaże', 'writes, calculates and presents'],
    ['pdf-editor', 'PDF Editor by Paker', 'przerobi każdy PDF', 'reworks every PDF'],
    ['qr', 'QR by Paker', 'zeskanuje i zrobi każdy kod', 'scans and makes every code'],
    ['hardcheck', 'HardCheck by Paker', 'sprawdzi sprzęt przed zakupem', 'checks hardware before you buy']
  ].filter(function (a) { return a[0] !== me; }).map(function (a) {
    return { title: a[1], text: { pl: a[2], en: a[3] }, url: SITE };
  });

  function items(data) {
    if (!data) return store_ ? [] : FALLBACK;
    if (Array.isArray(data.banner) && data.banner.length && !store_) return data.banner;
    var list = (data.apps || []).filter(function (a) {
      if (a.id === me) return false;
      if (os === 'windows') return !!a.asset;
      if (os === 'linux') return !!(a.downloads && a.downloads.linux);
      if (store_) return !!(a.android && a.android.play);
      if (os === 'android') return !!a.android;
      return true;
    }).map(function (a) {
      return { title: a.name, text: a.tagline, icon: a.icon, url: store_ ? a.android.play : (os === 'web' && a.web) || a.page || a.web || SITE };
    });
    return list.length || store_ ? list : FALLBACK;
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
    '#paker-ad{position:fixed;left:0;right:0;bottom:0;z-index:4;height:48px;display:flex;align-items:center;justify-content:center;gap:10px;padding:0 12px;' +
    'border-top:1px solid rgba(128,128,128,.35);font-size:14px;text-decoration:none;white-space:nowrap}' +
    '#paker-ad img{width:28px;height:28px;border-radius:6px;flex:none}#paker-ad b{flex:none}' +
    '#paker-ad b,#paker-ad span,#paker-ad em{color:inherit}#paker-ad span{overflow:hidden;text-overflow:ellipsis;opacity:.75}' +
    '#paker-ad em{flex:none;font-style:normal;font-weight:700;border:1.5px solid var(--brand,#f08a24);border-radius:99px;padding:2px 12px}' +
    'html.paker-ad-on{--paker-ad-h:48px}html.paker-ad-on body{box-sizing:border-box;padding-bottom:48px}' +
    '@media print,(max-height:420px){#paker-ad{display:none}html.paker-ad-on{--paker-ad-h:0px}html.paker-ad-on body{padding-bottom:0}}';
  document.head.appendChild(css);

  var bar = document.createElement('a');
  bar.id = 'paker-ad';
  bar.target = '_blank';
  bar.rel = 'noopener';
  document.body.appendChild(bar);
  /* w oknie programu link otwiera przeglądarka systemowa, nie samo okno */
  bar.addEventListener('click', function (e) {
    if ((!tauri && !hostSend) || e.defaultPrevented) return; /* strona sama przekazuje linki */
    e.preventDefault();
    e.stopPropagation();
    if (tauri) tauri.core.invoke('open_url', { url: bar.href });
    else hostSend(JSON.stringify({ cmd: 'link', url: bar.href }));
  });

  /* kolory bierzemy ze strony, więc pasek pasuje do motywu jasnego i ciemnego */
  function paint() {
    var els = [document.body, document.documentElement], bg = '';
    for (var i = 0; i < els.length && !bg; i++) {
      var c = getComputedStyle(els[i]).backgroundColor;
      if (c && c !== 'transparent' && !/, 0\)$/.test(c)) bg = c;
    }
    bar.style.background = bg || '#fff';
    bar.style.color = bg ? getComputedStyle(document.body).color : '#1d1d1f';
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
    bar.href = https(it.url) || SITE;
    if (https(it.icon)) {
      var img = document.createElement('img');
      img.alt = '';
      img.onerror = function () { img.remove(); };
      img.src = it.icon;
      bar.appendChild(img);
    }
    [['b', tx(it.title)], ['span', tx(it.text)], ['em', pl() ? 'Zobacz' : 'Open']].forEach(function (p) {
      var el = document.createElement(p[0]);
      el.textContent = p[1];
      bar.appendChild(el);
    });
  }
  render();
  var watch = new MutationObserver(render);
  watch.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'data-theme', 'class'] });
  watch.observe(document.body, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  if (window.matchMedia) {
    var dark = window.matchMedia('(prefers-color-scheme: dark)');
    if (dark.addEventListener) dark.addEventListener('change', paint);
  }
  if (opt.offline === undefined) fetch(SRC, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (d) { current = d; store.set(KEY, d); render(); }
  }).catch(function () {});
})();
