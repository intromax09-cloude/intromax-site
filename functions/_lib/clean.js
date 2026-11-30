/**
 * Очищення тексту від гостя: форма відгуків (_lib/reviews.js) і відповідь моделі-перекладача (_lib/translate.js).
 * Те саме правило на сторінці — cleanLine і cleanText у скрипті «ВІДГУКИ».
 */

/* керівні символи й перемикачі напрямку тексту (ними можна перевернути рядок на сторінці) */
const JUNK_LINE = /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]+/gu;
const JUNK_TEXT = /(?:(?!\n)[\p{Cc}\p{Bidi_Control}])+/gu;

export function str(v) { return typeof v === 'string' || typeof v === 'number' ? String(v) : ''; }
export function line(v) { return str(v).replace(JUNK_LINE, ' ').replace(/\s+/g, ' ').trim(); }
export function multiline(v) {
  return str(v).replace(/\r\n?|[\p{Zl}\p{Zp}]/gu, '\n').replace(JUNK_TEXT, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
