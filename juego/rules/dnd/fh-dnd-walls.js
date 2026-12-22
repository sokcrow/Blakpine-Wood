/* Blakpine Wood — muros mágicos (5e 2014). Exclusivo del modo D&D.
 *
 * Un muro es una línea o un anillo sobre el suelo: tapa el paso, la vista o los disparos según su conjuro, quema o
 * corta a quien lo cruza o se queda dentro, se rompe por tramos (hielo y piedra) y se va cuando su lanzador pierde
 * la concentración. Vive en state.walls:
 *   {id, spell, owner, actionId, until, floor, level, dc, side, broken:{tramo:daño}, a, b}  o  {…, c, r}
 * La geometría y las reglas son puras; `create` las conecta con el motor. Metros en el mapa, pies en las reglas. */
(function (root, factory) { const api = factory(root); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndWalls = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const FT = .3048, copy = v => JSON.parse(JSON.stringify(v));
  // make: al aparecer · touch: al entrar por primera vez en un turno · ends/starts: también al acabar o empezar ahí
  const SPELLS = Object.freeze({
    'wall-of-fire': {name: 'Muro de fuego', len: 60, ring: 10, thick: 1, min: 1, from: 4, opaque: true, make: ['5d8', 'fire', 'dex', true], up: '1d8', touch: ['5d8', 'fire'], side: 10, ends: true, how: 'Quema al cruzarlo o al acabar el turno a 10 pies de su lado caliente.'},
    'wind-wall': {name: 'Muro de viento', len: 50, thick: 1, min: 1, from: 3, missiles: true, make: ['3d8', 'bludgeoning', 'str', true], how: 'Desvía flechas y virotes.'},
    'wall-of-stone': {name: 'Muro de piedra', len: 100, thick: 1, min: 10, from: 5, solid: true, opaque: true, ac: 15, hp: 180, lasts: true, how: 'Tapa el paso y la vista. Con 10 minutos de concentración se queda para siempre.'},
    'wall-of-force': {name: 'Muro de fuerza', len: 100, ring: 10, thick: 1, min: 10, from: 5, solid: true, how: 'Invisible e irrompible: nada lo cruza, pero se ve a través.'},
    'wall-of-ice': {name: 'Muro de hielo', len: 100, ring: 10, thick: 1, min: 10, from: 6, solid: true, ac: 12, hp: 30, weak: 'fire', make: ['10d6', 'cold', 'dex', true], up: '2d6', breach: ['5d6', 'cold', 'con', true], how: 'Tapa el paso. Cada tramo de 10 pies aguanta 30 PG y teme al fuego.'},
    'wall-of-thorns': {name: 'Muro de espinas', len: 60, ring: 10, thick: 5, min: 10, from: 6, opaque: true, make: ['7d8', 'piercing', 'dex', true], up: '1d8', touch: ['7d8', 'slashing', 'dex', true], ends: true, slow: 15, how: 'Hiere al cruzarlo y frena mucho.'},
    'blade-barrier': {name: 'Barrera de cuchillas', len: 100, ring: 30, thick: 5, min: 10, from: 6, touch: ['6d10', 'slashing', 'dex', true], starts: true, slow: 5, how: 'Corta al entrar o al empezar el turno dentro.'}
  });
  const supports = id => Object.hasOwn(SPELLS, id), PANEL = 10 * FT;
  const plus = (dice, up, n) => { const a = /^(\d+)d(\d+)$/.exec(dice), b = /^(\d+)d/.exec(up || ''); return a && b && n > 0 ? +a[1] + +b[1] * n + 'd' + a[2] : dice; };
  function pack(w, kind) { const s = SPELLS[w.spell], row = s?.[kind]; if (!row) return null; return {dice: plus(row[0], s.up, (w.level || s.from) - s.from), type: row[1], ability: row[2] || null, half: !!row[3]}; }

  /* ---------- geometría ---------- */
  const cache = new WeakMap();
  // Tramos: de 10 pies en línea recta, o 12 cuerdas en un anillo.
  function panels(w) {
    let list = cache.get(w); if (list) return list; list = [];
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
  const away = (w, p, list = standing(w)) => list.reduce((n, s) => Math.min(n, gap(p, s)), Infinity);
  const hits = (w, p, q, list = standing(w)) => list.map(s => ({s, t: cross(p, q, s)})).filter(x => x.t !== null).sort((a, b) => a.t - b.t);
  const inside = (w, p, extra = .35) => p.floor === w.floor && away(w, p) <= SPELLS[w.spell].thick * FT / 2 + extra;
  // De qué lado está: 1 a la izquierda de la línea o dentro del anillo, −1 al otro.
  const sideOf = (w, p) => w.c ? Math.hypot(p.x - w.c.x, p.z - w.c.z) < w.r ? 1 : -1 : (w.b.x - w.a.x) * (p.z - w.a.z) - (w.b.z - w.a.z) * (p.x - w.a.x) >= 0 ? 1 : -1;
  const hot = (w, p) => { const s = SPELLS[w.spell]; return p.floor === w.floor && (inside(w, p) || !!s.side && sideOf(w, p) === w.side && away(w, p) <= s.side * FT); };
  const live = (state, floor) => (state.walls || []).filter(w => w.floor === floor && supports(w.spell));
  /* ¿Deja pasar? kind: move · shot (ataque, toque o conjuro) · sight */
  function open(state, a, b, kind) {
    if (!state.walls?.length || !a || !b || a.floor !== b.floor) return true;
    return !live(state, a.floor).some(w => { const s = SPELLS[w.spell]; return (kind === 'sight' ? s.opaque : s.solid) && hits(w, a, b).length > 0; });
  }
  const deflects = (state, a, b) => !!a && !!b && live(state, a.floor).some(w => SPELLS[w.spell].missiles && hits(w, a, b).length > 0);
  const stands = (state, floor, x, z, pad = .3) => live(state, floor).some(w => SPELLS[w.spell].solid && away(w, {x, z}) < pad);
  // Hasta dónde puede avanzar quien camina de a hacia b sin meterse en un muro sólido.
  function fraction(state, a, b) {
    let k = 1; if (!state.walls?.length) return 1; const len = Math.hypot(b.x - a.x, b.z - a.z); if (len < 1e-9) return 1;
    for (const w of live(state, a.floor)) if (SPELLS[w.spell].solid) { const list = standing(w), now = away(w, a, list), then = away(w, b, list); if (hits(w, a, b, list).length || then < .3 && then < now) k = Math.min(k, now <= .3 ? 0 : Math.max(0, (now - .3) / len)); } return Math.min(1, k);
  }
  const mean = dice => { const m = /^(\d+)d(\d+)/.exec(dice || ''); return m ? +m[1] * (+m[2] + 1) / 2 : 0; };
  // Daño medio que espera quien va de a hacia b (0 si no cruza nada que hiera).
  const risk = (state, a, b, soak = () => 1) => live(state, a.floor).reduce((n, w) => { const p = pack(w, 'touch'); return p && !inside(w, a) && (hits(w, a, b).length || inside(w, b)) ? n + mean(p.dice) * soak(p.type) : n; }, 0);
  // Coloca un muro: centro, dirección (radianes) y largo en pies; o un anillo alrededor del centro.
  function shape(spell, at, {angle = 0, feet = null, ring = false} = {}) {
    const s = SPELLS[spell], floor = at.floor; if (ring && s.ring) return {floor, c: {x: at.x, z: at.z}, r: s.ring * FT};
    const half = Math.max(5, Math.min(s.len, feet || s.len)) * FT / 2, dx = Math.cos(angle) * half, dz = Math.sin(angle) * half; return {floor, a: {x: at.x - dx, z: at.z - dz}, b: {x: at.x + dx, z: at.z + dz}};
  }

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, player, who, label, random, now, notice, free, move, choices = {}, distance}) {
    const get = (s, id) => id === 'player' ? s.player : s.actors[id], at = id => id === 'player' ? player() : who(id)?.mapParticipant?.position;
    const ids = () => ['player', ...Object.keys(read().actors).filter(id => who(id)?.mapParticipant)].filter(id => get(read(), id)?.hp > 0 && at(id));
    const turnKey = () => { const t = read().creatureTurns; return t ? t.startedAtRevision + ':' + t.round + ':' + t.at : 'm' + Math.floor(now() * 10); };
    const roll = dice => { const m = /^(\d+)d(\d+)$/.exec(dice); return combat.rollDamage(+m[1], +m[2], 0, {random}); }, name = id => id === 'player' ? 'ti' : label(id);
    /* Aplica un paquete de daño a varias criaturas. Devuelve [{id, damage, saved}]. */
    function burn(w, kind, list, {once = false} = {}) {
      const p = pack(w, kind), out = []; if (!p || !list.length) return out; const n = copy(read()), wall = n.walls?.find(x => x.id === w.id), key = turnKey(), raw = roll(p.dice);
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
      const s = SPELLS[spell]; if (!s) return null; const n = copy(read()), w = {id: 'wall-' + n.revision + '-' + (n.walls?.length || 0), spell, owner, level: level || s.from, dc, side, actionId, until: until ?? now() + (minutes ?? s.min), ...form};
      n.walls = [...(n.walls || []).filter(x => !(actionId && x.actionId === actionId)), w].slice(-12); n.revision++; commit(n); const wall = read().walls.find(x => x.id === w.id);
      const under = ids().filter(id => inside(wall, at(id), .5)), rows = burn(wall, 'make', under); if (rows.length) { const m = copy(read()), k = turnKey(), mine = m.walls.find(x => x.id === w.id); mine.touched = Object.fromEntries(under.map(id => [id, k])); m.revision++; commit(m); }
      // Un muro sólido aparta a quien queda en medio.
      if (s.solid) for (const id of under) { const p = at(id); if (!p || !(get(read(), id)?.hp > 0)) continue; search: for (const d of [.7, 1.1, 1.6]) for (let k = 0; k < 12; k++) { const q = {floor: p.floor, x: p.x + Math.cos(k * Math.PI / 6) * d, z: p.z + Math.sin(k * Math.PI / 6) * d}; if (away(wall, q) >= .55 && free(id, q)) { move(id, q); break search; } } }
      return {wall: read().walls.find(x => x.id === w.id), rows};
    }
    // Quien se movió de `from` a `to`: ¿cruzó algo que hiere? Devuelve los pies de más que cuesta.
    function moved(id, from, to) {
      let slow = 0; if (!read().walls?.length || !from || !to || from.floor !== to.floor) return 0;
      for (const w of live(read(), to.floor)) {
        const s = SPELLS[w.spell], breach = s.breach && hits(w, from, to, gapOf(w)).length > 0; if (!breach && !(hits(w, from, to).length || inside(w, to))) continue; if (w.touched?.[id] === turnKey()) continue; if (s.slow && !combat.freedomOfMovement?.(get(read(), id))) slow += s.slow; if (breach || s.touch) tell(w, burn(w, breach ? 'breach' : 'touch', [id], {once: true}));
      }
      return slow;
    }
    // Al empezar o acabar el turno de alguien junto a un muro.
    function turn(id, phase) { const p = at(id); if (!p || !read().walls?.length) return; for (const w of live(read(), p.floor)) { const s = SPELLS[w.spell]; if ((phase === 'end' ? s.ends && (s.side ? hot(w, p) : inside(w, p)) : s.starts && inside(w, p)) && get(read(), id)?.hp > 0) tell(w, burn(w, 'touch', [id], {once: phase === 'end' && !s.side})); } }
    // Se va si su lanzador deja de concentrarse o si pasa su tiempo; la piedra sostenida se queda.
    function sweep() {
      const s = read(); if (!s.walls?.length) return []; const gone = [], kept = [], t = now(); let changed = false;
      for (const w of s.walls) {
        const o = get(s, w.owner), c = o?.spellcasting?.concentration, over = Number.isFinite(w.until) && t >= w.until - 1e-9, held = w.tied ? o?.hp > 0 && !(o.conditions || []).some(x => ['incapacitated', 'paralyzed', 'stunned', 'unconscious', 'petrified'].includes(x)) : !w.actionId || o?.hp > 0 && c?.actionId === w.actionId;
        if (over && SPELLS[w.spell]?.lasts && w.actionId) { kept.push({...w, actionId: null, until: null}); changed = true; } else if (over || !held || !supports(w.spell)) { gone.push(w); changed = true; } else kept.push(w);
      }
      if (changed) { const n = copy(s); n.walls = copy(kept); if (!kept.length) delete n.walls; n.revision++; commit(n); } return gone;
    }
    // El tramo sólido y rompible que se interpone entre dos puntos, el más cercano al primero.
    function between(a, b) { let best = null; for (const w of live(read(), a.floor)) if (SPELLS[w.spell].hp) for (const h of hits(w, a, b)) if (!best || h.t < best.t) best = {wall: w, panel: h.s, t: h.t, feet: gap(a, h.s) / FT}; return best; }
    function nearest(p, feet = 5) { let best = null; for (const w of live(read(), p.floor)) if (SPELLS[w.spell].hp) for (const s of standing(w)) { const d = gap(p, s) / FT; if (d <= feet + 1 && (!best || d < best.feet)) best = {wall: w, panel: s, feet: d}; } return best; }
    function smash(target, amount, type) {
      const n = copy(read()), w = n.walls?.find(x => x.id === target.wall.id), s = SPELLS[w?.spell]; if (!w || !s.hp) return null; const real = Math.floor(amount * (type === s.weak ? 2 : 1) * (['poison', 'psychic'].includes(type) ? 0 : 1)), was = w.broken?.[target.panel.i] || 0;
      w.broken = {...w.broken, [target.panel.i]: was + real}; n.revision++; commit(n); return {damage: real, left: Math.max(0, s.hp - was - real), broke: was + real >= s.hp};
    }
    return Object.freeze({raise, moved, turn, sweep, between, nearest, smash, open: (a, b, kind) => open(read(), a, b, kind), deflects: (a, b) => deflects(read(), a, b), stands: (f, x, z) => stands(read(), f, x, z), near: (f, x, z, all = false) => live(read(), f).some(w => (all && pack(w, 'touch') || SPELLS[w.spell].solid) && away(w, {x, z}) < Math.max(.56, SPELLS[w.spell].thick * FT / 2 + .36)), fraction: (a, b) => fraction(read(), a, b), risk: (a, b, soak) => risk(read(), a, b, soak), hot: p => live(read(), p.floor).filter(w => pack(w, 'touch') && (SPELLS[w.spell].side ? hot(w, p) : inside(w, p))), any: () => (read().walls?.length || 0) > 0, list: () => read().walls || []});
  }
  return Object.freeze({SPELLS, supports, panels, standing, pack, shape, sideOf, inside, hot, away, open, deflects, fraction, risk, mean, create});
});
