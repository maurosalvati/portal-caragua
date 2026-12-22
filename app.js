/* Portal Caraguá: JS mínimo e sem dependências (aberto agora, filtros, perto de mim, busca, minha viagem, offline). */
(function () {
  'use strict';
  var html = document.documentElement;
  var UI = JSON.parse((document.getElementById('ui') || {}).textContent || '{}');
  var ROOT = html.dataset.root || '/';
  var PREVIEW = !!html.dataset.preview;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var href = function (u) { var p = ROOT + u.replace(/^\//, ''); return PREVIEW && /\/$/.test(p) ? p + 'index.html' : p; };
  window.portalHref = href;
  var store = {
    get: function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var norm = function (s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // ---------- Horário de Brasília e "aberto agora" ----------
  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  function nowSP() {
    var p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { day: DAYS.indexOf(p.weekday.slice(0, 3).toLowerCase()), min: (+p.hour) * 60 + (+p.minute) };
  }
  var toMin = function (s) { var a = s.split(':'); return (+a[0]) * 60 + (+a[1]); };
  function isOpen(hours) {
    if (!hours) return null;
    var n = nowSP(), today = hours[DAYS[n.day]] || [], yest = hours[DAYS[(n.day + 6) % 7]] || [];
    for (var i = 0; i < today.length; i++) {
      var o = toMin(today[i][0]), c = toMin(today[i][1]);
      if (c <= o ? n.min >= o : n.min >= o && n.min < c) return true;
    }
    for (var j = 0; j < yest.length; j++) {
      var o2 = toMin(yest[j][0]), c2 = toMin(yest[j][1]);
      if (c2 <= o2 && n.min < c2) return true;
    }
    return false;
  }
  $$('[data-hours]').forEach(function (el) {
    var open = isOpen(JSON.parse(el.dataset.hours));
    el.dataset.open = open ? '1' : '0';
    var badge = $('[data-open-badge]', el);
    if (badge) { badge.textContent = open ? '● ' + UI.openNow : '● ' + UI.closedNow; badge.className = 'open-state ' + (open ? 'is-open' : 'is-closed'); }
  });
  var today = DAYS[nowSP().day];
  $$('.hours tr[data-day="' + today + '"]').forEach(function (tr) { tr.classList.add('today'); });

  // ---------- Distância ----------
  var me = null;
  function km(a, b, c, d) {
    var R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
    var h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) * Math.sin(y / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  var fmtKm = function (k) { return k < 1 ? Math.round(k * 1000) + ' m' : k.toFixed(1).replace('.', ',') + ' km'; };
  function locate(cb) {
    if (me) return cb(me);
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (p) { me = [p.coords.latitude, p.coords.longitude]; cb(me); }, function () {}, { timeout: 8000, maximumAge: 300000 });
  }

  // ---------- Filtros ----------
  var params = new URLSearchParams(location.search);
  $$('[data-filters]').forEach(function (form) {
    var list = $('[data-results]');
    if (!list) return;
    var cards = $$('[data-filter]', list);
    params.forEach(function (v, k) {
      var f = form.elements[k];
      if (!f) return;
      if (f.type === 'checkbox') f.checked = v === '1'; else f.value = v;
    });
    function weekendRange() {
      var d = new Date(), wd = d.getDay(), fri = new Date(d);
      fri.setDate(d.getDate() + (wd === 6 ? -1 : wd === 0 ? -2 : 5 - wd));
      fri.setHours(0, 0, 0, 0); var mon = new Date(fri); mon.setDate(fri.getDate() + 3);
      return [fri, mon];
    }
    function apply() {
      var f = form.elements, shown = 0;
      var val = function (n) { return f[n] ? (f[n].type === 'checkbox' ? f[n].checked : f[n].value) : ''; };
      var ideal = form.querySelector('input[name=ideal]:checked');
      var wk = val('w') ? weekendRange() : null;
      cards.forEach(function (c) {
        var d = c.dataset, ok = true;
        if (val('cat') && d.cat !== val('cat')) ok = false;
        if (val('cuisine') && (' ' + d.cuisines + ' ').indexOf(' ' + val('cuisine') + ' ') < 0) ok = false;
        if (val('nb') && d.nb !== val('nb')) ok = false;
        if (val('price') && d.price !== val('price')) ok = false;
        if (val('open') && d.open !== '1') ok = false;
        ['pix', 'card', 'pet', 'verified', 'free', 'rain'].forEach(function (k) { if (val(k) && d[k] !== '1') ok = false; });
        if (ideal && ideal.value && (' ' + d.ideal + ' ').indexOf(' ' + ideal.value + ' ') < 0) ok = false;
        if (wk) { var s = new Date(d.start), e = new Date(d.end); if (!(s < wk[1] && e >= wk[0])) ok = false; }
        c.hidden = !ok; if (ok) shown++;
      });
      var cnt = $('[data-count]', form); if (cnt) cnt.textContent = shown;
      var empty = $('[data-empty]'); if (empty) empty.hidden = shown > 0;
    }
    form.addEventListener('input', apply);
    form.addEventListener('change', apply);
    form.addEventListener('reset', function () { setTimeout(apply, 0); });
    var near = $('[data-near]', form);
    if (near) near.addEventListener('click', function () {
      locate(function (pos) {
        cards.forEach(function (c) { c._d = km(pos[0], pos[1], +c.dataset.lat, +c.dataset.lng); var s = $('[data-dist]', c); if (s) s.textContent = '📍 ' + fmtKm(c._d); });
        cards.sort(function (a, b) { return a._d - b._d; }).forEach(function (c) { list.appendChild(c); });
        near.classList.add('on');
      });
    });
    apply();
  });

  // ---------- Minha viagem (salvos) ----------
  var KEY = 'trip:' + html.dataset.city;
  var saved = store.get(KEY, []);
  function paintSaves() {
    $$('[data-save]').forEach(function (b) {
      var on = saved.indexOf(b.dataset.save) >= 0;
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      if (b.textContent.trim().length > 2) b.textContent = (on ? '♥ ' + UI.saved : '♡ ' + UI.save); else b.textContent = on ? '♥' : '♡';
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-save]');
    if (!b) return;
    var k = b.dataset.save, i = saved.indexOf(k);
    if (i >= 0) saved.splice(i, 1); else saved.push(k);
    store.set(KEY, saved); paintSaves();
  });
  paintSaves();

  var index = null;
  function getIndex(cb) {
    if (index) return cb(index);
    if (window.__PORTAL_INDEX) { index = window.__PORTAL_INDEX; return cb(index); }
    if (!html.dataset.index) return;
    fetch(href(html.dataset.index)).then(function (r) { return r.json(); }).then(function (j) { index = j; cb(j); }).catch(function () {});
  }
  function card(it, extra) {
    var open = it.h ? isOpen(it.h) : null;
    return '<article class="card"><div class="thumb" aria-hidden="true">' + esc(it.i) + '</div><div class="body"><h3><a href="' + esc(href(it.u)) + '">' + esc(it.n) + '</a>' + (it.v ? ' <span class="badge ok">✔</span>' : '') + '</h3>' +
      '<p class="meta">' + esc(it.c) + (it.nb ? ' · ' + esc(it.nb) : '') + (it.p ? ' · ' + '$'.repeat(it.p) : '') + '</p><p class="desc">' + esc(it.d) + '</p>' +
      '<p class="chips">' + (open == null ? '' : '<span class="open-state ' + (open ? 'is-open' : 'is-closed') + '">● ' + (open ? UI.openNow : UI.closedNow) + '</span>') + (it.free ? '<span class="chip free">' + UI.freeTag + '</span>' : '') + (extra || '') + '</p></div>' +
      '<div class="actions"><button class="btn ghost" type="button" data-save="' + esc(it.id) + '">♡</button></div></article>';
  }
  var tripList = $('[data-trip]');
  if (tripList) {
    var shared = params.get('ids');
    if (shared) { shared.split(',').forEach(function (k) { if (saved.indexOf(k) < 0) saved.push(k); }); store.set(KEY, saved); }
    getIndex(function (all) {
      var items = saved.map(function (k) { return all.find(function (x) { return x.id === k; }); }).filter(Boolean);
      tripList.innerHTML = items.map(function (x) { return card(x); }).join('');
      $('[data-trip-empty]').hidden = items.length > 0;
      var sh = $('[data-share]'); sh.hidden = !items.length;
      sh.onclick = function () {
        var link = location.href.split('?')[0] + '?ids=' + encodeURIComponent(saved.join(','));
        if (navigator.share) navigator.share({ title: document.title, url: link }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { sh.textContent = '✔ ' + UI.copied; });
      };
      paintSaves();
    });
  }

  // ---------- Busca por intenção ("pizza aberta perto") ----------
  var sf = $('[data-search-form]');
  if (sf) {
    var q = params.get('q') || '';
    sf.elements.q.value = q;
    var OPEN = ['aberto', 'aberta', 'abierto', 'abierta', 'open', 'agora', 'ahora', 'now'];
    var NEAR = ['perto', 'cerca', 'near', 'proximo', 'proxima', 'aqui', 'me', 'mi', 'de', 'mim'];
    var FREE = ['gratis', 'gratuito', 'free', 'barato'];
    getIndex(function (all) {
      var words = norm(q).split(/\s+/).filter(Boolean);
      var wantOpen = words.some(function (w) { return OPEN.indexOf(w) >= 0; });
      var wantNear = words.some(function (w) { return ['perto', 'cerca', 'near'].indexOf(w) >= 0; });
      var wantFree = words.some(function (w) { return FREE.indexOf(w) >= 0; });
      var terms = words.filter(function (w) { return OPEN.indexOf(w) < 0 && NEAR.indexOf(w) < 0 && FREE.indexOf(w) < 0 && w.length > 1; });
      function render(pos) {
        var res = all.map(function (it) {
          var hay = norm([it.n, it.c, it.nb, it.d, it.kw].join(' ')), s = 0;
          terms.forEach(function (t) { if (norm(it.n).indexOf(t) >= 0) s += 5; else if (hay.indexOf(t) >= 0) s += 2; else if (hay.indexOf(t.slice(0, -1)) >= 0 && t.length > 3) s += 1; });
          if (terms.length && !s) return null;
          if (wantOpen && it.h && !isOpen(it.h)) return null;
          if (wantOpen && !it.h) return null;
          if (wantFree && !it.free) return null;
          if (it.v) s += 0.5;
          var d = pos && it.lat != null ? km(pos[0], pos[1], it.lat, it.lng) : null;
          return { it: it, s: s, d: d };
        }).filter(Boolean);
        res.sort(function (a, b) { return pos ? a.d - b.d : b.s - a.s; });
        $('[data-search-info]').textContent = q ? res.length + ' ' + UI.results + (wantOpen ? ' · ' + UI.openNow : '') + (pos ? ' · ' + UI.nearMe : '') : '';
        $('[data-search-results]').innerHTML = q ? res.slice(0, 40).map(function (r) { return card(r.it, r.d != null ? '<span class="dist">📍 ' + fmtKm(r.d) + '</span>' : ''); }).join('') : '';
        paintSaves();
      }
      render(null);
      if (wantNear) locate(render);
    });
  }

  // ---------- Briefing rápido → WhatsApp ----------
  $$('[data-brief]').forEach(function (f) {
    var steps = $$('[data-step]', f), i = 0, data = {};
    var back = $('[data-back]', f), send = $('[data-send]', f), bar = $('[data-bar]', f), num = $('[data-stepnum]', f);
    function show() {
      steps.forEach(function (s, k) { s.hidden = k !== i; });
      bar.style.width = ((i + 1) / steps.length * 100) + '%'; num.textContent = i + 1; back.hidden = i === 0;
      var first = steps[i].querySelector('button, input'); if (first && i > 0) first.focus();
    }
    function msg() {
      var name = f.elements.name.value.trim();
      return f.dataset.intro + '\n• ' + [data.goal, data.type, data.area, name].filter(Boolean).join('\n• ');
    }
    f.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick]'); if (!b) return;
      data[b.dataset.pick] = b.value;
      $$('[data-pick="' + b.dataset.pick + '"]', f).forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      if (i < steps.length - 1) { i++; show(); }
    });
    back.addEventListener('click', function () { if (i > 0) { i--; show(); } });
    send.addEventListener('click', function () { send.href = 'https://wa.me/' + f.dataset.wa + '?text=' + encodeURIComponent(msg()); });
    show();
  });

  // ---------- Reivindicar ficha / cadastrar negócio ----------
  $$('[data-claim]').forEach(function (a) {
    a.href = 'https://wa.me/' + html.dataset.wa + '?text=' + encodeURIComponent(UI.claimCta + ': ' + document.title);
    a.target = '_blank'; a.rel = 'noopener';
  });

  // ---------- Analítica (eventos) + consentimento LGPD ----------
  // Sem provedor configurado (SITE.analytics = null) os eventos só vão para window.dataLayer: nada sai do aparelho.
  var AN = null; try { AN = JSON.parse(($('#an') || {}).textContent || 'null'); } catch (e) {}
  window.dataLayer = window.dataLayer || [];
  function track(name, props) {
    props = props || {}; props.page = location.pathname; props.lang = html.dataset.lang;
    window.dataLayer.push({ event: name, props: props });
    try { if (window.plausible) window.plausible(name, { props: props }); else if (window.gtag) window.gtag('event', name, props); } catch (e) {}
  }
  window.portalTrack = track;
  function loadAnalytics() {
    if (!AN) return;
    var s = document.createElement('script'); s.defer = true;
    if (AN.provider === 'plausible') { s.src = 'https://plausible.io/js/script.tagged-events.js'; s.dataset.domain = AN.domain; window.plausible = window.plausible || function () { (window.plausible.q = window.plausible.q || []).push(arguments); }; }
    else if (AN.provider === 'ga4') { s.src = 'https://www.googletagmanager.com/gtag/js?id=' + AN.id; window.gtag = function () { window.dataLayer.push(arguments); }; window.gtag('js', new Date()); window.gtag('config', AN.id, { anonymize_ip: true }); }
    document.head.appendChild(s);
  }
  if (AN) {
    // Plausible não usa cookies: carrega direto. GA4 usa cookies: só após consentimento.
    var consent = store.get('consent', null), box = $('[data-consent]');
    if (AN.provider === 'plausible' || consent === 'yes') loadAnalytics();
    else if (consent == null && box) {
      box.hidden = false;
      $('[data-consent-yes]', box).onclick = function () { store.set('consent', 'yes'); box.hidden = true; loadAnalytics(); };
      $('[data-consent-no]', box).onclick = function () { store.set('consent', 'no'); box.hidden = true; };
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a, button'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (a.dataset.track) track(a.dataset.track, { label: a.textContent.trim().slice(0, 60) });
    else if (/^https:\/\/wa\.me\//.test(h)) track('whatsapp_click', { label: document.title });
    else if (/^tel:/.test(h)) track('phone_click', { number: h.slice(4) });
    else if (/^mailto:/.test(h)) track('email_click');
    if (a.dataset.save) track('save_trip', { item: a.dataset.save });
    if (a.dataset.pick && a.dataset.pick === 'goal') track('brief_start', { goal: a.value });
    if (a.hasAttribute('data-send')) track('brief_complete');
  }, true);
  $$('form[role=search]').forEach(function (f) { f.addEventListener('submit', function () { track('search', { q: (f.elements.q || {}).value }); }); });

  // ---------- Offline ----------
  var off = $('.offline');
  var upd = function () { if (off) off.hidden = navigator.onLine; };
  window.addEventListener('online', upd); window.addEventListener('offline', upd); upd();
  if ('serviceWorker' in navigator && !PREVIEW && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(function () {});

  // Tema: claro por padrão; escuro só se a pessoa escolher (guardado no aparelho)
  var tb = document.querySelector('[data-theme-toggle]');
  if (tb) {
    var paintTheme = function () { tb.setAttribute('aria-pressed', html.dataset.theme === 'dark' ? 'true' : 'false'); };
    paintTheme();
    tb.addEventListener('click', function () {
      var dark = html.dataset.theme !== 'dark';
      if (dark) html.dataset.theme = 'dark'; else delete html.dataset.theme;
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
      paintTheme(); track('theme_' + (dark ? 'dark' : 'light'));
    });
  }
})();
