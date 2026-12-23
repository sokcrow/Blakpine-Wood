/* Lumen · mundo sin cuadrícula — lo que cada vecino trae en la cabeza: sus necesidades, qué le importa y qué deja pasar, y cómo le dice la gente que no lo conoce.
 * Cada quien decide por sí mismo. El Director lo ve todo y solo sopla: antes de que alguien note algo o haga algo, la pregunta es siempre «¿es prudente?».
 * Un vecino listo recibe más pistas y más claras; uno torpe, ninguna. Usa los motores que ya tenía Blakpine: FHDndGoap (planes) y FHDndDirector (pistas). */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('../rules/dnd/fh-dnd-goap.js') : root.FHDndGoap, node ? require('../rules/dnd/fh-dnd-director.js') : root.FHDndDirector));
  if (node) module.exports = api;
  root.FHMundoMente = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Goap, Director) {
  'use strict';
  const {min, max} = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ---- cómo lo ve quien no lo conoce: su oficio, nunca su nombre
  const first = p => String(p.name || '').split(',')[0].replace(/^(Hermana|Hermano|Fray|Sor)\s+/, ''), looks = p => p.oficio || (p.fem ? 'Aldeana' : 'Aldeano');
  const met = (p, book) => !!book && book[p.id] === 'trato';
  const label = (p, book) => met(p, book) ? first(p) : looks(p);
  // Dentro de una frase: «la monja», «el guardia»; con nombre si ya se lo dijo.
  const called = (p, book, big = false) => { const t = met(p, book) ? first(p) : (p.fem ? 'la ' : 'el ') + looks(p).toLowerCase(); return big ? cap(t) : t; };
  const someone = (p, book) => met(p, book) ? first(p) : (p.fem ? 'Una ' : 'Un ') + looks(p).toLowerCase();
  const word = n => new RegExp('(?<![\\p{L}])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'gu');
  // Lo que se oye menciona nombres: el que suena se aprende «de oídas», pero todavía no sabes de quién es.
  function overhear(text, people, book) { const out = []; for (const p of people) if (!book[p.id] && word(first(p)).test(text)) { book[p.id] = 'oido'; out.push(first(p)); } return out; }
  // Lo que escribe el juego no revela nombres que el jugador no ha oído.
  function veil(text, people, book) { let out = String(text || ''); for (const p of people) if (!book[p.id]) out = out.replace(word(first(p)), (m, at, all) => called(p, book, /(^|[.!?¡¿:«]\s*)$/.test(all.slice(0, at)))); return out.replace(/(^|[^\p{L}])a el /gu, '$1al ').replace(/(^|[^\p{L}])de el /gu, '$1del '); }

  // ---- necesidades: de 0 (satisfecho) a 1 (ya no aguanta). Cuánto suben por minuto, y con qué se quitan.
  const NEEDS = Object.freeze({hambre: 1 / 420, sed: 1 / 300, sueno: 1 / 1080, trato: 1 / 700, fe: 1 / 2200, calma: -1 / 40});
  const EASES = Object.freeze({come: {hambre: 1 / 30, sed: 1 / 25, trato: 1 / 300}, bebe: {hambre: 1 / 120, sed: 1 / 20, trato: 1 / 60}, toma: {sed: 1 / 2}, fuente: {sed: 1 / 2}, duerme: {sueno: 1 / 400, calma: 1 / 60}, platica: {trato: 1 / 50}, compra: {trato: 1 / 240}, vende: {trato: 1 / 400}, descansa: {sueno: 1 / 400, calma: 1 / 30}, reza: {fe: 1 / 60, calma: 1 / 30}, oye: {fe: 1 / 45, calma: 1 / 30}});
  const seed = id => { let h = 11; for (const c of String(id)) h = (h * 33 + c.codePointAt(0)) >>> 0; return n => ((h >>> n * 3) % 100) / 100; };
  function needs(p) { const r = seed(p.id); return {hambre: r(0) * .4, sueno: r(1) * .3, trato: r(2) * .6, fe: p.devout ? .3 : r(3) * .6, sed: r(4) * .5, calma: 0}; } // «calma» sube con los sustos y baja sola
  function live(n, act, minutes, pace = {}) { if (!(minutes > 0)) return n; for (const k in NEEDS) n[k] = clamp(n[k] + NEEDS[k] * (pace[k] || 1) * minutes * (act === 'duerme' && k === 'hambre' ? .4 : 1) - (EASES[act]?.[k] || 0) * minutes); return n; }
  const NAMES = {hambre: 'tiene hambre', sed: 'tiene sed', sueno: 'está cansado', trato: 'quiere platicar', fe: 'necesita rezar', calma: 'sigue asustado'}, FEM = {sueno: 'está cansada', calma: 'sigue asustada'};
  const worst = n => Object.keys(NEEDS).map(k => [k, n[k]]).sort((a, b) => b[1] - a[1])[0], feels = (p, n) => { const [k, v] = worst(n); return v < .55 ? 'está a gusto' : p.fem && FEM[k] || NAMES[k]; };

  // ---- el Director: lo ve todo y sopla según lo listo que sea cada quien
  const wits = p => ({int: 10, wis: 10, ...(p.wits || {})}), mod = v => Math.floor((v - 10) / 2);
  function hints(p, scene) {
    const all = []; if (scene.storm) all.push({text: 'Se viene el agua: mejor bajo techo.', avoid: ['platica', 'compra']}); if (!scene.inn) all.push({text: 'La posada no está atendiendo.', avoid: ['bebe', 'comeposada']}); if (!scene.market) all.push({text: 'El mercado ya cerró.', avoid: ['compra']});
    if (scene.danger) all.push({text: 'Hay lío en la calle: a casa.', avoid: ['platica', 'compra', 'bebe'], prefer: ['descansa']}); if (scene.crowd) all.push({text: 'La posada está llena; en casa hay lugar.', avoid: ['comeposada']}); if (scene.night) all.push({text: 'De noche no se anda solo.', avoid: ['platica', 'compra'], prefer: ['descansa']});
    return all.slice(0, Director.capacity(wits(p).int));
  }
  // Qué hace con un rato suyo. Devuelve null si lo que tenía pensado le queda bien.
  const GOAL = {hambre: {lleno: true}, sed: {saciado: true}, sueno: {fresco: true}, trato: {acompanado: true}, fe: {enpaz: true}, calma: {enpaz: true}};
  function choose(p, n, scene) {
    const [k, v] = worst(n); if (v < .7) return null; const told = hints(p, scene), list = [], bag = scene.food ?? (p.bag || 0) > 0;
    const add = (id, pre, effects, cost, act, where) => { for (const h of told) { if (h.avoid?.includes(id)) cost += 6; if (h.prefer?.includes(id)) cost *= .5; } cost *= p.nature?.habit?.[id] ?? 1; list.push({id, pre, effects, cost, step: {act, where}}); };
    add('toma', {agua: true}, {saciado: true}, .6, 'toma', 'casa'); add('fuente', {seco: true}, {saciado: true}, 1.3, 'fuente', 'fuente'); add('comecasa', {comida: true}, {lleno: true}, 1.2, 'come', 'casa'); add('comeposada', {abierta: true}, {lleno: true, saciado: true, acompanado: true}, 2.4, 'come', 'posada'); add('compra', {mercado: true}, {comida: true}, 1, 'compra', 'mercado'); add('descansa', {}, {fresco: true, enpaz: true}, 1.5, 'descansa', 'casa');
    add('platica', {seco: true}, {acompanado: true}, 1, 'platica', 'plaza'); add('bebe', {abierta: true}, {acompanado: true, saciado: true}, 1.8, 'bebe', 'posada'); add('oye', {}, {enpaz: true}, k === 'fe' ? .8 : 2, 'oye', 'templo');
    const plan = Goap.plan({comida: bag, agua: !!scene.water, saciado: false, abierta: !!scene.inn, mercado: !!scene.market, seco: !scene.storm, lleno: false, fresco: false, acompanado: false, enpaz: false}, GOAL[k], list, 200), step = plan?.steps?.[0]?.step; return step ? {...step, need: k, hints: told.map(h => h.text)} : null;
  }

  /* ¿Es prudente? Lo que gana contra lo que arriesga, visto con su sabiduría. what: qué está por hacer.
   *   mira     quedarse viendo a alguien          encara   plantarse enfrente o llamarle la atención
   *   avisa    correr con un guardia              chisme   contarle algo a otro
   *   sale     dejar lo que hace para ir a ver     platica  ponerse a hablar con quien se acerca */
  function prudent(p, what, s = {}) {
    const wise = mod(wits(p).wis), watch = !!p.watch, no = why => ({ok: false, why}), yes = why => ({ok: true, why}); let risk = 0, gain = 0;
    if (s.asleep) return no('duerme'); if (s.armed) risk += watch ? .15 : .55; if (s.sneaking) risk += watch ? .1 : .4; if (s.alone) risk += watch ? .1 : .2; if (s.night) risk += watch ? 0 : .2; if (s.guard) risk -= .25; if (s.far) risk -= .2;
    if (what === 'mira') { if (s.busy && !s.armed && !s.sneaking) return no('tiene qué hacer'); gain = s.armed || s.sneaking ? watch ? 1 : .55 : s.stranger ? .3 : .1; if (!watch && risk > gain + .1) return no('mejor hacerse el distraído'); return gain > .2 ? yes('le llama la atención') : no('no es asunto suyo'); }
    if (what === 'encara') { gain = watch ? 1 : .2 + (p.brave ?? max(0, (p.nature?.temper.valor || 0) / 3)) * .5; return gain - risk > .1 * (1 + wise * .2) ? yes(watch ? 'es su trabajo' : 'no se deja') : no('se puede poner feo'); }
    if (what === 'avisa') { gain = s.armed ? .9 : s.sneaking ? .7 : 0; return !watch && s.guard && gain - max(0, risk) * .4 > .2 ? yes('que se encargue la guardia') : no(s.guard ? 'no vale la pena' : 'no hay guardia cerca'); }
    if (what === 'chisme') { if (s.subject) return no('lo tiene enfrente'); if (s.danger || s.armed) return no('no es momento'); if (p.soul?.flaw === 'chismoso' && !(s.duty && watch)) return yes('no se aguanta'); if (s.stranger && p.nature?.temper.cree <= -2) return no('no confía en quien oye'); if (s.duty && watch) return no('está de servicio'); if (s.stranger) return wise > 1 ? no('hay un extraño oyendo') : yes('ni se fijó en quién oye'); return yes('hay confianza'); }
    if (what === 'sale') { if (s.duty === 'puerta' && !s.loud) return no('no deja la puerta por un ruidito'); return watch ? yes('hay que ver qué fue') : no('que vaya otro'); }
    if (what === 'platica') return s.armed && !watch ? no('no con eso en la mano') : yes('un momento');
    return yes('');
  }

  /* Cuánto le roba la atención un ruido o alguien que pasa, en segundos; 0 es que sigue en lo suyo. Lo que se repite deja de importar.
   * En una ciudad los pasos de otro no son noticia: solo los nota quien vigila, y de noche o donde no debería haber nadie. */
  const DULL = {pasos: .55, golpe: .3, caida: .15, portazo: .3, golpea: .1};
  function notice(p, e, s = {}, now = 0) {
    const kind = e.what || 'golpe', used = p.used ||= {}, u = used[kind] ||= {k: 0, at: now}; u.k = max(0, u.k - (now - u.at) / 25); u.at = now; const fresh = 1 - u.k; let want = kind === 'pasos' ? p.watch ? s.night || s.alone ? .8 : .18 : s.home && s.night ? .7 : 0 : e.r > 9 ? 1 : .55;
    if (s.busy) want *= p.watch ? .9 : .6; want *= 1 + (p.nature?.temper.curioso || 0) * .08; if (s.sneaking && p.watch) want += .3; want *= fresh; u.k = min(1, u.k + (DULL[kind] ?? .3)); return want < .3 ? 0 : .7 + min(2.2, e.r * .12) * want;
  }
  return {looks, label, called, someone, met, first, overhear, veil, needs, live, worst, feels, hints, choose, prudent, notice, wits, NEEDS, EASES};
});
