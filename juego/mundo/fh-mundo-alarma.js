/* Lumen · mundo sin cuadrícula — qué hace el pueblo cuando alguien ataca a alguien.
 * Quien lo ve o lo oye reacciona según su carácter: ayuda, corre a avisar, huye a su casa o se esconde. La guardia viene caminando desde donde está,
 * pide que te rindas y, si no, pelea. Nadie aparece de la nada: solo se mueve la gente que ya está en el mapa. El delito lo guarda fh-mundo-ley.
 * Fuera de poblado (map.city falso) no hay quien responda. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoAlarma = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, min, max, abs} = Math, HEAR = 11, RUN = 45, OFFER = 4, CALM = 150; // metros, metros, metros, segundos
  const dist = (a, b) => hypot(a[0] - b[0], a[2] - b[2]);
  // Lo que vale haberlo hecho, para la multa (fh-mundo-bienes la dobla).
  const WORTH = Object.freeze({agresion: 100, herido: 200, guardia: 400, muerte: 1000});
  const seedOf = p => { let h = 7; for (const c of String(p.id)) h = (h * 31 + c.codePointAt(0)) >>> 0; return h % 7 - 3; }, valor = p => p.nature?.temper?.valor ?? seedOf(p);
  /* Qué hace quien se da cuenta y no es guardia. guard: hay uno a quien ir a buscar; home: tiene casa; down: hay alguien tirado. */
  function reaction(p, {guard = false, home = false, down = false} = {}) {
    const v = valor(p); if (v >= 2 || p.brave >= .7) return down ? 'socorre' : 'ayuda';
    if (guard && v >= -1) return 'avisa'; if (home) return 'huye'; return 'esconde';
  }

  function create({people, place, map, h}) {
    let incident = null, asked = 0;
    const able = p => p.w && p.mind && !p.mind.asleep && !p.down && !p.gone && !p.target;
    const fighting = p => h.inFight(p);
    const guards = () => people.filter(p => p.watch && able(p));
    const notices = p => { const d = dist(p.w.pos, h.me().pos), level = abs(p.w.pos[1] - h.me().pos[1]) < 2.5; return level && d < HEAR || d < 30 && h.sees(p); };
    const send = (p, at, o) => p.mind.send(at, o), free = p => { p.mind.release?.(); };
    const say = (p, text, tone = 'bad') => h.voice(p, text, tone);
    // Un punto lejos del lío, con piso.
    function away(p, from, far = 12) { const q = p.w.pos, a = Math.atan2(q[0] - from[0], q[2] - from[2]); for (const t of [0, .7, -.7, 1.4, -1.4]) for (const d of [far, far * .6, 3]) { const x = q[0] + Math.sin(a + t) * d, z = q[2] + Math.cos(a + t) * d, y = place.space.floorAt(x, z, q[1] + .6).y; if (abs(y - q[1]) < .8) return [x, y, z]; } return [...q]; }

    // Quien quedó tirado y muere después también se te cuenta.
    let last = null;
    function died(p) { const r = incident?.record || last; if (r) h.law()?.worsen(r, WORTH.muerte); }
    // Empieza algo violento. victims: a quién atacaste.
    function start(victims) {
      if (!map.city) return false;
      incident ||= {at: [...h.me().pos], victims: new Set(), roles: new Map(), t: 0, quiet: 0, record: null, resisted: false, scan: 0};
      for (const v of victims) { incident.victims.add(v); incident.roles.delete(v); } incident.quiet = 0; incident.at = [...h.me().pos]; incident.scan = 0;
      record(victims[0], victims.some(v => v.watch) ? WORTH.guardia : WORTH.agresion);
      return true;
    }
    // El delito queda apuntado una vez; si empeora, sube.
    function record(witness, value) {
      if (!incident || !h.law() || !witness) return; const r = incident.record;
      if (!r) incident.record = h.law().crime(witness, value); else h.law().worsen(r, value);
    }
    const identify = g => { if (incident?.record) h.law().identify(incident.record, g); };
    // Alguien cayó, o alguien más se dio cuenta.
    function react(p) {
      const I = incident, downed = [...I.victims].find(v => v.down);
      if (p.watch) { I.roles.set(p, {role: 'acude'}); say(p, '¡Alto! ¡La guardia!'); return; }
      const g = guards().filter(g => !I.victims.has(g) && dist(g.w.pos, p.w.pos) < RUN && I.roles.get(g)?.role !== 'acude').sort((a, b) => dist(a.w.pos, p.w.pos) - dist(b.w.pos, p.w.pos))[0];
      const home = !!p.home && place.houses.some(v => v.id === p.home), role = reaction(p, {guard: !!g, home, down: !!downed});
      if (role === 'avisa') { I.roles.set(p, {role, g}); say(p, '¡Guardia! ¡Guardia!'); send(p, g.w.pos, {run: true, near: 2}); }
      else if (role === 'huye') { I.roles.set(p, {role}); say(p, '¡Aaah! ¡A casa!'); p.mind.scare(h.me().pos); }
      else if (role === 'esconde') { I.roles.set(p, {role}); say(p, '¡No me mire a mí!'); send(p, away(p, h.me().pos), {run: true, near: .8, stay: true, crouch: true}); }
      else if (role === 'socorre') { I.roles.set(p, {role, v: downed, t: 0}); say(p, '¡Aguanta, ya voy!'); send(p, downed.w.pos, {run: true, near: 1.2, stay: true}); }
      else { I.roles.set(p, {role}); say(p, '¡Déjalo en paz!'); send(p, h.me().pos, {run: true, near: 2.2, stay: true}); }
    }
    function scan() { const I = incident; for (const p of people) if (able(p) && !I.roles.has(p) && !I.victims.has(p) && !fighting(p) && notices(p)) { react(p); record(p, I.record?.value || WORTH.agresion); if (p.watch) identify(p); } }

    function act(p, r, dt) {
      const I = incident, me = h.me().pos; if (!able(p)) return;
      if (r.role === 'avisa') {
        if (!able(r.g)) { I.roles.set(p, {role: 'huye'}); free(p); p.mind.scare(me); return; }
        if (dist(p.w.pos, r.g.w.pos) < 3) { say(p, '¡Allá! ¡Están peleando!', 'voz'); if (I.roles.get(r.g)?.role !== 'acude') I.roles.set(r.g, {role: 'acude'}); identify(r.g); I.roles.set(p, {role: 'huye'}); free(p); p.mind.scare(me); } else send(p, r.g.w.pos, {run: true, near: 2});
      } else if (r.role === 'acude') {
        if (fighting(p)) return; const d = dist(p.w.pos, me); send(p, me, {run: d > 5, near: 2, stay: true});
        if (d < OFFER && abs(p.w.pos[1] - me[1]) < 1.5 && (d < 2.4 || h.sees(p))) arrive(p);
      } else if (r.role === 'ayuda') {
        if (fighting(p)) return; send(p, me, {run: true, near: 2.2, stay: true}); if (h.fighting() && dist(p.w.pos, me) < 5) { h.join(p); say(p, '¡Conmigo te metes!'); }
      } else if (r.role === 'socorre') {
        if (!r.v.down) { I.roles.set(p, {role: 'huye'}); free(p); p.mind.scare(me); return; } if (!h.fighting() && dist(p.w.pos, r.v.w.pos) < 2 && (r.t += dt) > 4) { h.revive(r.v); say(p, 'Ya está, ya está. Respira.', 'voz'); }
      }
    }
    // Un guardia llegó hasta ti.
    function arrive(g) {
      const I = incident; identify(g);
      if (h.fighting()) { if (I.resisted) { h.join(g); return; } if (h.busy() || asked > 0) return; return offer(g, true); }
      if (h.busy() || asked > 0) return; offer(g, false);
    }
    function offer(g, mid) {
      asked = 12; h.face(g);
      const words = mid ? '«¡Alto! ¡Suelta eso y ríndete!»' : '«Quieto. Quedas detenido. Ríndete y no habrá más golpes.»';
      h.ask(h.label(g), words, [
        ['Rendirte', () => { if (mid) h.surrender(); finish(); h.arrest(g); }, {main: true}],
        ['Resistir', () => { if (!incident) return; incident.resisted = true; record(g, WORTH.guardia); identify(g); if (mid) h.join(g); else h.fight(g); }],
        ...(mid ? [] : [['Echar a correr', () => { if (!incident) return; const who = [...incident.roles].filter(([p, r]) => r.role === 'acude').map(([p]) => p); finish(); for (const p of who) p.mind.scare(h.me().pos); }]])
      ]);
    }
    // Se acabó: cada quien vuelve a lo suyo.
    function finish() { if (!incident) return; for (const [p] of incident.roles) if (p.mind) free(p); incident = null; asked = 0; }
    /* La riña terminó. how: 'gana', 'pierde', 'rinde' o 'escapa'. true: ya se hizo cargo de lo que pasa si perdiste. */
    function over({how, fallen = []}) {
      if (!incident) return false; if (fallen.length) record(fallen.find(v => !v.watch) || fallen[0], fallen.some(v => v.watch) ? WORTH.guardia : WORTH.herido); const dead = fallen.find(v => v.dead); if (dead) record(dead, WORTH.muerte); last = incident.record;
      for (const [p, r] of [...incident.roles]) if (r.role === 'ayuda') { const v = fallen.find(x => x !== p); if (v) { incident.roles.set(p, {role: 'socorre', v, t: 0}); send(p, v.w.pos, {run: true, near: 1.2, stay: true}); } }
      const guard = guards().filter(g => dist(g.w.pos, h.me().pos) < 9).sort((a, b) => dist(a.w.pos, h.me().pos) - dist(b.w.pos, h.me().pos))[0];
      if (how === 'pierde') { const watched = guard || [...incident.roles].some(([, r]) => r.role === 'acude') || fallen.some(v => v.watch); finish(); if (watched && h.law()) { h.jail(); return true; } return false; }
      if (how === 'rinde' && guard) { identify(guard); finish(); h.arrest(guard); }
      return false;
    }
    function step(dt) {
      asked = max(0, asked - dt); if (!incident) return; const I = incident; I.t += dt;
      if ((I.scan -= dt) <= 0) { I.scan = .5; scan(); }
      for (const [p, r] of [...I.roles]) { if (incident !== I) return; if (!fighting(p)) act(p, r, dt); }
      // Sin nadie en camino y sin pelea, el alboroto se apaga; el delito queda.
      const coming = [...I.roles].some(([p, r]) => (r.role === 'acude' || r.role === 'avisa') && able(p));
      I.quiet = h.fighting() || coming && I.t < CALM ? 0 : I.quiet + dt; if (I.quiet > 25) finish();
    }
    // Un estruendo sin víctima (fuego al aire, un trueno): la gente se asusta y la guardia va a ver.
    function scare(at, r = 14) { if (!map.city) return; for (const p of people) if (able(p) && dist(p.w.pos, at) < r && !fighting(p)) { if (p.watch) p.mind.hear?.({at: [...at], r: 18, what: 'golpe'}); else if (valor(p) < 2) p.mind.scare(at); } }
    return {start, step, over, died, scare, stop: finish, get active() { return !!incident; }, get roles() { return incident ? [...incident.roles].map(([p, r]) => [p.id, r.role]) : []; }};
  }
  return {create, reaction, WORTH};
});
