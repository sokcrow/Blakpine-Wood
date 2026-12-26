/* Blakpine Wood — agarrar, tragar y soltar (5e 2014). Exclusivo del modo D&D.
 *
 * Lee del SRD qué ataque agarra (CD para escapar, si apresa, a cuántos y de qué tamaño) y quién traga, y guarda en la
 * presa quién la tiene: held = {by, dc, restrained, inside, conditions:[las que puso]}.
 * La presa de dentro está apresada y cegada, nadie de fuera la alcanza, sufre ácido al empezar el turno de quien la
 * tragó y sale si le hace bastante daño desde dentro o si la criatura muere. */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndGrab = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = .3048, copy = v => JSON.parse(JSON.stringify(v)), SIZES = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
  const SIZE = [[/diminut/i, 'tiny'], [/peque[ñn][oa] o m[áa]s peque/i, 'small'], [/median[oa] o m[áa]s peque/i, 'medium'], [/grandes? o m[áa]s peque/i, 'large'], [/enormes? o m[áa]s peque/i, 'huge']];
  const TYPES = {ácido: 'acid', contundente: 'bludgeoning', fuego: 'fire', perforante: 'piercing', necrótico: 'necrotic'}, sizeIn = t => SIZE.find(([re]) => re.test(t))?.[1] || null;
  const fits = (size, max) => !max || SIZES.indexOf(String(size || 'medium').toLowerCase()) <= SIZES.indexOf(max), cache = new Map();
  const COUNT = [[/diez tentáculos/i, 10], [/dos (?:pinzas|tenazas|tentáculos)|otras dos criaturas/i, 2]];
  /* rules(especie, textos) -> {grabs:{acción:{dc, restrained, max, count}}, swallow:null|{…}} */
  function rules(species, texts) {
    if (cache.has(species)) return cache.get(species); const out = {grabs: {}, swallow: null}, list = Object.entries(texts?.[species]?.actions || {});
    for (const [id, [title, body]] of list) {
      const text = String(body), hit = text.split(/Impacto:/i)[1] || '', m = /agarrad[oa] \((?:la )?CD (?:para escapar (?:es|de) )?(\d+)/i.exec(hit);
      if (m && !/salvación/i.test(hit.slice(0, m.index))) out.grabs[id] = {dc: +m[1], restrained: /apresad[oa]/i.test(hit), max: sizeIn(hit.slice(0, m.index)) || (/(?:Grande|Mediana|Mediano) o más pequeñ/.test(hit) ? sizeIn(hit) : null), count: COUNT.find(([re]) => re.test(hit))?.[1] || 1};
      if (/engullid[oa]|absorbid[oa]/i.test(text) && /al principio de cada uno de los turnos/i.test(text)) {
        const dose = /(?:recibirá|reciben|recibirán) \d+ \((\d+d\d+(?: ?\+ ?\d+)?)\) de daño (?:de )?([a-záéíóúñ]+) al principio/i.exec(text) || /al principio de cada uno de los turnos.*?recibirá \d+ \((\d+d\d+(?: ?\+ ?\d+)?)\) de daño (?:de )?([a-záéíóúñ]+)/i.exec(text), spit = /sufre (\d+) de daño o más en un solo turno.*?Constitución con CD (\d+)/i.exec(text);
        const save = /Deberá superar una tirada de salvación de Constitución con CD (\d+) al principio/i.exec(text), dodge = /salvación de Destreza con CD (\d+)/i.exec(text), first = /absorbida y sufrirá \d+ \((\d+d\d+)\)/i.exec(text);
        out.swallow = {action: id, label: String(title).replace(/\s*\([^)]*\)/g, ''), max: sizeIn(text), dice: dose?.[1].replace(/\s/g, '') || '1d6', type: TYPES[dose?.[2]?.toLowerCase()] || 'acid', ...(spit ? {spit: {damage: +spit[1], dc: +spit[2]}} : {}), ...(save ? {save: +save[1]} : {}), ...(dodge && !/Impacto:/i.test(text) ? {dodge: +dodge[1], first: first?.[1] || null} : {}), ...(dodge && /Impacto:/i.test(text) ? {rider: +dodge[1]} : {}),
          many: !/solo puede (?:engullir|tener) a un[oa]?|una criatura absorbida al mismo tiempo/i.test(text), blind: /cegad[oa]/i.test(text), pull: /realizar una prueba de Fuerza con CD (\d+)/i.test(text) ? +/realizar una prueba de Fuerza con CD (\d+)/i.exec(text)[1] : null, bite: /ataque de mordisco/i.test(text)};
      }
    }
    // La broza movediza agarra con los dos golpes de su ataque múltiple y absorbe en el acto.
    if (species === 'shambling-mound') { out.grabs['action-1'] = {dc: 14, restrained: false, max: 'medium', count: 1, both: true}; if (out.swallow) out.swallow.pull = 14; }
    // El cubo gelatinoso no aprieta: entra en tu espacio.
    Object.freeze(out); cache.set(species, out); return out;
  }
  const PUT = ['grappled', 'restrained', 'blinded'];
  function hold(target, by, {dc, restrained = false, inside = false, blind = false, gap = 0}) { // modifica target
    const old = target.held?.conditions || [], base = (target.conditions || []).filter(c => !old.includes(c)), add = PUT.filter(c => (c === 'grappled' || c === 'restrained' && (restrained || inside) || c === 'blinded' && inside && blind) && !base.includes(c) && !target.conditionImmunities?.includes(c));
    target.conditions = [...base, ...add]; target.held = {by, dc, restrained: restrained || inside, inside, gap: Math.round(gap * 100) / 100, conditions: add}; delete target.dodging; return target;
  }
  function release(target) { if (!target?.held) return target; const drop = target.held.conditions || []; target.conditions = (target.conditions || []).filter(c => !drop.includes(c)); delete target.held; return target; }
  const captives = (state, id) => [['player', state.player], ...Object.entries(state.actors)].filter(([, a]) => a?.held?.by === id).map(([k, a]) => ({id: k, inside: a.held.inside, hp: a.hp}));

  /* ---------- en la partida ---------- */
  function create({read, commit, combat, bestiary, player, who, label, sizeOf, random, now, notice, free, move, texts, choices = {}, distance, canReach}) {
    const get = (s, id) => id === 'player' ? s.player : s.actors[id], at = id => id === 'player' ? player() : who(id)?.mapParticipant?.position, me = id => id === 'player', form = () => read().player.warlockEffects?.polymorph?.beast, rule = id => rules(me(id) ? form() : who(id)?.bestiaryId, texts()), belly = new Map();
    const roll = dice => { const m = /^(\d+)d(\d+)(?:\+(\d+))?$/.exec(dice); return combat.rollDamage(+m[1], +m[2], +(m[3] || 0), {random}); }, change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; };
    const gapTo = (a, b) => { const p = at(a), q = at(b); return p && q ? Math.hypot(p.x - q.x, p.z - q.z) : 0; };
    const name = id => me(id) ? 'tú' : label(id), says = (id, you, other) => me(id) ? you : label(id) + ' ' + other;
    function hurt(n, id, dice, type) { const a = get(n, id), d = combat.resolveTurnDamage(n, id, [{type, amount: roll(dice)}], {random, chooseEndurance: choices.chooseEndurance, ...(me(id) ? {chooseLuck: choices.chooseLuck, chooseTomb: choices.chooseTomb} : {}), now: now()}); combat.copyDamageResult(a, d); return d.damage; }
    const luck = id => me(id) && choices.chooseLuck ? {chooseLuck: choices.chooseLuck} : {};
    /* Tras un golpe: agarra, o se la traga si ya la tenía. Devuelve el texto. */
    function onHit(id, targetId, act) {
      const a = me(id) ? form() : who(id), r = a ? rule(id) : null, t = get(read(), targetId); if (!r || !(t?.hp > 0) || t.held?.inside) return ''; const landed = (act?.attacks || (act?.hit ? [act] : [])).filter(x => x.hit); if (!landed.length) return ''; const size = sizeOf(targetId);
      const sw = me(id) ? null : r.swallow; // Tu forma agarra; tragar lo decide el DM.
      if (sw?.rider && landed.some(x => (x.actionId || act.actionId) === sw.action) && fits(size, sw.max) && room(id)) { let save; try { save = combat.savingThrow(t, 'dex', sw.rider, {random, ...luck(targetId)}); } catch {} if (save && !save.success) return swallow(id, targetId); }
      // El kraken se traga con el mordisco a quien ya tiene agarrado.
      if (sw && !sw.bite && !sw.rider && !sw.dodge && t.held?.by === id && landed.some(x => (x.actionId || act.actionId) === sw.action) && fits(size, sw.max) && room(id)) return swallow(id, targetId);
      for (const x of landed) {
        const g = r.grabs[x.actionId || act.actionId]; if (!g || t.held || !fits(size, g.max) || t.conditionImmunities?.includes('grappled') || captives(read(), id).filter(c => !c.inside).length >= g.count) continue; if (g.both && landed.filter(y => (y.actionId || act.actionId) === (x.actionId || act.actionId)).length < 2) continue;
        change(n => { hold(get(n, targetId), id, {...g, gap: gapTo(id, targetId)}); }); if (g.both && sw) return swallow(id, targetId); return says(targetId, 'quedas', 'queda') + (g.restrained ? ' sujeto y sin poder moverse' : ' sujeto') + ' (CD ' + g.dc + ' para soltarse)';
      }
      return '';
    }
    const room = id => { const sw = rule(id).swallow; return !!sw && (sw.many || !captives(read(), id).some(c => c.inside)); };
    function swallow(id, targetId) {
      const sw = rule(id).swallow; let hurtBy = 0; change(n => { hold(get(n, targetId), id, {dc: sw.pull || 0, inside: true, blind: sw.blind}); if (sw.first) hurtBy = hurt(n, targetId, sw.first, sw.type); }); follow(id); return (me(targetId) ? '¡te ' : /absorb/i.test(sw.label) ? '¡' : '¡se ') + (/absorb/i.test(sw.label) ? 'absorbe' : 'traga') + (me(targetId) ? '' : ' a ' + label(targetId)) + '!' + (hurtBy ? ' (' + hurtBy + ' PG)' : '');
    }
    /* ¿Qué puede tragarse ahora? {targetId, dodge} o null. */
    function prey(id, targets) {
      const sw = rule(id).swallow; if (!sw || !room(id)) return null; if (sw.dodge) { const t = targets.filter(x => x.visible !== false && x.hp > 0 && fits(sizeOf(x.id), sw.max) && !get(read(), x.id)?.held).sort((a, b) => a.distanceFt - b.distanceFt)[0]; return t ? {targetId: t.id, dodge: sw.dodge, action: sw.action, label: sw.label, reach: 5} : null; }
      const c = captives(read(), id).find(x => !x.inside && x.hp > 0 && fits(sizeOf(x.id), sw.max)); return c && !sw.rider ? {targetId: c.id, bite: sw.bite, action: sw.action, label: sw.label} : null;
    }
    // El cubo: salva Destreza o queda dentro.
    function engulf(id, targetId) { const sw = rule(id).swallow; let save = null; try { save = combat.savingThrow(get(read(), targetId), 'dex', sw.dodge, {random, ...luck(targetId)}); } catch {} return save?.success ? (me(targetId) ? 'te apartas a tiempo' : label(targetId) + ' se aparta') : swallow(id, targetId); }
    // Sale de dentro: derribado y a un paso.
    function spill(id, targetId, prone = true) { const p = at(id) || at(targetId); change(n => { const a = get(n, targetId); release(a); if (prone && a.hp > 0) a.conditions = [...new Set([...(a.conditions || []), 'prone'])]; }); for (const d of [1.6, 2.2, 3]) for (let k = 0; k < 12; k++) { const q = {floor: p.floor, x: p.x + Math.cos(k * Math.PI / 6) * d, z: p.z + Math.sin(k * Math.PI / 6) * d}; if (free(targetId, q) && (!canReach || canReach(p, q))) { move(targetId, q); return true; } } return false; }
    // Quien lleva una presa la arrastra consigo.
    function follow(id) { for (const c of captives(read(), id)) { const p = at(id), q = at(c.id); if (!p || !q) continue; if (c.inside) { if (Math.hypot(p.x - q.x, p.z - q.z) > .01) move(c.id, {floor: p.floor, x: p.x, z: p.z}); } else { const d = Math.hypot(q.x - p.x, q.z - p.z); const near = Math.max(1.35, get(read(), c.id)?.held?.gap || 0); if (d > near + .5) { const k = near / d, to = {floor: p.floor, x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k}; if (free(c.id, to)) move(c.id, to); } } } }
    /* Empieza un turno: digiere a los de dentro y apunta cuánta vida tenía para ver si le duele. */
    function start(id) {
      const s = read(), t = get(s, id); if (t?.held?.inside && who(t.held.by)) belly.set(id, who(t.held.by).hp); if (me(id) || !who(id)?.hp) return []; const sw = rule(id).swallow, lines = []; if (!sw) return lines;
      for (const c of captives(s, id).filter(c => c.inside && c.hp > 0)) { let safe = false; if (sw.save) try { safe = combat.savingThrow(get(read(), c.id), 'con', sw.save, {random, ...luck(c.id)}).success; } catch {} if (safe) continue; const d = change(n => hurt(n, c.id, sw.dice, sw.type)); lines.push((me(c.id) ? 'Dentro de ' + label(id) + ' sufres ' : label(c.id) + ' sufre dentro ') + d + ' PG'); }
      if (lines.length) notice(lines.join('. ') + '.', 3000); return lines;
    }
    // Acaba un turno: si la presa hizo bastante daño desde dentro, quizá la escupa.
    function end(id) {
      const t = get(read(), id), before = belly.get(id); belly.delete(id); if (!t?.held?.inside || !Number.isFinite(before)) return false; const by = t.held.by, a = who(by), sw = a && rule(by).swallow; if (!a?.hp || !sw?.spit || before - a.hp < sw.spit.damage) return false;
      let save = null; try { save = combat.savingThrow(a, 'con', sw.spit.dc, {random}); } catch {} if (save?.success) { notice(label(by) + ' aguanta el dolor y no lo suelta.', 2400); return false; } const list = captives(read(), by).filter(c => c.inside); for (const c of list) spill(by, c.id); notice('¡' + label(by) + ' escupe a ' + list.map(c => name(c.id)).join(' y ') + '!', 3000); return true;
    }
    // Suelta a quien ya nadie sujeta: su captor murió, no puede actuar o quedó lejos.
    function sweep() {
      const s = read(), out = []; for (const [id, a] of [['player', s.player], ...Object.entries(s.actors)]) {
        if (!a?.held || a.held.exile || a.held.orb || a.held.jar || a.held.aloft || a.held.pit) continue; // en el aire o en una grieta: lo lleva FHDndCataclysm
        // Enredado en una zona: libre si la zona ya no está o si salió de ella.
        if (a.held.zone) { const w = (s.walls || []).find(x => x.id === a.held.zone), p = at(id), W = globalThis.FHDndWalls; if (w && a.hp > 0 && p && (!W || W.inside(w, p, .35)) && a.conditions?.includes('restrained')) continue; change(n => release(get(n, id))); out.push(id); if (a.hp > 0 && s.creatureTurns) notice(says(id, 'Ya no estás enredado.', 'ya no está enredado.'), 2200); continue; }
        const by = get(s, a.held.by); if (id !== 'player' && !(a.hp > 0) || !by) { change(n => release(get(n, id))); continue; } const p = by && at(a.held.by), q = at(id), shape = !!by && rule(a.held.by), dead = !(by?.hp > 0) || !(a.held.inside ? shape.swallow : Object.keys(shape.grabs).length), limp = !dead && !a.held.inside && !bestiary.canAct(by), gone = !a.held.inside && p && q && (p.floor !== q.floor || Math.hypot(p.x - q.x, p.z - q.z) > Math.max(1.35, a.held.gap || 0) + 3), loose = a.held.conditions?.includes('grappled') && !a.conditions?.includes('grappled'); if (!dead && !limp && !gone && !loose && s.creatureTurns) continue;
        const inside = a.held.inside, holder = a.held.by; if (inside && by) spill(holder, id); else change(n => release(get(n, id))); out.push(id); if (s.creatureTurns) notice(inside ? says(id, 'Sales del cuerpo de ', 'sale del cuerpo de ') + (by ? label(holder) : 'la criatura') + '.' : says(id, 'Te sueltas.', 'queda libre.'), 2400);
      } return out;
    }
    /* Intento de soltarse gastando la acción: Atletismo o Acrobacias (o Fuerza) contra la CD. */
    function struggle(id, bonus) { const t = get(read(), id), dc = t.held.dc, die = combat.rollDie(20, random), total = die + bonus, ok = total >= dc, inside = t.held.inside, by = t.held.by; if (ok) { if (inside) spill(by, id, false); else change(n => release(get(n, id))); } return {die, total, dc, ok}; }
    const outOfReach = (a, b) => { const s = read(), x = get(s, a)?.held, y = get(s, b)?.held; const together = x?.inside && y?.inside && x.by === y.by; return !together && !!(y?.inside || x?.inside && x.by !== b); };
    return Object.freeze({onHit, prey, engulf, swallow, spill, follow, start, end, sweep, struggle, outOfReach, held: id => get(read(), id)?.held || null, captives: id => captives(read(), id), rule});
  }
  return Object.freeze({rules, fits, hold, release, captives, create});
});
