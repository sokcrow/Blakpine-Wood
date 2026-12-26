// La página de prueba: las mismas pantallas, el mismo libro y la misma mesa viva, con gente de mentira al otro lado de la línea. No toca Firebase.
import {openData} from './datos.js';
import {openBook, hero} from './libro.js';
import {hostTable} from './mesa-viva.js';
import {thread, pair} from './hilo.js';
import {cleanDisplayName} from './profile-model.js';
import {makeNumber} from './number-model.js';

const KEY = 'lumen-prueba', PASO = 'PasoDelHjalrok000001', VADO = 'DeudasEnVado00000002', PINOS = 'NieblaEnLa8100000003';
export const NUMBERS = Object.freeze({entra: '48271936', espera: '30584417', falla: '99999999'});
const PEOPLE = {lucia: ['Lucía', {name: 'Bruna', job: 'Guerrera'}], teo: ['Teo', {name: 'Edda', job: 'Maga'}]};
// Hay navegadores que niegan el almacén con solo nombrarlo: entonces la prueba dura lo que la visita.
const own = () => { try { const s = globalThis.localStorage; s.getItem(KEY); return s; } catch { return null; } };
const box = () => { const m = new Map(); return {getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k)}; };

export function localData({store = own() || box(), quick = false} = {}) {
  let state; try { state = JSON.parse(store.getItem(KEY)); } catch { /* se empieza de nuevo */ } const wait = (f, ms) => setTimeout(f, quick ? 0 : ms), day = 864e5, watchers = new Set();
  function seed() {
    const now = Date.now(); state = {v: 2, me: null, people: {mara: {name: 'Mara', email: 'mara@ejemplo.mx'}, iker: {name: 'Iker'}}}; const mara = openBook('mara', {store}), iker = openBook('iker', {store}); for (const g of mara.games()) if (![PASO, PINOS].includes(g.id)) mara.archive(g.id);
    if (!mara.game(PASO)) { mara.create({id: PASO, name: 'El paso del Hjalrok', ruleset: 'dnd', created: now - 9 * day}); mara.create({id: PINOS, name: 'Niebla en la 81', ruleset: 'legacy', created: now - 60 * day}); }
    mara.edit(PASO, g => { g.name = 'El paso del Hjalrok'; g.number = NUMBERS.entra; g.door = true; g.table = {open: false, map: 'odhar'}; g.people = {lucia: {name: 'Lucía', hero: PEOPLE.lucia[1], at: 1}, teo: {name: 'Teo', hero: PEOPLE.teo[1], at: 2}}; });
    const seat = (b, number, host, id, name, dm, map, hero = null) => b.sit({number, host, id, name, dm, ruleset: 'dnd', map, hero}); seat(mara, NUMBERS.espera, 'lucia', VADO, 'Deudas en Vado del Sauce', 'Lucía', 'villa', {name: 'Nim', job: 'Pícaro'}); seat(iker, NUMBERS.espera, 'lucia', VADO, 'Deudas en Vado del Sauce', 'Lucía', 'villa'); seat(iker, NUMBERS.entra, 'mara', PASO, 'El paso del Hjalrok', 'Mara', 'odhar', {name: 'Nim', job: 'Pícaro'}); mara.close(); iker.close(); save();
  }
  const save = () => { try { store.setItem(KEY, JSON.stringify(state)); } catch { /* dura lo que la visita */ } }; if (state?.v !== 2) seed();
  const me = () => { const p = state.people[state.me]; return p ? {uid: state.me, name: p.name, guest: !p.email, email: p.email || ''} : null; }, enter = id => { state.me = id; save(); for (const f of watchers) queueMicrotask(() => f(me())); return me(); };
  const session = {
    get me() { return me(); }, watch(f) { watchers.add(f); queueMicrotask(() => f(me())); return () => watchers.delete(f); },
    async signUp({name, email}) { const wanted = cleanDisplayName(name), id = state.me && !state.people[state.me].email ? state.me : 'p' + makeNumber(); state.people[id] = {name: wanted, email}; return enter(id); },
    async signIn({email}) { const id = Object.keys(state.people).find(k => state.people[k].email === email); if (!id) throw Error('auth/invalid-credential'); return enter(id); },
    async guest(name) { const id = 'p' + makeNumber(); state.people[id] = {name: cleanDisplayName(name)}; return enter(id); }, async rename(name) { state.people[state.me].name = cleanDisplayName(name); save(); return me().name; }, async reset() {}, async signOut() { enter(null); }
  };
  // Un compañero de mentira: contesta lo justo para verse sentado.
  function bot(o, uid, alive) { const [name, h] = PEOPLE[uid] || ['Alguien', null], say = o.gate(uid, name); if (say !== 'pasa' || !alive()) return; const [a, b] = pair(), w = thread(b); w.onmessage = m => { if (m.t === 'late') w.send({t: 'late'}); }; o.arrive(uid, name, thread(a)); if (h) w.send({t: 'soy', hero: hero(h)}); }
  const line = {
    host(o) { let on = true; const alive = () => on; o.state('poniendo'); wait(() => { if (!on) return; o.state('puesta'); Object.keys(PEOPLE).forEach((u, i) => wait(() => on && bot(o, u, alive), 3500 + i * 3500)); }, 700); return {renew() {}, review: u => wait(() => on && bot(o, u, alive), 300), drop() {}, async close() { on = false; }}; },
    guest(o) {
      let on = true, now = '', far = null; const say = s => { if (on && s !== now) { now = s; o.state(s, {host: other.host, name: other.name, dm: other.dm, open: true}); } }, later = (f, ms) => wait(() => on && f(), ms);
      const other = {[NUMBERS.entra]: {host: 'mara', name: 'El paso del Hjalrok', dm: 'Mara', map: 'odhar', id: PASO}, [NUMBERS.espera]: {host: 'lucia', name: 'Deudas en Vado del Sauce', dm: 'Lucía', map: 'villa', id: VADO, late: true}, [NUMBERS.falla]: {host: 'nadie', name: 'Una red difícil', dm: 'Rafa', bad: true}}[o.number];
      const go = () => { say('tocando'); later(() => { say('conectando'); later(() => { if (other.bad) return say('fallo'); far?.close(); const book = openBook(other.host, {store: box()}); book.create({id: other.id, name: other.name, ruleset: 'dnd'}); let gate; far = hostTable({book, id: other.id, me: {uid: other.host, name: other.dm}, line: v => { gate = v; v.state('puesta'); return {renew() {}, review() {}, drop() {}, async close() {}}; }}); far.start(); const mine = far, up = () => on && far === mine; Object.keys(PEOPLE).filter(u => u !== other.host).forEach(u => bot(gate, u, up)); const uid = state.me, name = me().name; gate.gate(uid, name); const [a, b] = pair(); gate.arrive(uid, name, thread(a)); o.arrive(thread(b, {most: 64e6, rate: 1e6, burst: 1e6}), {host: other.host, open: true}); say('dentro'); later(() => up() && mine.light({map: other.map}), 2600); }, 1100); }, 1100); };
      o.state('buscando'); if (!other) later(() => { on && o.state('no-existe', null); }, 500); else later(() => { if (other.late) { say('ausente'); later(go, 7000); } else go(); }, 800);
      return {again: () => { now = ''; go(); }, lost() { if (!on) return; say('cortada'); later(go, 1200); }, close() { on = false; void far?.close(); far = null; }};
    }
  };
  const mesas = {[NUMBERS.entra]: {host: 'mara', open: true}, [NUMBERS.espera]: {host: 'lucia', open: false}, [NUMBERS.falla]: {host: 'nadie', open: true}};
  const greet = () => ({async look(n) { return mesas[n] ? {...mesas[n], at: Date.now()} : null; }, watch(n, f) { let on = true; queueMicrotask(() => on && f(mesas[n] ? {...mesas[n], at: Date.now()} : null)); return () => { on = false; }; }});
  const data = openData({kind: 'prueba', session, greet, lines: () => line, store});
  // Solo para la página de prueba: verla como quien dirige, como jugador o como alguien que llega por primera vez.
  return Object.assign(data, {async as(id) { await data.rest(); return enter(id); }, async start() { await data.rest(); seed(); return enter(null); }});
}
