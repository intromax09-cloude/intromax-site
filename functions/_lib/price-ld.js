/**
 * Ціни в розмітці для пошуку (JSON-LD) після кінця цін запуску. До 01.01.2027 сторінка віддається як є
 * (у ній ціни запуску з validThrough). З цієї миті (за Києвом, та сама межа, що в js/promo.js) сервер
 * віддає ту саму сторінку, але в пропозиціях стоять звичайні ціни й без validThrough. Подивитися завчасу:
 * ?promo=off (як і видимі ціни). Нова ціна чи послуга — правити і тут (тест поза репозиторієм сайту, у сховищі: agency/2026-12-24-site-lead).
 */
export const PROMO_END = Date.parse('2028-01-01T00:00:00+02:00') /* утримуємо ціни до затвердження */;

/* звичайні ціни — ті самі, що data-full на сторінці (uk у гривні, en у доларах) */
export const REGULAR = {
  'Бот у Instagram Direct': 4500,
  'Telegram-бот': 4500,
  'AI-агент': 11300,
  'Telegram Mini App': 11300,
  'Сайт-візитка': 4500,
  'Розширений сайт або магазин': 9000,
  'Пакет «Базовий»': 4500,
  'Пакет «Зручний»': 8400,
  'Пакет «Повний»': 15000,
  'Автоматизація процесів на n8n': 4500,
  'Instagram Direct bot': 100,
  'Telegram bot': 100,
  'AI agent': 250,
  'One-page website': 100,
  'Extended website or online shop': 200,
  '“Basic” package': 100,
  '“Comfort” package': 185,
  '“Full” package': 331,
  'n8n process automation': 100
};
/* «Telegram Mini App» має ту саму назву в обох мовах, а ціна різна */
const BY_CURRENCY = { USD: { 'Telegram Mini App': 250 } };

export function toRegular(html) {
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, open, body, close) => {
    let data;
    try { data = JSON.parse(body); } catch (e) { return all; }
    if (!Array.isArray(data.makesOffer)) return all;
    for (const offer of data.makesOffer) {
      const p = offer.priceSpecification;
      if (!p || !p.validThrough) continue;
      const price = (BY_CURRENCY[p.priceCurrency] || {})[offer.name] || REGULAR[offer.name];
      /* невідома назва: краще без ціни, ніж зі старою */
      if (!price) { delete offer.priceSpecification; continue; }
      p.minPrice = price;
      delete p.validThrough;
    }
    return open + '\n' + JSON.stringify(data, null, 1).replace(/</g, '\\u003c') + '\n' + close;
  });
}

/* onRequestGet головної сторінки (functions/index.js, functions/en/index.js) */
export async function page({ request, next }) {
  const after = Date.now() >= PROMO_END || new URL(request.url).searchParams.get('promo') === 'off';
  if (!after) return next();
  /* без умовних заголовків: інакше прийде 304 і в браузері лишиться стара сторінка */
  const headers = new Headers(request.headers);
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');
  const res = await next(new Request(request, { headers }));
  if (res.status !== 200 || !/text\/html/i.test(res.headers.get('Content-Type') || '')) return res;
  try {
    const html = await res.clone().text();
    const out = toRegular(html);
    if (out === html) return res;
    const h = new Headers(res.headers);
    h.delete('ETag');
    h.delete('Content-Length');
    return new Response(out, { status: 200, headers: h });
  } catch (e) {
    console.error('price-ld: ' + e.message);
    return res;
  }
}
