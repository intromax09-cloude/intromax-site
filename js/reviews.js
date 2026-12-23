/* ===========================================================================
   ВІДГУКИ
   ---------------------------------------------------------------------------
   Список складається з двох джерел, новіші зверху:
   1. /reviews-data.js (window.IMX_REVIEWS) — відгуки з Freelancehunt, показуються одразу.
      text і service там — обʼєкти {uk, en, ru}; там же window.IMX_REVIEW_EDITS — правки поверх відгуку з форми.
   2. GET /api/reviews — відгуки з форми сайту, опубліковані кнопкою в Telegram
      (functions/_lib/reviews.js); додаються після завантаження. Помилка API розділ не ламає.
      Мовою сторінки: поле i18n з API; поки перекладу нема — оригінал.
   Новий відгук зʼявляється без правки коду й деплою.
   Після правки reviews-data.js змінити ?v= у тегу script, інакше браузер візьме стару копію.
   Порожній список = розділ і посилання на нього приховані.

   Поля: name, handle ('@нік' або ''), service, rating 1..5, date 'РРРР-ММ-ДД', text, source;
   необовʼязкові link і comment (з форми) та details (у reviews-data.js) відкриваються у вікні подробиць.
=========================================================================== */
(function(){
  var LANG = (document.documentElement.lang || 'uk').slice(0, 2);
  var EDITS = window.IMX_REVIEW_EDITS || {};
  var REVIEWS = merge(window.IMX_REVIEWS, []);

  var DIRECT_URL = 'https://ig.me/m/intromax.tech';

  /* Cloudflare Pages Functions: прийняти відгук і віддати опубліковані */
  var REVIEW_ENDPOINT = '/api/review';
  var REVIEWS_URL = '/api/reviews';

  var MONTHS = ['січня','лютого','березня','квітня','травня','червня',
                'липня','серпня','вересня','жовтня','листопада','грудня'];

  function esc(s){
    return String(s == null ? '' : s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
      .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  /* текст і однорядкові поля чистимо так само, як сервер: довжина тут і там рахується однаково */
  function cleanLine(v){
    return String(v || '').replace(/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]+/gu, ' ').replace(/\s+/g, ' ').trim();
  }
  function cleanText(v){
    return String(v || '').replace(/\r\n?|[\p{Zl}\p{Zp}]/gu, '\n').replace(/(?:(?!\n)[\p{Cc}\p{Bidi_Control}])+/gu, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }
  function valid(rv){
    return !!(rv && typeof rv.name === 'string' && rv.name && typeof rv.text === 'string' && rv.text && rv.rating >= 1 && rv.rating <= 5);
  }
  /* рядок або {uk, en, ru} → рядок мовою сторінки; усе інше відкидаємо */
  function inLang(v){
    if(v && typeof v === 'object') v = v[LANG] || v.uk;
    return typeof v === 'string' ? v : '';
  }
  /* тексти мовою сторінки, окремо по кожному полю: правка з reviews-data.js → переклад з API (i18n) → оригінал */
  function localize(rv){
    if(!rv || typeof rv !== 'object') return null;
    var key = rv.date + '|' + rv.name;
    var edit = Object.prototype.hasOwnProperty.call(EDITS, key) ? EDITS[key] : {};
    var tr = (rv.i18n && rv.i18n[LANG]) || {};
    var out = Object.assign({}, rv);
    ['text', 'comment', 'service'].forEach(function(f){ out[f] = inLang(edit[f]) || inLang(tr[f]) || inLang(rv[f]); });
    if(edit.link) out.link = edit.link;
    if(edit.details) out.details = edit.details;
    return out;
  }
  /* відгуки з сервера стоять першими: за однакової дати вони новіші (сортування стабільне) */
  function merge(base, fresh){
    return [].concat(fresh || [], base || []).map(localize).filter(valid)
      .sort(function(a, b){ return String(b.date).localeCompare(String(a.date)); });
  }
  function plural(n, one, few, many){
    if(LANG === 'en') return n === 1 ? one : many;
    var d = n % 10, h = n % 100;
    if(d === 1 && h !== 11) return one;
    if(d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
    return many;
  }
  function fmtDate(iso){
    var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(iso || ''));
    if(!m) return '';
    var mon = MONTHS[parseInt(m[2],10) - 1] || '';
    return (m[3] ? parseInt(m[3],10) + ' ' : '') + mon + ' ' + m[1];
  }
  function starSvg(filled){
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path class="' +
      (filled ? 'on' : 'off') +
      '" d="M12 2.6l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.4l-5.8 3.05 1.1-6.46L2.6 9.42l6.5-.94z"/></svg>';
  }
  function starsRow(rating){
    var r = Math.max(0, Math.min(5, Math.round(rating || 0))), out = '';
    for(var i = 1; i <= 5; i++) out += starSvg(i <= r);
    return '<span class="stars" role="img" aria-label="Оцінка ' + r + ' з 5">' + out + '</span>';
  }

  /* ---------- подробиці відгуку ---------- */
  /* посилання на проєкт: те саме правило, що на сервері (functions/_lib/reviews.js, publicLink).
     Пропускає лише http і https; адресу без схеми доповнює https. */
  function safeLink(v){
    var s = typeof v === 'string' ? v.trim() : '';
    if(!s || s.length > 2000 || /[\s<>"`\\\p{Cc}\p{Bidi_Control}]/u.test(s)) return '';
    if(!/^[a-z][a-z0-9+.-]*:/i.test(s)) s = 'https://' + s;
    if(!/^https?:\/\//i.test(s)) return '';
    var u;
    try { u = new URL(s); } catch(e){ return ''; }
    if(u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    if(u.username || u.password) return '';
    if(!/^[^.]+(\.[^.]+)+$/.test(u.hostname)) return '';
    return u.href.length <= 2000 ? u.href : '';
  }
  function detailsOf(rv){
    var d = rv.details;
    return d ? (d[LANG] || d.uk || null) : null;
  }
  function commentOf(rv){ return typeof rv.comment === 'string' ? cleanText(rv.comment) : ''; }
  function hasMore(rv){ return !!(detailsOf(rv) || safeLink(rv.link) || commentOf(rv)); }
  function sourceName(rv){ return rv.source === 'freelancehunt' ? 'Відгук із Freelancehunt' : ''; }

  /* ---------- витрина ---------- */
  function serviceName(s){
    if(s && typeof s === 'object') return s[LANG] || s.uk || '';
    return s || '';
  }
  function cardHtml(rv, i){
    var sub = [rv.handle, sourceName(rv)].filter(Boolean).map(esc).join(' · ');
    var more = hasMore(rv);
    var service = serviceName(rv.service);
    var tags = service ? '<span class="tag">' + esc(service) + '</span>' : '';
    var initial = esc(String.fromCodePoint(rv.name.trim().codePointAt(0) || 63).toUpperCase());
    return '' +
      '<article class="review-card' + (more ? ' has-more' : '') + '" data-i="' + i + '">' +
        '<div class="review-card-top">' + starsRow(rv.rating) +
          '<span class="review-date">' + esc(fmtDate(rv.date)) + '</span>' +
        '</div>' +
        '<div class="review-body"><p class="review-text">' + esc(rv.text) + '</p>' +
          (more ? '' : '<button type="button" class="review-more" aria-expanded="false" hidden>Читати повністю</button>') + '</div>' +
        '<div class="review-foot">' +
          '<div class="review-ava" aria-hidden="true">' + initial + '</div>' +
          '<div class="review-who">' +
            '<span class="review-name">' + esc(rv.name) + '</span>' +
            (sub ? '<span class="review-sub">' + sub + '</span>' : '') +
          '</div>' +
        '</div>' +
        (tags ? '<div class="review-tags">' + tags + '</div>' : '') +
        (more ? '<button type="button" class="btn btn-ghost btn-sm review-open" aria-haspopup="dialog">' +
          (detailsOf(rv) ? 'Що ми зробили' : 'Детальніше') + '<span class="arr" aria-hidden="true">→</span></button>' : '') +
      '</article>';
  }

  var relayout = null, painted = false;
  /* без жодного відгуку розділ і посилання на нього приховані */
  function showSection(on){
    var sec = document.getElementById('reviews');
    if(sec) sec.hidden = !on;
    [].forEach.call(document.querySelectorAll('a[href="#reviews"],[data-tab="reviews"]'), function(a){ a.hidden = !on; });
  }
  function buildShell(host){
    var arrow = function(dir, label, d){
      return '<button type="button" class="rv-arrow" data-dir="' + dir + '" aria-label="' + label + '">' +
               '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>' +
             '</button>';
    };

    host.innerHTML =
      '<div class="reviews-shell">' +
        '<div class="reviews-bar"><div class="reviews-summary" id="reviews-summary"></div>' +
          '<div class="reviews-nav" id="reviews-nav">' +
            arrow(-1, 'Попередні відгуки', 'M15 5l-7 7 7 7') +
            arrow(1,  'Наступні відгуки',  'M9 5l7 7-7 7') +
          '</div>' +
        '</div>' +
        '<div class="reviews-scroller" id="reviews-scroller" ' +
             'tabindex="0" role="region" aria-label="Відгуки клієнтів — гортайте вбік">' +
        '</div>' +
        '<div class="reviews-progress" id="reviews-progress"><span></span></div>' +
      '</div>' +
      '<div class="reviews-cta">' +
        '<button type="button" class="btn btn-ghost" data-open-review>Залишити відгук</button>' +
        '<span class="hint">Працювали з нами? На відгук потрібна одна хвилина.</span>' +
      '</div>';

    /* каркас, створений після першого малювання, спостерігач появи вже не побачить */
    if(painted) host.firstChild.classList.add('reveal');
    relayout = wireScroller();
  }
  function renderReviews(){
    var host = document.getElementById('reviews-body');
    if(!host) return;
    var n = REVIEWS.length;
    showSection(n > 0);
    if(!n){ painted = true; return; }
    if(!document.getElementById('reviews-scroller')) buildShell(host);
    painted = true;

    var summary = document.getElementById('reviews-summary');
    summary.hidden = n < 3;
    if(n >= 3){
      var sum = REVIEWS.reduce(function(a, r){ return a + (Number(r.rating) || 0); }, 0);
      var avg = (sum / n).toFixed(1).replace('.', LANG === 'en' ? '.' : ',');
      summary.innerHTML = '<span class="avg">' + avg + '</span>' + starsRow(sum / n) +
                          '<span>' + n + ' ' + plural(n, 'відгук', 'відгуки', 'відгуків') + '</span>';
    }
    var sc = document.getElementById('reviews-scroller');
    sc.classList.toggle('solo', n === 1);
    sc.innerHTML = REVIEWS.map(cardHtml).join('');
    sc.scrollTo({left:0, behavior:'instant'});
    relayout();
  }
  function loadReviews(){
    if(!window.fetch) return;
    fetch(REVIEWS_URL)
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(data){
        if(!data || !Array.isArray(data.reviews) || !data.reviews.length) return;
        REVIEWS = merge(window.IMX_REVIEWS, data.reviews);
        renderReviews();
      })
      .catch(function(){ /* без API лишаються відгуки з файлу */ });
  }

  function wireScroller(){
    var sc   = document.getElementById('reviews-scroller');
    var nav  = document.getElementById('reviews-nav');
    var prog = document.getElementById('reviews-progress');
    if(!sc) return;
    var bar     = prog.querySelector('span');
    var arrows  = nav.querySelectorAll('.rv-arrow');
    var smooth  = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function gap(){
      var cs = getComputedStyle(sc);
      return parseFloat(cs.columnGap || cs.gap) || 22;
    }
    function stepPx(){
      var card = sc.querySelector('.review-card');
      if(!card) return sc.clientWidth;
      var g = gap();
      var w = card.getBoundingClientRect().width + g;
      var perView = Math.max(1, Math.floor((sc.clientWidth + g) / w));
      return w * perView;
    }
    function update(){
      var max = sc.scrollWidth - sc.clientWidth;
      if(max <= 2) return;
      arrows[0].disabled = sc.scrollLeft <= 2;
      arrows[1].disabled = sc.scrollLeft >= max - 2;
      bar.style.width      = (sc.clientWidth / sc.scrollWidth * 100) + '%';
      bar.style.marginLeft = (sc.scrollLeft  / sc.scrollWidth * 100) + '%';
    }
    function layout(){
      // міряємо завжди з фіксованою шириною картки, інакше «розтягнутий» стан бреше
      sc.classList.remove('fill');
      var scrollable = sc.scrollWidth - sc.clientWidth > 2;
      if(!scrollable) sc.classList.add('fill');
      nav.hidden  = !scrollable;
      prog.hidden = !scrollable;
      /* кнопка потрібна лише там, де текст справді обрізано */
      [].forEach.call(sc.querySelectorAll('.review-card:not(.open)'), function(card){
        var t = card.querySelector('.review-text'), b = card.querySelector('.review-more');
        if(b) b.hidden = t.scrollHeight - t.clientHeight <= 2;
      });
      update();
    }
    sc.addEventListener('click', function(e){
      var b = e.target.closest('.review-more');
      if(b){
        var open = b.closest('.review-card').classList.toggle('open');
        b.setAttribute('aria-expanded', open ? 'true' : 'false');
        b.textContent = open ? 'Згорнути' : 'Читати повністю';
        return;
      }
      var card = e.target.closest('.review-card.has-more');
      if(!card) return;
      /* виділення тексту мишкою не відкриває вікно */
      if(!e.target.closest('.review-open') && window.getSelection && String(window.getSelection())) return;
      openDetails(REVIEWS[card.getAttribute('data-i')], card.querySelector('.review-open'));
    });

    arrows.forEach(function(btn){
      btn.addEventListener('click', function(){
        var dir = parseInt(btn.getAttribute('data-dir'), 10);
        sc.scrollBy({ left: dir * stepPx(), behavior: smooth ? 'smooth' : 'auto' });
      });
    });
    /* палець (23.12.2026): стрічка йде за пальцем, легкого руху вбік досить на одну картку. Вертикаль лишається сторінці
       (touch-action:pan-y у стилях). Миша не чіпається: нею виділяють текст, для неї є стрілки */
    var drag = null, anim = 0, swiped = 0;
    function stops(){
      var max = sc.scrollWidth - sc.clientWidth, first = sc.firstElementChild ? sc.firstElementChild.offsetLeft : 0;
      return [].map.call(sc.children, function(c){ return Math.min(max, c.offsetLeft - first); })
        .filter(function(v, i, a){ return !i || v - a[i - 1] > 2; });
    }
    function nearest(list, x){ return list.reduce(function(b, v){ return Math.abs(v - x) < Math.abs(b - x) ? v : b; }, list[0]); }
    function glide(to){
      cancelAnimationFrame(anim);
      var from = sc.scrollLeft, t0 = 0, ms = smooth ? 380 : 0;
      (function step(t){
        if(t && !t0) t0 = t;
        var k = ms ? Math.min(1, t ? (t - t0) / ms : 0) : 1;
        sc.scrollLeft = from + (to - from) * (1 - Math.pow(1 - k, 4));
        if(k < 1) anim = requestAnimationFrame(step); else { anim = 0; sc.classList.remove('dragging'); }
      })(0);
    }
    sc.addEventListener('pointerdown', function(e){
      if(e.pointerType === 'mouse' || !e.isPrimary || sc.scrollWidth - sc.clientWidth <= 2) return;
      cancelAnimationFrame(anim); anim = 0;
      drag = {id: e.pointerId, x: e.clientX, y: e.clientY, left: sc.scrollLeft, on: false, lx: e.clientX, lt: e.timeStamp, v: 0};
    });
    sc.addEventListener('pointermove', function(e){
      if(!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if(!drag.on){
        if(Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
        drag.on = true; drag.x = e.clientX; dx = 0;
        sc.classList.add('dragging');
      }
      var dt = e.timeStamp - drag.lt;
      if(dt > 0){ drag.v = drag.v * .6 + (e.clientX - drag.lx) / dt * .4; drag.lx = e.clientX; drag.lt = e.timeStamp; }
      sc.scrollLeft = drag.left - dx;
    });
    function drop(e){
      if(!drag || e.pointerId !== drag.id) return;
      var d = drag, list = stops(), now = sc.scrollLeft; drag = null;
      if(!d.on){ if(sc.classList.contains('dragging')) glide(nearest(list, now)); return; }
      swiped = Date.now();
      var moved = now - d.left, v = e.timeStamp - d.lt > 90 ? 0 : -d.v, to = nearest(list, now + v * 120);
      /* легкий свайп: щонайменше одна картка в бік руху; повернув палець назад — лишаємось */
      if(Math.abs(moved) > 18 && moved * v >= 0){
        var start = nearest(list, d.left), i = list.indexOf(start) + (moved > 0 ? 1 : -1);
        if(to === start && list[i] !== undefined) to = list[i];
      }
      glide(to);
    }
    sc.addEventListener('pointerup', drop);
    sc.addEventListener('pointercancel', drop);
    /* кінець свайпу — не натиск: вікно подробиць не відкриваємо */
    sc.addEventListener('click', function(e){ if(Date.now() - swiped < 350){ e.preventDefault(); e.stopPropagation(); } }, true);

    sc.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', layout);
    if(document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    return layout;
  }

  /* ---------- вікно подробиць ---------- */
  var dOverlay = document.getElementById('rvd-overlay');
  var dBox     = document.getElementById('rvd-modal');
  var dBody    = document.getElementById('rvd-body');
  var dFrom    = null;

  function reviewKey(rv){ return [rv.date, rv.name, rv.text].join('|'); }
  function detailsHtml(rv){
    var d = detailsOf(rv) || {};
    var link = safeLink(rv.link);
    var author = [rv.name, rv.handle, sourceName(rv)].filter(Boolean).map(esc).join(' · ');
    function block(title, body){ return body ? '<div class="cm-block"><h4>' + title + '</h4>' + body + '</div>' : ''; }
    function para(text){ return text ? '<p>' + esc(text) + '</p>' : ''; }
    function list(items){
      return items && items.length ? '<ul>' + items.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '';
    }
    var anchor = link ? '<a class="rvd-link" href="' + esc(link) + '" target="_blank" rel="nofollow noopener noreferrer ugc">' +
      esc(new URL(link).hostname.replace(/^www\./, '')) + ' ↗</a>' : '';
    return '<div class="rvd-meta">' + starsRow(rv.rating) + '<span class="review-date">' + esc(fmtDate(rv.date)) + '</span></div>' +
      '<h3 class="cm-title" id="rvd-title">' + esc(serviceName(rv.service) || 'Відгук клієнта') + '</h3>' +
      '<blockquote class="rvd-quote">' + esc(rv.text) + '</blockquote>' +
      '<p class="rvd-author">' + author + '</p>' +
      block('Завдання', para(d.task)) +
      block('Що зроблено', list(d.done)) +
      block('Технічні рішення', list(d.tech)) +
      block('Результат', para(d.result)) +
      block('Посилання на проєкт', anchor) +
      block('Коментар клієнта', para(commentOf(rv)));
  }
  function openDetails(rv, trigger){
    if(!dOverlay || !rv) return;
    dFrom = { el: trigger, key: reviewKey(rv) };
    dBody.innerHTML = detailsHtml(rv);
    dOverlay.classList.add('open');
    document.documentElement.classList.add('modal-lock');
    dBody.scrollTop = 0;
    dBody.tabIndex = -1; dBody.focus({preventScroll:true}); /* крутиться вміст: фокус на ньому, щоб працювали клавіші */
  }
  function closeDetails(){
    if(!dOverlay.classList.contains('open')) return;
    dOverlay.classList.remove('open');
    dBody.innerHTML = '';
    document.documentElement.classList.remove('modal-lock');
    var el = dFrom && dFrom.el;
    /* поки вікно було відкрите, список могли перемалювати після відповіді API */
    if(dFrom && (!el || !document.contains(el))){
      var i = REVIEWS.map(reviewKey).indexOf(dFrom.key);
      el = document.querySelector('#reviews-scroller .review-card[data-i="' + i + '"] .review-open');
    }
    if(el) el.focus({preventScroll:true});
    dFrom = null;
  }
  if(dOverlay){
    document.getElementById('rvd-x').addEventListener('click', closeDetails);
    dOverlay.addEventListener('mousedown', function(e){ if(e.target === dOverlay) closeDetails(); });
    document.addEventListener('keydown', function(e){
      if(!dOverlay.classList.contains('open')) return;
      if(e.key === 'Escape'){ closeDetails(); return; }
      if(e.key !== 'Tab') return;
      var items = Array.prototype.slice.call(dBox.querySelectorAll('button, a[href]'));
      var first = items[0], last = items[items.length - 1];
      if(items.indexOf(document.activeElement) === -1){ e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      else if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
      else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
    });
  }

  /* ---------- модалка ---------- */
  var overlay   = document.getElementById('review-modal');
  var box       = overlay ? overlay.querySelector('.review-modal') : null;
  var form      = document.getElementById('review-form');
  var formPane  = document.getElementById('review-form-pane');
  var donePane  = document.getElementById('review-done-pane');
  var statusEl  = document.getElementById('review-status');
  var submitBtn = document.getElementById('submit-review-btn');
  var starsBox  = document.getElementById('stars-input');
  var lastFocus = null;
  var unseenDone = false;

  if(!overlay || !form){ renderReviews(); loadReviews(); return; }

  /* зірки-перемикачі */
  var STAR_LABELS = ['Погано','Так собі','Нормально','Добре','Чудово'];
  (function buildStars(){
    var html = '';
    for(var i = 1; i <= 5; i++){
      html += '<input type="radio" name="rating" id="rv-star-' + i + '" value="' + i + '">' +
              '<label for="rv-star-' + i + '" title="' + STAR_LABELS[i-1] + '" ' +
                'aria-label="' + i + ' з 5 — ' + STAR_LABELS[i-1] + '">' +
                '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
                '<path d="M12 2.6l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.4l-5.8 3.05 1.1-6.46L2.6 9.42l6.5-.94z"/>' +
                '</svg></label>';
    }
    starsBox.innerHTML = html;
  })();

  function paintStars(value){
    starsBox.querySelectorAll('label').forEach(function(lb, idx){
      lb.classList.toggle('on', idx < value);
    });
  }
  function currentRating(){
    var checked = form.querySelector('input[name="rating"]:checked');
    return checked ? parseInt(checked.value, 10) : 0;
  }
  starsBox.addEventListener('change', function(){
    paintStars(currentRating());
    clearInvalid(document.getElementById('rating-field'));
  });
  starsBox.querySelectorAll('label').forEach(function(lb, idx){
    lb.addEventListener('mouseenter', function(){ paintStars(idx + 1); });
  });
  starsBox.addEventListener('mouseleave', function(){ paintStars(currentRating()); });

  /* «Інше» відкриває окреме поле — до вибору його не видно */
  var serviceEl   = document.getElementById('rv-service');
  var otherWrap   = document.getElementById('rv-other-wrap');
  var otherInput  = document.getElementById('rv-service-other');
  function syncOther(){
    if(!serviceEl || !otherWrap) return;
    var on = serviceEl.value === 'Інше';
    otherWrap.hidden = !on;
    if(!on){ otherInput.value = ''; clearInvalid(otherWrap); }
  }
  if(serviceEl) serviceEl.addEventListener('change', syncOther);

  /* лічильник символів */
  var textEl  = document.getElementById('rv-text');
  var countEl = document.getElementById('rv-count');
  textEl.addEventListener('input', function(){ countEl.textContent = textEl.value.length; });

  /* валідація */
  function markInvalid(el){ if(el) el.classList.add('invalid'); }
  function clearInvalid(el){
    if(!el) return;
    el.classList.remove('invalid');
    var note = el.nextElementSibling;
    if(note && note.classList.contains('field-error')) note.remove();
  }
  function showProblem(p){
    var wrap = p.el && p.el.closest('.field, .check, .rating-field');
    if(!wrap){ setStatus(p.msg, true); return; }
    setStatus('', false);
    var note = document.createElement('div');
    note.className = 'field-error';
    note.setAttribute('role', 'alert');
    note.textContent = p.msg;
    wrap.insertAdjacentElement('afterend', note);
    p.el.focus({preventScroll:true});
    wrap.scrollIntoView({block:'center'});
  }
  form.addEventListener('input', function(e){
    var w = e.target.closest('.field, .check, .rating-field');
    if(w) clearInvalid(w);
    if(statusEl.classList.contains('err')) setStatus('', false);
  });

  function setStatus(text, isError, withFallback){
    statusEl.classList.toggle('err', !!isError);
    statusEl.textContent = text || '';
    if(withFallback){
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'fallback';
      b.textContent = 'Скопіювати відгук і відкрити Direct';
      b.addEventListener('click', copyToDirect);
      statusEl.appendChild(document.createElement('br'));
      statusEl.appendChild(b);
    }
    if(isError) statusEl.scrollIntoView({block:'nearest'});
  }

  function validate(){
    var problems = [];
    var nameEl = document.getElementById('rv-name');
    var consent = document.getElementById('rv-consent');

    if(!currentRating()){
      markInvalid(document.getElementById('rating-field'));
      problems.push({ el: document.getElementById('rv-star-5'), msg: 'Поставте, будь ласка, оцінку.' });
    }
    if(!cleanLine(nameEl.value)){
      markInvalid(nameEl.closest('.field'));
      problems.push({ el: nameEl, msg: 'Вкажіть ім’я — як вас підписати.' });
    }
    if(cleanText(textEl.value).length < 10){
      markInvalid(textEl.closest('.field'));
      problems.push({ el: textEl, msg: 'Напишіть хоча б одне речення — так відгук буде корисним.' });
    }
    var linkEl = document.getElementById('rv-link');
    if(linkEl.value.trim() && !safeLink(linkEl.value)){
      markInvalid(linkEl.closest('.field'));
      problems.push({ el: linkEl, msg: 'Перевірте посилання: потрібна адреса сторінки, наприклад https://example.com' });
    }
    if(otherWrap && !otherWrap.hidden && !cleanLine(otherInput.value)){
      markInvalid(otherWrap);
      problems.push({ el: otherInput, msg: 'Напишіть, що саме замовляли.' });
    }
    if(!consent.checked){
      markInvalid(document.getElementById('rv-consent-wrap'));
      problems.push({ el: consent, msg: 'Потрібна ваша згода на публікацію.' });
    }
    return problems;
  }

  function copyToDirect(){
    var data = new FormData(form);
    var what = data.get('service_other') || data.get('service');
    var msg = 'Відгук про Intromax\n\n' +
              'Ім’я: ' + (data.get('name') || '—') + '\n' +
              'Оцінка: ' + (data.get('rating') || '—') + '/5\n' +
              (what ? 'Що робили: ' + what + '\n' : '') +
              (data.get('link') ? 'Посилання на проєкт: ' + data.get('link') + '\n' : '') + '\n' +
              (data.get('text') || '') +
              (data.get('comment') ? '\n\nКоментар: ' + data.get('comment') : '');
    function go(){ window.open(DIRECT_URL, '_blank', 'noopener'); }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(msg).then(go, go);
    } else { go(); }
  }

  form.addEventListener('submit', function(e){
    e.preventDefault();
    ['.field', '.check', '.rating-field'].forEach(function(sel){
      form.querySelectorAll(sel).forEach(clearInvalid);
    });

    var problems = validate();
    if(problems.length){
      showProblem(problems[0]);
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Надсилаю…';
    setStatus('', false);

    /* завислий запит обриваємо: повтор безпечний, той самий відгук сервер удруге не заведе */
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function(){ if(ctl) ctl.abort(); }, 25000);

    fetch(REVIEW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(new FormData(form)).toString(),
      signal: ctl ? ctl.signal : undefined
    })
    .then(function(res){
      clearTimeout(timer);
      if(!res.ok){ var e = new Error('HTTP ' + res.status); e.status = res.status; throw e; }
      showDone();
    })
    .catch(function(err){
      clearTimeout(timer);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Надіслати відгук →';
      var msg = 'Не вдалось надіслати — схоже, зв’язок зник.';
      if(err && err.status) msg = 'Не вдалось надіслати. Спробуйте ще раз за хвилину.';
      if(err && err.status === 429) msg = 'Сьогодні надійшло забагато відгуків. Надішліть свій у Direct або спробуйте завтра.';
      setStatus(msg, true, true);
    });
  });

  function showDone(){
    formPane.hidden = true;
    donePane.hidden = false;
    form.reset();
    syncOther();
    paintStars(0);
    countEl.textContent = '0';
    submitBtn.disabled = false;
    submitBtn.textContent = 'Надіслати відгук →';
    setStatus('', false);
    if(overlay.classList.contains('open')) document.getElementById('done-close-btn').focus();
    else unseenDone = true;
  }

  /* відкрити / закрити */
  function focusables(){
    var seenRadio = false;
    return Array.prototype.slice.call(box.querySelectorAll(
      'button:not([disabled]), a[href], input:not([type="hidden"]), select, textarea'
    )).filter(function(el){
      if(el.closest('[hidden]') || el.closest('.hp')) return false;
      if(el.type === 'radio'){
        var group = form.querySelectorAll('input[name="' + el.name + '"]');
        var checked = form.querySelector('input[name="' + el.name + '"]:checked');
        var keep = checked ? el === checked : el === group[0];
        if(!keep) return false;
        if(seenRadio) return false;
        seenRadio = true;
      }
      return true;
    });
  }

  function openModal(trigger){
    lastFocus = trigger || document.activeElement;
    formPane.hidden = unseenDone;
    donePane.hidden = !unseenDone;
    unseenDone = false;
    overlay.classList.add('open');
    document.documentElement.classList.add('modal-lock');
    var pane = formPane.hidden ? donePane : formPane;
    pane.tabIndex = -1;
    pane.focus({preventScroll:true}); // читалка озвучує заголовок діалогу, а не кнопку «закрити»; крутиться саме ця частина
    pane.scrollTop = 0;
    if(statusEl.classList.contains('err')) statusEl.scrollIntoView({block:'nearest'});
  }
  function closeModal(){
    overlay.classList.remove('open');
    document.documentElement.classList.remove('modal-lock');
    setStatus('', false);
    if(lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  document.addEventListener('click', function(e){
    var opener = e.target.closest('[data-open-review]');
    if(opener){ e.preventDefault(); openModal(opener); }
  });
  document.getElementById('close-review-btn').addEventListener('click', closeModal);
  document.getElementById('done-close-btn').addEventListener('click', closeModal);
  overlay.addEventListener('mousedown', function(e){ if(e.target === overlay) closeModal(); });

  document.addEventListener('keydown', function(e){
    if(!overlay.classList.contains('open')) return;
    if(e.key === 'Escape'){ closeModal(); return; }
    if(e.key !== 'Tab') return;
    var list = focusables();
    if(!list.length) return;
    var first = list[0], last = list[list.length - 1];
    var pos = list.indexOf(document.activeElement);
    if(pos === -1){ e.preventDefault(); (e.shiftKey ? last : first).focus(); }
    else if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  });

  renderReviews();
  loadReviews();

  window.IMX_REVIEW_FORM = function(){ openModal(null); };

  /* пряме посилання на форму: /?review. Чекаємо, поки заставка відпустить сторінку */
  if(/[?&]review(?:[=&]|$)/.test(location.search)){
    var waitIntro = function(){
      if(document.getElementById('intro') || document.documentElement.classList.contains('intro-lock')) return setTimeout(waitIntro, 150);
      openModal(null);
    };
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', waitIntro); else waitIntro();
  }
})();
