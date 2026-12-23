/* ЦІНИ ЗА МОВОЮ. Єдина таблиця цін — у доларах (ITEMS конструктора); українська версія показує гривню
   за курсом НБУ з округленням донизу (сума до тисячі — кроком 50, більша — кроком 100), en/ і ru/ — долари.
   Курс читає й i18n/currency.js: ціни в текстах української версії мусять дорівнювати IMX_MONEY від доларової ціни,
   тоді i18n/build.js сам перетворить їх на долари для en/ і ru/. */
window.IMX_RATE = 45.4123;
window.IMX_MONEY = function(usd){
  if(!/^uk/.test(document.documentElement.lang || 'uk')) return '$' + usd;
  var v = usd * window.IMX_RATE, s = v < 1000 ? 50 : 100;
  v = Math.floor(v / s + 1e-9) * s;
  return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0\u0433\u0440\u043d';
};
