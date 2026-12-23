/* Lumen · mundo sin cuadrícula — la gente habla entre sí. Usa la historia viva que ya tenía Blakpine (FHDndStory: metas, planes, rumores que se deforman)
 * y le pone cuerpo: quien quiere contar algo camina hasta el otro, se lo dice, y el otro contesta. Solo hablan los que están cerca, despiertos y para quienes es prudente.
 * Entre rumor y rumor se cuentan lo de siempre: el clima, la plaza, el hambre. Puro: el juego le dice dónde está cada quien y dibuja los globos. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../rules/dnd/fh-dnd-story.js') : root.FHDndStory, node ? require('./fh-mundo-mente.js') : root.FHMundoMente));
  if (node) module.exports = api;
  root.FHMundoRumor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Story, Mente) {
  'use strict';
  const {hypot, floor, min, abs} = Math, NEAR = 16, FACE = 4.6, d2 = (a, b) => a && b ? hypot(a.w.pos[0] - b.w.pos[0], a.w.pos[2] - b.w.pos[2]) + abs(a.w.pos[1] - b.w.pos[1]) * 3 : 1e9;
  // Lo que un oficio, el clima o el estómago hacen decir. [quien empieza, quien contesta]
  const SMALL = {
    hambre: [['Tengo un hambre…', 'Pues ve a la posada, que hoy hay guiso.'], ['No he probado bocado.', 'Con razón esa cara.']], sueno: [['Se me cierran los ojos.', 'Duerme, que el trabajo no se va.'], ['Anoche no pegué ojo.', 'Ni yo. Los perros.']], fe: [['Hace días que no paso por el templo.', 'La puerta está abierta.']], calma: [['¿Viste eso? Casi me muero del susto.', 'Ya pasó. Respira.']],
    lluvia: [['Esta agua no para.', 'Al campo le hace falta.'], ['Se me va a mojar todo.', 'Mételo, mételo.']], noche: [['Ya es tarde.', 'Una más y me voy.'], ['¿Oíste cerrar la puerta?', 'La cierran siempre a esta hora.']], frio: [['Qué frío hace.', 'Y falta lo peor.']], calor: [['Qué calor.', 'En el río se está mejor.']],
    mercado: [['¿A cómo está hoy el pan?', 'A dos cobres, como ayer.'], ['Las peras vienen buenas.', 'Y caras.'], ['Hoy vino poca gente.', 'Mañana es otro día.']], guardia: [['¿Todo tranquilo?', 'Gatos y carretas.'], ['¿Quién hace la noche?', 'A mí me toca la puerta.']], siempre: [['¿Cómo sigue tu gente?', 'Bien, gracias a la Llama.'], ['¿Y qué cuentas?', 'Lo de siempre: trabajar.'], ['Te ves mejor.', 'Dormí, por fin.'], ['Luego paso por tu casa.', 'Ahí estaré.']]
  };
  const pick = (l, r) => l[min(l.length - 1, floor(r() * l.length))];
  function smallTalk(p, q, s = {}, random = Math.random) { const [k, v] = p.mind?.day ? Mente.worst(p.mind.day.needs) : ['', 0], list = v > .6 && SMALL[k] ? SMALL[k] : s.storm ? SMALL.lluvia : p.watch && q.watch ? SMALL.guardia : random() < .3 && s.temp !== undefined && (s.temp < 4 || s.temp > 29) ? SMALL[s.temp < 4 ? 'frio' : 'calor'] : random() < .3 && s.night ? SMALL.noche : random() < .45 && !s.night ? SMALL.mercado : SMALL.siempre; return pick(list, random); }

  /* people: la gente del mapa (con .w y .mind). guiones: las historias que pueden correr aquí. news: lo que ya se oye por ahí, [{text, who:[ids]}].
   * line(id, text, toId): alguien dice algo. note(text): algo para el DM. */
  function create({people, guiones = [], news = [], saved = null, random = Math.random, line = () => {}, note = () => {}}) {
    const by = id => people.find(p => p.id === id), folk = () => people.filter(p => p.day && p.w && p.mind); let s = saved?.story || null, turn = saved?.turn || 0, rest = 4, queue = [], pair = null, minute = 0; const facts = saved?.facts || news.map(n => ({text: n.text, known: n.who.slice()}));
    function begin() { const here = id => people.some(p => p.id === id && p.day); let g = null; for (let i = 0; i < guiones.length && !g; i++, turn++) { const v = guiones[turn % guiones.length]; if ([v.witness, v.villain, v.leader].every(here)) g = v; } if (!g) return; const cast = people.filter(p => p.day).map(p => ({id: p.id, name: Mente.first(p), guard: !!p.watch, stats: {int: Mente.wits(p).int, insight: floor((Mente.wits(p).wis - 10) / 2)}})); s = Story.create(cast, {minute, random, guion: g, id: g.title}); if (s) s.facts = facts; }
    const talks = p => !p.mind.asleep && !p.target && !(p.chat > 0) && !p.mind.chasing && p.mind.want === 'rutina' && !(p.alert > 0) && p.w.mode !== 'swim' && !(p.mind.day.job?.def.name && p.mind.day.job.e.act === 'corre');
    // El grupito con más gente cerca de alguien; si el jugador anda por ahí, el suyo.
    function circle(me) { const l = folk().filter(talks); let best = [], top = -1; for (const p of l) { const g = l.filter(q => d2(p, q) < NEAR / 2), k = g.length - (me ? min(6, hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) / 12) : 0) + random() * .8; if (g.length > 1 && k > top) { top = k; best = g; } } return best; }
    const flush = () => { queue = []; if (pair) { for (const p of pair) p.mate = null; pair[0].mind.part(); } pair = null; };
    // Se dicen las líneas una por una; mientras, se miran.
    function perform(a, b, lines) { pair = b ? [a, b] : [a]; let at = 0; queue = lines.map(l => { const q = {...l, at}; at += 1.7 + l.text.length * .042; return q; }); queue.push({end: true, at: at + .3}); rest = 5 + random() * 6; }
    function beat(world) {
      const group = circle(world.me); if (group.length < 2) { rest = 3; return; } const scene = p => ({danger: world.danger, armed: world.armed && world.near(p) < 9, duty: p.mind.duty && p.watch ? p.mind.duty.act === 'guardia' ? 'puerta' : 'ronda' : null, stranger: world.near(p) < 3.2});
      const ok = group.filter(p => { const v = Mente.prudent(p, 'chisme', scene(p)); return v.ok; }); if (!ok.length) { rest = 4; return; }
      if (!s && guiones.length || s?.ending && minute - (s.endedAt ?? minute) > 900) begin();
      const inside = p => ({id: p.id, x: p.w.pos[0], z: p.w.pos[2], floor: floor((p.w.pos[1] + .4) / 2.7), asleep: false}); let plan = null;
      if (s && random() < .55) { s.plan = null; plan = Story.think(s, {minute, hero: 'forastero', npcs: group.map(inside), player: world.me ? {x: world.me.pos[0], z: world.me.pos[2], floor: floor((world.me.pos[1] + .4) / 2.7), near: true, busy: !s.known || random() < .7} : null}, {random}); }
      if (plan && ok.some(p => p.id === plan.who)) {
        const a = by(plan.who), b = plan.targetId && plan.targetId !== 'player' ? by(plan.targetId) : null, about = [s.villain].includes(plan.targetId) ? null : by(s.villain), risky = about && a.id !== s.villain && about !== a && d2(about, a) < 5 && ['tell', 'gossip', 'ask'].includes(plan.action);
        if (risky) { const v = Mente.prudent(a, 'chisme', {subject: true}); note(`${Mente.first(a)} se lo calla: ${v.why}.`); s.plan = null; rest = 3; return; }
        const run = near => { if (!near && b) { s.plan = null; return flush(); } const out = Story.act(s, {minute, hero: 'forastero', npcs: group.map(inside), player: null}, {random}); for (const h of out.notes) note(h); if (s.log[0]) note(s.log[0].text); perform(a, b, out.lines.filter(l => l.id !== 'player')); };
        rest = 8; if (!b) return run(true); pair = [a, b]; if (!a.mind.meet(b, run)) { pair = null; s.plan = null; } return;
      }
      if (s) s.plan = null; const a = pick(ok, random), b = group.filter(q => q !== a && d2(a, q) < FACE).sort((p, q) => d2(a, p) - d2(a, q))[0]; if (!b) { rest = 3; return; }
      const f = facts.find(v => v.known.includes(a.id) && !v.known.includes(b.id)); if (f && random() < .4) { f.known.push(b.id); perform(a, b, [{id: a.id, text: pick(['¿Supiste? ', 'Oye: ', 'Dicen por ahí que… '], random) + (f.text)}, {id: b.id, text: pick(['No me digas.', '¿Quién te lo contó?', 'Ay, pobre gente.', 'Mientras no llegue aquí…'], random)}]); return; }
      const [x, y] = smallTalk(a, b, world, random); perform(a, b, [{id: a.id, text: x}, {id: b.id, text: y}]);
    }
    return {
      get story() { return s; }, facts, get pair() { return pair; }, begin,
      /* dt en segundos reales; world: {minute, me, danger, armed, storm, night, temp, near(p)}. */
      step(dt, world) {
        minute = world.minute; if (pair) { for (const p of pair) if (!p.w || p.mind.asleep || p.mind.chasing || p.chat > 0) { flush(); break; } if (pair?.[1]) { pair[0].mate = pair[1]; pair[1].mate = pair[0]; if (queue.length && d2(pair[0], pair[1]) > 7) flush(); } }
        if (queue.length) { for (const q of queue) q.at -= dt; while (queue.length && queue[0].at <= 0) { const q = queue.shift(); if (q.end) { flush(); break; } line(q.id, q.text, pair?.find(p => p.id !== q.id)?.id || null); } return; }
        if ((rest -= dt) > 0) return; if (pair) { if (rest < -30) flush(); return; } beat(world);
      },
      // Lo que hizo el forastero, contado por quienes lo vieron.
      deed(kind, on, weight, witnesses) { if (!s) begin(); return s ? Story.deed(s, {kind, on, weight, witnesses}) : null; },
      tell(text, who) { if (facts.some(f => f.text === text)) return; facts.unshift({text, known: who.slice()}); facts.length = min(facts.length, 14); },
      trust: id => s?.minds[id]?.trust.player || 0,
      // Lo que el jugador puede preguntarle a alguien ahora, y qué pasa cuando lo hace.
      options: id => s && s.minds[id] ? Story.options(s, id).filter(o => !['mediate', 'accuse', 'translate', 'gesture'].includes(o.verb) || o.verb === 'mediate') : [], dc: (id, verb) => Story.difficulty(s, id, verb),
      choose(id, verb, o) { const out = Story.choose(s, id, verb, {random, ...o}); return out; },
      gossip(id) { const f = facts.find(v => v.known.includes(id) && !v.known.includes('player')); if (!f) return null; f.known.push('player'); return f.text; },
      view: () => s && Story.view(s), dmView: () => s && Story.dmView(s), save: () => { const {facts: _, plan, ...rest} = s || {}; return {story: s ? {...rest, plan: null, facts} : null, turn, facts}; }
    };
  }
  return {create, smallTalk, SMALL};
});
