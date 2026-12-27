/* Lumen · mundo sin cuadrícula — lo que se lleva encima: mochila, morral, bolsa, costal y cinto, en cuadros.
 * Un cuadro es más o menos un puño. Cada bolsa tiene su tamaño y lo que aguanta (SRD 5.1); las cosas ocupan lo que ocupan y pesan lo que pesan.
 * Carga (variante del manual): más de FUE×5 libras, 10 pies menos; más de FUE×10, 20 pies menos; FUE×15 es el tope.
 * Regla de la casa: lo que se trae puesto pesa la mitad, porque va repartido en el cuerpo. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-rutina.js'), require('./fh-mundo-abrigo.js')] : [root.FHMundoRutina, root.FHMundoAbrigo])));
  if (node) module.exports = api;
  root.FHMundoCarga = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina, Abrigo) {
  'use strict';
  const {GOODS} = Rutina, {min, max, floor} = Math, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
  // slot: dónde va puesta. w y h: cuadros. lb: lo que aguanta. tare: lo que pesa vacía.
  const BAGS = Object.freeze({
    mochila: {name: 'Mochila', slot: 'espalda', w: 5, h: 6, lb: 30, tare: 5}, morral: {name: 'Morral', slot: 'hombro', w: 4, h: 4, lb: 15, tare: 2},
    bolsa: {name: 'Bolsa', slot: 'cintura', w: 3, h: 2, lb: 6, tare: 1}, costal: {name: 'Costal', slot: 'mano', w: 5, h: 5, lb: 30, tare: .5}
  });
  const BELT = Object.freeze({name: 'Cinto', w: 6, h: 2, lb: 15, tare: 0}), SLOTS = Object.freeze({espalda: 'En la espalda', hombro: 'Al hombro', cintura: 'En la cintura', mano: 'En la mano'}), ORDER = ['cintura', 'cinto', 'espalda', 'hombro', 'mano'];
  // [ancho, alto, libras, cuántas caben en el mismo lugar, texto, 'cinto' si se puede colgar]
  const THINGS = Object.freeze({
    pan: [2, 1, 1, 1, 'Horneada esta mañana. Aguanta tres días envuelta.'], pastel: [2, 1, 1, 1, 'Carne y masa. Se come con la mano y sin plato.'], fruta: [1, 1, .5, 4, 'De temporada. Se magulla si le pones algo encima.'], verdura: [1, 1, .5, 4, 'Col y lo que hubo en la huerta.'], queso: [1, 1, .5, 2, 'De la granja. Es lo que mejor aguanta el camino.'],
    huevos: [2, 1, 1, 1, 'Media docena entre paja. Trátalos con cuidado.'], pescado: [2, 1, 2, 1, 'Fresco de hoy. Mañana ya no, a menos que lo sales.'], carne: [2, 1, 2, 1, 'Un trozo entero. Con sal dura semanas.'], raciones: [1, 1, 2, 2, 'Carne seca, galleta dura y nueces: la comida de un día.'],
    antorcha: [1, 3, 1, 5, 'Una hora de fuego: luz clara a 20 pies y tenue otros 20.', 1], aceite: [1, 1, 1, 2, 'Seis horas de luz para un farol, o un charco que arde.', 1], cuerda: [2, 2, 10, 1, 'Cincuenta pies de cáñamo. Aguanta a dos personas.', 1], saco: [4, 2, 7, 1, 'Enrollado ocupa mucho, pero duermes seco y sin piedras en la espalda.'], farol: [1, 2, 2, 1, 'Luz clara a 30 pies y tenue otros 30. Se tapa con la capucha.', 1],
    mochila: [3, 3, 5, 1, 'De cuero, con correas. Le caben 30 libras.'], morral: [2, 2, 2, 1, 'Se cruza al hombro. Le caben 15 libras.'], bolsa: [1, 1, 1, 1, 'Para lo chico: va en la cintura y aguanta 6 libras.'], costal: [1, 1, .5, 3, 'Tela burda. Carga 30 libras, pero te ocupa una mano.'],
    pocion: [1, 1, .5, 2, 'Roja y tibia. Quien la bebe recupera 2d4 + 2 puntos de golpe.', 1], harina: [1, 1, 1, 2, 'Molida en la villa. Mantenla seca.'], sal: [1, 1, 1, 2, 'Lo que separa la carne buena de la podrida.'], cera: [1, 1, 1, 2, 'Para velas, sellos y costuras que no dejan pasar el agua.'], ceramica: [2, 2, 3, 1, 'Barro cocido. Si la avientas, se oye en toda la calle.'],
    hierbas: [1, 2, .5, 3, 'Las conoce quien sabe curar. Huelen a monte.'], tejidos: [2, 1, 1, 3, 'Una yarda. Sirve de ropa, de venda o de regalo.'], daga: [1, 2, 1, 1, '1d4 perforante. Sutil, ligera y se puede lanzar.', 1], espada: [1, 4, 2, 1, '1d6 perforante. Sutil y ligera.'], martillo: [1, 2, 3, 1, 'Para clavar pitones, y para convencer clavos.', 1],
    clavos: [1, 1, 2.5, 1, 'Diez pitones. Entran en la roca con martillo.'], flechas: [1, 3, 1, 1, 'Veinte, con plumas buenas.'], herradura: [1, 1, 1, 4, 'Usada. Hay quien la cuelga en la puerta.'], lena: [3, 2, 8, 1, 'Seca. Alcanza para una fogata corta.'], heno: [4, 4, 25, 1, 'Una paca. Estorba más de lo que pesa.'], piedra: [2, 2, 15, 1, 'Labrada a escuadra. Nadie carga esto por gusto.'],
    botas_nieve: [2, 2, 4, 1, 'Forradas y de suela ancha: pisan sobre la nieve, no adentro.'], guantes: [1, 1, .5, 1, 'Por fuera cuero, por dentro lana. Agarran aunque haya hielo.'], bufanda: [2, 1, .5, 1, 'De lana. Tapa el cuello, que es por donde entra el frío.'], capa: [2, 2, 3, 1, 'Encerada y con capucha. El agua resbala.'], manto: [3, 3, 8, 1, 'Piel de invierno, pesada. Con ella se cruza la sierra.'], sandalias: [2, 1, 1, 1, 'Cuero y aire. Para tierra caliente.']
  });
  const thing = g => { const t = own(THINGS, g) || [1, 1, 1, 1, '']; return {w: t[0], h: t[1], lb: t[2], stack: t[3], text: t[4], hangs: !!t[5]}; };
  const ARMOR = Object.freeze({padded: 8, leather: 10, 'studded-leather': 13, hide: 12, 'chain-shirt': 20, 'scale-mail': 45, breastplate: 20, 'half-plate': 40, 'ring-mail': 40, 'chain-mail': 55, splint: 60, plate: 65}), SHIELD = 6;
  const ARMS = Object.freeze({club: 2, dagger: 1, greatclub: 10, handaxe: 2, javelin: 2, 'light-hammer': 2, mace: 4, quarterstaff: 4, sickle: 2, spear: 3, 'light-crossbow': 5, dart: .25, shortbow: 2, sling: 0, battleaxe: 4, flail: 2, glaive: 6, greataxe: 7, greatsword: 6, halberd: 6, lance: 6, longsword: 3, maul: 10, morningstar: 4, pike: 18, rapier: 2, scimitar: 3, shortsword: 2, trident: 4, 'war-pick': 2, warhammer: 2, whip: 3, blowgun: 1, 'hand-crossbow': 3, 'heavy-crossbow': 18, longbow: 2, net: 3});
  const LANTERN = 2, r1 = v => Math.round(v * 10) / 10;
  // Lo que pesa lo que trae puesto (la mitad de lo que marca la báscula). away: piezas que dejó en otro lado.
  const worn = (h = {}, away = {}) => ((own(ARMOR, h.armorId) || 0) * (away.peto ? 0 : 1) + (away.armas ? 0 : (h.weaponId ? own(ARMS, h.weaponId) ?? 3 : 0) + (h.shield ? SHIELD : 0)) + LANTERN) / 2;
  // Cuánto puede. big: razas de complexión poderosa, que cuentan como una talla más; tiny: diminutas.
  const limits = (str = 10, big = false) => { const k = big ? 2 : 1; return {light: str * 5 * k, heavy: str * 10 * k, top: str * 15 * k}; };
  const strain = (lb, L) => lb > L.heavy ? {id: 'mucho', slow: 20, text: 'Muy cargado: 20 pies menos y desventaja en lo que pide cuerpo'} : lb > L.light ? {id: 'carga', slow: 10, text: 'Cargado: 10 pies menos'} : {id: 'bien', slow: 0, text: 'Vas ligero'};

  /* La carga de alguien. saved: lo guardado. limit(): libras que todavía puede cargar en total (sin contar lo puesto). */
  function create({saved = null, limit = () => Infinity} = {}) {
    let serial = 1, items = [], on = {}, bags = {espalda: 'mochila', hombro: null, cintura: 'bolsa', mano: null};
    const spec = b => b === 'cinto' ? BELT : bags[b] ? BAGS[bags[b]] : null, dims = (t, r = t.r) => { const s = thing(t.good); return r ? [s.h, s.w] : [s.w, s.h]; }, weigh = t => thing(t.good).lb * t.n;
    const within = b => items.filter(t => t.bag === b), held = b => within(b).reduce((s, t) => s + weigh(t), 0), total = () => items.reduce((s, t) => s + weigh(t), 0) + Object.values(bags).reduce((s, b) => s + (b ? BAGS[b].tare : 0), 0) + Object.values(on).reduce((s, g) => s + thing(g).lb / 2, 0);
    const hits = (t, x, y, w, h) => { const [a, b] = dims(t); return x < t.x + a && t.x < x + w && y < t.y + b && t.y < y + h; };
    // ¿Cabe aquí? Mira el espacio, lo que aguanta la bolsa y, en el cinto, si se puede colgar.
    function can(good, n, b, x, y, r, skip = null) {
      const s = spec(b), [w, h] = dims({good, r}); if (!s || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + w > s.w || y + h > s.h) return false; if (b === 'cinto' && !thing(good).hangs) return false;
      if (held(b) - (skip?.bag === b ? weigh(skip) : 0) + thing(good).lb * n > s.lb + 1e-6) return false; return !within(b).some(t => t !== skip && hits(t, x, y, w, h));
    }
    const spot = (good, n, b, skip = null) => { const s = spec(b); if (!s) return null; for (const r of [false, true]) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (can(good, n, b, x, y, r, skip)) return {bag: b, x, y, r}; return null; };
    // Lo chico a la bolsa, lo que cuelga al cinto, y lo demás a la espalda.
    const way = good => { const t = thing(good); return ORDER.filter(b => spec(b) && !(b === 'cintura' && t.w * t.h > 1)); };
    // Una bolsa nueva se pone sola si su lugar está libre; el costal no, porque quita una mano.
    function one(good, on = true) {
      if (total() + thing(good).lb > limit() + 1e-6) return false; const B = own(BAGS, good); if (on && B && B.slot !== 'mano' && !bags[B.slot]) { bags[B.slot] = good; return true; } const t = items.find(t => t.good === good && t.n < thing(good).stack && held(t.bag) + thing(good).lb <= spec(t.bag).lb + 1e-6); if (t) { t.n++; return true; }
      for (const b of way(good)) { const p = spot(good, 1, b); if (p) { items.push({id: serial++, good, n: 1, ...p}); return true; } } return false;
    }
    const copy = () => ({items: items.map(t => ({...t})), bags: {...bags}, on: {...on}}), back = v => { items = v.items; bags = v.bags; on = v.on; };
    const me = {
      get items() { return items; }, get bags() { return {...bags}; }, get on() { return {...on}; }, get total() { return r1(total()); }, get busy() { return !!bags.mano; }, spec, dims, held: b => r1(held(b)), within, can, get: id => items.find(t => t.id === id) || null,
      places: () => ['espalda', 'hombro', 'cintura', 'cinto', 'mano'].filter(b => spec(b)),
      add(good, n = 1) { let k = 0; while (k < n && one(good)) k++; return k; },
      // Cuántos más caben, sin tocar nada.
      room(good, n = 1) { const was = copy(), k = me.add(good, n); back(was); return k; },
      take(good, n = 1) { let k = 0; while (k < n) { const t = [...items].reverse().find(t => t.good === good); if (!t) break; if (!--t.n) items = items.filter(q => q !== t); k++; } return k; },
      count: () => { const c = {}; for (const t of items) c[t.good] = (c[t.good] || 0) + t.n; return c; },
      // Pone de acuerdo la carga con la cuenta del mercado. Devuelve lo que ya no cupo.
      match(bag = {}) { const have = me.count(), over = {}; for (const g in have) if (have[g] > (bag[g] || 0)) me.take(g, have[g] - (bag[g] || 0)); for (const g in bag) if (GOODS[g] && bag[g] > (have[g] || 0)) { const n = bag[g] - (have[g] || 0), k = me.add(g, n); if (k < n) over[g] = n - k; } return over; },
      // Mover: si cae sobre lo mismo, se junta; si no, tiene que caber.
      move(id, b, x, y, r = null) {
        const t = me.get(id); if (!t) return false; const turned = r ?? t.r, on = within(b).find(q => q !== t && q.good === t.good && hits(q, x, y, 1, 1)); if (on && on.n < thing(t.good).stack) { const k = min(t.n, thing(t.good).stack - on.n, on.bag === t.bag ? Infinity : floor((spec(b).lb - held(b) + 1e-6) / thing(t.good).lb)); if (k < 1) return false; on.n += k; t.n -= k; if (!t.n) items = items.filter(q => q !== t); return on.id; }
        if (!can(t.good, t.n, b, x, y, turned, t)) return false; Object.assign(t, {bag: b, x, y, r: turned}); return t.id;
      },
      turn(id) { const t = me.get(id); if (!t) return false; const [w, h] = dims(t); if (w === h) return false; if (can(t.good, t.n, t.bag, t.x, t.y, !t.r, t)) { t.r = !t.r; return true; } const s = spec(t.bag); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (can(t.good, t.n, t.bag, x, y, !t.r, t)) { Object.assign(t, {x, y, r: !t.r}); return true; } return false; },
      // Todo de nuevo, de lo más grande a lo más chico. Si así no cabe, se queda como estaba.
      tidy() { const was = copy(), c = me.count(), list = Object.keys(c).sort((a, b) => { const A = thing(a), B = thing(b); return B.w * B.h - A.w * A.h || max(B.w, B.h) - max(A.w, A.h) || a.localeCompare(b); }); items = []; for (const g of list) if (me.add(g, c[g]) < c[g]) { back(was); return false; } return true; },
      drop(id, n = 1) { const t = me.get(id); if (!t) return null; const k = min(n, t.n); t.n -= k; if (!t.n) items = items.filter(q => q !== t); return {good: t.good, n: k}; },
      // Ponerse una bolsa que se traía guardada.
      wear(id) { const t = me.get(id), B = t && own(BAGS, t.good); if (!B || bags[B.slot]) return false; me.drop(id, 1); bags[B.slot] = t.good; return true; },
      // Ponerse una prenda; la que estorba en ese lugar se guarda. Si no cabe, todo queda como estaba.
      don(id) { const t = me.get(id), P = t && Abrigo.piece(t.good); if (!P) return false; const was = copy(), old = on[P.slot]; me.drop(id, 1); on[P.slot] = t.good; if (old && !one(old, false)) { back(was); return false; } return true; },
      doff(slot) { const g = on[slot]; if (!g) return false; const was = copy(); delete on[slot]; if (one(g, false)) return true; back(was); return false; },
      // Quitarse una vacía y guardarla en otra.
      stow(slot) { const b = bags[slot]; if (!b || within(slot).length) return false; bags[slot] = null; if (one(b, false)) return true; bags[slot] = b; return false; },
      // Soltar la bolsa con todo: es lo primero que se hace cuando hay que correr o pelear.
      shed(slot) { const b = bags[slot]; if (!b) return null; const out = {bag: b, items: within(slot).map(({good, n, x, y, r}) => ({good, n, x, y, r}))}; items = items.filter(t => t.bag !== slot); bags[slot] = null; return out; },
      // Levantar un montón. La bolsa vuelve a su lugar con todo adentro; si no, se guarda lo que quepa. Deja en el montón lo que no.
      lift(pile) {
        const B = pile.bag && BAGS[pile.bag], mass = (B ? B.tare : 0) + pile.items.reduce((s, t) => s + weigh(t), 0); if (B && !bags[B.slot] && total() + mass <= limit() + 1e-6) { bags[B.slot] = pile.bag; for (const t of pile.items) if (can(t.good, t.n, B.slot, t.x, t.y, !!t.r)) items.push({id: serial++, ...t, r: !!t.r, bag: B.slot}); else me.add(t.good, t.n); return {bag: null, items: []}; }
        const left = []; for (const t of pile.items) { const k = me.add(t.good, t.n); if (k < t.n) left.push({...t, n: t.n - k}); } return {bag: B && !left.length && one(pile.bag) ? null : pile.bag, items: left};
      },
      save: () => ({bags: {...bags}, on: {...on}, items: items.map(({good, n, bag, x, y, r}) => ({good, n, bag, x, y, r: r ? 1 : 0}))})
    };
    if (saved && typeof saved === 'object') { if (saved.on && typeof saved.on === 'object') for (const g of Abrigo.tidy(Object.values(saved.on))) on[Abrigo.PIECES[g].slot] = g; if (saved.bags && typeof saved.bags === 'object') for (const s in SLOTS) bags[s] = own(BAGS, saved.bags[s])?.slot === s ? saved.bags[s] : null; for (const t of Array.isArray(saved.items) ? saved.items : []) if (t && own(THINGS, t.good) && Number.isInteger(t.n) && t.n > 0 && t.n <= thing(t.good).stack && can(t.good, t.n, t.bag, t.x, t.y, !!t.r)) items.push({id: serial++, good: t.good, n: t.n, bag: t.bag, x: t.x, y: t.y, r: !!t.r}); }
    return me;
  }
  // Un montón guardado que venga roto no se pierde entero: se queda lo que se entiende.
  const pile = v => { if (!v || !Array.isArray(v.at) || v.at.length !== 3 || !v.at.every(Number.isFinite)) return null; const items = (Array.isArray(v.items) ? v.items : []).filter(t => t && own(THINGS, t.good) && Number.isInteger(t.n) && t.n > 0).map(({good, n, x = 0, y = 0, r}) => ({good, n, x, y, r: !!r})), bag = own(BAGS, v.bag) ? v.bag : null; return bag || items.length ? {at: v.at.map(n => +n.toFixed(3)), yaw: +v.yaw || 0, bag, items} : null; };
  return {BAGS, BELT, SLOTS, THINGS, ARMS, ARMOR, thing, worn, limits, strain, create, pile, r1};
});
