// Arma los datos reales: cuentas y saludo de Firebase, línea directa entre aparatos.
import {openFirebase, accounts, before} from './cuentas.js';
import {greeting} from './saludo.js';
import {hostLine, guestLine} from './linea.js';
import {openData} from './datos.js';
import {detour as DETOUR} from './config.js';
import {mapBox} from './mapa-publicado.js';
export async function firebaseData(config, more) {
  const detour = more?.emulator ? 'ws://127.0.0.1:8787' : DETOUR;
  const fb = await openFirebase(config, more);
  return openData({kind: 'firebase', session: accounts(fb), greet: uid => greeting({fs: fb.fs, db: fb.db, rest: fb.rest, uid}), lines: greet => ({host: v => hostLine({greet, detour, ...v}), guest: v => guestLine({greet, detour, ...v})}), before: uid => before(fb, uid), release: mapBox()});
}
