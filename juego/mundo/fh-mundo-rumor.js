/* Lumen · mundo sin cuadrícula — la gente habla entre sí. Usa la historia viva que ya tenía Blakpine (FHDndStory: metas, planes, rumores que se deforman)
 * y le pone cuerpo: quien quiere contar algo camina hasta el otro, se lo dice, y el otro contesta. Solo hablan los que están cerca, despiertos y para quienes es prudente.
 * Entre rumor y rumor platican de lo suyo: el Director les sopla un tema en común y FHDndTalk arma lo que dicen, según el alma de cada quien. Puro: el juego le dice dónde está cada quien y dibuja los globos. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../rules/dnd/fh-dnd-story.js') : root.FHDndStory, node ? require('./fh-mundo-mente.js') : root.FHMundoMente, node ? require('../rules/dnd/fh-dnd-soul.js') : root.FHDndSoul, node ? require('../rules/dnd/fh-dnd-talk.js') : root.FHDndTalk));
  if (node) module.exports = api;
  root.FHMundoRumor = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Story, Mente, Soul, Talk) {
  'use strict';
  const {hypot, floor, min, abs} = Math, NEAR = 16, FACE = 4.6, d2 = (a, b) => a?.w && b?.w ? hypot(a.w.pos[0] - b.w.pos[0], a.w.pos[2] - b.w.pos[2]) + abs(a.w.pos[1] - b.w.pos[1]) * 3 : 1e9;
  const pick = (l, r) => l[min(l.length - 1, floor(r() * l.length))];

  /* people: la gente del mapa (con .w y .mind). guiones: las historias que pueden correr aquí. news: lo que ya se oye por ahí, [{text, who:[ids]}].
   * line(id, text, toId): alguien dice algo. note(text): algo para el DM. */
  function create({people, guiones = [], news = [], saved = null, random = Math.random, line = () => {}, note = () => {}, talk = null}) {
    for (const p of people) if (!p.soul && p.day) Soul.attach(p); talk ||= Talk.create({people, random, first: Mente.first, saved: saved?.talk}); const themes = [], told = t => { themes.unshift(t); themes.length = min(themes.length, 5); };
    // Lo que cada quien hace ahora y lo que le toca después, según su rutina de verdad.
    const doing = p => { const l = p.day || [], m = (minute % 1440 + 1440) % 1440; if (!l.length) return {}; let i = l.length - 1; for (let k = 0; k < l.length; k++) if (l[k].at <= m) i = k; const n = l[(i + 1) % l.length]; return {act: p.mind?.day?.own?.act || l[i].act, next: n.act, at: `${floor(n.at / 60)}:${String(n.at % 60).padStart(2, '0')}`}; };
    const by = id => people.find(p => p.id === id), folk = () => people.filter(p => p.day && p.w && p.mind); let s = saved?.story || null, turn = saved?.turn || 0, rest = 4, queue = [], pair = null, minute = 0; const facts = saved?.facts || news.map(n => ({text: n.text, known: n.who.slice()}));
    function begin() { const here = id => people.some(p => p.id === id && p.day); let g = null; for (let i = 0; i < guiones.length && !g; i++, turn++) { const v = guiones[turn % guiones.length]; if ([v.witness, v.villain, v.leader].every(here)) g = v; } if (!g) return; const cast = people.filter(p => p.day).map(p => ({id: p.id, name: Mente.first(p), guard: !!p.watch, stats: {int: Mente.wits(p).int, insight: floor((Mente.wits(p).wis - 10) / 2)}})); s = Story.create(cast, {minute, random, guion: g, id: g.title}); if (s) s.facts = facts; }
    const talks = p => !p.mind.asleep && !p.target && !(p.chat > 0) && !p.mind.chasing && p.mind.want === 'rutina' && !(p.alert > 0) && p.w.mode !== 'swim' && !(p.mind.day.job?.def.name && p.mind.day.job.e.act === 'corre');
    // El grupito con más gente cerca de alguien; si el jugador anda por ahí, el suyo.
    function circle(me) { const l = folk().filter(p => !p.mate && talks(p) && available(p)); let best = [], top = -1; for (const p of l) { const g = l.filter(q => d2(p, q) < NEAR / 2), k = g.length - (me ? min(6, hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2]) / 12) : 0) + random() * .8; if (g.length > 1 && k > top) { top = k; best = g; } } return best; }
    let ticket = null, speaking = false;
    const conversation = ['tell', 'deny', 'discredit', 'threaten', 'warn', 'gossip', 'ask'];
    const available = p => p.w && p.mind && !p.gone && !p.dead && !p.w.lying && !p.w.fight && !p.target && !p.mind.asleep && !p.mind.chasing && !(p.chat > 0) && ['rutina', 'platica'].includes(p.mind.want);
    function reserve(a, b, plan = null) {
      if (a === b || a.mate || !available(a) || b && (b.mate || !available(b))) return null;
      pair = Object.freeze(b ? [a, b] : [a]);
      if (b) { a.mate = b; b.mate = a; }
      return ticket = {plan, actors: pair.map(p => ({p, mind: p.mind, body: p.w, id: p.id})), pending: null};
    }
    function valid() {
      const [a, b] = pair;
      if (ticket.actors.some(({p, mind, body, id}) => by(id) !== p || p.mind !== mind || p.w !== body || !available(p))) return false;
      if (!b) return true;
      if (a.mate !== b || b.mate !== a) return false;
      return !(queue.length || ticket.pending) || d2(a, b) <= 7;
    }
    function flush() {
      const old = ticket;
      ticket = pair = null; queue = []; speaking = false;
      if (!old) return;
      if (old.plan && s?.plan === old.plan) s.plan = null;
      for (const {p, mind} of old.actors) {
        const other = old.actors.find(actor => actor.p !== p)?.p;
        if (!other || p.mate !== other) continue;
        p.mate = null;
        if (p.mind === mind && mind.want === 'platica') mind.part();
      }
    }
    // Se dicen las líneas una por una; mientras, se miran.
    function perform(a, b, lines) { if (!pair && !reserve(a, b)) return false; let at = 0; queue = lines.map(l => { const q = {...l, at}; at += 1.7 + l.text.length * .042; return q; }); queue.push({end: true, at: at + .3}); rest = 5 + random() * 6; return true; }
    function beat(world) {
      const group = circle(world.me); if (group.length < 2) { rest = 3; return; } const scene = p => ({danger: world.danger, armed: world.armed && world.near(p) < 9, duty: p.mind.duty && p.watch ? p.mind.duty.act === 'guardia' ? 'puerta' : 'ronda' : null, stranger: world.near(p) < 3.2});
      const ok = group.filter(p => { const v = Mente.prudent(p, 'chisme', scene(p)); return v.ok; }); if (!ok.length) { rest = 4; return; }
      if (!s && guiones.length || s?.ending && minute - (s.endedAt ?? minute) > 900) begin();
      const inside = p => ({id: p.id, x: p.w.pos[0], z: p.w.pos[2], floor: floor((p.w.pos[1] + .4) / 2.7), asleep: false}); let plan = null;
      if (s && random() < .55) { s.plan = null; plan = Story.think(s, {minute, hero: 'forastero', npcs: group.map(inside), player: world.me ? {x: world.me.pos[0], z: world.me.pos[2], floor: floor((world.me.pos[1] + .4) / 2.7), near: true, busy: !s.known || random() < .7} : null}, {random}); }
      if (plan && ok.some(p => p.id === plan.who)) {
        const a = by(plan.who), b = plan.targetId && plan.targetId !== 'player' ? by(plan.targetId) : null, about = [s.villain].includes(plan.targetId) ? null : by(s.villain), risky = about && a.id !== s.villain && about !== a && d2(about, a) < 5 && ['tell', 'gossip', 'ask'].includes(plan.action);
        const dialog = conversation.includes(plan.action) && plan.targetId !== 'player';
        if (dialog && !b) { s.plan = null; rest = 3; return; }
        if (risky) { const v = Mente.prudent(a, 'chisme', {subject: true}); note(`${Mente.first(a)} se lo calla: ${v.why}.`); s.plan = null; rest = 3; return; }
        const act = () => {
          const here = group.filter(p => p.w && p.mind);
          const out = Story.act(s, {minute, hero: 'forastero', npcs: here.map(inside), player: null}, {random});
          perform(a, b, out.lines.filter(l => l.id !== 'player'));
          return () => { for (const h of out.notes) note(h); if (s.log[0]) note(s.log[0].text); };
        };
        const own = reserve(a, b, plan), story = s, action = plan.action;
        if (!own) { s.plan = null; rest = 3; return; }
        rest = 8;
        if (!b) return act()();
        const current = () => s === story && s.plan === plan && plan.who === a.id && plan.targetId === b.id && plan.action === action;
        const run = near => {
          if (ticket !== own || own.pending || queue.length) return;
          if (!near || !current() || !valid()) return flush();
          // Llegar sólo reserva el turno. Story.act ya transmite la noticia.
          if (dialog) own.pending = {current, act};
          else act()();
        };
        if (!a.mind.meet(b, run) && ticket === own) flush();
        return;
      }
      if (s) s.plan = null; const a = pick(ok, random), b = group.filter(q => q !== a && d2(a, q) < FACE).sort((p, q) => d2(a, p) - d2(a, q))[0]; if (!b) { rest = 3; return; }
      const f = facts.find(v => v.known.includes(a.id) && !v.known.includes(b.id));
      if (f && random() < (a.soul.flaw === 'chismoso' ? .75 : .35)) {
        if (!perform(a, b, talk.news(a, b, f))) return;
        const first = queue.find(q => q.id === a.id && q.text.trim());
        if (first) first.news = {fact: f, from: a.id, to: b.id};
        return;
      }
      const third = group.find(q => q !== a && q !== b && d2(b, q) < FACE && d2(a, q) < FACE) || null, need = a.mind.day.needs, out = random() < .22 && talk.gossip(a, b, group.map(q => q.id)) || talk.chat(a, b, {minute, storm: world.storm, night: world.night, temp: world.temp, scare: need.calma > .5 || b.mind.day.needs.calma > .5, hungry: need.hambre > .6, tired: need.sueno > .7, inn: a.mind.day.job?.e?.where === 'posada', doing, third});
      if (!out || !perform(a, b, out.lines)) { rest = 3; return; }
      told({who: [a.id, b.id], name: out.name, why: out.why});
    }
    return {
      get story() { return s; }, facts, talk, themes, doing, get pair() { return pair; }, begin,
      get speakingPair() { return speaking && pair?.length === 2 && queue.length && valid() ? pair : null; },
      /* dt en segundos reales; world: {minute, me, danger, armed, storm, night, temp, near(p)}. */
      step(dt, world) {
        minute = world.minute;
        if (pair && !valid()) return flush();
        let report;
        if (ticket?.pending) {
          const {current, act} = ticket.pending;
          if (!current() || world.danger || pair.some(p => !s.minds[p.id] || s.minds[p.id].gone)) return flush();
          ticket.pending = null;
          report = act();
        }
        if (queue.length) {
          for (const q of queue) q.at -= dt;
          while (queue.length && queue[0].at <= 0) {
            const q = queue.shift();
            if (q.end) { flush(); break; }
            const listener = pair?.find(p => p.id !== q.id);
            const {fact, from, to} = q.news || {};
            if (fact && (pair?.[0]?.id !== from || q.id !== from || listener?.id !== to || !listener.w || !facts.includes(fact) || !fact.known.includes(from))) { flush(); break; }
            speaking = !!(listener && pair.some(p => p.id === q.id) && q.text.trim());
            line(q.id, q.text, listener?.id || null);
            if (report) { report(); report = null; }
            if (fact && !fact.known.includes(to)) {
              fact.known.push(to);
              (fact.from ||= {})[to] = from;
              told({who: [from, to], name: 'una noticia', why: `${Mente.first(listener)} no la sabía`});
            }
          }
          return;
        }
        if ((rest -= dt) > 0) return; if (pair) { if (rest < -30) flush(); return; } beat(world);
      },
      // Lo que hizo el forastero, contado por quienes lo vieron.
      deed(kind, on, weight, witnesses) { if (!s) begin(); return s ? Story.deed(s, {kind, on, weight, witnesses}) : null; },
      tell(text, who) {
        const fact = facts.find(f => f.text === text);
        if (fact) { for (const id of who) if (!fact.known.includes(id)) fact.known.push(id); return; }
        facts.unshift({text, known: [...new Set(who)]});
        facts.length = min(facts.length, 14);
      },
      trust: id => s?.minds[id]?.trust.player || 0,
      // Lo que el jugador puede preguntarle a alguien ahora, y qué pasa cuando lo hace.
      options: id => s && s.minds[id] ? Story.options(s, id).filter(o => !['mediate', 'accuse', 'translate', 'gesture'].includes(o.verb) || o.verb === 'mediate') : [], dc: (id, verb) => Story.difficulty(s, id, verb),
      choose(id, verb, o) { const out = Story.choose(s, id, verb, {random, ...o}); return out; },
      gossip(id) { const f = facts.find(v => v.known.includes(id) && !v.known.includes('player')); if (!f) return null; f.known.push('player'); return f.text; },
      view: () => s && Story.view(s), dmView: () => s && Story.dmView(s), save: () => { const {facts: _, plan, ...rest} = s || {}; return {story: s ? {...rest, plan: null, facts} : null, turn, facts, talk: talk.save()}; }
    };
  }
  return {create};
});
