/* Lumen · tablas de encuentros. Como en D&D: una tirada de d100 dice qué sale y otra (XdY) cuántos, entre un mínimo y un máximo.
   Aquí se tiran solas y no se enseñan. El orden y los pesos son propios; las criaturas y sus números salen del SRD 5.1.
   Lo que todavía no tiene cuerpo en el juego se queda en la tabla con su porcentaje y se vuelve a tirar: basta con sumarlo a BODIES. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoEncuentros = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {floor, max, min} = Math;
  // Lo que no cabe en un túnel de 2.4 m: solo sale en salas anchas.
  const WIDE = new Set(['gelatinous-cube', 'otyugh', 'giant-bat', 'chuul', 'roper', 'cloaker', 'xorn', 'black-pudding', 'brown-bear', 'giant-spider', 'ochre-jelly', 'troll']);
  // Experiencia del SRD y nombre en español. tall: cuánto techo pide.
  const BEINGS = Object.freeze({
    skeleton: ['Esqueleto', 50], zombie: ['Zombi', 50], ghoul: ['Ghoul', 200], mummy: ['Momia', 700], ghast: ['Ghast', 450], shadow: ['Sombra', 100], specter: ['Espectro', 200], wight: ['Tumulario', 700],
    goblin: ['Goblin', 50], hobgoblin: ['Hobgoblin', 100], bugbear: ['Osgo', 200], kobold: ['Kobold', 25], orc: ['Orco', 100], drow: ['Drow', 50], duergar: ['Duergar', 200], grimlock: ['Grimlock', 50],
    lizardfolk: ['Hombre lagarto', 100], cultist: ['Sectario', 25], 'cult-fanatic': ['Fanático', 450], bandit: ['Bandido', 25], 'bandit-captain': ['Cabecilla', 450], ogre: ['Ogro', 450, 3.7], troll: ['Trol', 1800, 3.7], minotaur: ['Minotauro', 700, 3.7], gargoyle: ['Gárgola', 450, 3.2],
    'giant-rat': ['Rata gigante', 25], 'swarm-of-rats': ['Enjambre de ratas', 50], 'swarm-of-bats': ['Enjambre de murciélagos', 50], 'giant-bat': ['Murciélago gigante', 50], 'giant-centipede': ['Ciempiés gigante', 50], 'giant-spider': ['Araña gigante', 200], 'giant-wolf-spider': ['Araña lobo gigante', 50], stirge: ['Estirge', 25], 'giant-fire-beetle': ['Escarabajo de fuego', 10], 'giant-lizard': ['Lagarto gigante', 50], 'giant-frog': ['Rana gigante', 50], 'giant-crab': ['Cangrejo gigante', 25],
    'black-bear': ['Oso negro', 100], 'brown-bear': ['Oso pardo', 200], wolf: ['Lobo', 50], darkmantle: ['Manto oscuro', 100, 3], 'rust-monster': ['Monstruo de óxido', 100], grick: ['Grick', 450], mimic: ['Mímico', 450], roper: ['Roper', 1800, 3.3], 'violet-fungus': ['Hongo violeta', 50], 'gray-ooze': ['Cieno gris', 100], 'ochre-jelly': ['Gelatina ocre', 450], 'black-pudding': ['Pudín negro', 1100], 'gelatinous-cube': ['Cubo gelatinoso', 450, 3.3],
    'gibbering-mouther': ['Farfullador', 450], otyugh: ['Otyugh', 1800, 2.9], chuul: ['Chuul', 1100], cloaker: ['Capa acechante', 3900, 3.3], xorn: ['Xorn', 1800]
  });
  const BODIES = new Set('skeleton zombie ghoul mummy ghast shadow specter wight goblin hobgoblin bugbear kobold orc drow duergar grimlock lizardfolk cultist cult-fanatic bandit bandit-captain ogre troll minotaur gargoyle giant-spider gelatinous-cube mimic otyugh chuul cloaker xorn rust-monster roper gibbering-mouther darkmantle grick giant-rat giant-crab swarm-of-rats swarm-of-bats black-bear brown-bear ochre-jelly black-pudding wolf giant-bat stirge violet-fungus gray-ooze giant-lizard giant-frog giant-wolf-spider giant-fire-beetle giant-centipede'.split(' '));
  // Las que traen cuerpo de bestia (fh-mundo-bestias-*). Sumar una: aquí, en BODIES y su hoja en fh-mundo-duelo.
  const BEASTS = new Set(['giant-spider', 'gelatinous-cube', 'mimic', 'otyugh', 'chuul', 'cloaker', 'xorn', 'rust-monster', 'roper', 'gibbering-mouther', 'darkmantle', 'grick', 'giant-rat', 'giant-crab', 'swarm-of-rats', 'swarm-of-bats', 'black-bear', 'brown-bear', 'ochre-jelly', 'black-pudding', 'wolf', 'giant-bat', 'stirge', 'violet-fungus', 'gray-ooze', 'giant-lizard', 'giant-frog', 'giant-wolf-spider', 'giant-fire-beetle', 'giant-centipede']);
  // Las que se hacen pasar por otra cosa: a cuántos metros saltan y qué Percepción pasiva las descubre.
  const LURKERS = Object.freeze({mimic: [1.7, 15], roper: [6, 15], cloaker: [3, 15], darkmantle: [2.4, 13]});
  /* Botín por dueño. coins: cobres por punto de experiencia que traen encima. purse: lo que guardan. useful y fine: qué cosas
     juntan y qué tan seguido. chest: si saben guardar en un cofre. */
  const LOOT = Object.freeze({
    saqueo: {coins: [4, 8], chest: true, purse: [250, 800], useful: ['flecha', 'antorcha', 'raciones', 'cuerda', 'aceite', 'carne', 'queso'], fine: ['daga', 'farol', 'cinturon', 'ganzuas'], odds: .45},
    tumba: {coins: [0, 2], chest: true, purse: [150, 900], useful: ['espada', 'daga'], fine: ['medallon', 'aretes', 'diadema', 'cuentas', 'tiara'], odds: .8},
    culto: {coins: [5, 9], chest: true, purse: [300, 900], useful: ['aceite', 'hierbas', 'vendas', 'cera'], fine: ['pocion', 'cuentas', 'medallon', 'toga', 'daga'], odds: .7},
    bandidos: {coins: [8, 14], chest: true, purse: [500, 1500], useful: ['virote', 'cuerda', 'vendas', 'vino', 'raciones'], fine: ['ganzuas', 'medallon', 'pocion', 'aretes', 'bufanda'], odds: .7},
    profundo: {coins: [6, 11], chest: true, purse: [400, 1300], useful: ['virote', 'hierro', 'aceite', 'pico'], fine: ['pocion', 'farol', 'daga', 'cuentas', 'martillo'], odds: .7},
    minero: {coins: [6, 11], chest: true, purse: [400, 1400], useful: ['hierro', 'clavos', 'pico', 'martillo', 'cerveza'], fine: ['farol', 'acero', 'cinturon', 'pocion'], odds: .7},
    tribu: {coins: [1, 3], chest: false, purse: [60, 300], useful: ['carne', 'pescado', 'hierbas', 'colmillos'], fine: ['cuentas', 'medallon', 'daga'], odds: .35},
    bruto: {coins: [1, 3], chest: false, purse: [200, 1100], useful: ['carne', 'cerveza', 'cuerda', 'hacha'], fine: ['cinturon', 'medallon', 'pelliza', 'farol'], odds: .5},
    bestia: {coins: null, chest: false, purse: [0, 250], useful: ['antorcha', 'cuerda', 'vendas', 'raciones'], fine: ['daga', 'morral'], odds: .3},
    nada: {coins: null, chest: false, purse: [0, 120], useful: ['antorcha'], fine: [], odds: 0}
  });
  const MAGIC = ['botas_elficas', 'guantes_trepar', 'anteojos_noche', 'bufanda_brasa', 'capa_proteccion'], DEEPER = {chica: 1, mediana: 1.5, grande: 2.2};
  /* who: [criatura, [tirada por tramo de nivel: 1-2, 3-4, 5 en adelante]]; sin tirada, no sale en ese tramo. odds: peso por tramo.
     Las cantidades son para quien entra solo. Todas las criaturas de un renglón van juntas. */
  const row = (id, name, odds, who, loot, signs, more = {}) => Object.freeze({id, name, odds, who, loot, signs, ...more});
  const TABLES = Object.freeze({
    cueva: [
      row('goblins', 'Una banda de goblins', [8, 7, 3], [['goblin', ['1d2', '1d4', '2d4']], ['bugbear', [, , '1']]], 'saqueo', ['fogata', 'heno', 'barril_caido']),
      row('hobgoblins', 'Un puesto de hobgoblins', [0, 4, 6], [['hobgoblin', [, '1d2', '1d4+1']]], 'saqueo', ['fogata', 'heno']),
      row('kobolds', 'Una camada de kobolds', [10, 7, 4], [['kobold', ['1d3', '1d4+1', '2d4+1']]], 'saqueo', ['huesos', 'heno']),
      row('orcos', 'Orcos de paso', [0, 4, 6], [['orc', [, '1d2', '1d4']]], 'saqueo', ['fogata', 'huesos']),
      row('grimlocks', 'Grimlocks que cazan a oscuras', [8, 7, 5], [['grimlock', ['1d2', '1d4', '2d4']]], 'tribu', ['huesos', 'hongos']),
      row('drow', 'Una patrulla drow', [3, 5, 7], [['drow', ['1d2', '1d4', '2d4']]], 'profundo', ['brasero', 'hongos']),
      row('duergar', 'Mineros duergar', [0, 3, 6], [['duergar', [, '1', '1d3']]], 'minero', ['barril_caido', 'fogata']),
      row('lagartos', 'Hombres lagarto junto al agua', [0, 3, 4], [['lizardfolk', [, '1d2', '1d4']]], 'tribu', ['huesos', 'fogata'], {water: true}),
      row('culto', 'Un culto escondido', [7, 6, 5], [['cultist', ['1d3', '1d4', '1d4+2']], ['cult-fanatic', [, , '1']]], 'culto', ['altar', 'brasero']),
      row('bandidos', 'Un escondite de bandidos', [8, 6, 5], [['bandit', ['1d3', '1d4+1', '2d4']], ['bandit-captain', [, , '1']]], 'bandidos', ['fogata', 'heno', 'barril_caido']),
      row('huesos', 'Los que no descansan', [8, 6, 4], [['skeleton', ['1d2', '1d4', '2d4']]], 'tumba', ['altar', 'huesos']),
      row('zombis', 'Muertos que caminan', [7, 5, 4], [['zombie', ['1d2', '1d4', '2d4']]], 'tumba', ['huesos', 'huesos']),
      row('carroneros', 'Comedores de muertos', [0, 4, 6], [['ghoul', [, '1', '1d3']], ['ghast', [, , '1']]], 'tumba', ['huesos', 'huesos']),
      row('sombras', 'Algo sin cuerpo', [0, 3, 5], [['shadow', [, '1d2', '1d4']], ['specter', [, , '1']]], 'tumba', ['altar', 'huesos']),
      row('ogro', 'La guarida de un ogro', [0, 3, 6], [['ogre', [, '1', '1d2']]], 'bruto', ['huesos', 'fogata']),
      row('minotauro', 'El dueño del laberinto', [0, 0, 4], [['minotaur', [, , '1']]], 'bruto', ['huesos', 'huesos'], {size: 'grande'}),
      row('trol', 'La guarida de un trol', [0, 0, 3], [['troll', [, , '1']]], 'bruto', ['huesos', 'huesos']),
      row('momias', 'Lo que envolvieron con cuidado', [0, 2, 3], [['mummy', [, '1', '1']], ['zombie', [, , '1d3']]], 'tumba', ['altar', 'brasero'], {bajo: true}),
      row('tumulario', 'Una tumba que alguien guarda', [0, 0, 3], [['wight', [, , '1']], ['skeleton', [, , '1d2']]], 'tumba', ['altar', 'brasero']),
      row('aranas', 'Un nido de arañas', [6, 7, 7], [['giant-wolf-spider', ['1d2', '1d3', '1d3']], ['giant-spider', [, '1', '1d3']]], 'bestia', ['huesos']),
      row('osos', 'La cueva de un oso', [5, 5, 3], [['black-bear', ['1', , ]], ['brown-bear', [, '1', '1d2']]], 'bestia', ['huesos']),
      row('lobos', 'Una manada de lobos', [5, 4, 2], [['wolf', ['1d2', '1d4', '2d4']]], 'bestia', ['huesos']),
      row('ratas', 'Un nido de ratas', [7, 4, 2], [['giant-rat', ['1d4', '2d4', '3d4']]], 'bestia', ['huesos']),
      row('hongos', 'Un jardín de hongos', [5, 5, 3], [['violet-fungus', ['1d2', '1d4', '1d6']]], 'nada', ['hongos', 'hongos']),
      row('farfullador', 'Algo que habla con muchas bocas', [0, 2, 4], [['gibbering-mouther', [, '1', '1d2']]], 'nada', ['huesos']),
      row('otyugh', 'Un otyugh en su basura', [0, 0, 4], [['otyugh', [, , '1']]], 'bestia', ['huesos', 'huesos']),
      row('chuul', 'Un chuul bajo el agua', [0, 0, 3], [['chuul', [, , '1']]], 'bestia', ['huesos'], {water: true}),
      row('roper', 'Una estalagmita que no lo es', [0, 0, 3], [['roper', [, , '1']]], 'bestia', ['huesos'])
    ],
    suelto: [
      row('murcielagos', 'Murciélagos', [14, 10, 5], [['swarm-of-bats', ['1', '1d2', '1d4']]], 'nada', []),
      row('murcielago', 'Murciélagos gigantes', [7, 7, 4], [['giant-bat', ['1', '1d3', '1d4']]], 'nada', []),
      row('ciempies', 'Ciempiés gigantes', [10, 8, 5], [['giant-centipede', ['1d2', '1d4', '2d4']]], 'nada', []),
      row('estirges', 'Estirges', [9, 8, 5], [['stirge', ['1d3', '1d4+1', '2d4']]], 'nada', []),
      row('escarabajos', 'Escarabajos de fuego', [9, 5, 2], [['giant-fire-beetle', ['1d4', '1d6', '2d6']]], 'nada', []),
      row('enjambre', 'Ratas', [8, 6, 3], [['swarm-of-rats', ['1', '1d2', '1d4']]], 'nada', []),
      row('manto', 'Mantos oscuros', [0, 6, 6], [['darkmantle', [, '1d2', '1d4']]], 'nada', []),
      row('cieno', 'Cieno gris', [4, 7, 5], [['gray-ooze', ['1', '1d2', '1d3']]], 'nada', []),
      row('gelatina', 'Gelatina ocre', [0, 3, 6], [['ochre-jelly', [, '1', '1d2']]], 'nada', []),
      row('cubo', 'Un cubo gelatinoso', [0, 3, 5], [['gelatinous-cube', [, '1', '1']]], 'bestia', []),
      row('pudin', 'Un pudín negro', [0, 0, 4], [['black-pudding', [, , '1']]], 'nada', []),
      row('oxido', 'Un monstruo de óxido', [3, 5, 5], [['rust-monster', ['1', '1', '1d2']]], 'nada', []),
      row('grick', 'Gricks', [0, 3, 6], [['grick', [, '1', '1d2']]], 'bestia', ['huesos']),
      row('mimico', 'Un mímico', [0, 3, 5], [['mimic', [, '1', '1']]], 'nada', []),
      row('xorn', 'Un xorn', [0, 0, 3], [['xorn', [, , '1']]], 'nada', []),
      row('capa', 'Una capa acechante', [0, 0, 2], [['cloaker', [, , '1']]], 'nada', []),
      row('ranas', 'Ranas gigantes', [5, 4, 2], [['giant-frog', ['1', '1d3', '1d4']]], 'nada', [], {water: true}),
      row('cangrejos', 'Cangrejos gigantes', [5, 4, 2], [['giant-crab', ['1d2', '1d4', '2d4']]], 'nada', [], {water: true}),
      row('lagarto', 'Lagartos gigantes', [5, 5, 3], [['giant-lizard', ['1', '1d2', '1d4']]], 'nada', []),
      row('esqueleto', 'Huesos que se levantan', [8, 6, 4], [['skeleton', ['1', '1d2', '1d4']]], 'tumba', ['huesos']),
      row('perdidos', 'Un grimlock que se separó', [7, 5, 3], [['grimlock', ['1', '1d2', '1d4']]], 'tribu', ['huesos']),
      row('saqueadores', 'Saqueadores de tumbas', [6, 5, 4], [['bandit', ['1', '1d3', '1d4+1']]], 'bandidos', ['barril_caido']),
      row('sombra', 'Una sombra', [0, 4, 5], [['shadow', [, '1', '1d3']]], 'tumba', ['huesos']),
      row('gargola', 'Una gárgola quieta', [0, 0, 5], [['gargoyle', [, , '1d2']]], 'nada', [])
    ]
  });

  const tier = level => level < 3 ? 0 : level < 5 ? 1 : 2;
  // «2d4+1»: cuántos, y entre qué mínimo y máximo.
  function dice(text) { const m = /^(?:(\d+)d(\d+))?(?:\+?(\d+))?$/.exec(text || ''); if (!m || !text) throw new RangeError('Tirada inválida: ' + text); const n = +(m[1] || 0), d = +(m[2] || 0), k = +(m[3] || 0); return {n, d, k, min: n + k, max: n * d + k, roll: r => { let sum = k; for (let i = 0; i < n; i++) sum += 1 + floor(r() * d); return sum; }}; }
  const ready = (e, t, bodies) => e.who.some(([b, l]) => l[t] && bodies.has(b));
  // Los renglones que pueden salir, con su porcentaje ya repartido a 100.
  // bajo: solo en los recintos bajo tierra, para que las cuevas que ya existen no cambien de habitantes.
  function chances(id, {level = 1, water = false, bajo = false, size, bodies = BODIES, all = false} = {}) {
    const t = tier(level), list = TABLES[id].filter(e => e.odds[t] > 0 && (water || !e.water) && (bajo || !e.bajo) && (!size || !e.size || e.size === size) && (all || ready(e, t, bodies))), sum = list.reduce((a, e) => a + e.odds[t], 0);
    return list.map(e => ({...e, percent: e.odds[t] / sum * 100}));
  }
  function crew(r, e, t) { const list = []; for (const [being, l] of e.who) if (l[t] && BODIES.has(being)) { const n = dice(l[t]).roll(r), [name, xp, tall] = BEINGS[being]; for (let i = 0; i < n; i++) list.push({being, name, xp, tall, wide: WIDE.has(being)}); } return list.sort((a, b) => b.xp - a.xp); }
  const made = (r, e, t) => ({id: e.id, name: e.name, crew: crew(r, e, t), loot: LOOT[e.loot], signs: e.signs});
  function roll(r, id, o = {}) { const list = chances(id, o); if (!list.length) return null; let k = r() * 100; return made(r, list.find(e => (k -= e.percent) < 0) || list[0], tier(o.level || 1)); }
  // Más de los mismos en otra sala.
  const again = (r, found, {level = 1} = {}) => { const e = TABLES.cueva.find(e => e.id === found.id); return e && made(r, e, tier(level)); };
  const fallen = Object.freeze({id: 'caido', loot: {coins: null, chest: false, purse: [150, 700], useful: ['cuerda', 'antorcha', 'vendas', 'raciones'], fine: ['daga', 'farol', 'medallon', 'pocion', 'ganzuas'], odds: .6}}), lost = Object.freeze({id: 'perdido', loot: {coins: null, chest: false, purse: [30, 260], useful: ['antorcha', 'aceite', 'cuerda', 'hierbas'], fine: ['daga', 'morral', 'farol'], odds: .25}});
  function treasure(r, found, {size = 'chica', last = false} = {}) {
    const L = found.loot, one = l => l[floor(r() * l.length)], bag = {}, k = DEEPER[size] * (last ? 1.5 : 1), add = (g, n) => { bag[g] = (bag[g] || 0) + n; }, {useful, fine} = L;
    if (useful.length) { const g = one(useful); add(g, g === 'flecha' || g === 'virote' ? 6 + floor(r() * 7) : 1 + floor(r() * 2)); } if (fine.length && r() < min(.95, L.odds * (last ? 1.3 : 1))) add(one(fine), 1); if (last && size === 'grande' && L.chest && r() < .2) add(one(MAGIC), 1);
    return {purse: floor((L.purse[0] + r() * (L.purse[1] - L.purse[0])) * k), bag};
  }
  // Lo que sale en las tablas y todavía no tiene cuerpo.
  const missing = (bodies = BODIES) => Object.keys(BEINGS).filter(b => !bodies.has(b));
  return {BEINGS, WIDE, BODIES, BEASTS, LURKERS, TABLES, LOOT, MAGIC, tier, dice, chances, made, roll, again, treasure, fallen, lost, missing};
});
