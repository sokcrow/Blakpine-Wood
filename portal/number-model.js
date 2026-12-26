// Número de partida: ocho dígitos, fácil de dictar y de teclear. No es un secreto por sí solo:
// firestore.rules decide si la puerta está abierta y qué se alcanza a ver con él.
export const NUMBER = /^[0-9]{8}$/;
export const DOOR_DAYS = 7;
export function makeNumber(random = globalThis.crypto) {
  if (typeof random?.getRandomValues !== 'function') throw Error('NUMBER_CRYPTO_REQUIRED');
  const limit = Math.floor(2 ** 32 / 1e8) * 1e8, box = new Uint32Array(1);
  // Se tira otra vez si cae fuera del múltiplo exacto, para que todos los números salgan parejo.
  do random.getRandomValues(box); while (box[0] >= limit);
  return String(box[0] % 1e8).padStart(8, '0');
}
export const onlyDigits = value => String(value ?? '').replace(/\D/g, '').slice(0, 8);
export const showNumber = value => { const n = onlyDigits(value); return n.length > 4 ? n.slice(0, 4) + ' ' + n.slice(4) : n; };
// Acepta el número, con o sin espacio, o el código largo de las invitaciones anteriores.
export function readTicket(value) {
  const text = String(value ?? '').trim();
  if (/^[A-Fa-f0-9]{48}$/.test(text)) return {kind: 'code', value: text.toUpperCase()};
  if (/^[\d\s·.-]+$/.test(text)) { const n = text.replace(/\D/g, ''); if (NUMBER.test(n)) return {kind: 'number', value: n}; }
  throw Error('TICKET_INVALID');
}
// Una mesa que nadie apagó no se queda encendida para siempre.
const LIT = 18 * 3600e3;
export const isLit = (table, now = Date.now()) => { const at = table?.since?.toMillis?.() ?? Number(table?.since); return table?.open === true && !(now - at > LIT); };
