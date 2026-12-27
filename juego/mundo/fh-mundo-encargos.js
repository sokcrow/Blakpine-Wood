/* Lumen · ganarse la vida: encargos que se pagan contra entrega y medio jornal con quien necesite manos.
 * Jornales del SRD 5.1: 2 pp al día sin oficio y 2 po al día con oficio; medio día paga la mitad. Lo que paga un encargo sale de la casa: más que vender lo mismo en la tienda. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-rutina.js') : root.FHMundoRutina));
  if (node) module.exports = api;
  root.FHMundoEncargos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina) {
  'use strict';
  const {GOODS, coins} = Rutina, HALF = 240, WAGE = Object.freeze({raso: 10, oficio: 100}), {floor, min} = Math, plain = v => !!v && typeof v === 'object' && !Array.isArray(v);
  /* jobs: map.jobs. h: {market, stow, day(), skill(name) → {ok, mod}, work(minutes, done), extra(id) → {text, options} | null} */
  function create({jobs = [], saved = null, market, h}) {
    const state = Object.create(null), paid = Object.create(null); let done = 0; if (plain(saved)) { if (plain(saved.state)) for (const id of Object.keys(saved.state)) { const v = saved.state[id]; if (plain(v) && Number.isFinite(v.day)) state[id] = {on: !!v.on, day: v.day}; } if (plain(saved.paid)) for (const k in saved.paid) if (Number.isFinite(saved.paid[k])) paid[k] = saved.paid[k]; done = Number.isFinite(saved.done) ? saved.done : 0; }
    const thing = j => `${GOODS[j.good].name.toLowerCase()} ×${j.n}`, has = j => min(j.n, market.bag[j.good] || 0), available = () => [...jobs, ...(h.urgent?.() || [])], of = id => available().filter(j => j.who === id), open = j => !!state[j.id]?.on, spent = j => state[j.id] && !state[j.id].on && state[j.id].day === h.day();
    function deliver(j) { if (!open(j) || has(j) < j.n) return null; market.bag[j.good] -= j.n; if (!market.bag[j.good]) delete market.bag[j.good]; market.purse += j.pays; market.receive?.(j.good, j.n); state[j.id] = {on: false, day: h.day()}; done++; h.stow(); return `«${j.thanks || 'Justo a tiempo. Aquí está lo tuyo.'}» Te da ${coins(j.pays)}.`; }
    const api = {
      get done() { return done; }, has: id => of(id).length > 0 || !!h.extra?.(id), ready: id => of(id).filter(j => j.good && open(j) && has(j) >= j.n), deliver, thing,
      // Lo que ofrece alguien: texto y botones. Cada botón devuelve lo que contesta.
      ask(id) {
        const x = h.extra?.(id), out = {text: x?.text || '', options: [...(x?.options || [])]};
        for (const j of of(id)) {
          if (j.shift) { if (paid[j.id] === h.day()) { out.text ||= 'Por hoy ya estuvo. Vuelve mañana.'; continue; } const s = h.skill(j.shift); out.text ||= j.ask; out.options.push({name: `Medio jornal · ${coins(s.ok ? WAGE.oficio : WAGE.raso)}`, f: () => { const pay = s.ok ? WAGE.oficio : WAGE.raso; h.work(HALF, () => { market.purse += pay; paid[j.id] = h.day(); done++; h.stow(); return pay; }); return null; }}); }
          else if (open(j)) { out.text = has(j) >= j.n ? '¿Lo trajiste?' : `Me faltan: ${thing(j)}. Llevas ${has(j)}.`; if (has(j) >= j.n) out.options.push({name: `Entregar · ${coins(j.pays)}`, f: () => deliver(j)}); }
          else if (!spent(j)) { out.text ||= j.ask; out.options.push({name: `${GOODS[j.good].name} ×${j.n} · ${coins(j.pays)}`, f: () => { state[j.id] = {on: true, day: h.day()}; h.stow(); return `«Trato hecho.» ${j.how || ''}`.trim(); }}); }
        }
        out.text ||= 'Por hoy no necesito nada. Vuelve mañana.'; return out;
      },
      // Lo aceptado, para la hoja de la partida.
      accepted: id => !!state[id]?.on, list: name => available().filter(j => j.good && open(j)).map(j => ({where: name(j.who), text: `${thing(j)}: llevas ${has(j)}. Paga ${coins(j.pays)}.`})), save: () => ({state, paid, done})
    }; return api;
  }
  return {create, WAGE, HALF};
});
