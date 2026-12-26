// Arma los datos reales: cuentas y saludo de Firebase, línea directa entre aparatos.
import {openFirebase, accounts, before} from './cuentas.js';
import {greeting} from './saludo.js';
import {hostLine, guestLine} from './linea.js';
import {openData} from './datos.js';
import {mapBox} from './mapa-publicado.js';
export async function firebaseData(config, more) {
  const fb = await openFirebase(config, more);
  return openData({kind: 'firebase', session: accounts(fb), greet: uid => greeting({fs: fb.fs, db: fb.db, rest: fb.rest, uid}), lines: greet => ({host: v => hostLine({greet, ...v}), guest: v => guestLine({greet, ...v})}), before: uid => before(fb, uid), release: mapBox()});
}
