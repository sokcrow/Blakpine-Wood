// El mismo juego de funciones que datos-firebase.js, pero guarda solo en este aparato. Sirve para enseñar y probar la página sin Firebase.
import {makeNumber, readTicket, DOOR_DAYS, isLit} from './number-model.js';
import {cleanDisplayName} from './profile-model.js';
import {campaignName, availableRuleset} from './campaign-model.js';

const KEY = 'lumen-portal.prueba';
const seed = () => {
  const now = Date.now(), day = 864e5, table = (open, map, ago) => ({open, map, since: now - ago});
  return {me: null, people: {dm: {name: 'Mara', email: 'mara@ejemplo.mx'}, ju: {name: 'Iker'}, a: {name: 'Lucía'}, b: {name: 'Teo'}},
    games: {
      odhar: {name: 'El paso del Hjalrok', ruleset: 'dnd', status: 'active', ownerId: 'dm', number: '48271936', openUntil: now + 6 * day, table: table(true, 'odhar', 12 * 60e3), created: now - 9 * day, members: {dm: {dm: true}, a: {hero: {name: 'Bruna', job: 'Guerrera'}}, b: {hero: {name: 'Edda', job: 'Maga'}}}},
      vado: {name: 'Deudas en Vado del Sauce', ruleset: 'dnd', status: 'active', ownerId: 'a', number: '30584417', openUntil: now + 2 * day, table: table(false, 'villa', 5 * day), created: now - 30 * day, members: {a: {dm: true}, dm: {hero: {name: 'Nim', job: 'Pícaro'}}, ju: {}}},
      pinos: {name: 'Niebla en la 81', ruleset: 'legacy', status: 'active', ownerId: 'dm', number: '71190052', openUntil: 0, created: now - 60 * day, members: {dm: {dm: true}, b: {}}}
    }};
};
// Hay navegadores que niegan el almacén con solo nombrarlo: entonces la prueba dura lo que la visita.
const own = () => { try { return globalThis.localStorage; } catch { return null; } };
export function localData({store = own()} = {}) {
  let data; try { data = JSON.parse(store.getItem(KEY)); } catch { /* se empieza de nuevo */ } if (!data?.games) data = seed();
  const listeners = new Set(), watchers = new Set(), later = f => queueMicrotask(f);
  const save = () => { try { store.setItem(KEY, JSON.stringify(data)); } catch { /* dura lo que la visita */ } for (const f of [...listeners]) later(f); };
  const me = () => { const p = data.people[data.me]; return p ? {uid: data.me, name: p.name, guest: !p.email, email: p.email || ''} : null; };
  const uid = () => { if (!data.me) throw Error('SESSION_REQUIRED'); return data.me; };
  const enter = id => { data.me = id; save(); for (const f of watchers) later(() => f(me())); return me(); };
  const entry = (id, g) => ({id, name: g.name, ruleset: g.ruleset, active: g.status === 'active', mine: g.ownerId === data.me, ownerId: g.ownerId, number: g.number, table: g.table || null, lit: isLit(g.table), created: g.created});
  const on = f => { listeners.add(f); later(f); return () => listeners.delete(f); };
  const game = g => { const v = data.games[g.id]; if (!v) throw Error('NO_GAME'); return v; }, fresh = () => 'p' + makeNumber();
  const session = {
    get me() { return me(); }, watch(f) { watchers.add(f); later(() => f(me())); return () => watchers.delete(f); },
    async signUp({name, email}) { const wanted = cleanDisplayName(name), id = data.me && !data.people[data.me].email ? data.me : fresh(); data.people[id] = {name: wanted, email}; return enter(id); },
    async signIn({email}) { const id = Object.keys(data.people).find(k => data.people[k].email === email); if (!id) throw Error('auth/invalid-credential'); return enter(id); },
    async guest(name) { const id = fresh(); data.people[id] = {name: cleanDisplayName(name)}; return enter(id); },
    async rename(name) { data.people[uid()].name = cleanDisplayName(name); return enter(data.me).name; },
    async reset() {}, async signOut() { enter(null); }
  };
  const door = n => Object.values(data.games).find(g => g.number === n)?.openUntil || 0;
  return {kind: 'prueba', session,
    list: change => on(() => data.me && change({games: Object.entries(data.games).filter(([, g]) => g.status === 'active' && g.members[data.me] && !g.members[data.me].out).map(([id, g]) => entry(id, g)).sort((a, b) => b.lit - a.lit || b.created - a.created), trouble: null})),
    async create({name, ruleset}) { if (me().guest) throw Error('ACCOUNT_REQUIRED'); const id = 'g' + makeNumber(); data.games[id] = {name: campaignName(name), ruleset: availableRuleset(ruleset), status: 'active', ownerId: uid(), number: makeNumber(), openUntil: Date.now() + DOOR_DAYS * 864e5, created: Date.now(), members: {[data.me]: {dm: true}}}; save(); return id; },
    async join(value) { const t = readTicket(value), hit = Object.entries(data.games).find(([, g]) => g.number === t.value && g.openUntil > Date.now() && g.status === 'active'); if (!hit) throw Error('TICKET_CLOSED'); const seat = hit[1].members[uid()]; if (seat?.out) throw Error('REMOVED'); if (!seat) { hit[1].members[data.me] = {}; save(); } return hit[0]; },
    watch: (id, change) => on(() => { const g = data.games[id]; if (!g || !g.members[data.me] || g.members[data.me].out) return change({game: null, problem: Error('NO_GAME')}); const members = Object.entries(g.members).map(([k, m]) => ({uid: k, dm: !!m.dm, active: !m.out, name: m.name || data.people[k].name, hero: m.hero || null, joined: 0})); change({game: entry(id, g), members, me: members.find(m => m.uid === data.me), problem: null}); }),
    watchDoor: (n, change) => on(() => change(door(n))),
    async light(g, map) { const v = game(g); v.table = {open: true, map, since: Date.now()}; if (v.openUntil > Date.now()) v.openUntil = Date.now() + DOOR_DAYS * 864e5; save(); },
    async dim(g) { game(g).table.open = false; save(); }, async rename(g, name) { game(g).name = campaignName(name); save(); }, async archive(g, yes = true) { game(g).status = yes ? 'archived' : 'active'; save(); },
    async openDoor(g, yes) { game(g).openUntil = yes ? Date.now() + DOOR_DAYS * 864e5 : 0; save(); }, async newNumber(g) { const v = game(g); v.number = makeNumber(); v.openUntil = Date.now() + DOOR_DAYS * 864e5; save(); return v.number; },
    async remove(g, who) { game(g).members[who].out = true; save(); }, async restore(g, who) { delete game(g).members[who].out; save(); }, async seatHero(g, h) { game(g).members[uid()].hero = h; save(); }, async seatName(g, n) { game(g).members[uid()].name = n; save(); }, async sitDown() {},
    // Solo para la página de prueba: verla como quien dirige, como jugador o como alguien que llega por primera vez.
    as: id => enter(id), start: () => { data = seed(); return enter(null); }
  };
}
