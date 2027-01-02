/* Lumen · mundo sin cuadrícula — los ladrones. Uno de cada tantos desconocidos de la calle tiene la mano larga. Busca mochilas solas en el suelo, o a quien va distraído con la suya puesta.
 * Se lleva una cosa a la vez y se va. Lo robado queda en sus manos, guardado: si lo alcanzas, lo devuelve. Aquí se decide; quien llama mueve a la gente y los objetos. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoRatero = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {hypot, sin, cos, min, max} = Math, KEY = 'lumen.robado', EVERY = 7, HAND = 4, flat = (a, b) => hypot(a[0] - b[0], a[2] - b[2]);
  const thief = i => i % EVERY === 3;
  // Juego de manos contra la Percepción pasiva de quien la lleva. 1 natural siempre falla; 20, siempre sale.
  const pick = (d, bonus, passive) => d === 20 || d > 1 && d + bonus >= passive;
  // Lo que más vale y cabe bajo el brazo.
  const choice = (items, price, weight) => items.filter(t => t.n > 0 && weight(t.good) <= 10).sort((a, b) => price(b.good) - price(a.good) || weight(a.good) - weight(b.good))[0]?.good || null;
  function create({store, tag, roll = () => 1 + Math.floor(Math.random() * 20)}) {
    const all = () => { try { const v = JSON.parse(store.getItem(KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; } };
    const list = id => { const v = all()[tag]?.[id]; return Array.isArray(v) ? v.filter(t => t && typeof t.good === 'string' && Number.isInteger(t.n) && t.n > 0) : []; };
    const write = (id, v) => { const a = all(), here = a[tag] && typeof a[tag] === 'object' ? a[tag] : a[tag] = {}; if (v.length) here[id] = v; else delete here[id]; try { store.setItem(KEY, JSON.stringify(a)); return true; } catch { return false; } };
    let job = null, rest = 90, loot = {}; const has = id => (loot[id] ||= list(id)).length > 0;
    const me = {
      get job() { return job; }, has, loot: id => has(id) ? loot[id].map(t => ({...t})) : [],
      // Primero queda anotado en el ladrón y luego sale de la mochila: nada se pierde ni se repite.
      steal(id, good, take) { const v = [...me.loot(id), {good, n: 1}]; if (!write(id, v)) return false; loot[id] = v; take(); return true; },
      recover(id, give) { const v = me.loot(id); if (!v.length || !write(id, [])) return false; loot[id] = []; if (job?.p.id === id) { job.p.heist = null; job = null; rest = 240; } for (const t of v) give(t); return true; },
      soon(s = 0) { rest = min(rest, s); },
      /* s: {people, pos, yaw, passive, worn, still, guarded, sleeping, busy, ground: [{id, at}], sees(p), fine(p)}. Devuelve lo que pasó: {kind, p, id}. */
      step(dt, s) {
        rest = max(0, rest - dt); const quit = t => { if (job) job.p.heist = null; job = null; rest = t; };
        if (job && (s.busy || !s.people.includes(job.p) || !s.fine(job.p))) { const l = has(job.p.id); quit(l ? 20 : 60); return null; }
        const mine = s.ground.filter(g => s.sleeping || flat(g.at, s.pos) > 5);
        if (!job) {
          if (s.busy) return null; const near = s.people.filter(p => p.thief && p.w && s.fine(p));
          // Quien ya trae algo tuyo se aleja en cuanto te ve cerca.
          const caught = near.find(p => has(p.id) && flat(p.w.pos, s.pos) < 9 && s.sees(p)); if (caught) { job = {p: caught, phase: 'huye', t: 0}; return null; }
          if (rest > 0) return null; let best = null, far = 22; for (const p of near) { if (has(p.id)) continue; for (const g of mine) { const d = flat(p.w.pos, g.at); if (d < far) { far = d; best = {p, phase: 'suelo', id: g.id, t: 0}; } } if (!best && s.worn && !s.guarded && flat(p.w.pos, s.pos) < 12) best = {p, phase: 'puesta', t: 0}; } if (best) job = best; else rest = 2; if (!job) return null;
        }
        const p = job.p, w = p.w; job.t += dt;
        if (job.phase === 'suelo') {
          const g = s.ground.find(q => q.id === job.id); if (!g) { quit(20); return null; } const seen = !s.sleeping && flat(s.pos, g.at) < 3 && s.sees(p); if (seen) { quit(45); return {kind: 'espanta', p}; } if (job.t > 45) { quit(60); return null; }
          p.heist = {at: g.at, near: 1}; if (flat(w.pos, g.at) > 1.35) { job.dig = 0; return null; } job.dig = (job.dig || 0) + dt; if (job.dig < 2.5) return job.dig - dt <= 0 ? {kind: 'hurga', p, id: g.id} : null; job.phase = 'huye'; job.t = 0; job.run = false; return {kind: 'roba', p, id: g.id};
        }
        if (job.phase === 'puesta') {
          if (!s.worn || s.guarded || job.t > 25) { quit(90); return null; } const back = [s.pos[0] - sin(s.yaw) * .8, s.pos[1], s.pos[2] - cos(s.yaw) * .8]; p.heist = {at: back, near: .5}; if (flat(w.pos, s.pos) > 1.45) return null;
          const d = roll(), ok = pick(d, HAND, s.passive); job.phase = 'huye'; job.t = 0; job.run = !ok; return {kind: ok ? 'roba' : 'nota', p, d, total: d + HAND, dc: s.passive};
        }
        // Se va: caminando si nadie se dio cuenta; corriendo si lo ven venir.
        const d = flat(w.pos, s.pos); if (d < 7 && job.t > 1 && s.sees(p) && has(p.id)) job.run = true; if (d > 34 || job.t > 40) { const l = has(p.id); quit(l ? 30 : 300); return null; }
        if (!p.heist || p.heist.phase !== 'huye' || p.heist.run !== !!job.run || (job.turn = (job.turn || 0) + dt) > 3) { job.turn = 0; const dx = w.pos[0] - s.pos[0], dz = w.pos[2] - s.pos[2], l = hypot(dx, dz) || 1, a = (job.veer = -(job.veer || .5)); p.heist = {phase: 'huye', run: !!job.run, near: 2, at: [w.pos[0] + (dx / l * cos(a) - dz / l * sin(a)) * 12, w.pos[1], w.pos[2] + (dx / l * sin(a) + dz / l * cos(a)) * 12]}; } return null;
      },
      dispose() { if (job) job.p.heist = null; job = null; }
    };
    return me;
  }
  return {thief, pick, choice, create, HAND};
});
