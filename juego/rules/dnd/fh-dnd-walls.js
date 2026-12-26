/* Blakpine Wood — muros mágicos (5e 2014). Exclusivo del modo D&D.
 *
 * Un muro es una línea o un anillo sobre el suelo: tapa el paso, la vista o los disparos según su conjuro, quema o
 * corta a quien lo cruza o se queda dentro, se rompe por tramos (hielo y piedra) y se va cuando su lanzador pierde
 * la concentración. Vive en state.walls:
 *   {id, spell, owner, actionId, until, floor, level, dc, side, broken:{tramo:daño}, a, b}  o  {…, c, r}
 * Las zonas (Rayo de luna, Telaraña, Nube aniquiladora…) usan la misma lista: un disco {c, r} o un cuadrado {c, h}, sin
 * tramos. Dañan, enredan, derriban, ahogan, frenan, ocultan o silencian a quien está dentro.
 * La geometría y las reglas son puras; `create` las conecta con el motor. Metros en el mapa, pies en las reglas. */
(function (root, factory) { const api = factory(root); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndWalls = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const FT = .3048, copy = v => JSON.parse(JSON.stringify(v)), Great = root.FHDndCataclysm || (typeof require === 'function' ? require('./fh-dnd-cataclysm.js') : null);
  // make: al aparecer · touch: al entrar por primera vez en un turno · ends/starts: también al acabar o empezar ahí
  const SPELLS = Object.freeze({
    'wall-of-fire': {name: 'Muro de fuego', len: 60, ring: 10, thick: 1, min: 1, from: 4, opaque: true, make: ['5d8', 'fire', 'dex', true], up: '1d8', touch: ['5d8', 'fire'], side: 10, ends: true, how: 'Quema al cruzarlo o al acabar el turno a 10 pies de su lado caliente.'},
    'wind-wall': {name: 'Muro de viento', len: 50, thick: 1, min: 1, from: 3, missiles: true, make: ['3d8', 'bludgeoning', 'str', true], how: 'Desvía flechas y virotes.'},
    'wall-of-stone': {name: 'Muro de piedra', len: 100, thick: 1, min: 10, from: 5, solid: true, opaque: true, ac: 15, hp: 180, lasts: true, how: 'Tapa el paso y la vista. Con 10 minutos de concentración se queda para siempre.'},
    'wall-of-force': {name: 'Muro de fuerza', len: 100, ring: 10, thick: 1, min: 10, from: 5, solid: true, how: 'Invisible e irrompible: nada lo cruza, pero se ve a través.'},
    'wall-of-ice': {name: 'Muro de hielo', len: 100, ring: 10, thick: 1, min: 10, from: 6, solid: true, ac: 12, hp: 30, weak: 'fire', make: ['10d6', 'cold', 'dex', true], up: '2d6', breach: ['5d6', 'cold', 'con', true], how: 'Tapa el paso. Cada tramo de 10 pies aguanta 30 PG y teme al fuego.'},
    'wall-of-thorns': {name: 'Muro de espinas', len: 60, ring: 10, thick: 5, min: 10, from: 6, opaque: true, make: ['7d8', 'piercing', 'dex', true], up: '1d8', touch: ['7d8', 'slashing', 'dex', true], ends: true, slow: 15, how: 'Hiere al cruzarlo y frena mucho.'},
    'blade-barrier': {name: 'Barrera de cuchillas', len: 100, ring: 30, thick: 5, min: 10, from: 6, touch: ['6d10', 'slashing', 'dex', true], starts: true, slow: 5, how: 'Corta al entrar o al empezar el turno dentro.'},
    /* Zonas. r: radio en pies · sq: lado del cuadrado · enter: al entrar por primera vez en un turno · near: también a esos pies ·
     * snare: enreda (salvación, prueba para soltarse) · prone · choke: pierde la acción · rough: terreno difícil · tread: por cada 5 pies ·
     * mute: no se pueden decir conjuros · aura: va con su dueño y solo afecta a sus enemigos · drift: se aleja de él · move/bolt/weapon: cada turno */
    'moonbeam': {zone: true, name: 'Rayo de luna', r: 5, min: 1, from: 2, touch: ['2d10', 'radiant', 'con', true], up: '1d10', enter: true, starts: true, move: {feet: 60, cost: 'action'}, how: 'Quema a quien entra o empieza su turno en él. Puedes moverlo 60 pies con tu acción.'},
    'spirit-guardians': {zone: true, name: 'Guardianes espirituales', r: 15, min: 10, from: 3, touch: ['3d8', 'radiant', 'wis', true], up: '1d8', enter: true, starts: true, aura: true, foes: true, rough: true, how: 'Van contigo: frenan y dañan a los enemigos que entran o empiezan su turno a 15 pies.'},
    'flaming-sphere': {zone: true, name: 'Esfera de llamas', r: 2.5, near: 5, min: 1, from: 2, touch: ['2d6', 'fire', 'dex', true], up: '1d6', ends: true, move: {feet: 30, cost: 'bonus', ram: true}, how: 'Quema a quien acaba su turno a 5 pies. Muévela 30 pies con tu acción adicional y embiste.'},
    'cloud-of-daggers': {zone: true, name: 'Nube de dagas', sq: 5, min: 1, from: 2, touch: ['4d4', 'slashing', null, false], up: '2d4', enter: true, starts: true, how: 'Corta sin salvación a quien entra o empieza su turno en ella.'},
    'insect-plague': {zone: true, name: 'Plaga de insectos', r: 20, min: 10, from: 5, make: ['4d10', 'piercing', 'con', true], touch: ['4d10', 'piercing', 'con', true], up: '1d10', enter: true, ends: true, rough: true, how: 'Pica al aparecer, al entrar y al acabar el turno dentro. Cuesta avanzar.'},
    'incendiary-cloud': {zone: true, name: 'Nube incendiaria', r: 20, min: 1, from: 8, make: ['10d8', 'fire', 'dex', true], touch: ['10d8', 'fire', 'dex', true], enter: true, ends: true, opaque: true, drift: 10, how: 'Abrasa al aparecer, al entrar y al acabar el turno dentro. Tapa la vista y se aleja de ti 10 pies por turno.'},
    'cloudkill': {zone: true, name: 'Nube aniquiladora', r: 20, min: 10, from: 5, touch: ['5d8', 'poison', 'con', true], up: '1d8', enter: true, starts: true, opaque: true, drift: 10, how: 'Envenena a quien entra o empieza su turno dentro. Tapa la vista y se aleja de ti 10 pies por turno.'},
    'black-tentacles': {zone: true, name: 'Tentáculos negros', sq: 20, min: 1, from: 4, touch: ['3d6', 'bludgeoning', 'dex', false], snare: 'best', enter: true, starts: true, rough: true, how: 'Golpean y sujetan a quien entra o empieza su turno dentro.'},
    'web': {zone: true, name: 'Telaraña', sq: 20, min: 60, from: 2, touch: [null, null, 'dex', false], snare: 'str', enter: true, starts: true, rough: true, how: 'Enreda a quien entra o empieza su turno dentro. Cuesta avanzar. Si le cae fuego, arde y quema a quien esté dentro.'},
    'entangle': {zone: true, name: 'Enmarañar', sq: 20, min: 1, from: 1, ground: true, make: [null, null, 'str', false], snare: 'str', rough: true, how: 'Enreda a quien está ahí cuando brota. Después cuesta avanzar.'},
    'grease': {zone: true, name: 'Grasa', sq: 10, min: 1, from: 1, ground: true, make: [null, null, 'dex', false], touch: [null, null, 'dex', false], prone: true, enter: true, ends: true, rough: true, how: 'Tira al suelo a quien está, entra o acaba su turno en ella.'},
    'sleet-storm': {zone: true, name: 'Tormenta de aguanieve', r: 40, min: 1, from: 3, touch: [null, null, 'dex', false], prone: true, blur: true, enter: true, starts: true, rough: true, opaque: true, how: 'Tapa la vista, derriba y rompe la concentración de quien está dentro.'},
    'stinking-cloud': {zone: true, name: 'Nube apestosa', r: 20, min: 1, from: 3, touch: [null, 'poison', 'con', false], choke: true, starts: true, opaque: true, how: 'Quien empieza su turno dentro puede perder su acción entre arcadas. Tapa la vista.'},
    'spike-growth': {zone: true, name: 'Crecimiento espinoso', r: 20, min: 10, from: 2, ground: true, tread: ['2d4', 'piercing'], rough: true, how: 'Hiere 2d4 por cada 5 pies que alguien avanza dentro. Cuesta avanzar.'},
    'fog-cloud': {zone: true, name: 'Nube de oscurecimiento', r: 20, grow: 20, min: 60, from: 1, opaque: true, how: 'Tapa la vista: dentro solo se ve a quien está al lado.'},
    'darkness': {zone: true, name: 'Oscuridad', r: 15, min: 10, from: 2, opaque: true, how: 'Tapa la vista: dentro solo se nota a quien está al lado.'},
    'silence': {zone: true, name: 'Silencio', r: 20, min: 10, from: 2, mute: true, how: 'Dentro no se pueden lanzar conjuros con palabras.'},
    'create-bonfire': {zone: true, name: 'Crear hoguera', sq: 5, min: 1, from: 0, make: ['1d8', 'fire', 'dex', false], touch: ['1d8', 'fire', 'dex', false], tier: true, enter: true, ends: true, how: 'Quema a quien está, entra o acaba su turno en ella.'},
    'xge-amanecer': {zone: true, name: 'Amanecer', r: 30, min: 1, from: 5, make: ['4d10', 'radiant', 'con', true], touch: ['4d10', 'radiant', 'con', true], ends: true, move: {feet: 60, cost: 'bonus'}, how: 'Quema al aparecer y a quien acaba su turno dentro. Muévelo 60 pies con tu acción adicional.'},
    'xge-tierra-en-erupcion': {zone: true, name: 'Tierra en erupción', sq: 20, min: 480, from: 3, ground: true, make: ['3d12', 'bludgeoning', 'dex', true], up: '1d12', rough: true, how: 'Golpea al brotar y deja el suelo roto.'},
    'call-lightning': {zone: true, name: 'Llamar al relámpago', r: 60, min: 10, from: 3, sky: true, bolt: {feet: 5, dice: ['3d10', 'lightning', 'dex', true], cost: 'action'}, up: '1d10', how: 'Una nube lanza un rayo donde señales, y otro con tu acción cada turno.'},
    'guardian-of-faith': {zone: true, name: 'Guardián de la fe', r: 10, min: 480, from: 4, touch: ['20', 'radiant', 'dex', true], enter: true, starts: true, foes: true, budget: 60, how: 'Hiere a los enemigos que se acercan a 10 pies, hasta 60 PG en total.'},
    'spiritual-weapon': {zone: true, name: 'Arma espiritual', r: 2.5, min: 1, from: 2, up: '1d8', weapon: {feet: 20, dice: ['1d8', 'force'], cost: 'bonus'}, how: 'Cada turno, tu acción adicional la mueve 20 pies y ataca.'},
    ...(Great?.SPELLS || {}) // ráfaga, gravedad, tormenta, terremoto, caparazón, muro prismático y jaula
  });
  const of = w => SPELLS[w.spell] && Great ? Great.info(SPELLS[w.spell], w) : SPELLS[w.spell]; // sus reglas en este momento
  // Los que se colocan en el mapa al lanzarlos; el arma espiritual aparece con su primer golpe.
  const casts = id => Object.hasOwn(SPELLS, id) && !SPELLS[id].weapon, SNARE = 7, CHOKE = 8, TUMBLE = 3, FLOAT = 14, DREAD = 9999;
  const supports = id => Object.hasOwn(SPELLS, id), PANEL = 10 * FT;
  const plus = (dice, up, n) => { const a = /^(\d+)d(\d+)$/.exec(dice), b = /^(\d+)d/.exec(up || ''); return a && b && n > 0 ? +a[1] + +b[1] * n + 'd' + a[2] : dice; };
  function pack(w, kind) { const s = of(w), row = kind === 'bolt' ? s?.bolt?.dice : s?.[kind]; if (!row) return null; const steps = s.weapon ? Math.floor(((w.level || s.from) - s.from) / 2) : (w.level || s.from) - s.from; return {dice: s.tier ? (w.tier || 1) + 'd8' : row[0] && plus(row[0], s.up, steps), type: row[1], ability: row[2] || null, half: !!row[3]}; }

  /* ---------- geometría ---------- */
  const cache = new WeakMap();
  // Tramos: de 10 pies en línea recta, o 12 cuerdas en un anillo.
  function panels(w) {
    if (SPELLS[w.spell]?.zone) return []; let list = cache.get(w); if (list) return list; list = [];
    if (w.c) for (let i = 0; i < 12; i++) { const p = k => ({x: w.c.x + Math.cos(k * Math.PI / 6) * w.r, z: w.c.z + Math.sin(k * Math.PI / 6) * w.r}); list.push({i, a: p(i), b: p(i + 1)}); }
    else { const dx = w.b.x - w.a.x, dz = w.b.z - w.a.z, n = Math.max(1, Math.round(Math.hypot(dx, dz) / PANEL)); for (let i = 0; i < n; i++) list.push({i, a: {x: w.a.x + dx * i / n, z: w.a.z + dz * i / n}, b: {x: w.a.x + dx * (i + 1) / n, z: w.a.z + dz * (i + 1) / n}}); }
    cache.set(w, list); return list;
  }
  const standing = w => { const s = SPELLS[w.spell]; return panels(w).filter(p => !s.hp || (w.broken?.[p.i] || 0) < s.hp); };
  const gapOf = w => panels(w).filter(p => SPELLS[w.spell].hp && (w.broken?.[p.i] || 0) >= SPELLS[w.spell].hp);
  function cross(p, q, s) { // en qué punto del camino p→q corta al tramo (0 a 1), o null
    const rx = q.x - p.x, rz = q.z - p.z, sx = s.b.x - s.a.x, sz = s.b.z - s.a.z, d = rx * sz - rz * sx; if (Math.abs(d) < 1e-12) return null;
    const t = ((s.a.x - p.x) * sz - (s.a.z - p.z) * sx) / d, u = ((s.a.x - p.x) * rz - (s.a.z - p.z) * rx) / d; return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-6 && u <= 1 + 1e-6 ? t : null;
  }
  function gap(p, s) { const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, n = dx * dx + dz * dz, k = n ? Math.max(0, Math.min(1, ((p.x - s.a.x) * dx + (p.z - s.a.z) * dz) / n)) : 0; return Math.hypot(p.x - s.a.x - k * dx, p.z - s.a.z - k * dz); }
  // Zonas: distancia al borde (negativa dentro) y el trozo de camino que queda dentro, de 0 a 1.
  // Una ráfaga es una caja girada que sale de su dueño: se mira en sus propios ejes.
  const box = w => w.len ? {x: w.len / 2, z: w.wide / 2, to: p => { const x = p.x - w.c.x, z = p.z - w.c.z, c = Math.cos(w.dir), s = Math.sin(w.dir); return {x: x * c + z * s - w.len / 2, z: z * c - x * s}; }} : {x: w.h, z: w.h, to: p => ({x: p.x - w.c.x, z: p.z - w.c.z})};
  const edge = (w, p) => w.h || w.len ? (() => { const b = box(w), q = b.to(p), x = Math.abs(q.x) - b.x, z = Math.abs(q.z) - b.z; return x > 0 && z > 0 ? Math.hypot(x, z) : Math.max(x, z); })() : Math.hypot(p.x - w.c.x, p.z - w.c.z) - w.r;
  function chord(w, p, q, pad = 0) {
    const dx = q.x - p.x, dz = q.z - p.z; let a = 0, b = 1;
    if (w.h || w.len) { const f = box(w), u = f.to(p), v = f.to(q); for (const [o, d, h] of [[u.x, v.x - u.x, f.x], [u.z, v.z - u.z, f.z]]) { const lo = -h - pad, hi = h + pad; if (Math.abs(d) < 1e-12) { if (o < lo || o > hi) return null; continue; } const t = [(lo - o) / d, (hi - o) / d].sort((x, y) => x - y); a = Math.max(a, t[0]); b = Math.min(b, t[1]); } return a < b ? [a, b] : null; }
    const r = w.r + pad, fx = p.x - w.c.x, fz = p.z - w.c.z, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - r * r; if (A < 1e-12) return C <= 0 ? [0, 1] : null; const D = B * B - A * C; if (D <= 0) return null; a = Math.max(0, (-B - Math.sqrt(D)) / A); b = Math.min(1, (-B + Math.sqrt(D)) / A); return a < b ? [a, b] : null;
  }
  const isZone = w => !!SPELLS[w.spell]?.zone, feetIn = (w, p, q) => { const k = chord(w, p, q); return k ? (k[1] - k[0]) * Math.hypot(q.x - p.x, q.z - p.z) / FT : 0; };
  const away = (w, p, list = standing(w)) => isZone(w) ? Math.max(0, edge(w, p)) : list.reduce((n, s) => Math.min(n, gap(p, s)), Infinity);
  const hits = (w, p, q, list = standing(w)) => isZone(w) ? (k => k ? [{s: null, t: k[0]}] : [])(chord(w, p, q)) : list.map(s => ({s, t: cross(p, q, s)})).filter(x => x.t !== null).sort((a, b) => a.t - b.t);
  const inside = (w, p, extra = .35) => p.floor === w.floor && (isZone(w) ? edge(w, p) <= Math.min(extra, .35) : away(w, p) <= SPELLS[w.spell].thick * FT / 2 + extra);
  // De qué lado está: 1 a la izquierda de la línea o dentro del anillo, −1 al otro.
  const sideOf = (w, p) => w.c ? Math.hypot(p.x - w.c.x, p.z - w.c.z) < w.r ? 1 : -1 : (w.b.x - w.a.x) * (p.z - w.a.z) - (w.b.z - w.a.z) * (p.x - w.a.x) >= 0 ? 1 : -1;
  const hot = (w, p) => { const s = of(w); if (s.zone) return p.floor === w.floor && edge(w, p) <= (s.near || 0) * FT + .35; return p.floor === w.floor && (inside(w, p) || !!s.side && sideOf(w, p) === w.side && away(w, p) <= s.side * FT); };
  const live = (state, floor) => (state.walls || []).filter(w => w.floor === floor && supports(w.spell));
  /* ¿Deja pasar? kind: move · shot (ataque, toque o conjuro) · sight */
  function open(state, a, b, kind) {
    if (!state.walls?.length || !a || !b || a.floor !== b.floor) return true;
    return !live(state, a.floor).some(w => { const s = of(w); return (kind === 'sight' ? s.opaque : kind === 'shot' ? s.solid && !s.bars || s.shield : s.solid) && (s.zone ? feetIn(w, a, b) > 6 : hits(w, a, b).length > 0); }); // en la niebla se nota a quien está al lado
  }
  const deflects = (state, a, b) => !!a && !!b && live(state, a.floor).some(w => of(w).missiles && hits(w, a, b).length > 0);
  const stands = (state, floor, x, z, pad = .3) => live(state, floor).some(w => SPELLS[w.spell].solid && away(w, {x, z}) < pad);
  // Hasta dónde puede avanzar quien camina de a hacia b sin meterse en un muro sólido.
  function fraction(state, a, b) {
    let k = 1; if (!state.walls?.length) return 1; const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 1e-9) return 1;
    for (const w of live(state, a.floor)) if (SPELLS[w.spell].solid) { const list = standing(w), now = away(w, a, list), then = away(w, b, list); if (hits(w, a, b, list).length || then < .3 && then < now) k = Math.min(k, now <= .3 ? 0 : Math.max(0, (now - .3) / len)); } return Math.min(1, k);
  }
  const mean = dice => { const m = /^(\d+)d(\d+)/.exec(dice || ''); return m ? +m[1] * (+m[2] + 1) / 2 : Number(dice) || 0; };
  // Cuánto molesta una zona a quien está dentro, en PG: daño medio más lo que vale quedar enredado, caído o sin acción.
  const peril = (w, soak = () => 1) => { const s = of(w), p = pack(w, 'touch'); return (p ? mean(p.dice) * soak(p.type) * (p.ability ? .8 : 1) + (s.snare ? SNARE : 0) + (s.choke ? CHOKE : 0) + (s.prone ? TUMBLE : 0) + (s.lift ? FLOAT : 0) : 0); };
  // Daño medio que espera quien va de a hacia b (0 si no cruza nada que hiera).
  const risk = (state, a, b, soak = () => 1, minds = () => true) => live(state, a.floor).reduce((n, w) => { const p = pack(w, 'touch'); if (!minds(w)) return n; if (SPELLS[w.spell].prism) return n + (hits(w, a, b).length || inside(w, b) ? DREAD : 0); if (isZone(w)) { const s = of(w), len = feetIn(w, a, b); return n + (s.tread ? mean(s.tread[0]) * soak(s.tread[1]) * len / 5 : 0) + (p && s.enter && !inside(w, a) && inside(w, b) ? peril(w, soak) : 0); } return p && !inside(w, a) && (hits(w, a, b).length || inside(w, b)) ? n + mean(p.dice) * soak(p.type) : n; }, 0);
  // Coloca un muro: centro, dirección (radianes) y largo en pies; o un anillo alrededor del centro.
  function shape(spell, at, {angle = 0, feet = null, ring = false, level = null} = {}) {
    const s = SPELLS[spell], floor = at.floor; if (s.beam) return {floor, c: {x: at.x, z: at.z}, dir: angle, len: s.beam * FT, wide: s.wide * FT}; if (s.zone) return {floor, c: {x: at.x, z: at.z}, ...(s.sq ? {h: s.sq * FT / 2} : {r: (s.r + (s.grow || 0) * Math.max(0, (level || s.from) - s.from)) * FT})}; if ((ring || s.cage) && s.ring) return {floor, c: {x: at.x, z: at.z}, r: s.ring * FT};
    const half = Math.max(5, Math.min(s.len, feet || s.len)) * FT / 2, dx = Math.cos(angle) * half, dz = Math.sin(angle) * half; return {floor, a: {x: at.x - dx, z: at.z - dz}, b: {x: at.x + dx, z: at.z + dz}};
  }

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, player, who, label, random, now, notice, free, move, choices = {}, distance, flies = () => false, fixed = null, roof = null, exile = null}) {
    const get = (s, id) => id === 'player' ? s.player : s.actors[id], at = id => id === 'player' ? player() : who(id)?.mapParticipant?.position;
    const ids = () => ['player', ...Object.keys(read().actors).filter(id => who(id)?.mapParticipant)].filter(id => get(read(), id)?.hp > 0 && !get(read(), id).held?.exile && !get(read(), id).held?.orb && !get(read(), id).held?.jar && at(id));
    const turnKey = () => { const t = read().creatureTurns; return t ? t.startedAtRevision + ':' + t.round + ':' + t.at : 'm' + Math.floor(now() * 10); };
    const roll = dice => { const m = /^(\d+)d(\d+)$/.exec(dice); return !m ? Number(dice) || 0 : combat.rollDamage(+m[1], +m[2], 0, {random}); }, name = id => id === 'player' ? 'ti' : label(id);
    const side = id => id === 'player' ? 'ally' : who(id)?.mapParticipant?.relation || 'neutral';
    /* Globo de invulnerabilidad y campo antimagia. ¿Qué impide que un conjuro de `level` lanzado en `from` llegue a `to`? '' | 'globe' | 'null' */
    const within = (w, p) => !!p && edge(w, p) <= 1e-6, cap = w => 5 + Math.max(0, (w.level || 6) - 6), nulled = p => !!p && live(read(), p.floor).some(w => SPELLS[w.spell].null && within(w, p));
    function ward(from, to, level = 0) { if (!read().walls?.length || !to) return ''; if (nulled(from) || nulled(to)) return 'null'; return live(read(), to.floor).some(w => SPELLS[w.spell].globe && level <= cap(w) && within(w, to) && !(from?.floor === to.floor && within(w, from))) ? 'globe' : ''; }
    const guarded = (w, id) => ward(isZone(w) || w.c ? {floor: w.floor, x: w.c.x, z: w.c.z} : at(w.owner), at(id), of(w).from) !== '';
    // ¿Le importa esta zona a esta criatura? Las que van con su dueño perdonan a los suyos; las del suelo, a quien vuela.
    function minds(w, id) { const s = of(w); if (s?.globe || s?.null || guarded(w, id)) return false; if (s?.prism) return !great?.spared(w, id); if (!s?.zone) return true; if ((s.headwind || s.wards) && id === w.owner) return false; if (s.foes) { const a = side(w.owner), b = side(id); if (id === w.owner || !(a === 'hostile' ? b === 'ally' : b === 'hostile')) return false; } return !(s.ground && flies(id)); }
    /* Lo que una zona le hace a quien alcanza: daño, enredo, caída o arcadas, con una sola salvación. */
    function affect(w, kind, list, {once = false} = {}) {
      const s = of(w), p = pack(w, kind), out = []; list = list.filter(id => minds(w, id) && !(s.here && id === w.owner)); if (!p || !list.length) return out;
      const n = copy(read()), zone = n.walls?.find(x => x.id === w.id), key = turnKey(), raw = roll(p.dice);
      for (const id of list) {
        const a = get(n, id); if (!a?.hp) continue; if (once && zone) { if (zone.touched?.[id] === key) continue; zone.touched = {...zone.touched, [id]: key}; }
        const caught = a.held?.zone === w.id, no = c => a.conditionImmunities?.includes(c), faint = [];
        if (!p.dice && (s.snare && (a.held || no('restrained') || combat.freedomOfMovement?.(a)) || s.prone && !s.blur && (no('prone') || a.conditions?.includes('prone')) || s.choke && (no('poisoned') || a.immunities?.includes('poison')) || s.lift && great.skip(a) || s.push && a.held)) continue;
        let save = null; if (p.ability && !(caught && s.snare) && !(s.lift && !great.grips(id))) try { save = combat.savingThrow(a, p.ability, w.dc, {random, magical: true, stakes: {spellId: w.spell, ...(p.dice ? {dice: [p.dice]} : {condition: s.snare ? 'restrained' : s.choke || s.lift ? 'incapacitated' : 'prone'})}, ...(id === 'player' && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {})}); } catch {}
        const amount = save?.success ? p.half ? Math.floor(raw / 2) : 0 : raw; let damage = 0;
        if (amount > 0) { const d = combat.resolveTurnDamage(n, id, [{type: p.type, amount}], {magical: true, spell: true, random, chooseEndurance: choices.chooseEndurance, ...(id === 'player' ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(a, d); damage = d.damage; if (zone && s.budget) zone.spent = (zone.spent || 0) + damage; }
        if (a.hp > 0 && !save?.success && kind !== 'bolt') {
          if (s.lift) { damage += great.raiseUp(n, w, id); faint.push('lift'); } if (s.push) faint.push('push');
          if (s.deaf && kind === 'make' && !no('deafened')) { a.conditions = [...new Set([...(a.conditions || []), 'deafened'])]; a.lingering = [...(a.lingering || []).filter(e => e.condition !== 'deafened'), {condition: 'deafened', ability: 'con', dc: 0, rounds: 50, save: false}]; faint.push('deaf'); }
          if (s.snare && !a.held && !no('restrained') && !combat.freedomOfMovement?.(a)) { const had = a.conditions?.includes('restrained'); a.conditions = [...new Set([...(a.conditions || []), 'restrained'])]; a.held = {by: 'zone', zone: w.id, label: s.name, dc: w.dc, ability: s.snare, restrained: true, inside: false, gap: 0, conditions: had ? [] : ['restrained']}; delete a.dodging; faint.push('snare'); }
          if (s.prone && !no('prone') && !a.conditions?.includes('prone')) { a.conditions = [...(a.conditions || []), 'prone']; faint.push('prone'); }
          if (s.choke && n.creatureTurns && !n.creatureTurns.actionsUsed?.includes(id)) { n.creatureTurns.actionsUsed = [...(n.creatureTurns.actionsUsed || []), id]; faint.push('choke'); }
        }
        // El aguanieve también rompe la concentración.
        if (s.blur && a.hp > 0 && a.spellcasting?.concentration && w.actionId !== a.spellcasting.concentration.actionId) { let hold = null; try { hold = combat.savingThrow(a, 'con', w.dc, {random, magical: true}); } catch {} if (hold && !hold.success) { a.spellcasting.concentration = null; faint.push('blur'); } }
        out.push({id, damage, saved: !!save?.success, faint});
      }
      if (out.length) { n.revision++; commit(n); } for (const r of out) if (r.faint.includes('push')) { r.feet = great.shove(r.id, w.dir, s.push); if (!r.feet) r.faint = r.faint.filter(f => f !== 'push'); } return out;
    }
    const words = r => [r.damage ? r.damage + ' PG' : '', ...(r.faint || []).map(f => ({snare: 'enredado', prone: 'al suelo', choke: (r.id === 'player' ? 'pierdes' : 'pierde') + ' la acción', blur: (r.id === 'player' ? 'pierdes' : 'pierde') + ' la concentración', lift: 'por los aires', push: r.feet + ' pies hacia atrás', deaf: 'sin oír'})[f])].filter(Boolean).join(' y ') || (r.saved ? '' : 'nada');
    const report = all => (rows => rows.slice(0, 5).map(r => (r.id === 'player' ? 'tú' : label(r.id)) + ' ' + words(r) + (r.saved ? (words(r) ? ' (salva)' : r.id === 'player' ? 'te libras' : 'se libra') : '')).join('; ') + (rows.length > 5 ? '; y ' + (rows.length - 5) + ' más' : ''))(all.filter(r => r.damage || r.faint?.length || r.saved || all.length < 2)); // quien ya estaba en el suelo no se repite
    const announce = (w, rows) => { const seen = rows.filter(r => r.damage || r.faint?.length || r.saved); if (seen.length) notice(SPELLS[w.spell].name + ': ' + report(seen) + '.', 3000); return rows; };
    /* Aplica un paquete de daño a varias criaturas. Devuelve [{id, damage, saved}]. */
    function burn(w, kind, list, {once = false} = {}) {
      list = list.filter(id => !guarded(w, id)); const p = pack(w, kind), out = []; if (!p || !list.length) return out; const n = copy(read()), wall = n.walls?.find(x => x.id === w.id), key = turnKey(), raw = roll(p.dice);
      for (const id of list) {
        const a = get(n, id); if (!a?.hp) continue; if (once && wall) { if (wall.touched?.[id] === key) continue; wall.touched = {...wall.touched, [id]: key}; }
        let save = null; if (p.ability) try { save = combat.savingThrow(a, p.ability, w.dc, {random, magical: true, stakes: {spellId: w.spell, dice: [p.dice]}, ...(id === 'player' && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {})}); } catch {}
        const amount = save?.success ? p.half ? Math.floor(raw / 2) : 0 : raw; if (amount <= 0) { out.push({id, damage: 0, saved: true}); continue; }
        const d = combat.resolveTurnDamage(n, id, [{type: p.type, amount}], {magical: true, spell: true, random, chooseEndurance: choices.chooseEndurance, ...(id === 'player' ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(a, d); out.push({id, damage: d.damage, saved: !!save?.success});
      }
      if (out.length) { n.revision++; commit(n); } return out;
    }
    const tell = (w, rows) => { if (rows.length) notice(SPELLS[w.spell].name + ': ' + rows.map(r => 'a ' + name(r.id) + ' ' + (r.damage ? r.damage + ' PG' : 'nada') + (r.saved ? ' (salva)' : '')).join('; ') + '.', 3000); return rows; };
    /* Levanta el muro ya pagado. */
    function raise({spell, owner = 'player', level = null, dc = 13, side = 1, actionId = null, until = null, minutes = null, ...form}) {
      const s = SPELLS[spell]; if (!s) return null; if (s.zone) return lay({spell, owner, level, dc, actionId, until, minutes, ...form}); const n = copy(read()), w = {id: 'wall-' + n.revision + '-' + (n.walls?.length || 0), spell, owner, level: level || s.from, dc, side, actionId, until: until ?? now() + (minutes ?? s.min), ...form};
      n.walls = [...(n.walls || []).filter(x => !(actionId && x.actionId === actionId)), w].slice(-12); n.revision++; commit(n); const wall = read().walls.find(x => x.id === w.id);
      const under = ids().filter(id => inside(wall, at(id), .5)), rows = burn(wall, 'make', under); if (rows.length) { const m = copy(read()), k = turnKey(), mine = m.walls.find(x => x.id === w.id); mine.touched = Object.fromEntries(under.map(id => [id, k])); m.revision++; commit(m); }
      // Un muro sólido aparta a quien queda en medio.
      if (s.solid) for (const id of under) { const p = at(id); if (!p || !(get(read(), id)?.hp > 0)) continue; search: for (const d of [.7, 1.1, 1.6]) for (let k = 0; k < 12; k++) { const q = {floor: p.floor, x: p.x + Math.cos(k * Math.PI / 6) * d, z: p.z + Math.sin(k * Math.PI / 6) * d}; if (away(wall, q) >= .55 && free(id, q)) { move(id, q); break search; } } }
      if (s.prism) for (const id of ids()) if (at(id).floor === wall.floor) great.glare(read().walls.find(x => x.id === w.id), id);
      great?.placed(wall); return {wall: read().walls.find(x => x.id === w.id), rows};
    }
    /* Extiende una zona ya pagada. */
    function lay({spell, owner, level, dc, actionId, until, minutes, ...form}) {
      const s = SPELLS[spell], n = copy(read()), w = {id: 'zone-' + n.revision + '-' + (n.walls?.length || 0), spell, owner, level: level || s.from, dc, actionId, until: until ?? now() + (minutes ?? s.min), ...(s.lift && roof ? {roof: roof(form)} : {}), ...form};
      n.walls = [...(n.walls || []).filter(x => !(actionId && x.actionId === actionId) && !(s.weapon && x.spell === spell && x.owner === owner)), w].slice(-12); n.revision++; commit(n); const zone = read().walls.find(x => x.id === w.id);
      const under = s.make ? ids().filter(id => inside(zone, at(id))) : [], rows = affect(zone, 'make', under, {once: true}); great?.placed(zone); return {wall: read().walls.find(x => x.id === w.id), rows, text: report(rows)};
    }
    const shift = (w, c) => { const n = copy(read()), z = n.walls?.find(x => x.id === w.id); if (z) { z.c = {x: c.x, z: c.z}; n.revision++; commit(n); } };
    // Mueve una zona que se deja guiar; la esfera embiste a quien tenga pegado.
    function guide(id, to) {
      let w = (read().walls || []).find(x => x.id === id), m = SPELLS[w?.spell]?.move; if (!m) return null; if (m.turn) { const n = copy(read()), z = n.walls.find(x => x.id === id); sync(); z.dir = Math.atan2(to.z - w.c.z, to.x - w.c.x); n.revision++; commit(n); great.placed(read().walls.find(x => x.id === id)); return {rows: [], text: ''}; } const d = Math.hypot(to.x - w.c.x, to.z - w.c.z) / FT, k = d > m.feet ? m.feet / d : 1; shift(w, {x: w.c.x + (to.x - w.c.x) * k, z: w.c.z + (to.z - w.c.z) * k}); w = read().walls.find(x => x.id === id);
      const near = m.ram ? ids().filter(x => x !== w.owner && at(x).floor === w.floor && edge(w, at(x)) <= SPELLS[w.spell].near * FT / 2 + .35).sort((a, b) => edge(w, at(a)) - edge(w, at(b))).slice(0, 1) : [], rows = affect(w, 'touch', near); great?.catches(w); return {rows, text: report(rows)};
    }
    // Un rayo de la nube sobre un punto.
    function bolt(id, to) { const w = (read().walls || []).find(x => x.id === id), b = SPELLS[w?.spell]?.bolt; if (!b) return null; const rows = affect(w, 'bolt', ids().filter(x => at(x).floor === w.floor && Math.hypot(at(x).x - to.x, at(x).z - to.z) <= b.feet * FT + .35)); if (b.dice[1] === 'fire') great?.ignite(x => x.floor === w.floor && edge(x, to) <= b.feet * FT); return {rows, text: report(rows)}; }
    // El arma espectral se acerca y golpea con el ataque de conjuro de su dueño.
    function swing(id, targetId, {bonus, modifier = 0, ac}) {
      const w = (read().walls || []).find(x => x.id === id), s = SPELLS[w?.spell], p = at(targetId); if (!s?.weapon || !p) return null; const gone = Math.hypot(p.x - w.c.x, p.z - w.c.z), step = Math.max(0, gone - 1.2), k = gone > 1e-6 ? Math.min(step, s.weapon.feet * FT) / gone : 0; if (gone / FT > s.weapon.feet + 5 + 1e-6) return null; shift(w, {x: w.c.x + (p.x - w.c.x) * k, z: w.c.z + (p.z - w.c.z) * k});
      const die = combat.rollDie(20, random), hit = die === 20 || die !== 1 && die + bonus >= ac; if (!hit) return {hit, total: die + bonus, damage: 0}; const n = copy(read()), a = get(n, targetId), d = /^(\d+)d(\d+)$/.exec(plus(s.weapon.dice[0], s.up, Math.floor((w.level - s.from) / 2))), amount = combat.rollDamage(+d[1] * (die === 20 ? 2 : 1), +d[2], 0, {random}) + modifier;
      const r = combat.resolveTurnDamage(n, targetId, [{type: 'force', amount: Math.max(1, amount)}], {magical: true, spell: true, random, chooseEndurance: choices.chooseEndurance, now: now()}); combat.copyDamageResult(a, r); n.revision++; commit(n); return {hit, critical: die === 20, total: die + bonus, damage: r.damage};
    }
    // Las que van con su dueño lo siguen sin guardar a cada paso.
    function sync() {
      let torn = null; for (const w of read().walls || []) { const s = SPELLS[w.spell]; if (!s?.aura && !s?.follow) continue; const p = at(w.owner); if (!p || p.floor === w.floor && Math.hypot(p.x - w.c.x, p.z - w.c.z) <= .02) continue; const was = {...w.c}, same = w.floor === p.floor; w.floor = p.floor; w.c = {x: p.x, z: p.z}; if (s.wards && same && great.burst(w, was)) (torn ??= []).push(w); }
      if (torn) great.shatter(torn);
    }
    const mute = p => !!p && live(read(), p.floor).some(w => SPELLS[w.spell].mute && inside(w, p, 0) || SPELLS[w.spell].null && within(w, p));
    // Contra el viento cada pie cuesta dos.
    const upwind = (w, a, b) => feetIn(w, a, b) > 0 ? Math.max(0, Math.hypot(a.x - w.c.x, a.z - w.c.z) - Math.hypot(b.x - w.c.x, b.z - w.c.z)) / FT : 0;
    // Entrar, cruzar o pisar una zona. Devuelve los pies de más.
    function tread(w, id, from, to) {
      const s = of(w), len = feetIn(w, from, to), was = inside(w, from), is = inside(w, to); if (len <= 1e-6 && !is || !minds(w, id)) return 0;
      if (s.tread && len > 0) { const n = copy(read()), z = n.walls?.find(x => x.id === w.id), sum = (z.walked?.[id] || 0) + len, times = Math.min(24, Math.floor(sum / 5 + 1e-6)); z.walked = {...z.walked, [id]: Math.max(0, sum - times * 5)}; let hurt = 0; if (times) { const d = /^(\d+)d(\d+)$/.exec(s.tread[0]), r = combat.resolveTurnDamage(n, id, [{type: s.tread[1], amount: combat.rollDamage(+d[1] * times, +d[2], 0, {random})}], {magical: true, spell: true, random, chooseEndurance: choices.chooseEndurance, ...(id === 'player' ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(get(n, id), r); hurt = r.damage; } n.revision++; commit(n); if (hurt) notice(s.name + ': ' + (id === 'player' ? 'tú' : label(id)) + ' ' + hurt + ' PG.', 2600); }
      if (s.enter && !was && (is || len > .5) && get(read(), id)?.hp > 0) announce(w, affect(w, 'touch', [id], {once: true}));
      if (s.headwind) return upwind(w, from, to); return s.rough && len > 0 && !combat.freedomOfMovement?.(get(read(), id)) ? len : 0;
    }
    // Quien se movió de `from` a `to`: ¿cruzó algo que hiere? Devuelve los pies de más que cuesta.
    function moved(id, from, to) {
      let slow = 0; if (!read().walls?.length || !from || !to || from.floor !== to.floor) return 0;
      sync(); for (const w of live(read(), to.floor)) {
        if (isZone(w)) { if (w.owner !== id || !SPELLS[w.spell].aura) slow += tread(w, id, from, to); continue; }
        const s = SPELLS[w.spell]; if (s.prism) { if (hits(w, from, to).length || inside(w, to)) great.pierce(w, id); const now2 = (read().walls || []).find(x => x.id === w.id); if (now2 && get(read(), id)?.hp > 0) great.glare(now2, id); continue; } const breach = s.breach && hits(w, from, to, gapOf(w)).length > 0; if (!breach && !(hits(w, from, to).length || inside(w, to))) continue; if (w.touched?.[id] === turnKey()) continue; if (s.slow && !combat.freedomOfMovement?.(get(read(), id))) slow += s.slow; if (breach || s.touch) tell(w, burn(w, breach ? 'breach' : 'touch', [id], {once: true}));
      }
      return slow;
    }
    // Al empezar o acabar el turno de alguien junto a un muro.
    function turn(id, phase) { if (!read().walls?.length && !great?.busy()) return; sync(); great?.turn(id, phase);
      // Las nubes que arrastra el viento se alejan de quien las lanzó al empezar su turno.
      if (phase === 'start') for (const w of read().walls || []) { const d = SPELLS[w.spell]?.drift, o = at(w.owner); if (d && w.owner === id && o) { const x = w.c.x - o.x, z = w.c.z - o.z, k = Math.hypot(x, z) || 1; shift(w, {x: w.c.x + x / k * d * FT, z: w.c.z + (Math.hypot(x, z) ? z / k : 1) * d * FT}); } }
      for (const w of [...live(read(), at(id)?.floor)]) { const s = of(w), p = at(id); if (!p) return; if (s.zone) { if (s[phase === 'end' ? 'ends' : 'starts'] && hot(w, p) && get(read(), id)?.hp > 0) announce(w, affect(w, 'touch', [id], {once: phase === 'end'})); continue; } if ((phase === 'end' ? s.ends && (s.side ? hot(w, p) : inside(w, p)) : s.starts && inside(w, p)) && get(read(), id)?.hp > 0) tell(w, burn(w, 'touch', [id], {once: phase === 'end' && !s.side})); } }
    // Se va si su lanzador deja de concentrarse o si pasa su tiempo; la piedra sostenida se queda.
    function sweep() {
      sync(); great?.sweep(); const s = read(); if (!s.walls?.length) return []; const gone = [], kept = [], t = now(); let changed = false;
      for (const w of s.walls) {
        const o = get(s, w.owner), c = o?.spellcasting?.concentration, over = Number.isFinite(w.until) && t >= w.until - 1e-9 || (w.spent || 0) >= (SPELLS[w.spell]?.budget || Infinity), held = w.tied ? o?.hp > 0 && !(o.conditions || []).some(x => ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(x)) : !w.actionId || o?.hp > 0 && c?.actionId === w.actionId;
        if (over && SPELLS[w.spell]?.lasts && w.actionId) { kept.push({...w, actionId: null, until: null}); changed = true; } else if (over || !held || !supports(w.spell) || SPELLS[w.spell].weapon && !(o?.hp > 0)) { gone.push(w); changed = true; } else kept.push(w);
      }
      if (changed) { const n = copy(s); n.walls = copy(kept); if (!kept.length) delete n.walls; n.revision++; commit(n); great?.sweep(); } return gone.filter(w => !w.lit);
    }
    // El tramo sólido y rompible que se interpone entre dos puntos, el más cercano al primero.
    function between(a, b) { let best = null; for (const w of live(read(), a.floor)) if (SPELLS[w.spell].hp) for (const h of hits(w, a, b)) if (!best || h.t < best.t) best = {wall: w, panel: h.s, t: h.t, feet: gap(a, h.s) / FT}; return best; }
    function nearest(p, feet = 5) { let best = null; for (const w of live(read(), p.floor)) if (SPELLS[w.spell].hp) for (const s of standing(w)) { const d = gap(p, s) / FT; if (d <= feet + 1 && (!best || d < best.feet)) best = {wall: w, panel: s, feet: d}; } return best; }
    function smash(target, amount, type) {
      const n = copy(read()), w = n.walls?.find(x => x.id === target.wall.id), s = SPELLS[w?.spell]; if (!w || !s.hp) return null; const real = Math.floor(amount * (type === s.weak ? 2 : 1) * (['poison', 'psychic'].includes(type) ? 0 : 1)), was = w.broken?.[target.panel.i] || 0;
      w.broken = {...w.broken, [target.panel.i]: was + real}; n.revision++; commit(n); return {damage: real, left: Math.max(0, s.hp - was - real), broke: was + real >= s.hp};
    }
    // A quién le duele quedarse donde está, y cuánto.
    const heat = (id, p, soak) => live(read(), p.floor).reduce((n, w) => { if (!minds(w, id) || !hot(w, p)) return n; return n + (isZone(w) ? of(w).starts || of(w).ends ? peril(w, soak) : 0 : (k => k ? mean(k.dice) * soak(k.type) : 0)(pack(w, 'touch'))); }, 0);
    // Pies de más que cuesta ir de a hasta b por terreno difícil.
    const drag = (id, a, b) => live(read(), a.floor).reduce((n, w) => n + (of(w).headwind ? minds(w, id) ? upwind(w, a, b) : 0 : !combat.freedomOfMovement?.(get(read(), id)) && of(w).rough && minds(w, id) ? feetIn(w, a, b) : 0), 0);
    const turnOf = turnKey, great = Great?.create({read, commit, combat, random, now, notice, label, free, move, choices, flies, fixed, exile, ids, at, get, side, minds, affect, report, announce, moved, turnKey: turnOf,
      geo: {SPELLS, inside, edge, away, chord, gap, standing, isZone, live: floor => live(read(), floor), passes: (a, b) => fraction(read(), a, b) >= 1 - 1e-6}}) || null;
    // Hay alturas que medir: algo en el mapa, o alguien alzado por la mente sin ninguna zona.
    const tall = () => { const s = read(), up = a => a?.held?.aloft > 0 || a?.held?.pit > 0; return !!s.walls?.length || up(s.player) || Object.values(s.actors).some(up); };
    return Object.freeze({tall, rise: (a, b) => great?.rise(a, b) || 0, stretch: (feet, a, b) => great ? great.stretch(feet, a, b) : feet, height: id => great?.height(id) || 0, barred: (id, a, b) => great?.barred(id, a, b) === true, busy: () => great?.busy() === true, ward, nulled, spray: opts => great?.spray(opts) || '', shove: (id, dir, feet) => great?.shove(id, dir, feet) || 0, drag, guide, bolt, swing, sync, mute, heat, minds, owned: id => (read().walls || []).filter(w => w.owner === id && isZone(w)), raise, moved, turn, sweep, between, nearest, smash, open: (a, b, kind) => open(read(), a, b, kind), deflects: (a, b) => deflects(read(), a, b), stands: (f, x, z) => stands(read(), f, x, z), near: (f, x, z, all = false, id = null) => live(read(), f).some(w => SPELLS[w.spell].prism && id && great.spared(w, id) ? false : SPELLS[w.spell].wards ? (!id || great.hedged(w, id)) && edge(w, {x, z}) < .1 : isZone(w) ? all && (!!SPELLS[w.spell].tread || !!pack(w, 'touch') && !SPELLS[w.spell].headwind && !(SPELLS[w.spell].foes && side(w.owner) === 'ally')) && edge(w, {x, z}) < .36 : (all && pack(w, 'touch') || SPELLS[w.spell].solid || SPELLS[w.spell].prism) && away(w, {x, z}) < Math.max(.56, SPELLS[w.spell].thick * FT / 2 + .36)), fraction: (a, b) => fraction(read(), a, b), risk: (a, b, soak, id = 'player') => { sync(); return risk(read(), a, b, soak, w => minds(w, id)); }, hot: p => live(read(), p.floor).filter(w => pack(w, 'touch') && (SPELLS[w.spell].side ? hot(w, p) : inside(w, p))), any: () => (read().walls?.length || 0) > 0, list: () => read().walls || []});
  }
  return Object.freeze({SPELLS, of, supports, casts, edge, feetIn, peril, panels, standing, pack, shape, sideOf, inside, hot, away, open, deflects, fraction, risk, mean, create});
});
