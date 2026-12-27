// Lo que las pantallas pueden pedir. Junta la cuenta, el libro de este aparato y la mesa viva. Las pantallas no conocen Firebase.
import {openBook} from './libro.js';
import {hostTable, guestTable} from './mesa-viva.js';
import {readNumber} from './number-model.js';
import {cleanDisplayName} from './profile-model.js';

const own = () => { try { return globalThis.localStorage; } catch { return null; } };
/* session: cuentas. greet(uid): saludo. lines(greet): {host, guest}, las dos puntas de la línea. before(uid): partidas de la versión anterior. */
export function openData({kind, session, greet, lines, before = async () => [], store = own(), release = {}}) {
  let book = null, hosting = null, sitting = null, meet = null, line = null; const news = new Set(), tell = v => { for (const f of news) f(v); };
  const me = () => { const m = session.me; if (!m) throw Error('SESSION_REQUIRED'); return m; };
  function mine() { const {uid} = me(); if (book?.uid !== uid) { book?.close(); book = openBook(uid, {store}); meet = greet(uid); line = lines(meet, uid); } return book; }
  async function rest({free = false} = {}) { const h = hosting, s = sitting; hosting = sitting = null; s?.table.close(); await h?.table.close({free}); }
  // Una sola vez por cuenta y por aparato: lo que ya dirigías se copia aquí con su mismo nombre y su misma clave.
  async function bring() { const b = mine(), mark = 'lumen-libro.antes.' + b.uid; if (me().guest) return 0; try { if (store.getItem(mark)) return 0; } catch { return 0; } let n = 0; for (const g of await before(b.uid)) if (!b.game(g.id)) { try { b.create(g); n++; } catch { /* una que no se entiende no detiene a las demás */ } } store.setItem(mark, '1'); return n; }

  globalThis.addEventListener?.('pagehide', () => { hosting?.table.wave(); sitting?.table.wave(); });
  globalThis.document?.addEventListener('visibilitychange', () => hosting?.table.away(document.visibilityState === 'hidden'));
  const api = {
    kind, bring, onNews(f) { news.add(f); return () => news.delete(f); },
    session: {
      get me() { return session.me; }, watch: f => session.watch((m, e) => { if (!m) { void rest(); book?.close(); book = null; } f(m, e); }), signUp: v => session.signUp(v), signIn: v => session.signIn(v), guest: n => session.guest(n), reset: e => session.reset(e),
      async rename(name) { const v = await session.rename(name); hosting?.table.name(v); sitting?.table.rename(v); return v; }, async signOut() { await rest(); await session.signOut(); }
    },
    // Mis partidas. De las ajenas se pregunta una sola cosa: si la mesa está puesta.
    list(change) {
      const b = mine(), here = new Map(), offs = new Map();
      const draw = () => {
        for (const s of b.seats().sort((x, y) => y.at - x.at).slice(0, 10)) if (!offs.has(s.number)) offs.set(s.number, meet.watch(s.number, v => { here.set(s.number, !!v?.open && v.host === s.host && Date.now() - v.at < 3600e3); draw(); }, () => {}));
        const games = b.games().filter(g => !g.archived).map(g => ({id: g.id, name: g.name, ruleset: g.ruleset, mine: true, map: g.table?.map || null, lit: hosting?.id === g.id && !!g.table?.open, here: hosting?.id === g.id, at: g.touched, people: Object.values(g.people).filter(p => !p.out).length}));
        const seats = b.seats().map(s => ({id: 'n' + s.number, name: s.name || 'Mesa de ' + s.dm, ruleset: s.ruleset, mine: false, dm: s.dm, map: s.map, lit: !!here.get(s.number), here: !!here.get(s.number), at: s.at, hero: s.hero}));
        change([...games, ...seats].sort((x, y) => y.here - x.here || y.at - x.at));
      };
      const off = b.on(draw); draw(); return () => { off(); for (const f of offs.values()) f(); };
    },
    async create(v) { if (me().guest) throw Error('ACCOUNT_REQUIRED'); const id = mine().create(v); void keepSafe(); return id; },
    // Antes de abrir la pantalla se revisa que el número exista: el error sale junto al campo y no en otra página.
    async join(value) { const number = readNumber(value), b = mine(), own = b.games().find(g => g.number === number); if (own) return own.id; const v = await meet.look(number); if (!v) throw Error('TICKET_UNKNOWN'); const s = b.seat(number); if (s && s.host !== v.host) b.stand(number); return 'n' + number; },
    /* Abre una mesa y la deja abierta mientras no se abra otra: cambiar de pantalla no corta a nadie. */
    async open(id) {
      const b = mine(); if (id[0] === 'n' && id.length === 9) {
        const number = id.slice(1); if (sitting?.id === id) return sitting; await rest(); const seat = b.seat(number), it = sitting = {id, dm: false, listeners: new Set()}, sing = () => { for (const f of it.listeners) f(); };
        it.table = guestTable({number, name: session.me.name, host: seat?.host || null, seat, line: line.guest, news: v => { if (v.type === 'mudanza') { const s = b.stand(number); if (s) b.sit({...s, number: v.number}); } tell({...v, id}); }, change: () => { const t = it.table, d = t?.data; if (d?.name && t.host && t.state === 'dentro') { const was = b.seat(number), next = {number, host: t.host, id: d.id, name: d.name, dm: d.people.find(p => p.dm)?.name || was?.dm || '', ruleset: d.ruleset, map: d.table?.map || was?.map, hero: t.hero || was?.hero}; if (!was || ['id', 'name', 'dm', 'map'].some(k => (was[k] || '') !== (next[k] || ''))) b.sit(next); } sing(); }});
        it.table.start(); return it;
      }
      if (hosting?.id === id) return hosting; const old = b.game(id); if (!old) throw Error('NO_GAME');
      // Una mesa que nadie apagó no amanece encendida.
      if (old.table?.open && Date.now() - old.touched > 18 * 3600e3) b.edit(id, g => { g.table.open = false; });
      await rest(); const {uid, name} = me(), it = hosting = {id, dm: true, listeners: new Set()}, sing = () => { for (const f of it.listeners) f(); };
      it.table = hostTable({book: b, id, me: {uid, name: name || 'Quien dirige'}, line: line.host, change: sing, news: v => tell({...v, id}), release: r => release.get?.(id, r) ?? Promise.resolve(null)}); it.table.start(); return it;
    },
    get hosting() { return hosting; }, get sitting() { return sitting; }, rest, release,
    game: id => mine().game(id), seat: n => mine().seat(n), keepHero(number, h) { const s = mine().seat(number); if (s) mine().sit({...s, hero: h}); },
    archive: async (id, on = true) => { if (on && hosting?.id === id) await rest(); mine().archive(id, on); }, archived: () => mine().games().filter(g => g.archived),
    leave(number) { if (sitting?.id === 'n' + number) { sitting.table.close(); sitting = null; } const s = mine().stand(number); return () => mine().put(s); },
    file: (id, world) => mine().file(id, world), openFile(raw) { if (me().guest) throw Error('ACCOUNT_REQUIRED'); return mine().open(raw); }, cleanName: cleanDisplayName
  };
  return api;
}
// Le pide al navegador que no borre el libro cuando falte espacio. Solo donde se concede sin preguntarle nada a la persona.
async function keepSafe() { try { if (navigator.userAgentData && !await navigator.storage.persisted()) await navigator.storage.persist(); } catch { /* se sigue igual */ } }
