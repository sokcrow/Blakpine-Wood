// Número de partida: ocho dígitos, fácil de dictar y de teclear. No es un secreto por sí solo:
// el aparato de quien dirige decide quién entra (mesa-viva.js) y firestore.rules, qué se alcanza a ver con él.
export const NUMBER = /^[0-9]{8}$/;
export function makeNumber(random = globalThis.crypto) {
  if (typeof random?.getRandomValues !== 'function') throw Error('NUMBER_CRYPTO_REQUIRED');
  const limit = Math.floor(2 ** 32 / 1e8) * 1e8, box = new Uint32Array(1);
  // Se tira otra vez si cae fuera del múltiplo exacto, para que todos los números salgan parejo.
  do random.getRandomValues(box); while (box[0] >= limit);
  return String(box[0] % 1e8).padStart(8, '0');
}
export const onlyDigits = value => String(value ?? '').replace(/\D/g, '').slice(0, 8);
export const showNumber = value => { const n = onlyDigits(value); return n.length > 4 ? n.slice(0, 4) + ' ' + n.slice(4) : n; };
// Acepta el número con espacios, guiones o el enlace completo que se comparte.
export function readNumber(value) {
  const raw = String(value ?? '').trim(), link = raw.match(/#entrar\/([0-9]{8})\b/); if (link) return link[1];
  if (/^[\d\s·.-]+$/.test(raw)) { const n = raw.replace(/\D/g, ''); if (NUMBER.test(n)) return n; }
  throw Error('TICKET_INVALID');
}
