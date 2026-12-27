// Збирає розділ «Статті та новини» з articles/*.md (без зовнішніх пакетів):
//   statti/index.html, statti/<slug>/index.html, картки-новини в index.html (між маркерами BLOG:CARDS),
//   записи в sitemap.xml (між маркерами BLOG).
// Новий матеріал = новий .md і один запуск: node articles/build.js
// Шапка .md: title, slug, date (РРРР-ММ-ДД), tag (Стаття|Новина), excerpt, photo, alt,
// summary (3–4 тези через |: самі висновки своїми словами — їх видно в розкритій картці на головній).
// За бажанням: fit: contain (фото не обрізати), credit (підпис під фото), source (адреса чужої повної статті:
// тоді в тексті — лише власний короткий переказ, чужі тексти й фото не копіюємо).
// Розмітка тексту: ## і ### заголовки, абзаци, списки «- » та «1. », **жирне**, [посилання](адреса).
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'statti');
const SITE = 'https://intromax.com.ua';
const GENERATED = '<!-- Згенеровано articles/build.js. Руками не правити. -->';
const MONTHS = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const LIST_TITLE = 'Статті та новини';
const LIST_DESC = 'Статті та новини агенції Intromax про автоматизацію бізнесу: онлайн-запис, боти, сайти, AI-агенти.';

const read = f => fs.readFileSync(f, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');
// кінці рядків — як у index.html робочої копії, щоб повторний запуск не давав змін
const EOL = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').includes('\r\n') ? '\r\n' : '\n';
function write(file, text){
  const next = text.replace(/\n/g, EOL);
  if(fs.existsSync(file) && fs.readFileSync(file, 'utf8') === next) return;
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, next);
  console.log('записано ' + path.relative(ROOT, file));
}

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const dateText = d => { const [y, m, day] = d.split('-').map(Number); return day + ' ' + MONTHS[m - 1] + ' ' + y; };

function parse(name){
  const fail = why => { throw new Error('articles/' + name + ': ' + why); };
  const m = read(path.join(__dirname, name)).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if(!m) fail('немає шапки між рядками ---');
  const meta = {};
  for(const line of m[1].split('\n')){
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if(!kv) fail('незрозумілий рядок шапки: ' + line);
    meta[kv[1]] = kv[2].trim().replace(/^"([\s\S]*)"$/, '$1');
  }
  for(const k of ['title','slug','date','tag','excerpt','photo','alt','summary']) if(!meta[k]) fail('у шапці немає ' + k);
  if(!/^[a-z0-9-]+$/.test(meta.slug)) fail('slug — лише a-z, 0-9 і дефіс');
  const d = new Date(meta.date + 'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(meta.date) || isNaN(d) || d.toISOString().slice(0, 10) !== meta.date) fail('date — РРРР-ММ-ДД');
  if(meta.tag !== 'Стаття' && meta.tag !== 'Новина') fail('tag — Стаття або Новина');
  const local = meta.photo.split('?')[0];
  if(!local.startsWith('/img/') || !fs.existsSync(path.join(ROOT, local))) fail('photo — наявний файл у /img/');
  if(meta.source && !/^https?:\/\/[^\s"]+$/.test(meta.source)) fail('source — повна адреса http(s)');
  if(meta.credit) meta.creditHtml = inline(meta.credit, fail);
  meta.theses = meta.summary.split('|').map(s => s.trim()).filter(Boolean).map(s => inline(s, fail));
  if(meta.theses.length < 3 || meta.theses.length > 4) fail('summary — 3–4 тези через |');
  return Object.assign(meta, {html: markdown(m[2], fail)});
}

function inline(s, fail){
  return esc(s)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (all, text, url) => {
      if(!/^(https?:\/\/|\/|#|mailto:)/.test(url)) fail('дивна адреса посилання: ' + url);
      const ext = /^https?:/.test(url) && !url.startsWith(SITE) ? ' target="_blank" rel="noopener"' : '';
      return '<a href="' + url + '"' + ext + '>' + text + '</a>';
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

function markdown(src, fail){
  return src.trim().split(/\n{2,}/).map(block => {
    const lines = block.split('\n');
    const h = block.match(/^(##|###) (.+)$/);
    if(h) return `<h${h[1].length}>${inline(h[2], fail)}</h${h[1].length}>`;
    for(const [tag, re] of [['ul', /^- /], ['ol', /^\d+\. /]]){
      if(lines.every(l => re.test(l))) return `<${tag}>\n` + lines.map(l => '<li>' + inline(l.replace(re, ''), fail) + '</li>').join('\n') + `\n</${tag}>`;
    }
    if(lines.some(l => /^(#|- |\d+\. |>|\||```)/.test(l))) fail('непідтримувана розмітка (між блоками потрібен порожній рядок): ' + lines[0]);
    return '<p>' + inline(lines.join(' '), fail) + '</p>';
  }).join('\n');
}

const meta = a => `<span class="meta"><span class="tag">${a.tag}</span><time datetime="${a.date}">${dateText(a.date)}</time></span>`;
const photo = (a, lazy) => `<img src="${a.photo}" alt="${esc(a.alt)}" width="960" height="640"${lazy ? ' loading="lazy"' : ''}>`;
const card = (a, level, cls) => `<a class="${cls}" href="/statti/${a.slug}/">
  <span class="ph${a.fit === 'contain' ? ' contain' : ''}">${photo(a, true)}</span>
  <h${level}>${esc(a.title)}</h${level}>
  <time datetime="${a.date}">${dateText(a.date)}</time>
  <span class="go">Детальніше</span>
</a>`;

const NAV = [['/#services','Послуги й ціни'], ['/#order','Порахувати ціну'], ['/#cases','Кейси'], ['/#process','Як працюємо'], ['/#faq','Питання'], ['/#reviews','Відгуки']];
const navLinks = indent => NAV.map(([h, t]) => `${indent}<a href="${h}">${t}</a>`).join('\n');

function page({url, title, desc, type, head, main, cls = ''}){
  return `<!DOCTYPE html>
<html lang="uk">
<head>
${GENERATED}
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url}">
<link rel="icon" href="/favicon-180.png">
<meta name="theme-color" content="#131418">
<meta property="og:type" content="${type}">
<meta property="og:locale" content="uk_UA">
<meta property="og:site_name" content="Intromax">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${url}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/og-image.png">
${head}<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
${read(path.join(__dirname, 'page.css')).trim()}
</style>
</head>
<body>
<header>
  <nav>
    <a class="logo" href="/"><span class="logo-dot"></span>Intromax</a>
    <div class="navlinks">
${navLinks('      ')}
    </div>
    <a class="nav-cta" href="/?zayavka">Залишити заявку</a>
    <button type="button" class="burger" id="burger" aria-label="Меню" aria-expanded="false" aria-controls="mobile-menu"><span></span><span></span><span></span></button>
  </nav>
  <div class="mobile-menu" id="mobile-menu">
${navLinks('    ')}
    <a class="btn btn-primary" href="/?zayavka">Залишити заявку</a>
  </div>
</header>

<main${cls ? ` class="${cls}"` : ''}>${cls === 'list' ? '\n  <div class="sg" aria-hidden="true"><b class="q"></b><b class="a"></b></div>' : ''}
  <div class="wrap">
${main}
  </div>
</main>

<footer>
  <div class="wrap">
    <div class="foot-grid">
      <div class="foot-brand">
        <a class="logo" href="/" style="font-size:16px;"><span class="logo-dot"></span>Intromax</a>
        <p class="foot-about">Агенція автоматизації бізнесу в Україні.</p>
        <div class="foot-contacts">
          <a href="https://www.instagram.com/intromax.tech/" class="btn btn-ghost">Instagram</a>
          <a href="https://t.me/Intromax_tech" class="btn btn-ghost">Telegram</a>
          <a href="mailto:hello@intromax.com.ua" class="btn btn-ghost">hello@intromax.com.ua</a>
        </div>
      </div>
      <div class="foot-col">
        <div class="t">Послуги</div>
        <a href="/#services">Бот у Direct</a>
        <a href="/#services">Telegram-бот</a>
        <a href="/#services">AI-агент</a>
        <a href="/#services">Telegram Mini App</a>
        <a href="/#services">Сайти</a>
        <a href="/#services">Автоматизація на n8n</a>
      </div>
      <div class="foot-col">
        <div class="t">Інформація</div>
        <a href="/#process">Як працюємо</a>
        <a href="/#terms">Умови роботи</a>
        <a href="/#faq">Часті запитання</a>
        <a href="/#cases">Кейси</a>
        <a href="/#reviews">Відгуки</a>
        <a href="/partners">Партнерам</a>
        <a href="/statti/" aria-current="page">Статті</a>
      </div>
    </div>
    <div class="foot-row">
      <div>© 2026 Intromax</div>
      <div><a href="/privacy">Політика конфіденційності</a></div>
    </div>
  </div>
</footer>
<script>
(function(){
  var head = document.querySelector('header'), burger = document.getElementById('burger');
  function set(open){ head.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); }
  burger.addEventListener('click', function(){ set(!head.classList.contains('open')); });
  document.getElementById('mobile-menu').addEventListener('click', function(e){ if(e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') set(false); });
  function stuck(){ head.classList.toggle('stuck', window.pageYOffset > 12); }
  window.addEventListener('scroll', stuck, {passive:true});
  stuck();
})();
</script>
</body>
</html>
`;
}

function listPage(items){
  return page({url:'/statti/', title:LIST_TITLE + ' | Intromax', desc:LIST_DESC, type:'website', head:'', cls:'list', main:
`    <div class="list-head"><h1>Статті та <em>новини</em></h1></div>
    <div class="cards">
${items.map(a => card(a, 2, 'card surface')).join('\n')}
    </div>`});
}

function itemPage(a, items){
  const url = '/statti/' + a.slug + '/';
  let head = `<meta property="article:published_time" content="${a.date}">\n`;
  if(a.tag === 'Стаття'){
    const org = {'@type':'Organization', name:'Intromax', url:SITE + '/'};
    head += '<script type="application/ld+json">' + JSON.stringify({
      '@context':'https://schema.org', '@type':'Article', headline:a.title, description:a.excerpt,
      datePublished:a.date, dateModified:a.date, inLanguage:'uk', image:SITE + '/og-image.png',
      mainEntityOfPage:SITE + url, author:org,
      publisher:Object.assign({logo:{'@type':'ImageObject', url:SITE + '/favicon-180.png'}}, org)
    }).replace(/</g, '\\u003c') + '</script>\n';
  }
  const others = items.filter(x => x !== a).slice(0, 3);
  return page({url, title:a.title + ' | Intromax', desc:a.excerpt, type:'article', head, main:
`    <article class="column">
      <a class="back" href="/statti/">← Усі статті та новини</a>
      <div class="article-head">
        <h1>${esc(a.title)}</h1>
        ${meta(a)}
      </div>
      <figure class="photo${a.fit === 'contain' ? ' contain' : ''}">${photo(a, false)}${a.creditHtml ? '<figcaption>' + a.creditHtml + '</figcaption>' : ''}</figure>
      <div class="prose">
${a.html}
      </div>${a.source ? `
      <a class="source" href="${esc(a.source)}" target="_blank" rel="noopener nofollow">Читати повну версію на ${esc(new URL(a.source).hostname.replace(/^www\./, ''))} →</a>` : ''}
      <template id="story">
        <div class="article-head">
          <h1>${esc(a.title)}</h1>
          ${meta(a)}
        </div>
        <figure class="photo${a.fit === 'contain' ? ' contain' : ''}">${photo(a, false)}${a.creditHtml ? '<figcaption>' + a.creditHtml + '</figcaption>' : ''}</figure>
        <div class="prose">
<ul>
${a.theses.map(t => '<li>' + t + '</li>').join('\n')}
</ul>
        </div>
        <a class="source" href="${url}">Читати повністю →</a>${a.source ? `
        <a class="source" href="${esc(a.source)}" target="_blank" rel="noopener nofollow">Повна версія на ${esc(new URL(a.source).hostname.replace(/^www\./, ''))} →</a>` : ''}
      </template>
      <div class="cta surface">
${a.tag === 'Новина' ? `        <h2>Хочете стати партнером?</h2>
        <a class="btn btn-primary" href="/partners">Умови партнерства</a>` : `        <h2>Готові перестати <em>губити</em> заявки?</h2>
        <p>Опишіть завдання у формі — відповімо протягом 4 годин. Далі — ціна, строк і демо під вашу нішу.</p>
        <a class="btn btn-primary" href="/?zayavka">Залишити заявку</a>`}
      </div>
    </article>${others.length ? `
    <div class="others">
      <h2>Читайте також</h2>
      <div class="cards">
${others.map(x => card(x, 3, 'card surface')).join('\n')}
      </div>
    </div>` : ''}`});
}

function between(text, file, start, end, body){
  const i = text.indexOf(start), j = text.indexOf(end);
  if(i < 0 || j < i) throw new Error(file + ': не знайдено маркери ' + start + ' … ' + end);
  return text.slice(0, i + start.length) + '\n' + body + '\n' + text.slice(j);
}

function main(){
  const items = fs.readdirSync(__dirname).filter(f => f.endsWith('.md')).map(parse)
    // найновіші першими; за однакової дати — за slug, щоб порядок був сталий
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const slugs = new Set(items.map(a => a.slug));
  if(slugs.size !== items.length) throw new Error('однаковий slug у двох матеріалах');

  // спершу читаємо й перевіряємо маркери, пишемо тільки після цього
  const indexFile = path.join(ROOT, 'index.html'), mapFile = path.join(ROOT, 'sitemap.xml');
  const index = between(read(indexFile), 'index.html', '<!-- BLOG:CARDS -->', '<!-- /BLOG:CARDS -->',
    items.slice(0, 12).map(a => card(a, 3, 'blog-card')).join('\n'));
  const entry = (loc, date, priority) => `  <url>
    <loc>${SITE}${loc}</loc>
    <lastmod>${date}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>${priority}</priority>
  </url>`;
  const map = between(read(mapFile), 'sitemap.xml', '<!-- BLOG -->', '<!-- /BLOG -->', items.length
    ? [entry('/statti/', items[0].date, '0.6')].concat(items.map(a => entry('/statti/' + a.slug + '/', a.date, '0.5'))).join('\n') : '');

  write(path.join(OUT, 'index.html'), listPage(items));
  items.forEach(a => write(path.join(OUT, a.slug, 'index.html'), itemPage(a, items)));
  write(indexFile, index);
  write(mapFile, map);

  // прибрати сторінки матеріалів, яких більше немає (тільки згенеровані цим скриптом)
  for(const d of fs.readdirSync(OUT, {withFileTypes:true})){
    if(!d.isDirectory() || slugs.has(d.name)) continue;
    const file = path.join(OUT, d.name, 'index.html');
    if(!fs.existsSync(file) || !read(file).includes(GENERATED)) continue;
    fs.unlinkSync(file);
    if(!fs.readdirSync(path.join(OUT, d.name)).length) fs.rmdirSync(path.join(OUT, d.name));
    console.log('видалено statti/' + d.name);
  }
  console.log('матеріалів: ' + items.length);
}

main();
