// Збирає en/ версію з українських джерел: index.html і privacy.html (українська версія — джерело).
// Словники: i18n/en.json (головна) та i18n/privacy.en.json (політика) —
// ключ = точний рядок з української версії.
// Падає, якщо для якогось рядка нема перекладу, і друкує список: так нова фраза
// на сайті не вийде в інші мови непоміченою. Використання: node i18n/build.js
'use strict';
const fs = require('fs');
const path = require('path');
const {segments, runsOf, collect, dropUkOnly, scripts} = require('./extract.js');
const currency = require('./currency.js');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://intromax.com.ua';
const LANGS = {
  en:{html:'en', locale:'en_US', dir:'en'}
};

function escapeFor(run, val){
  if(run.kind === 'js'){
    const q = run.quote || "'";
    return val.replace(/\\/g, '\\\\').replace(new RegExp(q, 'g'), '\\' + q).replace(/\n/g, '\\n')
      // ключі зберігають екрановані послідовності (’, \n) як є, тому відновлюємо їх
      .replace(/\\\\(u[0-9a-fA-F]{4}|n)/g, '\\$1');
  }
  if(run.kind === 'json') return JSON.stringify(val).slice(1, -1);
  if(run.kind === 'attr') return val.replace(/"/g, '&quot;');
  return val; // текст HTML: у перекладах допускаються теги як у джерелі
}

function translate(html, dict, lang, segs){
  const missing = new Set(), used = new Set();
  const out = (segs || segments(html)).map(seg => {
    const runs = [...runsOf(seg)];
    if(!runs.length) return seg.text;
    let text = seg.text;
    for(let i = runs.length - 1; i >= 0; i--){
      const r = runs[i];
      if(!(r.text in dict)){ missing.add(r.text); continue; }
      used.add(r.text);
      text = text.slice(0, r.start) + escapeFor(r, dict[r.text]) + text.slice(r.end);
    }
    return text;
  }).join('');
  return {out, used, missing:[...missing], unused:Object.keys(dict).filter(k => !used.has(k))};
}

function localizeIndex(html, lang){
  const L = LANGS[lang];
  let s = html;
  const rep = (a, b, n = 1) => {
    const c = s.split(a).length - 1;
    if(c !== n) throw new Error(`[${lang}] якір x${c}, очікував ${n}: ${a.slice(0, 80)}`);
    s = s.split(a).join(b);
  };
  rep('<html lang="uk">', `<html lang="${L.html}">`);
  rep(`<link rel="canonical" href="${SITE}/">`, `<link rel="canonical" href="${SITE}/${L.dir}/">`);
  rep(`<meta property="og:url" content="${SITE}/">`, `<meta property="og:url" content="${SITE}/${L.dir}/">`);
  rep('<meta property="og:locale" content="uk_UA">', `<meta property="og:locale" content="${L.locale}">`);
  // og:locale:alternate: усі мови, крім поточної (у джерелі — en_US для uk_UA)
  const alts = ['uk_UA', ...Object.values(LANGS).map(l => l.locale)].filter(x => x !== L.locale);
  rep('<meta property="og:locale:alternate" content="en_US">',
      alts.map(x => `<meta property="og:locale:alternate" content="${x}">`).join('\n'));
  // перемикач мов: поточна мова підсвічена
  s = s.replace(/ aria-current="page"/g, '');
  const cur = `href="/${L.dir}/" hreflang="${lang}"`;
  const n = s.split(cur).length - 1;
  if(n < 2) throw new Error(`[${lang}] перемикач мов не знайдено (${n})`);
  s = s.split(cur).join(cur + ' aria-current="page"');
  // JSON-LD: адреса сторінки
  rep(`"url":"${SITE}/",`, `"url":"${SITE}/${L.dir}/",`);
  // посилання на політику конфіденційності (футер і згоди у формах та чаті) — на мовну версію
  rep('href="/privacy"', `href="/${L.dir}/privacy"`, 2); // ще дві згоди (заявка й чат) — у js/, їх міняє localizeScript
  // скрипти з текстами — мовні копії /en/js/
  rep(`'/js/' + name`, `'/${L.dir}/js/' + name`);
  rep('src="/js/', `src="/${L.dir}/js/`, 2);
  // ціни: українська версія в гривні, en/ і ru/ — у доларах (правило й курс — i18n/currency.js)
  s = currency.offersToUsd(currency.toUsd(s, lang));
  return s;
}

// js/*.js → en/js/*.js: рядки зі словника, посилання на мовну політику, ціни в доларах
function localizeScript(text, lang){
  return currency.toUsd(text.split('href="/privacy"').join(`href="/${LANGS[lang].dir}/privacy"`), lang);
}

// Політика конфіденційності: canonical + hreflang-пара, посилання на головну ведуть на мовну головну.
// Українську privacy.html не чіпаємо, тому зворотні hreflang для неї — у sitemap.xml, не в її <head>.
function localizePrivacy(html, lang){
  const L = LANGS[lang];
  let s = html;
  const rep = (a, b, n = 1) => {
    const c = s.split(a).length - 1;
    if(c !== n) throw new Error(`[${lang}] якір x${c}, очікував ${n}: ${a.slice(0, 80)}`);
    s = s.split(a).join(b);
  };
  rep('<html lang="uk">', `<html lang="${L.html}">`);
  rep(`<link rel="canonical" href="${SITE}/privacy">`, [
    `<link rel="canonical" href="${SITE}/${L.dir}/privacy">`,
    `<link rel="alternate" hreflang="uk" href="${SITE}/privacy">`,
    `<link rel="alternate" hreflang="en" href="${SITE}/en/privacy">`,
    `<link rel="alternate" hreflang="x-default" href="${SITE}/privacy">`
  ].join('\n'));
  rep('href="/"', `href="/${L.dir}/"`, 3); // логотип, «на головну», посилання в контактах
  // Open Graph, якщо він є в джерелі: мова й адреса мають бути мовними, інакше лишаться uk_UA і /privacy
  const og = (from, to) => { if(s.includes(from)) s = s.split(from).join(to); };
  og('<meta property="og:locale" content="uk_UA">', `<meta property="og:locale" content="${L.locale}">`);
  og(`<meta property="og:url" content="${SITE}/privacy">`, `<meta property="og:url" content="${SITE}/${L.dir}/privacy">`);
  return s;
}

// Джерела: українська сторінка → файл у en/, свої словники й своя локалізація.
const PAGES = [
  {src:'index.html',   file:'index.html',   dict: l => l + '.json',          localize: localizeIndex, checkImages:true},
  {src:'privacy.html', file:'privacy.html', dict: l => 'privacy.' + l + '.json', localize: localizePrivacy}
];

function main(){
  let failed = false;
  for(const page of PAGES){
    const html = dropUkOnly(fs.readFileSync(path.join(ROOT, page.src), 'utf8'));
    if(page.checkImages && (/src="img\//.test(html) || /href="favicon-180\.png"/.test(html))){
      throw new Error('у index.html є відносні шляхи до картинок: зроби їх абсолютними (/img/..., /favicon-180.png)');
    }
    for(const lang of Object.keys(LANGS)){
      const dictFile = page.dict(lang);
      const dict = JSON.parse(fs.readFileSync(path.join(__dirname, dictFile), 'utf8'));
      const {out, missing, used} = translate(html, dict, lang);
      const js = [];
      if(page.checkImages) for(const s of scripts()){
        const t = translate(null, dict, lang, [{type:'script', text:s.text}]);
        t.missing.forEach(m => { if(!missing.includes(m)) missing.push(m); });
        t.used.forEach(k => used.add(k));
        js.push([s.file, t.out]);
      }
      const unused = Object.keys(dict).filter(k => !used.has(k));
      if(missing.length){
        failed = true;
        console.error(`\n[${lang}] ${page.src}: без перекладу: ${missing.length}`);
        missing.forEach(m => console.error('  ' + JSON.stringify(m)));
      }
      if(unused.length){
        console.error(`\n[${lang}] ${dictFile}: у словнику є, на сторінці нема (застарілі ключі): ${unused.length}`);
        unused.forEach(m => console.error('  ' + JSON.stringify(m)));
      }
      if(lang === 'en'){
        const left = [...collect(out).keys()];
        js.forEach(([f, t]) => { for(const r of runsOf({type:'script', text:t})) left.push(f + ': ' + r.text); });
        if(left.length){
          failed = true;
          console.error(`\n[en] ${page.src}: кирилиця лишилась у результаті: ${left.length}`);
          left.forEach(m => console.error('  ' + JSON.stringify(m)));
        }
      }
      if(missing.length) continue;
      const dir = path.join(ROOT, LANGS[lang].dir);
      fs.mkdirSync(dir, {recursive:true});
      fs.writeFileSync(path.join(dir, page.file), page.localize(out, lang));
      if(js.length) fs.mkdirSync(path.join(dir, 'js'), {recursive:true});
      js.forEach(([f, t]) => fs.writeFileSync(path.join(dir, 'js', f), localizeScript(t, lang)));
      console.log(`${lang}/${page.file} зібрано, рядків перекладено: ${Object.keys(dict).length - unused.length}`);
    }
  }
  if(failed) process.exit(1);
}

main();
