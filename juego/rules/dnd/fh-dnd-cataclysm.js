/* Blakpine Wood — conjuros que cambian el campo entero (5e 2014). Exclusivo del modo D&D.
 *
 * Amplía FHDndWalls con lo que no cabe en «dañar a quien entra»: el viento que empuja, la gravedad que se invierte, la
 * tormenta que empeora cada turno, el terremoto con sus grietas, el muro de siete colores, el caparazón que ningún ser
 * vivo cruza y la telaraña que arde. También el globo que frena conjuros, el campo antimagia y la rociada prismática.
 *   en el aire:       held = {by:'zone', zone, aloft:pies}      ·  en una grieta: held = {by:'zone', zone, pit:pies}
 *   color añil:       prism = {dc, ok, fail}  (tres salvaciones: libre o piedra)  ·  color violeta: rift = {dc} */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndCataclysm = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = .3048, SKY = 100, copy = v => JSON.parse(JSON.stringify(v));
  const SPELLS = {
    'gust-of-wind': {zone: true, name: 'Ráfaga de viento', beam: 60, wide: 10, min: 1, from: 2, follow: true, gale: true, headwind: true, push: 15, touch: [null, null, 'str', false], starts: true, move: {turn: true, cost: 'bonus'}, how: 'Sale de ti y te sigue. Empuja 15 pies a quien empieza su turno en ella, dispersa nubes y cuesta avanzar contra el viento. Gírala con tu acción adicional.'},
    'reverse-gravity': {zone: true, name: 'Invertir la gravedad', r: 50, min: 1, from: 7, ground: true, lift: true, make: [null, null, 'dex', false], touch: [null, null, 'dex', false], enter: true, starts: true, how: 'Todos los que están dentro caen hacia arriba, y tú también si estás ahí. Solo se salva quien tenga algo fijo a mano. Al acabar, caen de golpe.'},
    'storm-of-vengeance': {zone: true, name: 'Tormenta de venganza', r: 360, here: true, min: 1, from: 9, sky: true, deaf: true, make: ['2d6', 'thunder', 'con', false], acid: ['1d6', 'acid', null, false], strike: ['10d6', 'lightning', 'dex', true], hail: ['2d6', 'bludgeoning', null, false], chill: ['1d6', 'cold', null, false], late: {rough: true, opaque: true, gale: true, missiles: true}, how: 'Cubre el mapa y empeora cada turno: trueno, ácido, seis rayos contra tus enemigos, granizo y al final un viento helado que lo tapa todo. Tú quedas justo en el borde; a tus aliados sí los alcanza.'},
    'earthquake': {zone: true, name: 'Terremoto', r: 100, min: 1, from: 8, ground: true, rough: true, prone: true, blur: true, quake: true, make: [null, null, 'dex', false], how: 'Derriba al empezar y al final de cada turno tuyo, rompe la concentración y abre grietas. A ti también te sacude si estás dentro.'},
    'antilife-shell': {zone: true, name: 'Caparazón antivida', r: 10, min: 60, from: 5, aura: true, wards: true, how: 'Va contigo. Ningún ser vivo entra ni sale a 10 pies; sí pasan muertos vivientes, constructos, flechas y conjuros. Se rompe si te echas encima de alguien.'},
    'globe-of-invulnerability': {zone: true, name: 'Globo de invulnerabilidad', r: 10, here: true, min: 1, from: 6, globe: true, how: 'Se queda donde lo lanzas. Los conjuros de nivel 5 o menos que vengan de fuera no hacen nada a quien esté dentro. Con un espacio mayor frena un nivel más.'},
    'antimagic-field': {zone: true, name: 'Campo antimagia', r: 10, min: 60, from: 8, aura: true, null: true, how: 'Va contigo. Dentro no se lanzan conjuros, ni los de fuera hacen efecto; los que ya había quedan en pausa.'},
    'prismatic-wall': {name: 'Muro prismático', len: 90, ring: 15, thick: 1, min: 10, from: 9, opaque: true, shield: true, prism: true, clear: true, how: 'Tú y tus aliados lo cruzan sin daño. A los demás los ciega de cerca, y cruzarlo es pasar por siete colores, casi siempre mortal. No pide concentración.'},
    'forcecage': {name: 'Jaula de fuerza', len: 20, ring: 10, cage: true, thick: .5, min: 60, from: 7, solid: true, bars: true, how: 'Encierra a quien esté dentro. Nadie sale ni entra, pero entre los barrotes pasan flechas y conjuros. No pide concentración.'}
  };
  // La telaraña con fuego encima: arde una ronda y desaparece.
  const LIT = {touch: ['2d4', 'fire', null, false], starts: true, snare: null, ground: false};
  const COLORS = ['fire', 'acid', 'lightning', 'poison', 'cold'], GAS = ['fog-cloud', 'stinking-cloud', 'cloudkill', 'incendiary-cloud'], UNLIVING = ['undead', 'construct'];
  const STAGES = [null, 'make', 'acid', 'strike', 'hail', 'chill'], SAYS = {acid: 'llueve ácido', strike: 'caen seis rayos', hail: 'cae granizo', chill: 'ruge un viento helado que lo tapa todo'};
  const kinds = new Map();
  // Las reglas de esta zona ahora mismo: la tormenta cambia con los turnos y la telaraña puede estar ardiendo.
  function info(base, w) {
    const mark = w.lit ? 'lit' : base?.late && (w.stage || 1) >= 5 ? 'late' : ''; if (!mark) return base;
    const k = w.spell + mark; if (!kinds.has(k)) kinds.set(k, {...base, ...(mark === 'lit' ? LIT : base.late)}); return kinds.get(k);
  }

  /* ctx: lo de FHDndWalls más su geometría (geo) y `affect`, `announce`, `moved`, `ids`, `at`, `get`. */
  function create(ctx) {
    const {read, commit, combat, random, now, notice, label, free, move, choices, geo, ids, at, get, side} = ctx, me = id => id === 'player', foesOf = w => ids().filter(id => { const a = side(w.owner), b = side(id); return id !== w.owner && (a === 'hostile' ? b === 'ally' : b === 'hostile'); });
    const change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; }, luck = id => me(id) && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {};
    const save = (a, id, ability, dc, stakes) => { try { return combat.savingThrow(a, ability, dc, {random, magical: true, stakes, ...luck(id)}); } catch { return null; } };
    function wound(n, id, dice, type, half = false) { const a = get(n, id), m = /^(\d+)d(\d+)$/.exec(dice), raw = combat.rollDamage(+m[1], +m[2], 0, {random}), amount = half ? Math.floor(raw / 2) : raw; if (!(a?.hp > 0) || amount <= 0) return 0; const d = combat.resolveTurnDamage(n, id, [{type, amount}], {magical: type !== 'bludgeoning', random, chooseEndurance: choices.chooseEndurance, ...(me(id) ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(a, d); return d.damage; }
    const kindOf = id => me(id) ? 'humanoid' : read().actors[id]?.creatureType || 'humanoid', living = id => !UNLIVING.includes(kindOf(id)), height = id => { const h = get(read(), id)?.held; return h?.aloft || -(h?.pit || 0) || 0; };
    // Cuántos pies hay entre dos criaturas cuando una flota o está en una grieta.
    const rise = (a, b) => Math.abs(height(a) - height(b)), stretch = (feet, a, b) => { const h = rise(a, b); return h ? Math.hypot(feet, h) : feet; };
    // Un impacto contra el suelo o el techo: 1d6 por cada 10 pies.
    function crash(n, id, feet) { const a = get(n, id), hurt = wound(n, id, Math.min(20, Math.max(1, Math.floor(feet / 10))) + 'd6', 'bludgeoning'); if (hurt && a.hp > 0 && !a.conditionImmunities?.includes('prone')) a.conditions = [...new Set([...(a.conditions || []), 'prone'])]; return hurt; }

    /* ---------- gravedad ---------- */
    const grips = id => { try { return ctx.fixed?.(at(id)) === true; } catch { return false; } }, skip = a => !!a.held; // sujeto por otro o ya en el aire
    function raiseUp(n, w, id) { const a = get(n, id), feet = w.roof || SKY; a.held = {by: 'zone', zone: w.id, label: 'la gravedad invertida', aloft: feet, conditions: [], inside: false, gap: 0}; delete a.dodging; return feet <= 30 ? wound(n, id, Math.floor(feet / 10) + 'd6', 'bludgeoning') : 0; }
    function land() {
      const s = read(); for (const [id, a] of [['player', s.player], ...Object.entries(s.actors)]) {
        const h = a?.held; if (!h?.aloft || h.by === 'mind' && a.warlockEffects?.telekinesis) continue; const w = (s.walls || []).find(x => x.id === h.zone), p = at(id); if (w && p && geo.inside(w, p)) continue;
        const hurt = change(n => { const b = get(n, id); delete b.held; return b.hp > 0 ? crash(n, id, h.aloft) : 0; }); if (a.hp > 0) notice((me(id) ? 'Caes' : label(id) + ' cae') + ' desde ' + h.aloft + ' pies' + (hurt ? ': ' + hurt + ' PG' : '') + '.', 3000);
      }
    }

    /* ---------- viento ---------- */
    // Empuja paso a paso hasta que algo le cierre el camino; entrar en otra zona o muro duele como siempre.
    function shove(id, dir, feet) {
      const from = at(id); let p = {floor: from.floor, x: from.x, z: from.z}, gone = 0; if (get(read(), id)?.held) return 0;
      for (let k = 0; k < feet / 2.5; k++) { const q = {floor: p.floor, x: p.x + Math.cos(dir) * 2.5 * FT, z: p.z + Math.sin(dir) * 2.5 * FT}; if (!free(id, q) || !geo.passes(p, q)) break; p = q; gone += 2.5; }
      if (gone) { move(id, p); ctx.moved(id, from, p); } return gone;
    }
    // Un viento fuerte se lleva las nubes que toca, y con ellas la concentración de quien las sostenía.
    function disperse(w) {
      const clouds = (read().walls || []).filter(x => GAS.includes(x.spell) && x.floor === w.floor && geo.edge(w, x.c) < x.r); if (!clouds.length) return;
      change(n => { for (const c of clouds) { const o = get(n, c.owner); if (c.actionId && o?.spellcasting?.concentration?.actionId === c.actionId) o.spellcasting.concentration = null; } n.walls = n.walls.filter(x => !clouds.some(c => c.id === x.id)); if (!n.walls.length) delete n.walls; }); notice('El viento se lleva ' + clouds.map(c => geo.SPELLS[c.spell].name.toLowerCase()).join(' y ') + '.', 2600);
    }

    /* ---------- tormenta y terremoto ---------- */
    const patch = (w, set) => { change(n => { const z = n.walls?.find(x => x.id === w.id); if (z) Object.assign(z, set); }); return (read().walls || []).find(x => x.id === w.id); };
    function worsen(w) {
      const stage = Math.min(5, (w.stage || 1) + 1); if (stage !== w.stage) w = patch(w, {stage}); if (!w) return; const kind = STAGES[stage], under = kind === 'strike' ? foesOf(w).sort((a, b) => get(read(), b).hp - get(read(), a).hp).slice(0, 6) : ids().filter(id => at(id).floor === w.floor && geo.inside(w, at(id)));
      if (stage === 5) disperse(w); const rows = ctx.affect(w, kind, under); notice('Tormenta de venganza: ' + SAYS[kind] + '.' + (rows.length ? ' ' + ctx.report(rows) + '.' : ''), 3600);
    }
    // Grietas de borde a borde: la mitad busca a los enemigos y ninguna se abre bajo quien lanzó el conjuro.
    function crack(w) {
      const n = combat.rollDie(6, random), foes = foesOf(w).map(at).filter(p => p.floor === w.floor && geo.inside(w, p)), home = at(w.owner), cracks = [];
      for (let i = 0; i < n; i++) for (let k = 0; k < 8; k++) {
        const a = random() * Math.PI, aim = i % 2 === 0 && foes.length ? foes[Math.floor(random() * foes.length)] : {x: w.c.x + (random() - .5) * w.r * 1.4, z: w.c.z + (random() - .5) * w.r * 1.4}, far = w.r * 2.2, k2 = geo.chord(w, {x: aim.x - Math.cos(a) * far, z: aim.z - Math.sin(a) * far}, {x: aim.x + Math.cos(a) * far, z: aim.z + Math.sin(a) * far}); if (!k2) continue;
        const on = t => ({x: aim.x + Math.cos(a) * far * (2 * t - 1), z: aim.z + Math.sin(a) * far * (2 * t - 1)}), c = {a: on(k2[0]), b: on(k2[1]), deep: combat.rollDie(10, random) * 10}; if (home && home.floor === w.floor && geo.gap(home, c) < 8 * FT) continue; cracks.push(c); break;
      }
      w = patch(w, {cracks}); if (!w) return; const lines = [];
      change(m => { for (const id of ids()) { const p = at(id), a = get(m, id), c = cracks.find(x => geo.gap(p, x) < 5 * FT); if (!c || p.floor !== w.floor || skip(a) || !ctx.minds(w, id)) continue; if (save(a, id, 'dex', w.dc, {spellId: w.spell, dice: [Math.max(1, c.deep / 10) + 'd6']})?.success) { lines.push((me(id) ? 'te apartas' : label(id) + ' se aparta') + ' a tiempo'); continue; } const hurt = crash(m, id, c.deep); if (a.hp > 0) a.held = {by: 'zone', zone: w.id, label: 'la grieta', pit: c.deep, conditions: [], inside: false, gap: 0}; lines.push((me(id) ? 'caes' : label(id) + ' cae') + ' ' + c.deep + ' pies' + (hurt ? ' (' + hurt + ' PG)' : '')); } });
      notice((cracks.length > 1 ? 'Se abren ' + cracks.length + ' grietas' : 'Se abre una grieta') + (lines.length ? ': ' + lines.join('; ') : '') + '.', 3600);
    }
    // Trepar cuesta el doble: cada turno sube la mitad de su velocidad, y quien vuela sale sin más.
    function climb(id) {
      const a = get(read(), id), h = a?.held; if (!h?.pit || !(a.hp > 0) || a.conditions?.some(c => ['paralyzed', 'petrified', 'stunned', 'unconscious', 'incapacitated'].includes(c))) return; const up = ctx.flies(id) ? Infinity : Math.max(5, (a.speedFt || 30) / 2), left = h.pit - up;
      change(n => { const b = get(n, id); if (left > 0) b.held.pit = left; else delete b.held; }); notice((me(id) ? 'Trepas por la grieta' : label(id) + ' trepa por la grieta') + (left > 0 ? ': ' + (me(id) ? 'te faltan ' : 'le faltan ') + left + ' pies' : me(id) ? ' y sales' : ' y sale') + '.', 2600);
    }

    /* ---------- muro prismático ---------- */
    const spared = (w, id) => id === w.owner || (side(w.owner) === 'hostile' ? side(id) === 'hostile' : side(id) === 'ally');
    function blind(a, rounds) { if (a.conditionImmunities?.includes('blinded')) return false; a.conditions = [...new Set([...(a.conditions || []), 'blinded'])]; a.lingering = [...(a.lingering || []).filter(e => e.condition !== 'blinded'), {condition: 'blinded', ability: 'con', dc: 0, rounds, save: false}]; return true; }
    function glare(w, id) {
      const p = at(id); if (spared(w, id) || !p || geo.away(w, p) > 20 * FT || get(read(), id).conditions?.includes('blinded') || get(read(), id).conditionImmunities?.includes('blinded')) return; const key = ctx.turnKey(), mark = 'glare:' + id; if (w.touched?.[mark] === key) return;
      const ok = change(n => { const z = n.walls.find(x => x.id === w.id), a = get(n, id); z.touched = {...z.touched, [mark]: key}; return save(a, id, 'con', w.dc, {spellId: w.spell, condition: 'blinded'})?.success || !blind(a, 10); }); if (!ok) notice('El muro prismático ' + (me(id) ? 'te ciega' : 'ciega a ' + label(id)) + '.', 2600);
    }
    function pierce(w, id) {
      if (spared(w, id) || !(get(read(), id)?.hp > 0)) return; const bits = [], sum = change(n => {
        const a = get(n, id); let total = 0; for (const type of COLORS) { if (!(a.hp > 0)) break; total += wound(n, id, '10d6', type, !!save(a, id, 'dex', w.dc, {spellId: w.spell, dice: ['10d6']})?.success); } if (!(a.hp > 0)) return total;
        if (!a.conditionImmunities?.includes('restrained') && !save(a, id, 'dex', w.dc, {spellId: w.spell, condition: 'restrained'})?.success) { a.conditions = [...new Set([...(a.conditions || []), 'restrained'])]; a.prism = {dc: w.dc, ok: 0, fail: 0}; bits.push('empieza a volverse piedra'); }
        if (!save(a, id, 'dex', w.dc, {spellId: w.spell, condition: 'blinded'})?.success) { if (blind(a, 10)) bits.push('cegado'); a.rift = {dc: w.dc}; } return total;
      }); notice((me(id) ? 'Cruzas' : label(id) + ' cruza') + ' los siete colores: ' + sum + ' PG' + (bits.length ? ', ' + bits.join(' y ') : '') + '.', 3600);
    }
    /* Rociada prismática: a cada uno le toca un color al azar (un 8 son dos). Rojo a azul dañan; añil apresa; violeta ciega y puede sacar del plano. */
    const RAYS = ['rojo', 'naranja', 'amarillo', 'verde', 'azul', 'añil', 'violeta'];
    function spray({ids: list, dc}) {
      const lines = []; for (const id of list) {
        if (!(get(read(), id)?.hp > 0)) continue; const rays = []; for (let left = 1, k = 0; left > 0 && k < 12; k++) { const d = combat.rollDie(8, random); if (d === 8) { if (rays.length + left < 2) left++; continue; } rays.push(d - 1); left--; }
        const text = change(n => { const a = get(n, id), v = save(a, id, 'dex', dc, {spellId: 'prismatic-spray', dice: ['10d6']}), ok = !!v?.success, bits = []; for (const k of rays) {
          if (!(a.hp > 0)) break; if (k < 5) { bits.push(RAYS[k] + ' ' + wound(n, id, '10d6', COLORS[k], ok) + ' PG'); continue; } if (ok) { bits.push(RAYS[k] + ', lo esquiva'); continue; }
          if (k === 5) { if (a.conditionImmunities?.includes('restrained')) { bits.push('añil, sin efecto'); continue; } a.conditions = [...new Set([...(a.conditions || []), 'restrained'])]; a.prism = {dc, ok: 0, fail: 0}; bits.push('añil, empieza a volverse piedra'); } else { blind(a, 10); a.rift = {dc}; bits.push('violeta, cegado'); }
        } return bits.join(' y ') + (ok && rays.some(k => k < 5) ? ' (salva)' : ''); }); lines.push((me(id) ? 'a ti' : label(id)) + ': ' + text);
      } return lines.join('; ');
    }
    // El añil decide al acabar cada turno; el violeta, al empezar el siguiente.
    function harden(id) {
      if (!get(read(), id)?.prism) return; let text = ''; change(n => { const a = get(n, id), x = a.prism; if (!(a.hp > 0) || !a.conditions?.includes('restrained')) { delete a.prism; return; } if (save(a, id, 'con', x.dc, {condition: 'petrified'})?.success) x.ok++; else x.fail++; if (x.ok < 3 && x.fail < 3) return; a.conditions = a.conditions.filter(c => c !== 'restrained'); delete a.prism; if (x.ok >= 3) text = me(id) ? 'Tu cuerpo vuelve a ser de carne.' : label(id) + ' vuelve a moverse.'; else { a.conditions.push('petrified'); text = me(id) ? 'Te vuelves de piedra.' : label(id) + ' se vuelve de piedra.'; } }); if (text) notice(text, 3200);
    }
    function banish(id) {
      const r = get(read(), id)?.rift; if (!r) return; const ok = change(n => { const a = get(n, id); delete a.rift; if (!(a.hp > 0)) return true; const good = !!save(a, id, 'wis', r.dc, {condition: 'incapacitated'})?.success; if (good) { a.conditions = (a.conditions || []).filter(c => c !== 'blinded'); a.lingering = (a.lingering || []).filter(e => e.condition !== 'blinded'); if (!a.lingering.length) delete a.lingering; } return good; });
      if (ok) return; notice('El color violeta ' + (me(id) ? 'te arroja' : 'arroja a ' + label(id)) + ' a otro plano.', 3000); ctx.exile?.(id, r.dc);
    }

    /* ---------- caparazón antivida ---------- */
    const hedged = (w, id) => w.owner !== id && living(id), barred = (id, from, to) => geo.live(from.floor).some(w => geo.SPELLS[w.spell].wards && hedged(w, id) && (geo.edge(w, from) <= 0) !== (geo.edge(w, to) <= 0));
    // El dueño avanza de `was` a donde está ahora: si obliga a alguien vivo a cruzar, se rompe.
    function burst(w, was) { return ids().some(id => id !== w.owner && living(id) && at(id).floor === w.floor && (Math.hypot(at(id).x - was.x, at(id).z - was.z) <= w.r) !== (geo.edge(w, at(id)) <= 0)); }
    function shatter(list) { change(n => { for (const w of list) { const o = get(n, w.owner); if (w.actionId && o?.spellcasting?.concentration?.actionId === w.actionId) o.spellcasting.concentration = null; } n.walls = (n.walls || []).filter(x => !list.some(w => w.id === x.id)); if (!n.walls.length) delete n.walls; }); notice('El caparazón antivida se rompe: ' + (list.some(w => w.owner === 'player') ? 'te echaste encima de un ser vivo.' : 'su dueño lo forzó contra un ser vivo.'), 3000); }

    /* ---------- telarañas que arden ---------- */
    function ignite(test) {
      const webs = (read().walls || []).filter(w => w.spell === 'web' && !w.lit && test(w)); if (!webs.length) return; const t = read().creatureTurns, by = t ? t.order[t.at] : 'nadie';
      change(n => { for (const w of webs) { const z = n.walls.find(x => x.id === w.id), o = get(n, w.owner); if (z.actionId && o?.spellcasting?.concentration?.actionId === z.actionId) o.spellcasting.concentration = null; Object.assign(z, {lit: by, actionId: null, until: now() + (t ? .25 : .1)}); delete z.tied; } }); notice('¡La telaraña arde!', 2600);
    }
    const flares = w => { const s = geo.SPELLS[w.spell]; return [s.touch, s.make, s.bolt?.dice].some(p => p?.[1] === 'fire'); };
    const catches = w => { if (!w || w.spell === 'web' || !flares(w)) return; ignite(x => x.floor === w.floor && (geo.isZone(w) ? geo.edge(x, w.c) < (w.r || w.h) : geo.standing(w).some(p => geo.chord(x, p.a, p.b)))); };
    let heard = null; // el último conjuro o golpe de fuego ya mirado
    function listen() {
      const s = read(), fire = e => (e?.damageBreakdown || []).some(d => d.type === 'fire'), acts = [s.lastMapSpell, s.lastSpell, s.lastEncounterAction].filter(Boolean), key = acts.map(a => a.id ?? a.revision).join('|'); if (key === heard) return; const first = heard === null; heard = key; if (first || !(s.walls || []).some(w => w.spell === 'web' && !w.lit)) return;
      const points = []; for (const a of acts) { const all = fire(a), p = a.point || a.center; if (p && (all || (a.events || []).some(fire))) points.push(p); for (const e of a.events || a.scene?.events || []) if ((fire(e) || all) && at(e.targetId)) points.push(at(e.targetId)); if (a.targetId && all && at(a.targetId)) points.push(at(a.targetId)); } if (points.length) ignite(w => points.some(p => (p.floor ?? w.floor) === w.floor && geo.edge(w, p) <= .35));
    }

    /* ---------- ganchos ---------- */
    function placed(w) { const s = geo.SPELLS[w.spell]; if (s.gale) disperse(w); catches(w); }
    function turn(id, phase) {
      if (phase === 'start') {
        climb(id); banish(id); for (const w of [...(read().walls || [])]) { const s = geo.SPELLS[w.spell]; if (w.lit === id) { change(n => { n.walls = n.walls.filter(x => x.id !== w.id); if (!n.walls.length) delete n.walls; }); continue; } if (s?.prism && at(id)?.floor === w.floor) glare(w, id); if (w.owner !== id) continue; if (s?.gale) disperse(w); if (w.spell === 'storm-of-vengeance') worsen(w); if (s?.quake && !w.cracks) crack(w); }
      } else { harden(id); for (const w of [...(read().walls || [])]) if (w.owner === id && geo.SPELLS[w.spell]?.quake) ctx.announce(w, ctx.affect(w, 'make', ids().filter(k => at(k).floor === w.floor && geo.inside(w, at(k))))); }
    }
    // Fuera de combate nadie se queda en una grieta.
    function sweep() { const s = read(); land(); if (!s.creatureTurns && [s.player, ...Object.values(s.actors)].some(a => a?.held?.pit)) change(n => { for (const a of [n.player, ...Object.values(n.actors)]) if (a?.held?.pit) delete a.held; }); listen(); }
    const busy = () => { const s = read(); return [s.player, ...Object.values(s.actors)].some(a => a?.held?.aloft || a?.held?.pit || a?.prism || a?.rift); };
    return {rise, stretch, height, grips, skip, raiseUp, shove, placed, turn, sweep, busy, spray, glare, pierce, spared, hedged, barred, burst, shatter, catches, ignite};
  }
  return Object.freeze({SPELLS, info, create, SKY});
});
