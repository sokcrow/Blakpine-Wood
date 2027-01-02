/* Lumen · mundo sin cuadrícula — lo que se lleva encima: mochila, morral, bolsa, costal y cinto, en cuadros.
 * Un cuadro es más o menos un puño. Cada bolsa tiene su tamaño y lo que aguanta (SRD 5.1); las cosas ocupan lo que ocupan y pesan lo que pesan.
 * Carga (variante del manual): más de FUE×5 libras, 10 pies menos; más de FUE×10, 20 pies menos; FUE×15 es el tope.
 * Regla de la casa: lo que se trae puesto pesa la mitad, porque va repartido en el cuerpo.
 * Hay una espalda, un hombro, una mano libre y un carcaj; en el cinturón caben hasta tres bolsitas. Las flechas y los virotes se cuentan de una en una. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(...(node ? [require('./fh-mundo-rutina.js'), require('./fh-mundo-abrigo.js'), require('./fh-mundo-ropero.js'), require('./fh-mundo-arnes.js'), require('./fh-mundo-monedas.js')] : [root.FHMundoRutina, root.FHMundoAbrigo, root.FHMundoRopero, root.FHMundoArnes, root.FHMundoMonedas])));
  if (node) module.exports = api;
  root.FHMundoCarga = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina, Abrigo, Ropero, Arnes, M) {
  'use strict';
  const {GOODS} = Rutina, {min, max, floor} = Math, own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null;
  // slot: dónde va puesta. w y h: cuadros. lb: lo que aguanta. tare: lo que pesa vacía. only: lo único que recibe, y lo recibe antes que las demás.
  const BAGS = Object.freeze({
    mochila: {name: 'Mochila', slot: 'espalda', w: 5, h: 6, lb: 30, tare: 5}, zurron: {name: 'Zurrón', slot: 'espalda', w: 4, h: 5, lb: 20, tare: 3}, armazon: {name: 'Mochila de carga', slot: 'espalda', w: 7, h: 6, lb: 45, tare: 8},
    morral: {name: 'Morral', slot: 'hombro', w: 4, h: 4, lb: 15, tare: 2}, cartera: {name: 'Cartera', slot: 'hombro', w: 4, h: 3, lb: 12, tare: 1.5},
    bolsa: {name: 'Bolsa', slot: 'cintura', w: 3, h: 2, lb: 6, tare: 1}, bolsita: {name: 'Bolsita', slot: 'cintura', w: 2, h: 2, lb: 3, tare: .25}, estuche: {name: 'Estuche', slot: 'cintura', w: 3, h: 1, lb: 4, tare: .5, only: ['pocion', 'aceite']},
    carcaj: {name: 'Carcaj', slot: 'carcaj', w: 1, h: 3, lb: 2, tare: 1, only: ['flecha', 'virote']}, costal: {name: 'Costal', slot: 'mano', w: 5, h: 5, lb: 30, tare: .5}
  });
  const BELT = Object.freeze({name: 'Cinto', w: 6, h: 2, lb: 15, tare: 0}), SLOTS = Object.freeze({espalda: 'En la espalda', hombro: 'Al hombro', cintura: 'En la cintura', cintura2: 'En la cintura', cintura3: 'En la cintura', cintura4: 'En la cintura', cintura5: 'En la cintura', carcaj: 'En la cadera', mano: 'En la mano'}), ORDER = ['cintura', 'cintura2', 'cintura3', 'cintura4', 'cintura5', 'cinto', 'espalda', 'hombro', 'mano', 'carcaj', 'funda', 'bolsillo', 'bolsillo2'], WAIST = ['cintura', 'cintura2', 'cintura3', 'cintura4', 'cintura5'], /* lo que da un conjunto de armadura: bolsillos ocultos y fundas de flechas */ POCKET = Object.freeze({name: 'Bolsillo oculto', w: 2, h: 2, lb: 3, tare: 0}), SHEATH = Object.freeze({name: 'Fundas de la cadera', w: 1, h: 3, lb: 2, tare: 0, only: ['flecha', 'virote']}), kind = slot => slot.replace(/\d$/, '');
  // Lo que se compra por paquete se lleva suelto: [qué es cada una, cuántas trae].
  const BUNDLES = Object.freeze({flechas: ['flecha', 20], virotes: ['virote', 20]}), ammoOf = weapon => /crossbow/.test(weapon || '') ? 'virote' : /bow/.test(weapon || '') && weapon !== 'blowgun' ? 'flecha' : null;
  const loose = bag => { const b = {...bag}; for (const g in BUNDLES) if (b[g] > 0) { const [one, n] = BUNDLES[g]; b[one] = (b[one] || 0) + b[g] * n; delete b[g]; } return b; };
  /* Con qué sale cada oficio la primera vez. Un pícaro reparte lo suyo en bolsitas; quien estudia lleva cartera; quien tira, carcaj con veinte. */
  const KITS = Object.freeze({rogue: ['zurron', null, 'bolsa', 'bolsita', 'bolsita'], ranger: ['zurron', null, 'bolsa', 'bolsita'], monk: ['zurron', null, 'bolsita'], barbarian: ['armazon', null, 'bolsa'], wizard: ['mochila', 'cartera', 'bolsita'], artificer: ['mochila', 'cartera', 'estuche'], druid: ['zurron', 'morral', 'estuche'], cleric: ['mochila', null, 'bolsa', 'estuche'], bard: ['mochila', null, 'bolsa', 'bolsita']});
  function kit(h = {}) { const [espalda, hombro, ...waist] = own(KITS, h.classId) || ['mochila', null, 'bolsa'], ammo = ammoOf(h.weaponId); return {bags: {espalda, hombro, cintura: waist[0] || null, cintura2: waist[1] || null, cintura3: waist[2] || null, carcaj: ammo ? 'carcaj' : null, mano: null}, goods: ammo ? {[ammo]: 20} : {}}; }
  // [ancho, alto, libras, cuántas caben en el mismo lugar, texto, 'cinto' si se puede colgar]
  const THINGS = Object.freeze({
    pan: [2, 1, 1, 1, 'Horneada esta mañana. Aguanta tres días envuelta.'], pastel: [2, 1, 1, 1, 'Carne y masa. Se come con la mano y sin plato.'], fruta: [1, 1, .5, 4, 'De temporada. Se magulla si le pones algo encima.'], verdura: [1, 1, .5, 4, 'Col y lo que hubo en la huerta.'], queso: [1, 1, .5, 2, 'De la granja. Es lo que mejor aguanta el camino.'],
    huevos: [2, 1, 1, 1, 'Media docena entre paja. Trátalos con cuidado.'], pescado: [2, 1, 2, 1, 'Fresco de hoy. Mañana ya no, a menos que lo sales.'], carne: [2, 1, 2, 1, 'Un trozo entero. Con sal dura semanas.'], raciones: [1, 1, 2, 2, 'Carne seca, galleta dura y nueces: la comida de un día.'],
    acero: [2, 1, 3, 3, 'Barra de acero para la fragua.'],
    hierro: [2, 1, 3, 3, 'Lingote de hierro para el herrero.'],
    espada_larga: [1, 4, 3, 1, 'Hoja larga de doble filo y empuñadura de cuero.'],
    hacha: [2, 3, 4, 1, 'Hacha de mango de madera para partir leña.'],
    pico: [2, 4, 10, 1, 'Pico de minero con punta y pala.'],
    anzuelos: [1, 1, .1, 10, 'Anzuelos pequeños para la pesca.'],
    bisagras: [1, 1, 1, 4, 'Herrajes articulados para puertas y arcones.'],
    sal_refinada: [1, 1, 1, 4, 'Sal de grano fino lista para la cocina.'],
    ganzuas: [1, 2, 1, 1, 'Ganzúas y tensores para abrir puertas y postigos sin golpearlos.'],
    antorcha: [1, 3, 1, 5, 'Una hora de fuego: luz clara a 20 pies y tenue otros 20.', 1], aceite: [1, 1, 1, 2, 'Seis horas de luz para un farol, o un charco que arde.', 1], cuerda: [2, 2, 10, 1, 'Cincuenta pies de cáñamo. Aguanta a dos personas.', 1], saco: [4, 2, 7, 1, 'Enrollado ocupa mucho, pero duermes seco y sin piedras en la espalda.'], farol: [1, 2, 2, 1, 'Luz clara a 30 pies y tenue otros 30. Se tapa con la capucha.', 1],
    mochila: [3, 3, 5, 1, 'De cuero, con correas. Le caben 30 libras.'], morral: [2, 2, 2, 1, 'Se cruza al hombro. Le caben 15 libras.'], bolsa: [1, 1, 1, 1, 'Para lo chico: va en la cintura y aguanta 6 libras.'], costal: [1, 1, .5, 3, 'Tela burda. Carga 30 libras, pero te ocupa una mano.'],
    zurron: [3, 2, 3, 1, 'De cazador: cuero blando, cerrado con cordón. Le caben 20 libras y no estorba al correr.'], armazon: [4, 4, 8, 1, 'Un bastidor de fresno que reparte el peso en la cadera. Le caben 45 libras.'], cartera: [2, 2, 1.5, 1, 'De tapa dura, para que los papeles no se doblen. Le caben 12 libras.'], bolsita: [1, 1, .25, 2, 'Se cierra jalando el cordón. Aguanta 3 libras y puedes llevar tres.'], estuche: [2, 1, .5, 1, 'Tres fundas de cuero duro para frascos: pociones y aceite, nada más.'], carcaj: [1, 3, 1, 1, 'Veinte flechas o veinte virotes, con las plumas a la mano.'],
    flecha: [1, 3, .05, 20, 'Se gasta una en cada tiro. Al ganar, recoges la mitad.'], virote: [1, 2, .075, 20, 'Corto y pesado, para ballesta. Al ganar, recoges la mitad.'], virotes: [1, 2, 1.5, 1, 'Veinte, cortos y pesados.'],
    pocion: [1, 1, .5, 2, 'Roja y tibia. Quien la bebe recupera 2d4 + 2 puntos de golpe.', 1], harina: [1, 1, 1, 2, 'Molida en la villa. Mantenla seca.'], sal: [1, 1, 1, 2, 'Lo que separa la carne buena de la podrida.'], cera: [1, 1, 1, 2, 'Para velas, sellos y costuras que no dejan pasar el agua.'], ceramica: [2, 2, 3, 1, 'Barro cocido. Si la avientas, se oye en toda la calle.'],
    piel_cruda: [2, 2, 8, 1, 'Recién quitada. Hay que curtirla antes de que apeste.'], hueso: [1, 2, 2, 3, 'Limpios. Sirven para caldo, agujas o cola.'], organo: [1, 1, 1, 2, 'En frasco. Hay quien paga bien y no pregunta.'], glandula: [1, 1, .5, 3, 'Delicada: si se rompe, huele días.'], gelatina: [1, 1, 2, 3, 'Tiembla sola. Que no toque el metal.'], pieza: [1, 1, 3, 2, 'Engranes y latón de algo que caminaba.'],
    hierbas: [1, 2, .5, 3, 'Las conoce quien sabe curar. Huelen a monte.'], tejidos: [2, 1, 1, 3, 'Una yarda. Sirve de ropa, de venda o de regalo.'], daga: [1, 2, 1, 1, '1d4 perforante. Sutil, ligera y se puede lanzar.', 1], espada: [1, 4, 2, 1, '1d6 perforante. Sutil y ligera.'], martillo: [1, 2, 3, 1, 'Para clavar pitones, y para convencer clavos.', 1],
    clavos: [1, 1, 2.5, 1, 'Diez pitones. Entran en la roca con martillo.'], flechas: [1, 3, 1, 1, 'Veinte, con plumas buenas.'], herradura: [1, 1, 1, 4, 'Usada. Hay quien la cuelga en la puerta.'], lena: [3, 2, 8, 1, 'Seca. Alcanza para una fogata corta.'], heno: [4, 4, 25, 1, 'Una paca. Estorba más de lo que pesa.'], piedra: [2, 2, 15, 1, 'Labrada a escuadra. Nadie carga esto por gusto.'],
...Ropero.things, // la ropa, doblada: fh-mundo-ropero
...Arnes.things // las armaduras: fh-mundo-arnes
  });
  const thing = g => { const t = own(THINGS, g) || [1, 1, 1, 1, '']; return {w: t[0], h: t[1], lb: t[2], stack: t[3], text: t[4], hangs: !!t[5]}; };
  const ARMOR = Object.freeze({padded: 8, leather: 10, 'studded-leather': 13, hide: 12, 'chain-shirt': 20, 'scale-mail': 45, breastplate: 20, 'half-plate': 40, 'ring-mail': 40, 'chain-mail': 55, splint: 60, plate: 65}), SHIELD = 6;
  const ARMS = Object.freeze({club: 2, dagger: 1, greatclub: 10, handaxe: 2, javelin: 2, 'light-hammer': 2, mace: 4, quarterstaff: 4, sickle: 2, spear: 3, 'light-crossbow': 5, dart: .25, shortbow: 2, sling: 0, battleaxe: 4, flail: 2, glaive: 6, greataxe: 7, greatsword: 6, halberd: 6, lance: 6, longsword: 3, maul: 10, morningstar: 4, pike: 18, rapier: 2, scimitar: 3, shortsword: 2, trident: 4, 'war-pick': 2, warhammer: 2, whip: 3, blowgun: 1, 'hand-crossbow': 3, 'heavy-crossbow': 18, longbow: 2, net: 3});
  const LANTERN = 2, r1 = v => Math.round(v * 10) / 10;
  // Lo que pesa lo que trae puesto (la mitad de lo que marca la báscula). away: piezas que dejó en otro lado.
  const worn = (h = {}, away = {}) => (Arnes.weigh(h) * (away.peto ? 0 : 1) + (away.armas ? 0 : (h.weaponId ? own(ARMS, h.weaponId) ?? 3 : 0) + (h.shield ? SHIELD : 0)) + LANTERN) / 2;
  // Cuánto puede. big: razas de complexión poderosa, que cuentan como una talla más; tiny: diminutas.
  const limits = (str = 10, big = false) => { const k = big ? 2 : 1; return {light: str * 5 * k, heavy: str * 10 * k, top: str * 15 * k}; };
  const strain = (lb, L) => lb > L.heavy ? {id: 'mucho', slow: 20, text: 'Muy cargado: 20 pies menos y desventaja en lo que pide cuerpo'} : lb > L.light ? {id: 'carga', slow: 10, text: 'Cargado: 10 pies menos'} : {id: 'bien', slow: 0, text: 'Vas ligero'};

  /* La carga de alguien. saved: lo guardado. limit(): libras que todavía puede cargar en total (sin contar lo puesto). */
  function create({saved = null, limit = () => Infinity} = {}) {
    let serial = 1, items = [], on = {}, who = [], bags = kit().bags, more = {waist: 0, back: 0, pockets: false, arrows: false}; const tuned = v => ({waist: min(2, max(0, v?.waist | 0)), back: max(0, v?.back | 0), pockets: !!v?.pockets, arrows: !!v?.arrows}), barred = s => WAIST.indexOf(s) >= 3 + more.waist;
    /* La de la espalda, llevada en una mano: lo de adentro no cambia, la mano sí se ocupa. */ let hand = false;
    const spec = b => b === 'cinto' ? BELT : b === 'bolsillo' || b === 'bolsillo2' ? more.pockets ? POCKET : null : b === 'funda' ? more.arrows ? SHEATH : null : b === 'espalda' && bags[b] && more.back ? {...BAGS[bags[b]], lb: BAGS[bags[b]].lb + more.back} : bags[b] ? BAGS[bags[b]] : null, dims = (t, r = t.r) => { const s = thing(t.good); return r ? [s.h, s.w] : [s.w, s.h]; }, weigh = t => thing(t.good).lb * t.n;
    const within = b => items.filter(t => t.bag === b), load = b => within(b).reduce((s, t) => s + weigh(t), 0), held = b => load(b) + floor(coins.number(b) / M.LIBRA), total = () => items.reduce((s, t) => s + weigh(t), 0) + Object.values(bags).reduce((s, b) => s + (b ? BAGS[b].tare : 0), 0) + Object.values(on).reduce((s, g) => s + thing(g).lb / 2, 0);
    // Las monedas: 50 son una libra. Van en bolsas, no en la funda de los frascos ni en el carcaj.
    const coins = M.purses({places: () => [...WAIST, 'hombro', 'espalda', 'mano', 'bolsillo', 'bolsillo2'].filter(b => spec(b) && !spec(b).only), room: b => min(own(M.CABEN, bags[b]) || Infinity, (floor(spec(b).lb - load(b) + 1e-6) + 1) * M.LIBRA - 1)}), silver = c => floor(M.count(c) / M.LIBRA);
    const hits = (t, x, y, w, h) => { const [a, b] = dims(t); return x < t.x + a && t.x < x + w && y < t.y + b && t.y < y + h; };
    // ¿Cabe aquí? Mira el espacio, lo que aguanta la bolsa y, en el cinto, si se puede colgar.
    function can(good, n, b, x, y, r, skip = null) {
      const s = spec(b), [w, h] = dims({good, r}); if (!s || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x + w > s.w || y + h > s.h) return false; if (b === 'cinto' && !thing(good).hangs || s.only && !s.only.includes(good)) return false;
      if (held(b) - (skip?.bag === b ? weigh(skip) : 0) + thing(good).lb * n > s.lb + 1e-6) return false; return !within(b).some(t => t !== skip && hits(t, x, y, w, h));
    }
    const spot = (good, n, b, skip = null) => { const s = spec(b); if (!s) return null; for (const r of [false, true]) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (can(good, n, b, x, y, r, skip)) return {bag: b, x, y, r}; return null; };
    // Lo que tiene su propia funda va a su funda; lo chico a las bolsas, lo que cuelga al cinto, y lo demás a la espalda.
    const way = good => { const t = thing(good), l = ORDER.filter(b => spec(b) && !(kind(b) === 'cintura' && !spec(b).only && t.w * t.h > 1)); return [...l.filter(b => spec(b).only), ...l.filter(b => !spec(b).only)]; };
    // Los lugares de un tipo (la cintura tiene tres) y el primero que esté libre.
    const slots = k => Object.keys(SLOTS).filter(s => kind(s) === k && !barred(s)), free = k => k === 'mano' && hand && bags.espalda ? null : slots(k).find(s => !bags[s]) || null;
    // Una bolsa nueva se pone sola si su lugar está libre; el costal no, porque quita una mano.
    function one(good, on = true) {
      if (total() + thing(good).lb > limit() + 1e-6) return false; const B = own(BAGS, good); if (on && B && B.slot !== 'mano' && free(B.slot)) { bags[free(B.slot)] = good; return true; }
      if (own(BUNDLES, good)) { const [g, n] = BUNDLES[good], was = copy(); for (let i = 0; i < n; i++) if (!one(g)) { back(was); return false; } return true; }
      const t = items.filter(t => t.good === good && t.n < thing(good).stack && held(t.bag) + thing(good).lb <= spec(t.bag).lb + 1e-6).sort((a, b) => !!spec(b.bag).only - !!spec(a.bag).only)[0]; if (t) { t.n++; return true; }
      for (const b of way(good)) { const p = spot(good, 1, b); if (p) { items.push({id: serial++, good, n: 1, ...p}); return true; } } return false;
    }
    const copy = () => ({items: items.map(t => ({...t})), bags: {...bags}, on: {...on}, coins: coins.copy()}), back = v => { items = v.items; bags = v.bags; on = v.on; coins.back(v.coins); };
    const me = {
      coins, get items() { return items; }, get bags() { return {...bags}; }, get on() { return {...on}; }, get total() { return r1(total()); }, get busy() { return !!bags.mano || me.inHand; }, get inHand() { return hand && !!bags.espalda; }, hold(v) { if (v && (!bags.espalda || bags.mano)) return false; hand = !!v; return true; }, spec, dims, held: b => r1(held(b)), within, can, free, get: id => items.find(t => t.id === id) || null,
      places: () => ['espalda', 'hombro', ...WAIST, 'carcaj', 'funda', 'cinto', 'mano', 'bolsillo', 'bolsillo2'].filter(b => spec(b)),
      // Lo que da un conjunto: lugares en la cintura, bolsillos, fundas y fuerza en la espalda. Si se apaga, lo que iba ahí pasa a otra bolsa; lo que no cabe se devuelve en montones para el piso.
      extend(v, money = true) { const m = tuned(v); if (JSON.stringify(m) === JSON.stringify(more)) return null; const out = []; more = m; for (const s of WAIST) if (bags[s] && barred(s)) out.push(me.shed(s, money)); for (const s of WAIST) if (/[45]$/.test(s) && !bags[s]) delete bags[s]; const lost = items.filter(t => !spec(t.bag)); items = items.filter(t => spec(t.bag)); coins.fit(); const left = []; for (const t of lost) { const k = me.add(t.good, t.n); if (k < t.n) left.push({good: t.good, n: t.n - k, x: 0, y: 0, r: false}); } if (left.length) out.push({bag: null, items: left}); return out; },
      // Lo que va en los bolsillos ocultos: no lo encuentran en un asalto.
      hidden: () => { const c = {}; for (const t of items) if (/^bolsillo/.test(t.bag)) c[t.good] = (c[t.good] || 0) + t.n; return c; },
      add(good, n = 1) { let k = 0; while (k < n && one(good)) k++; return k; },
      // Cuántos más caben, sin tocar nada.
      room(good, n = 1) { const was = copy(), k = me.add(good, n); back(was); return k; },
      take(good, n = 1) { let k = 0; while (k < n) { const l = [...items].reverse().filter(t => t.good === good), t = l.find(t => !spec(t.bag).only) || l[0]; if (!t) break; if (!--t.n) items = items.filter(q => q !== t); k++; } return k; },
      count: () => { const c = {}; for (const t of items) c[t.good] = (c[t.good] || 0) + t.n; return c; },
      // Pone de acuerdo la carga con la cuenta del mercado. Devuelve lo que ya no cupo.
      match(want = {}) { const bag = loose(want), have = me.count(), over = {}; for (const g in have) if (have[g] > (bag[g] || 0)) me.take(g, have[g] - (bag[g] || 0)); for (const g in bag) if (GOODS[g] && bag[g] > (have[g] || 0)) { const n = bag[g] - (have[g] || 0), k = me.add(g, n); if (k < n) over[g] = n - k; } return over; },
      // Mover: si cae sobre lo mismo, se junta; si no, tiene que caber.
      move(id, b, x, y, r = null) {
        const t = me.get(id); if (!t) return false; const turned = r ?? t.r, on = within(b).find(q => q !== t && q.good === t.good && hits(q, x, y, 1, 1)); if (on && on.n < thing(t.good).stack) { const k = min(t.n, thing(t.good).stack - on.n, on.bag === t.bag ? Infinity : floor((spec(b).lb - held(b) + 1e-6) / thing(t.good).lb)); if (k < 1) return false; on.n += k; t.n -= k; if (!t.n) items = items.filter(q => q !== t); return on.id; }
        if (!can(t.good, t.n, b, x, y, turned, t)) return false; Object.assign(t, {bag: b, x, y, r: turned}); return t.id;
      },
      turn(id) { const t = me.get(id); if (!t) return false; const [w, h] = dims(t); if (w === h) return false; if (can(t.good, t.n, t.bag, t.x, t.y, !t.r, t)) { t.r = !t.r; return true; } const s = spec(t.bag); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (can(t.good, t.n, t.bag, x, y, !t.r, t)) { Object.assign(t, {x, y, r: !t.r}); return true; } return false; },
      // Todo de nuevo, de lo más grande a lo más chico. Si así no cabe, se queda como estaba.
      tidy() { const was = copy(), c = me.count(), list = Object.keys(c).sort((a, b) => { const A = thing(a), B = thing(b); return B.w * B.h - A.w * A.h || max(B.w, B.h) - max(A.w, A.h) || a.localeCompare(b); }); items = []; for (const g of list) for (let i = 0; i < c[g]; i++) if (!one(g, false)) { back(was); return false; } return true; },
      drop(id, n = 1) { const t = me.get(id); if (!t) return null; const k = min(n, t.n); t.n -= k; if (!t.n) items = items.filter(q => q !== t); return {good: t.good, n: k}; },
      // Ponerse una bolsa que se traía guardada.
      wear(id) { const t = me.get(id), B = t && own(BAGS, t.good); const s = B && free(B.slot); if (!s) return false; me.drop(id, 1); bags[s] = t.good; return s; },
      // Cambiar la que se trae por esta, con todo adentro. La vieja se guarda si cabe; si no, se devuelve para dejarla a los pies. Si lo de adentro no cabe, nada cambia.
      swap(id) {
        const t = me.get(id), B = t && own(BAGS, t.good); if (!B || free(B.slot)) return null; const was = copy(), s = [...slots(B.slot)].reverse().find(q => bags[q] !== t.good), old = bags[s]; if (!s) return null; me.drop(id, 1); const inside = within(s); items = items.filter(q => q.bag !== s); bags[s] = t.good;
        for (const q of inside) if (can(q.good, q.n, s, q.x, q.y, q.r)) items.push(q); else for (let i = 0; i < q.n; i++) if (!one(q.good, false)) { back(was); return null; } coins.fit(); return {slot: s, left: one(old, false) ? null : old};
      },
      // Ponerse una prenda; la que estorba en ese lugar se guarda. Si no cabe, todo queda como estaba.
      don(id) { const t = me.get(id), P = t && Abrigo.piece(t.good); if (!P) return false; if (me.tied(t.good)) return false; const was = copy(), old = on[P.slot]; me.drop(id, 1); on[P.slot] = t.good; if (old && !one(old, false)) { back(was); return false; } return true; },
      // ¿Pide sintonía y ya se sostienen tres? La que se quita al ponérsela no cuenta.
      tied: good => { const P = Abrigo.piece(good); return !!P?.magic?.tie && Object.values(on).filter(g => Abrigo.PIECES[g].magic?.tie && Abrigo.PIECES[g].slot !== P.slot).length >= Abrigo.TIES; },
      doff(slot) { const g = on[slot]; if (!g) return false; const was = copy(); delete on[slot]; if (one(g, false)) return true; back(was); return false; },
      // Quitarse una vacía y guardarla en otra.
      stow(slot) { const b = bags[slot]; if (!b || within(slot).length) return false; const was = copy(); bags[slot] = null; coins.fit(); if (one(b, false)) return true; back(was); return false; },
      // Soltar la bolsa con todo: es lo primero que se hace cuando hay que correr o pelear.
      // money: si aquí se lleva la cuenta del dinero, las monedas se van con ella; si no, se quedan contigo.
      shed(slot, money = true) { const b = bags[slot]; if (!b) return null; const c = money ? coins.empty(slot) : {}; const out = {bag: b, items: within(slot).map(({good, n, x, y, r}) => ({good, n, x, y, r}))}; if (M.count(c)) out.coins = c; items = items.filter(t => t.bag !== slot); bags[slot] = null; if (slot === 'espalda') hand = false; coins.fit(); return out; },
      // Levantar un montón. La bolsa vuelve a su lugar con todo adentro; si no, se guarda lo que quepa. Deja en el montón lo que no.
      lift(pile) {
        const B = pile.bag && BAGS[pile.bag], mass = (B ? B.tare : 0) + pile.items.reduce((s, t) => s + weigh(t), 0) + silver(pile.coins); if (B && free(B.slot) && total() + mass <= limit() + 1e-6) { const s = free(B.slot); bags[s] = pile.bag; for (const t of pile.items) if (can(t.good, t.n, s, t.x, t.y, !!t.r)) items.push({id: serial++, ...t, r: !!t.r, bag: s}); else me.add(t.good, t.n); if (pile.coins) coins.put(pile.coins, s); return {bag: null, items: []}; }
        const left = []; for (const t of pile.items) { const k = me.add(t.good, t.n); if (k < t.n) left.push({...t, n: t.n - k}); } const keep = pile.coins && total() + silver(pile.coins) > limit() + 1e-6; if (pile.coins && !keep) coins.put(pile.coins); return {bag: B && !left.length && !keep && one(pile.bag) ? null : pile.bag, items: left, ...(keep && {coins: pile.coins})};
      },
      /* Lo primero que trae cada quien, una sola vez por nombre. Si nadie ha guardado nada ni cambiado de bolsas, sale con las de su oficio; si la partida ya venía de antes,
       * se queda con lo suyo, y a quien tira y no trae con qué se le dan su carcaj y veinte. Devuelve lo que hay que sumarle a la cuenta, o null si ya había salido. */
      equip(name, h) {
        if (!name || who.includes(name)) return null; who = [...who.slice(-11), name]; const K1 = kit(h), have = loose(me.count()), same = b => Object.keys(SLOTS).every(s => s === 'carcaj' || (bags[s] || null) === (b[s] || null)), clean = !Object.keys(on).length && items.every(t => Object.values(BUNDLES).some(b => b[0] === t.good)) && [null, ...Object.keys(KITS)].some(classId => same(kit({classId}).bags));
        bags = {...(clean ? K1.bags : bags), carcaj: bags.carcaj || K1.bags.carcaj}; coins.fit(); return Object.fromEntries(Object.entries(K1.goods).filter(([g]) => !have[g]));
      },
      save: () => ({...(who.length && {who: [...who]}), bags: {...bags}, ...(hand && bags.espalda && {hand: 1}), ...((more.waist || more.back || more.pockets || more.arrows) && {more: {...more}}), on: {...on}, items: items.map(({good, n, bag, x, y, r}) => ({good, n, bag, x, y, r: r ? 1 : 0})), ...(coins.count && {coins: coins.save()})})
    };
    if (saved && typeof saved === 'object') { if (Array.isArray(saved.who)) who = saved.who.filter(n => typeof n === 'string').slice(-12); if (saved.on && typeof saved.on === 'object') for (const g of Abrigo.tidy(Object.values(saved.on))) on[Abrigo.PIECES[g].slot] = g; more = tuned(saved.more); hand = !!saved.hand; if (saved.bags && typeof saved.bags === 'object') for (const s in SLOTS) { const b = own(BAGS, saved.bags[s])?.slot === kind(s) ? saved.bags[s] : null; if (b || !/[45]$/.test(s)) bags[s] = b; } for (const t of Array.isArray(saved.items) ? saved.items : []) if (t && own(THINGS, t.good) && Number.isInteger(t.n) && t.n > 0 && t.n <= thing(t.good).stack && can(t.good, t.n, t.bag, t.x, t.y, !!t.r)) items.push({id: serial++, good: t.good, n: t.n, bag: t.bag, x: t.x, y: t.y, r: !!t.r}); coins.load(saved.coins);
      for (const g of Object.values(saved.on || {})) if (own(Abrigo.PIECES, g)?.slot === 'casco') me.add(g, 1); } // los cascos se usaban como ropa: ahora van con la armadura
    return me;
  }
  // Un montón guardado que venga roto no se pierde entero: se queda lo que se entiende.
  const pile = v => { if (!v || !Array.isArray(v.at) || v.at.length !== 3 || !v.at.every(Number.isFinite)) return null; const items = (Array.isArray(v.items) ? v.items : []).filter(t => t && own(THINGS, t.good) && Number.isInteger(t.n) && t.n > 0).map(({good, n, x = 0, y = 0, r}) => ({good, n, x, y, r: !!r})), bag = own(BAGS, v.bag) ? v.bag : null, id = bag && typeof v.id === 'string' && /^\w{1,12}$/.test(v.id) ? v.id : null; const coins = M.clean(v.coins), rich = M.count(coins) > 0; return bag || items.length || rich ? {at: v.at.map(n => +n.toFixed(3)), yaw: +v.yaw || 0, bag, ...(id && {id}), items, ...(rich && {coins})} : null; };
  return {WAIST, BAGS, BELT, SLOTS, KITS, BUNDLES, kind, kit, loose, ammoOf, THINGS, ARMS, ARMOR, thing, worn, limits, strain, create, pile, r1};
});
