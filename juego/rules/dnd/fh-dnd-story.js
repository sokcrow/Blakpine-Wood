/* Blakpine Wood — historia viva: varios NPC piensan por su cuenta y el Director les sopla.
 * Exclusivo del modo D&D. Puro: recibe la escena, muta solo el objeto `story` que se guarda en
 * la partida y devuelve lo ocurrido (frases, tiradas, pistas). El motor mueve, dibuja y pelea.
 *
 * Cada NPC tiene mente propia: cuánto cree al testigo, de quién sospecha, qué quiere y qué teme.
 * Elige con el mismo planificador GOAP del combate y resuelve con sus estadísticas: Persuasión o
 * Engaño contra Perspicacia. El Director (la Vigía) da pistas a ambos lados, más a quien va
 * perdiendo y a quien tiene más INT; nunca decide por ellos.
 *
 * create(cast, {minute, place, random, truth})      nueva historia «El testigo»
 * think(story, world, {random})                      quién actúa ahora y qué quiere hacer
 * act(story, world, {random})                        lo hace (ya está junto a la otra persona)
 * options(story, id) / choose(story, id, verb, ctx)  lo que puede hacer el jugador al hablar
 * investigate(story, spotId, ctx)                    revisar una pista del mapa
 * deed(story, …)                                     algo que hizo el jugador y quién lo vio
 */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-dnd-goap.js') : root.FHDndGoap, node ? require('./fh-dnd-story-text.js') : root.FHDndStoryText);
  if (node) module.exports = api; root.FHDndStory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (goap, words) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), d20 = r => 1 + Math.min(19, Math.floor(r() * 20)), pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
  const TRUTHS = ['evil', 'grief', 'guardian'];
  // Reparto de talentos de la historia, encima de las estadísticas de su especie.
  const TALENT = {
    witness: {int: 10, persuasion: 0, deception: -1, insight: 1, intimidation: -1, perception: 3}, villain: {int: 16, persuasion: 3, deception: 5, insight: 3, intimidation: 4, perception: 2},
    leader: {int: 12, persuasion: 3, deception: 1, insight: 3, intimidation: 2, perception: 1}, gossip: {int: 9, persuasion: 2, deception: 2, insight: 0, intimidation: 0, perception: 2}, folk: {int: 10, persuasion: 0, deception: 0, insight: 0, intimidation: 0, perception: 0}
  };
  const VERSION = 1;

  /* ---------- crear ---------- */
  // cast: [{id, name, role?, guard?}] con 4 o más personas.
  function create(cast, {minute = 480, place = 'el bosque', random = Math.random, truth = null, id = 'testigo'} = {}) {
    const people = (cast || []).filter(p => p?.id && p.name).slice(0, 10); if (people.length < 4) return null;
    const left = people.slice(), take = (role, prefer = () => false) => { let i = left.findIndex(p => p.role === role); if (i < 0) { const ok = left.map((p, k) => k).filter(k => !left[k].role); const best = ok.filter(k => prefer(left[k])); i = best.length ? pick(best, random) : ok.length ? pick(ok, random) : 0; } return left.splice(i, 1)[0]; };
    const leader = take('leader', p => p.guard), villain = take('villain', p => !p.guard), witness = take('witness', p => !p.guard), gossip = take('gossip', p => !p.guard);
    const roles = {[leader.id]: 'leader', [villain.id]: 'villain', [witness.id]: 'witness', [gossip.id]: 'gossip'}, minds = {};
    for (const p of people) {
      const role = roles[p.id] || 'folk', t = TALENT[role];
      minds[p.id] = {name: p.name, role, stats: {...t, ...(p.stats || {})}, belief: role === 'witness' ? 100 : role === 'villain' ? 0 : role === 'leader' ? -25 : Math.round(random() * 40 - 25), suspect: {}, trust: {player: 0}, heard: role === 'witness', from: null, distort: 0, fear: 0, said: 0};
    }
    return {version: VERSION, id, truth: TRUTHS.includes(truth) ? truth : pick(TRUTHS, random), place, startedAt: minute, minute, beat: 0, phase: 'rumor', ending: null, witness: witness.id, villain: villain.id, leader: leader.id,
      minds, proof: 0, clues: [], spots: [], deeds: [], hints: [], journal: [], log: [], used: [], plan: null, known: false, unmasked: false, boost: {}, lastActor: null, asked: {}, support: 0, xp: []};
  }
  const mind = (s, id) => s.minds[id], name = (s, id) => id === 'player' ? s.hero || 'el forastero' : mind(s, id)?.name || 'alguien';
  const others = s => Object.keys(s.minds).filter(id => id !== s.witness && id !== s.villain && !mind(s, id).gone);
  const alive = (s, id) => !!mind(s, id) && !mind(s, id).gone;
  function tracks(s) {
    const list = others(s); if (!list.length) return {truth: 0, cover: 0, exposure: 0};
    const mean = f => Math.round(list.reduce((n, id) => n + f(mind(s, id)), 0) / list.length);
    return {truth: mean(m => Math.max(0, m.belief)), cover: mean(m => Math.max(0, -m.belief)), exposure: mean(m => m.suspect[s.villain] || 0)};
  }
  const when = s => { const h = Math.floor((s.minute % 1440) / 60), days = Math.floor((s.minute - s.startedAt) / 1440); return days >= 1 ? 'hace unas noches' : h >= 20 || h < 5 ? 'anoche mismo' : 'anoche'; };
  const context = (s, a, b, extra) => ({a: name(s, a), b: name(s, b), w: name(s, s.witness), v: name(s, s.villain), s: name(s, s.villain), p: s.place, t: when(s), h: s.hero || 'forastero', f: name(s, mind(s, a)?.from || s.witness), distort: mind(s, a)?.distort || 0, ...extra});
  function line(s, out, who, kind, random, ctx) { const text = words.say(kind, ctx, random, s.used); if (text) out.lines.push({id: who, text}); return text; }
  const start = () => ({lines: [], rolls: [], notes: [], effects: []});
  const jot = (s, text, tag = 'nota') => { if (s.journal.some(j => j.text === text)) return; s.journal.unshift({minute: s.minute, text, tag}); s.journal.length = Math.min(40, s.journal.length); };
  const log = (s, text) => { s.log.unshift({beat: s.beat, text}); s.log.length = Math.min(40, s.log.length); };

  /* ---------- tiradas ---------- */
  function contest(s, out, a, skill, b, against, random, {bonus = 0, malus = 0} = {}) {
    const x = d20(random), y = d20(random), whisper = s.boost[a]?.skill === skill || s.boost[a]?.any ? 1 + Math.min(3, Math.floor(random() * 4)) : 0;
    const A = x + (mind(s, a)?.stats[skill] || 0) + bonus + whisper, B = y + (mind(s, b)?.stats[against] || 0) + malus, margin = x === 20 ? Math.max(10, A - B) : x === 1 ? Math.min(-8, A - B) : A - B;
    const r = {actor: a, target: b, skill, against, roll: x, total: A, vs: B, success: margin >= 0, margin, whisper}; out.rolls.push(r);
    log(s, name(s, a) + ': ' + SKILL[skill] + ' ' + A + ' contra ' + SKILL[against] + ' ' + B + ' de ' + name(s, b) + (r.success ? ', funciona.' : ', no cuela.') + (whisper ? ' (pista del Director +' + whisper + ')' : '')); return r;
  }
  const SKILL = {persuasion: 'Persuasión', deception: 'Engaño', insight: 'Perspicacia', intimidation: 'Intimidación', perception: 'Percepción'};
  const chance = (s, a, skill, b, bonus = 0) => clamp((21 + (mind(s, a)?.stats[skill] || 0) + bonus - 10.5 - (mind(s, b)?.stats.insight || 0)) / 20, .08, .92);

  /* ---------- el Director sopla ---------- */
  const room = int => int <= 5 ? 0 : int <= 9 ? 1 : int <= 13 ? 1 : int <= 16 ? 2 : 3;
  function whisper(s, world, random) {
    const t = tracks(s), at = id => world.npcs?.find(n => n.id === id), losing = t.truth + t.exposure >= t.cover + 15 ? s.villain : t.cover > t.truth + 15 ? s.witness : null; s.boost = {};
    for (const id of [s.witness, s.villain]) {
      const m = mind(s, id); if (!alive(s, id) || s.ending) continue; let n = room(m.stats.int) + (losing === id ? 1 : 0) - (losing && losing !== id ? 1 : 0); if (n <= 0) continue;
      const hints = [], side = id === s.witness, crowd = others(s).filter(k => at(k));
      const soft = crowd.slice().sort((a, b) => mind(s, a).stats.insight - mind(s, b).stats.insight || mind(s, b).belief - mind(s, a).belief)[side ? 0 : 0];
      if (side) {
        const open = crowd.filter(k => mind(s, k).belief > -40 && mind(s, k).belief < 40).sort((a, b) => mind(s, b).belief - mind(s, a).belief)[0];
        if (open) hints.push({text: name(s, open) + ' duda, pero escucha. Empieza por ahí.', action: 'tell', targetId: open, skill: 'persuasion'});
        if (!s.proof) hints.push({text: 'De palabra no te creen. Busca algo que puedan tocar en ' + s.place + '.', action: 'seek'});
        if (world.player?.near) hints.push({text: 'Alguien de fuera acaba de llegar: no tiene por qué reírse de ti.', action: 'askHelp', targetId: 'player'});
        if ((m.suspect[s.villain] || 0) >= 40) hints.push({text: 'Ya sabes quién fue. Dilo delante de ' + name(s, s.leader) + '.', action: 'tell', targetId: s.leader, skill: 'persuasion'});
      } else {
        const risk = crowd.slice().sort((a, b) => mind(s, b).belief - mind(s, a).belief)[0];
        if (risk && mind(s, risk).belief > 10) hints.push({text: name(s, risk) + ' ya le cree a ' + name(s, s.witness) + '. Siembra la duda ahora.', action: 'deny', targetId: risk, skill: 'deception'});
        if (alone(s, world, s.witness)) hints.push({text: name(s, s.witness) + ' está a solas. Es el momento de hablar claro.', action: 'threaten', targetId: s.witness, skill: 'intimidation'});
        if (world.player?.near && (s.clues.length || s.known)) hints.push({text: 'El forastero hace demasiadas preguntas: gánatelo antes que ' + name(s, s.witness) + '.', action: 'court', targetId: 'player', skill: 'persuasion'});
        if (soft) hints.push({text: mind(s, soft).role === 'gossip' ? name(s, soft) + ' repite todo lo que oye. Que repita tu versión.' : name(s, soft) + ' se deja convencer fácil. Llega antes que ' + name(s, s.witness) + '.', action: 'discredit', targetId: soft, skill: 'deception'});
      }
      const chosen = hints.slice(0, n); for (const h of chosen) { s.hints.unshift({beat: s.beat, to: m.name, side: side ? 'testigo' : 'culpable', int: m.stats.int, text: h.text}); }
      s.hints.length = Math.min(24, s.hints.length); if (chosen.length) s.boost[id] = {list: chosen.map(h => h.action + ':' + (h.targetId || '')), skill: chosen[0].skill || null};
    }
  }
  const dist = (a, b) => a && b && a.floor === b.floor ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
  function alone(s, world, id) { const me = world.npcs?.find(n => n.id === id); return !!me && !world.npcs.some(n => n.id !== id && n.id !== s.villain && dist(n, me) < 7) && !(dist(world.player, me) < 9); }

  /* ---------- pensar: metas y GOAP ---------- */
  function wants(s, id, world) {
    const m = mind(s, id), at = k => k === 'player' ? world.player : world.npcs.find(n => n.id === k), me = at(id), far = k => Math.min(6, dist(me, at(k)) / 6) || 0, nudge = (a, k) => s.boost[id]?.list?.includes(a + ':' + (k || '')) ? .45 : 1;
    const list = [], add = (action, targetId, cost, pre, effects, extra) => { if (Number.isFinite(cost)) list.push({id: action + ':' + (targetId || ''), pre, effects, cost: Math.max(.2, cost) * nudge(action, targetId) * (s.lastActor?.[id] === action + ':' + (targetId || '') ? 2.2 : 1) + (m.did?.[action + ':' + (targetId || '')] || 0) * .7, step: {action, targetId, ...extra}}); };
    const crowd = others(s).filter(k => k !== id && at(k)), playerNear = world.player && dist(me, world.player) < 14 && !world.player.busy;
    if (id === s.witness) {
      for (const k of crowd) if (mind(s, k).belief < 60) { add('tell', k, 2 / chance(s, id, 'persuasion', k, -Math.min(3, Math.max(0, -mind(s, k).belief / 25))) + far(k), {calm: true, proof: false}, {heardOut: true}); add('tell', k, 1.5 / chance(s, id, 'persuasion', k, 2 * Math.max(1, s.proof)) + far(k), {calm: true, proof: true}, {heardOut: true}); }
      add('seek', null, Math.max(.6, 2.2 - (m.fails || 0) * .8) + s.proof * 2.5, {calm: true, proof: false}, {proof: true}); if (playerNear && !s.asked.player) add('askHelp', 'player', 1.1 + far('player'), {calm: true}, {heardOut: true});
      return {state: {calm: !(m.fear > 0), proof: s.proof > 0, heardOut: false}, goal: {heardOut: true}, list};
    }
    if (id === s.villain) {
      for (const k of crowd) { const b = mind(s, k).belief; if (b > -55) { add('deny', k, 2 / chance(s, id, 'deception', k) + far(k) - clamp(b, 0, 80) / 45, {}, {safe: true}); add('discredit', k, 2.6 / chance(s, id, 'deception', k, -1) + far(k) - (mind(s, k).role === 'gossip' ? .8 : 0), {}, {safe: true}); } }
      if (alive(s, s.witness) && at(s.witness) && !(mind(s, s.witness).fear > 0) && s.beat > 2) add(s.truth === 'evil' ? 'threaten' : 'warn', s.witness, (alone(s, world, s.witness) ? .8 : 2.2) + far(s.witness), {}, {safe: true});
      if (playerNear && (s.clues.length || s.known && s.beat > 5) && !s.asked.courted) add('court', 'player', 1.2 + far('player'), {}, {safe: true});
      return {state: {safe: false}, goal: {safe: true}, list};
    }
    if (playerNear && !s.asked['hi:' + id] && Object.keys(s.asked).filter(k => k.startsWith('hi:')).length < 3) add('greet', 'player', .9 + far('player') + random01(s, id), {}, {told: true});
    const know = m.heard || m.belief > 25;
    for (const k of crowd) add('gossip', k, (m.role === 'gossip' ? 1 : 2) + far(k) + (mind(s, k).said ? .5 : 0) + random01(s, id + k), {}, {told: true});
    if (!know && at(s.witness)) add('ask', s.witness, 1.8 + far(s.witness), {}, {told: true});
    return {state: {told: false}, goal: {told: true}, list};
  }
  // Pequeña preferencia estable por persona y momento, sin gastar dados.
  const random01 = (s, text) => { let h = 7 + s.beat * 31; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 1000 / 1000; };

  function think(s, world, {random = Math.random} = {}) {
    if (!s || s.plan) return s?.plan || null; if (s.showdown && !s.ending) return null; s.minute = world.minute ?? s.minute; s.hero = world.hero || s.hero;
    const here = Object.keys(s.minds).filter(id => alive(s, id) && world.npcs.some(n => n.id === id && !n.asleep)); if (here.length < 2) return null; s.beat++;
    for (const m of Object.values(s.minds)) if (m.fear > 0) m.fear--;
    if (!s.ending) whisper(s, world, random); else s.boost = {};
    const turning = !s.ending && pivot(s, world, random); if (turning) return s.plan = turning;
    // Quién toma la iniciativa: los protagonistas a menudo, y más el que va perdiendo.
    const t = tracks(s), weight = id => s.lastId === id ? .15 : s.ending ? id === s.villain && s.ending !== 'redeemed' && s.ending !== 'guardian' ? 0 : 1 : id === s.witness ? (mind(s, id).fear > 0 ? .1 : 3 + (t.cover > t.truth ? 1.2 : 0)) : id === s.villain ? (s.beat < 2 ? 0 : 2.4 + (t.truth > t.cover ? 1.6 : 0)) : mind(s, id).role === 'gossip' ? 1.8 : mind(s, id).heard ? 1.1 : .5;
    let total = here.reduce((n, id) => n + weight(id), 0), k = random() * total, who = here[0]; for (const id of here) { k -= weight(id); if (k <= 0) { who = id; break; } }
    let step = null;
    if (!s.ending) { const w = wants(s, who, world), found = goap?.plan(w.state, w.goal, w.list, 300); step = found?.steps?.[0]?.step || null; }
    if (!step) { const near = here.filter(id => id !== who).map(id => ({id, d: dist(world.npcs.find(n => n.id === id), world.npcs.find(n => n.id === who))})).sort((a, b) => a.d - b.d); step = {action: s.ending ? 'after' : 'chat', targetId: near[Math.min(near.length - 1, Math.floor(random() * 2))]?.id}; if (!step.targetId) return null; }
    mind(s, who).did = {...mind(s, who).did, [step.action + ':' + (step.targetId || '')]: (mind(s, who).did?.[step.action + ':' + (step.targetId || '')] || 0) + 1};
    s.lastId = who; s.lastActor = {...s.lastActor, [who]: step.action + ':' + (step.targetId || '')};
    if (step.action === 'seek') step.spot = s.spots.filter(p => !p.found).sort(() => random() - .5)[0]?.id || null;
    return s.plan = {who, ...step, at: s.beat};
  }

  /* ---------- giros: cuando una versión gana ---------- */
  function pivot(s, world, random) {
    // Si nadie dicta sentencia, quien manda termina por hacerlo.
    if (s.judge) { s.judgeAt ??= s.beat; return s.beat - s.judgeAt > 16 ? {who: s.leader, action: 'verdict', targetId: s.villain, at: s.beat} : null; }
    const t = tracks(s), late = s.beat >= 27, exposed = t.exposure >= 32 && t.truth >= 32 || late && t.truth + t.exposure >= t.cover && t.exposure >= 12 || s.call;
    if (exposed && alive(s, s.villain)) { s.phase = 'climax'; return {who: s.leader, action: 'assembly', targetId: s.villain, at: s.beat}; }
    if (s.phase !== 'silence' && s.phase !== 'quiet' && (t.cover >= 32 && t.truth < 20 && s.beat >= (s.known ? 20 : 14) || late && t.cover > t.truth + t.exposure || s.beat >= 36) && alive(s, s.witness)) { s.phase = 'silence'; return {who: s.villain, action: s.truth === 'evil' ? 'silence' : 'leave', targetId: s.witness, at: s.beat}; }
    if (s.phase === 'rumor' && (s.beat >= 5 || t.truth >= 25)) s.phase = 'duel';
    return null;
  }
  function finish(s, out, ending, extra = {}) {
    if (s.ending) return; s.ending = ending; s.phase = 'end'; s.endedAt = s.minute; s.unmasked = s.unmasked || ending !== 'pact' && ending !== 'silenced';
    const text = (ending === 'silenced' && s.truth !== 'evil' && !mind(s, s.witness).gone ? '{w} hizo su bolsa y se fue del pueblo sin que nadie le creyera. Lo que ocurre en {p} sigue ocurriendo.' : s.lost && ending === 'vindicated' ? '{v} cayó y todos vieron la verdad. {w} no vivió para oír las disculpas; ahora la plaza lleva su nombre.' : s.showdown && ending === 'silenced' ? 'Todos lo vieron, pero tarde. {v} se llevó a {w} y volvió a {p}. Nadie habla de otra cosa… en voz baja.' : ENDINGS[ending]).replace(/\{(\w)\}/g, (_, k) => context(s, s.witness, s.leader)[k]).replace(/\ba el\b/g, 'al').replace(/\bde el\b/g, 'del'); jot(s, text, 'final'); out.notes.push(text); out.effects.push({type: 'ending', ending, title: TITLES[ending], text, xp: ending === 'silenced' ? 40 : 150, ...extra});
  }
  const TITLES = {vindicated: 'El testigo tenía razón', redeemed: 'Los muertos trabajan para los vivos', pact: 'Un favor en la oscuridad', silenced: 'El bosque guarda silencio', guardian: 'Quien los hacía dormir', fled: 'Una casa vacía'};
  const ENDINGS = {
    vindicated: '{v} cayó y todos vieron la verdad. Nadie volverá a reírse de {w}.', redeemed: '{v} acepta otra vida: sus muertos ararán los campos y cuidarán el puente. {w} por fin duerme.', pact: 'Guardaste el secreto de {v}. {w} se marcha del pueblo sin que nadie le crea. Alguien te debe un favor.',
    silenced: 'Nadie le creyó a {w}, y ya no está para insistir. {v} sigue sonriendo en la plaza.', guardian: '{v} nunca levantó a los muertos: los hacía dormir. El pueblo ahora vela con {v}.', fled: '{v} huyó antes del amanecer. {w} no mentía.'
  };

  /* ---------- actuar ---------- */
  const stakes = s => 1.15 + Math.min(1, s.beat / 30);
  function sway(m, amount) { m.belief = Math.round(clamp(m.belief + amount, -100, 100)); m.heard = true; }
  const doubt = (m, id, amount) => { m.suspect[id] = Math.round(clamp((m.suspect[id] || 0) + amount, 0, 100)); };
  function act(s, world, {random = Math.random} = {}) {
    const p = s.plan, out = start(); if (!p) return out; s.plan = null; const {who, targetId: to, action} = p, m = mind(s, who), o = mind(s, to), C = extra => context(s, who, to, extra); if (!m || to && to !== 'player' && !o) return out;
    m.said++; out.action = action; out.who = who; out.targetId = to; const back = (kind, extra) => line(s, out, to, kind, random, {...context(s, to, who, extra)});
    if (action === 'tell') {
      const names = (m.suspect[s.villain] || 0) >= 40, bonus = Math.min(4, s.proof * 2) + (s.support > 0 ? 2 : 0); if (names || s.proof || m.said < 3) line(s, out, who, names ? 'tellName' : s.proof ? 'tellProof' : 'tell', random, C()); else line(s, out, who, random() < .25 ? 'tellShy' : 'tell', random, C());
      const r = contest(s, out, who, 'persuasion', to, 'insight', random, {bonus, malus: clamp(-o.belief / 20, 0, 4)}); if (s.support > 0) s.support--;
      if (r.success) { sway(o, (30 + r.margin * 2.5) * stakes(s)); o.from = who; m.fails = 0; if (names) doubt(o, s.villain, 25 + r.margin * 2); back(o.belief > 30 ? 'believe' : 'unsure'); } else { m.fails = (m.fails || 0) + 1; sway(o, (r.margin <= -6 ? -18 : -8) * stakes(s)); back(r.margin <= -6 ? 'laugh' : 'unsure'); }
    } else if (action === 'seek') {
      const total = d20(random) + m.stats.perception, spot = s.spots.find(x => x.id === p.spot), good = total >= 12; line(s, out, who, 'seek', random, C()); out.rolls.push({actor: who, skill: 'perception', total, vs: 12, success: good}); log(s, m.name + ' busca pruebas: ' + total + ' contra CD 12' + (good ? ', encuentra algo.' : ', nada.'));
      if (good) { s.proof = Math.min(3, s.proof + 1); line(s, out, who, 'found', random, C()); if (spot) out.effects.push({type: 'reveal', spot: spot.id}); } else line(s, out, who, 'notFound', random, C());
    } else if (action === 'askHelp') { line(s, out, who, 'askHelp', random, C()); s.asked.player = true; s.known = true; jot(s, m.name + ' dice que vio muertos en ' + s.place + ' y que nadie le cree.', 'rumor'); out.effects.push({type: 'approach', id: who}); }
    else if (action === 'greet') { line(s, out, who, 'greet', random, C()); s.asked['hi:' + who] = true; }
    else if (action === 'court') { line(s, out, who, 'court', random, C()); s.asked.courted = true; out.effects.push({type: 'approach', id: who}); }
    else if (action === 'deny' || action === 'discredit') {
      line(s, out, who, action, random, C()); const r = contest(s, out, who, 'deception', to, 'insight', random, {malus: clamp((o.suspect[who] || 0) / 15, 0, 5), bonus: action === 'discredit' ? -1 : 0});
      if (r.success) { sway(o, -(18 + r.margin * 2) * stakes(s)); doubt(o, who, -8); back('nod'); } else { if (r.margin <= -5) line(s, out, who, 'slip', random, C()); doubt(o, who, (16 - r.margin * 2.5) * stakes(s)); sway(o, 8); back('frown'); }
    } else if (action === 'threaten' || action === 'warn') {
      line(s, out, who, action, random, C()); const r = contest(s, out, who, action === 'warn' ? 'persuasion' : 'intimidation', to, 'insight', random);
      if (r.success) { o.fear = action === 'warn' ? 3 : 5; back('cower'); } else { doubt(o, who, 60); back('defy'); jot2(s, out, world, who, to); }
    } else if (action === 'gossip' || action === 'ask') {
      if (action === 'ask') { line(s, out, who, 'gossipAsk', random, C()); return merge(out, tellBack(s, to, who, random)); }
      // Lo que hizo el forastero corre igual que lo demás.
      const deed = s.deeds.find(d => d.known.includes(who) && !d.known.includes(to));
      if (deed && random() < .6) { line(s, out, who, 'deed' + deed.kind[0].toUpperCase() + deed.kind.slice(1), random, C({o: deed.on || ''})); deed.known.push(to); o.trust.player = clamp((o.trust.player || 0) + deed.weight * .7, -5, 5); back('ok'); return out; }
      // Quien ya cree empieza a fijarse en los demás; a veces acierta.
      if (m.belief >= 40 && !Object.values(m.suspect).some(v => v >= 35) && random() < .55 && d20(random) + m.stats.insight + s.proof >= 11 + mind(s, s.villain).stats.deception / 2) doubt(m, s.villain, 40);
      const top = Object.entries(m.suspect).filter(([id]) => id !== to && alive(s, id)).sort((a, b) => b[1] - a[1])[0];
      if (top && top[1] >= 35 && random() < .6) {
        // De boca en boca el nombre a veces cambia.
        const swapped = random() < .12 ? pick(others(s).filter(k => k !== to && k !== who), random) || top[0] : top[0]; line(s, out, who, 'gossipName', random, C({s: name(s, swapped)})); doubt(o, swapped, top[1] * .45); if (to === s.villain && swapped === s.villain) back('meh'); else back('ok');
      } else if (Math.abs(m.belief) >= 20) {
        line(s, out, who, m.belief > 0 ? 'gossipYes' : 'gossipNo', random, C()); const pull = (m.belief - o.belief) * (m.role === 'gossip' ? .5 : .36); if (to !== s.villain && to !== s.witness) sway(o, clamp(pull, -30, 30)); o.from = who; o.distort = Math.min(2, m.distort + (random() < .4 ? 1 : 0)); back(pull > 6 || m.belief < 0 ? 'ok' : 'meh');
      } else { line(s, out, who, 'small', random, C()); back('smallBack'); }
    } else if (action === 'assembly') return assembly(s, out, random);
    else if (action === 'verdict') { line(s, out, who, 'verdict', random, C()); s.judge = false; finish(s, out, 'fled'); }
    else if (action === 'silence') { line(s, out, to, 'scream', random, context(s, to, who)); s.unmasked = true; out.effects.push({type: 'ambush', villain: who, victim: to}); jot(s, 'Se oyen gritos: alguien fue por ' + o.name + '.', 'urgente'); out.notes.push('¡Un grito! Es ' + o.name + '.'); }
    else if (action === 'leave') { if (s.truth === 'guardian') { line(s, out, who, 'warn', random, C()); o.fear = 99; } else line(s, out, who, 'deny', random, C({b: o.name})); s.phase = 'quiet'; jot(s, 'Todos dejaron de escuchar a ' + o.name + '. Si nadie hace algo, se irá del pueblo.', 'urgente'); s.quietAt = s.beat; }
    else if (action === 'after') { line(s, out, who, 'after:' + s.ending, random, C()); back(random() < .5 ? 'ok' : 'smallBack'); }
    else { line(s, out, who, 'small', random, C()); back('smallBack'); }
    if (s.phase === 'quiet' && s.beat - (s.quietAt || 0) > 14 && !s.ending) finish(s, out, 'silenced');
    return out;
  }
  const merge = (a, b) => ({...a, lines: a.lines.concat(b.lines), rolls: a.rolls.concat(b.rolls), notes: a.notes.concat(b.notes), effects: a.effects.concat(b.effects)});
  function tellBack(s, who, to, random) { s.plan = {who, action: 'tell', targetId: to, at: s.beat}; return act(s, null, {random}); }
  function jot2(s, out, world, villain, witness) { log(s, name(s, witness) + ' ya sabe que fue ' + name(s, villain) + '.'); }

  /* La plaza decide: todos cara a cara. */
  function assembly(s, out, random) {
    s.call = false; const crowd = others(s), v = mind(s, s.villain); line(s, out, s.leader, 'assembly', random, context(s, s.leader, s.villain)); line(s, out, s.villain, 'deny', random, context(s, s.villain, s.leader, {b: name(s, s.leader)}));
    const roll = d20(random), A = roll + v.stats.deception, B = Math.round(10 + crowd.reduce((n, id) => n + mind(s, id).stats.insight, 0) / Math.max(1, crowd.length) + tracks(s).exposure / 12 + s.clues.length + s.proof), safe = roll !== 1 && (roll === 20 || A >= B);
    out.rolls.push({actor: s.villain, skill: 'deception', total: A, vs: B, success: safe}); log(s, 'En la plaza, ' + v.name + ': Engaño ' + A + ' contra ' + B + (safe ? ', se salva por ahora.' : ', se le cae la máscara.'));
    if (safe) { line(s, out, s.villain, 'assemblySafe', random, context(s, s.villain, s.leader)); for (const id of crowd) { doubt(mind(s, id), s.villain, -30); sway(mind(s, id), -15); } s.phase = 'duel'; jot(s, v.name + ' salió bien librado de la plaza. Hacen falta más pruebas.', 'nota'); return out; }
    return unmask(s, out, random);
  }
  // Se descubre la verdad: cada variante termina de otra manera.
  function unmask(s, out, random) {
    s.unmasked = true; s.phase = 'climax'; line(s, out, s.villain, {evil: 'exposedEvil', grief: 'exposedGrief', guardian: 'exposedGuardian'}[s.truth], random, context(s, s.villain, s.leader));
    if (s.truth === 'evil') { out.effects.push({type: 'attack', villain: s.villain}); jot(s, name(s, s.villain) + ' es quien levanta a los muertos, y ya no lo esconde.', 'urgente'); }
    else if (s.truth === 'guardian') finish(s, out, 'guardian'); else { jot(s, name(s, s.villain) + ' levantó a los muertos buscando a alguien que perdió. El pueblo espera a que tú digas qué hacer.', 'urgente'); s.judge = true; }
    return out;
  }

  /* ---------- el jugador ---------- */
  const KNOWS = s => s.known || s.clues.length > 0, pointing = s => s.clues.filter(c => c.points).length;
  function options(s, id) {
    const m = mind(s, id), out = []; if (!m || m.gone) return out; const add = (verb, title, help, skill = null, extra) => out.push({verb, title, help, skill, ...extra});
    if (s.ending) { add('rumors', '¿Cómo están las cosas?', 'Escuchar'); return out; }
    if (s.judge && id === s.villain) { add('redeem', 'Ofrecerle otra vida', 'Que use su poder para ayudar', 'persuasion'); add('force', 'Que se vaya hoy mismo', 'Destierro', 'intimidation'); return out; }
    add('rumors', id === s.witness ? '¿Qué viste?' : '¿Qué se cuenta?', id === s.witness ? 'Escuchar su versión' : 'Escuchar rumores');
    if (id === s.witness) { if (m.fear > 0) add('calm', 'Tranquilizar', 'Hay algo que no se atreve a decir', 'persuasion'); if (KNOWS(s)) { add('guide', '¿Dónde fue?', 'Que te marque los sitios'); add('hush', 'Convencer de que calle', 'Mejor que nadie se entere', 'deception'); } }
    else {
      if (KNOWS(s)) { add('support', 'Respaldar a ' + name(s, s.witness), '«Dice la verdad»', 'persuasion'); add('doubt', 'Decir que son cuentos', 'Restarle importancia', 'deception'); if (s.clues.length) add('accuse', 'Acusar a alguien', 'Con ' + s.clues.length + (s.clues.length === 1 ? ' pista' : ' pistas'), 'persuasion', {pick: suspects(s, id)}); }
      if (id === s.leader && s.clues.length >= 2) add('assembly', 'Pedir que reúna al pueblo', 'Que se aclare en la plaza');
      if (id === s.villain && (s.unmasked || pointing(s) >= 2 || s.asked.readVillain)) { add('redeem', 'Proponer que lo use para bien', 'Sus muertos podrían ayudar', 'persuasion'); add('pact', 'Ofrecer un trato', 'Tu silencio a cambio de algo', 'deception'); add('force', 'Obligar a confesar', 'Por las malas', 'intimidation'); }
      else if (id === s.villain && s.asked.courted) add('pact', 'Aceptar su amistad', '«Dime qué necesitas»');
    }
    add('read', 'Leer intenciones', '¿Dice la verdad?', 'insight'); return out;
  }
  const suspects = (s, id) => Object.keys(s.minds).filter(k => k !== id && k !== s.witness && alive(s, k)).map(k => ({id: k, name: name(s, k)}));
  // CD contra la que tira el jugador.
  function difficulty(s, id, verb) {
    const m = mind(s, id), st = m.stats, trust = m.trust.player || 0, proof = s.clues.length;
    return clamp(Math.round(({support: 11 + st.insight - m.belief / 25 - proof, doubt: 11 + st.insight + m.belief / 25, accuse: 14 + st.insight - proof * 2, calm: 11, hush: 13, read: 10 + st.deception, redeem: (s.truth === 'evil' ? 19 : 13) - pointing(s), pact: 12, force: 15 + (s.truth === 'evil' ? 3 : 0)}[verb] ?? 12) - trust), 5, 25);
  }
  function choose(s, id, verb, {random = Math.random, success = true, natural = null, target = null, margin = 0} = {}) {
    const out = start(), m = mind(s, id); if (!m) return out; out.who = 'player'; out.targetId = id; const C = (a, b, x) => context(s, a, b, x), reply = (kind, x) => line(s, out, id, kind, random, C(id, 'player', x)); const award = (n, why) => out.effects.push({type: 'xp', amount: n, why});
    if (verb === 'rumors') {
      if (s.ending) { reply('after:' + s.ending); return out; }
      if (id === s.witness) { if (m.fear > 0) { reply('afraid'); jot(s, m.name + ' tiene miedo de hablar.', 'nota'); return out; } const names = (m.suspect[s.villain] || 0) >= 40; reply(names ? 'tellName' : 'tell'); if (!s.known) award(20, 'Escuchaste a ' + m.name); s.known = true; jot(s, m.name + ' vio muertos en ' + s.place + ', y a alguien que los guiaba.', 'testimonio'); if (names) clue(s, out, {id: 'voice', text: m.name + ' reconoció a ' + name(s, s.villain) + '.', points: s.villain}); return out; }
      if (id === s.villain) { reply('court'); if (KNOWS(s)) reply('discredit', {b: 'forastero'}); return out; }
      const top = Object.entries(m.suspect).sort((a, b) => b[1] - a[1])[0]; if (top?.[1] >= 35) { reply('gossipName', {s: name(s, top[0])}); jot(s, m.name + ' desconfía de ' + name(s, top[0]) + '.', 'rumor'); } else if (m.heard) { reply(m.belief >= 0 ? 'gossipYes' : 'gossipNo', {b: 'forastero'}); s.known = true; jot(s, m.name + (m.belief >= 0 ? ' cree que hay muertos en ' + s.place + '.' : ' piensa que ' + name(s, s.witness) + ' inventa cosas.'), 'rumor'); } else reply('small'); return out;
    }
    if (verb === 'read') {
      s.asked['read:' + id] = s.beat; if (!success) { out.notes.push(m.name + ' te sostiene la mirada. No sacas nada en claro.'); return out; }
      if (id === s.villain) { s.asked.readVillain = true; clue(s, out, {id: 'gesture', text: m.name + ' miente cuando habla de ' + s.place + '.', points: s.villain}); if (s.truth !== 'evil') { out.notes.push('Hay miedo detrás de la mentira, no maldad.'); jot(s, 'Lo que esconde ' + m.name + ' le duele.', 'nota'); } }
      else if (id === s.witness) { out.notes.push(m.name + ' dice la verdad' + (m.fear > 0 ? ', y alguien le metió miedo.' : '.')); jot(s, m.name + ' no miente.', 'nota'); s.known = true; award(15, 'Leíste a ' + m.name); }
      else out.notes.push(m.name + (m.belief >= 30 ? ' tiene miedo de verdad: cree en los muertos.' : m.belief <= -20 ? ' piensa que todo es un cuento.' : ' no sabe a quién creer.')); return out;
    }
    if (verb === 'calm') { if (success) { m.fear = 0; reply('calm'); award(20, 'Tranquilizaste a ' + m.name); if (s.beat > 2 && !(m.suspect[s.villain] >= 40)) doubt(m, s.villain, 45); } else reply('calmNo'); return out; }
    if (verb === 'guide') { reply(m.fear > 0 ? 'afraid' : 'guide'); if (!(m.fear > 0)) out.effects.push({type: 'reveal', spot: 'all'}); return out; }
    if (verb === 'hush') { if (success) { m.fear = 6; reply('cower'); for (const k of others(s)) sway(mind(s, k), -10); } else { m.trust.player = clamp((m.trust.player || 0) - 2, -5, 5); reply('defy', {v: s.hero || 'forastero'}); } return out; }
    if (verb === 'support') { if (success) { sway(m, 35 + margin * 2); s.support = 2; reply(m.belief > 20 ? 'believe' : 'unsure'); award(15, m.name + ' ahora escucha a ' + name(s, s.witness)); } else { sway(m, -5); reply('laughAt'); } return out; }
    if (verb === 'doubt') { if (success) { sway(m, -35 - margin * 2); reply('nod'); mind(s, s.villain).trust.player = clamp((mind(s, s.villain).trust.player || 0) + 1, -5, 5); } else reply('frown', {v: s.hero || 'forastero'}); return out; }
    if (verb === 'accuse') {
      const right = target === s.villain; if (success) { doubt(m, target, 40 + s.clues.length * 6); sway(m, 15); reply('ok'); if (right && !s.asked['acc:' + id]) { s.asked['acc:' + id] = true; award(20, m.name + ' sospecha de ' + name(s, target)); } }
      else { m.trust.player = clamp((m.trust.player || 0) - 1, -5, 5); reply('meh'); if (!right) deed(s, {kind: 'wrong', on: name(s, target), witnesses: [id], weight: -1.5}); } return out;
    }
    if (verb === 'assembly') { s.call = true; reply('assembly'); s.plan = null; jot(s, name(s, s.leader) + ' va a reunir a todos en la plaza.', 'urgente'); return out; }
    if (verb === 'redeem') {
      if (success) { reply('redeemed'); award(40, 'Encontraste otra salida'); finish(s, out, s.truth === 'guardian' ? 'guardian' : 'redeemed'); }
      else if (s.truth === 'evil') { reply('refusedGood'); s.unmasked = true; if (margin <= -5) out.effects.push({type: 'attack', villain: id}); } else { reply(s.truth === 'grief' ? 'exposedGrief' : 'exposedGuardian'); jot(s, 'No lo convenciste, pero no hay maldad en ' + m.name + '.', 'nota'); if (s.judge && natural === 1) finish(s, out, 'fled'); } return out;
    }
    if (verb === 'pact') {
      if (s.truth !== 'evil' && !s.unmasked && s.asked.courted && pointing(s) < 1) { reply('court'); return out; }
      if (success) { reply('pact'); out.effects.push({type: 'gold', amount: 50}); deed(s, {kind: 'pact', on: m.name, witnesses: [s.witness], weight: -1}); finish(s, out, 'pact'); } else { reply('refusedPact'); s.unmasked = true; if (s.truth === 'evil') out.effects.push({type: 'attack', villain: id}); } return out;
    }
    if (verb === 'force') {
      if (s.judge) { finish(s, out, 'fled'); return out; }
      if (success) { reply('forced'); clue(s, out, {id: 'confession', text: m.name + ' confesó.', points: s.villain}); award(30, 'Confesión'); return unmask(s, out, random); }
      reply('standFirm'); s.unmasked = s.truth === 'evil' ? true : s.unmasked; if (s.truth === 'evil' && margin <= -5) out.effects.push({type: 'attack', villain: id}); return out;
    }
    return out;
  }

  /* ---------- pistas del mapa ---------- */
  const SPOTS = [
    {kind: 'tracks', icon: 'survival', title: 'Huellas', skill: 'survival', dc: 11, text: 'Varias personas arrastraron los pies desde aquí. Una más caminaba detrás, sin prisa.', points: false},
    {kind: 'ash', icon: 'arcana', title: 'Círculo de ceniza', skill: 'arcana', dc: 13, text: {evil: 'Un círculo para levantar muertos y mandar sobre ellos. Quien lo trazó sabe lo que hace.', grief: 'Un círculo para llamar a una sola persona. Las flores secas no son parte del ritual.', guardian: 'Un círculo al revés: no levanta a los muertos, los mantiene dormidos.'}, points: false, tells: true},
    {kind: 'cloth', icon: 'investigation', title: 'Algo enganchado en una rama', skill: 'investigation', dc: 12, text: 'Un trozo de tela con ceniza. Es del mismo color que la ropa de {v}.', points: true},
    {kind: 'shroud', icon: 'medicine', title: 'Una mortaja vacía', skill: 'medicine', dc: 12, text: 'Nadie la robó: se abrió desde dentro. En el nudo hay cera de una vela como las de {v}.', points: true}
  ];
  // points: [{x,z,floor}] en metros
  function setSpots(s, points) { s.spots = (points || []).slice(0, SPOTS.length).map((p, i) => ({id: 'pista-' + (i + 1), kind: SPOTS[i].kind, x: p.x, z: p.z, floor: p.floor ?? 0, seen: false, found: false, tries: 0})); return s.spots; }
  const spotInfo = kind => SPOTS.find(x => x.kind === kind);
  function clue(s, out, c) { if (s.clues.some(k => k.id === c.id)) return false; s.clues.push({minute: s.minute, ...c}); s.known = true; jot(s, c.text, 'pista'); out.notes.push('Pista: ' + c.text); out.effects.push({type: 'xp', amount: 25, why: 'Pista nueva'}); return true; }
  function investigate(s, spotId, {success = true} = {}) {
    const out = start(), p = s.spots.find(x => x.id === spotId); if (!p || p.found) return out; const info = spotInfo(p.kind); p.seen = true; p.tries++;
    if (!success) { out.notes.push('Algo pasó aquí, pero no sabes leerlo' + (p.tries >= 2 ? '. Quizá alguien del pueblo te ayude.' : ' todavía.')); if (p.tries >= 3) { p.found = true; } else return out; if (!success) { out.notes.push('Lo pisoteaste todo: esta pista ya no sirve.'); return out; } }
    p.found = true; clue(s, out, {id: p.kind, text: (typeof info.text === 'string' ? info.text : info.text[s.truth]).replace('{v}', name(s, s.villain)), points: info.points ? s.villain : null, tells: !!info.tells}); return out;
  }

  /* ---------- lo que hace el jugador también se cuenta ---------- */
  function deed(s, {kind, on = '', witnesses = [], weight = 0}) {
    const known = witnesses.filter(id => alive(s, id)); if (!known.length) return null; const d = {kind, on, minute: s.minute, weight, known}; s.deeds.unshift(d); s.deeds.length = Math.min(8, s.deeds.length);
    for (const id of known) mind(s, id).trust.player = clamp((mind(s, id).trust.player || 0) + weight, -5, 5); return d;
  }
  // Una muerte o una huida en el mapa mueve la historia.
  function fallen(s, id, {byPlayer = false} = {}) {
    const out = start(), m = mind(s, id); if (!m || m.gone) return out; m.gone = true; if (s.plan && (s.plan.who === id || s.plan.targetId === id)) s.plan = null; if (s.ending) return out;
    if (id === s.villain) finish(s, out, 'vindicated', {xp: s.truth === 'evil' ? 150 : 60}); else if (id === s.witness) finish(s, out, 'silenced');
    if (id === s.leader) { const next = others(s)[0]; if (next) s.leader = next; } return out;
  }
  function rescued(s) { const out = start(); s.phase = 'climax'; for (const id of others(s)) sway(mind(s, id), 60); return out; }

  /* ---------- lo que se ve ---------- */
  function greeting(s, id, random = Math.random) {
    const m = mind(s, id); if (!m) return null; const d = s.deeds.find(x => x.known.includes(id)); if (d && (m.trust.player || 0) <= -2) return words.say('deed' + d.kind[0].toUpperCase() + d.kind.slice(1), context(s, id, 'player', {o: d.on, h: 'forastero'}), random); if (m.fear > 0) return words.say('afraid', context(s, id, 'player'), random); return null;
  }
  const PHASE = {rumor: 'Corre el rumor', duel: 'Dos versiones', silence: 'Peligro', quiet: 'Nadie escucha', climax: 'La verdad', end: 'Final'};
  const view = s => ({title: 'El testigo', phase: PHASE[s.phase] || '', known: KNOWS(s), clues: s.clues.map(c => c.text), journal: s.journal.slice(0, 20), ending: s.ending && {title: TITLES[s.ending]}, spots: s.spots.filter(p => p.seen && !p.found)});
  const dmView = s => ({...view(s), truth: {evil: 'Levanta muertos para mandar sobre todos.', grief: 'Busca a alguien que perdió; los demás despertaron sin querer.', guardian: 'Los mantiene dormidos. Nunca fue malvado.'}[s.truth], tracks: tracks(s), witness: name(s, s.witness), villain: name(s, s.villain), hints: s.hints.slice(0, 12), log: s.log.slice(0, 14), minds: Object.entries(s.minds).map(([id, m]) => ({id, name: m.name, role: m.role, belief: m.belief, fear: m.fear, suspect: Object.entries(m.suspect).sort((a, b) => b[1] - a[1]).filter(e => e[1] > 0).slice(0, 2).map(([k, v]) => name(s, k) + ' ' + v), int: m.stats.int, gone: !!m.gone}))});
  return Object.freeze({create, think, act, options, choose, difficulty, investigate, setSpots, spotInfo, deed, fallen, rescued, greeting, tracks, view, dmView, finish: (s, ending) => { const o = start(); finish(s, o, ending); return o; }, TRUTHS, TITLES, SPOTS, room});
});
