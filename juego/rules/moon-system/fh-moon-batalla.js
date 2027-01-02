/* Moon System: el combate por turnos de varios contra varios, solo reglas. Aquí no se dibuja ni se mueve nadie.
 * Mismas reglas que js/moon-system.js de Luminos (rama duelo-prueba-hechizos), con las cuentas de daño de fh-moon-duel.js.
 *
 * Un turno se resuelve ENTERO de una vez: resuelve(estado, planes) devuelve el estado que sigue y la lista de lo que pasó.
 * Con la misma semilla y los mismos planes sale siempre lo mismo. Por eso, entre varios aparatos, basta con mandar los planes:
 * cada pantalla ya tiene el turno completo antes de mover a nadie y nunca se queda parada esperando el resultado de un choque. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-moon-duel.js') : root.FHMoonDuel));
  if (node) module.exports = api;
  root.FHMoonBatalla = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Duel) {
  'use strict';
  const {floor, max, min, round} = Math, copia = v => JSON.parse(JSON.stringify(v));

  // Todo lo que se quiera ajustar está aquí.
  const REGLAS = Object.freeze({
    vida: .05, guardVigor: 2, spTemple: 2, estadoIngenio: 3, spPresencia: 3, velocidad: [1, 4],
    guard: [8, 10], evade: [8, 8],
    ganar: 10, porChoque: .2, inversaGana: -15, derribar: 10, aliadoDerriba: 5, caeAliado: -10, panico: -45, desanimo: -30,
    tope: 99, baraja: [1, 1, 1, 2, 2, 3], critico: .2, umbrales: [65, 35]
  });
  // Skills de 3 niveles: [base, poder por cara, monedas].
  const FORMAS = Object.freeze({
    1: {pocas: [8, 6, 1], medias: [3, 5, 2], muchas: [1, 4, 3], inversas: [10, -5, 2]},
    2: {pocas: [11, 8, 1], medias: [8, 5, 2], muchas: [5, 4, 3], inversas: [15, -5, 2]},
    3: {pocas: [9, 7, 2], medias: [7, 5, 3], muchas: [5, 4, 4], inversas: [19, -5, 3]}
  });
  const rango = nivel => 1 + floor(max(1, nivel) / 20);
  function skill(id, nombre, tier, forma, tipo, pecado, golpe = [], mas = {}) {
    const [base, cara, monedas] = FORMAS[tier][forma]; return Object.freeze({id, nombre, tier, forma, base, cara, monedas, tipo, pecado, golpe, usar: [], ...mas});
  }

  // ---- azar que se puede repetir: vive en el estado
  function azar(estado) { let s = estado.semilla >>> 0; const r = () => { s = (s + 0x6D2B79F5) >>> 0; estado.semilla = s; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; r.entre = (a, b) => a + floor(r() * (b - a + 1)); r.uno = l => l[floor(r() * l.length)]; return r; }
  const barajar = (l, r) => { const o = l.slice(); for (let i = o.length - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };

  // ---- quién pelea
  function unidad(f) {
    const m = {vigor: 0, reflejos: 0, temple: 0, ingenio: 0, presencia: 0, ...f.puntos}, maxHp = round(f.vida * (1 + REGLAS.vida * m.vigor));
    return {id: f.id, nombre: f.nombre, lado: f.lado, nivel: f.nivel, of: f.of ?? f.nivel, df: f.df ?? f.nivel, moon: m, hp: maxHp, maxHp, sp: Duel.SP_MIN < 0 ? min(45, REGLAS.spTemple * m.temple) : 0, res: {...f.res},
      umbrales: (f.umbrales || REGLAS.umbrales).slice(), cruzados: 0, aturde: 0, subido: 0, estados: {}, skills: f.skills.map(copia), mazo: [], mano: [], defensa: f.defensa || 'guard', velocidad: 0, cae: false};
  }
  function crea({heroes, rivales, semilla = 1}) {
    const e = {turno: 0, semilla: semilla >>> 0, unidades: [...heroes.map(h => unidad({...h, lado: 'heroe'})), ...rivales.map(h => unidad({...h, lado: 'rival'}))], planes: {}, fin: null}; empieza(e); return e;
  }
  const de = (e, id) => e.unidades.find(u => u.id === id), viva = u => !!u && !u.cae && u.hp > 0, puede = u => viva(u) && !u.aturde && u.sp > REGLAS.panico, lado = (e, l) => e.unidades.filter(u => u.lado === l && viva(u)), otros = (e, u) => lado(e, u.lado === 'heroe' ? 'rival' : 'heroe');

  // Dos skills a la vista, como en Limbus: se usa una y la que sigue baja.
  function roba(u, r) { while (u.mano.length < 2) { if (!u.mazo.length) u.mazo = barajar(REGLAS.baraja, r).map(t => Math.min(t, u.skills.length) - 1); u.mano.push(u.mazo.shift()); } }
  // Lo que cambia al empezar un turno: velocidad, mano y a quién van a pegarle los rivales, a la vista de todos.
  function empieza(e) {
    const r = azar(e); e.turno++; e.planes = {};
    for (const u of e.unidades) { if (!viva(u)) continue; const lento = u.estados.bind?.c || 0; u.velocidad = max(1, r.entre(...REGLAS.velocidad) + u.moon.reflejos - lento); delete u.estados.bind; roba(u, r); }
    for (const u of lado(e, 'rival')) { if (!puede(u)) continue; const metas = otros(e, u); if (metas.length) e.planes[u.id] = {accion: r() < .12 ? 'defensa' : r() < .72 ? 0 : 1, meta: r.uno(metas).id}; }
    return e;
  }

  // ---- cuentas
  const cara = u => Duel.headsChance(u.sp) / 100, nivelBono = (a, b) => max(0, floor((a - b) / 3)), resiste = x => x < 1 ? (x - 1) / 2 : x - 1;
  const pone = (u, id, p, c) => { const s = u.estados[id] ||= {p: 0, c: 0}; s.p = min(99, s.p + p); s.c = min(id === 'charge' ? 20 : 99, s.c + c); if (id !== 'charge' && id !== 'bind') s.p = max(1, s.p); };
  const gasta = (u, id, n = 1) => { const s = u.estados[id]; if (!s) return; s.c -= n; if (s.c <= 0) delete u.estados[id]; };
  const skillDe = (u, plan) => !plan ? null : plan.accion === 'defensa' ? {id: u.defensa, nombre: u.defensa === 'evade' ? 'Esquivar' : 'Guardia', defensa: u.defensa, base: REGLAS[u.defensa][0] + (u.defensa === 'guard' ? REGLAS.guardVigor * u.moon.vigor : u.moon.reflejos), cara: REGLAS[u.defensa][1], monedas: 1, pecado: 'nada', golpe: [], usar: []} : u.skills[u.mano[plan.accion]];
  const poderEn = (u, s) => s.base + max(0, rango(u.nivel) - 2) + (s.gasta && (u.estados.charge?.c || 0) >= s.gasta[0] ? s.gasta[1] : 0);

  /* Quién choca con quién. Si dos se apuntan, chocan. Si alguien más rápido apunta a quien iba por otro, lo intercepta. */
  function parejas(e, planes) {
    const activos = Object.entries(planes).map(([id, p]) => ({u: de(e, id), p})).filter(x => puede(x.u) && viva(de(e, x.p.meta))).map(x => ({...x, s: skillDe(x.u, x.p)})).sort((a, b) => b.u.velocidad - a.u.velocidad || (a.u.lado === b.u.lado ? a.u.id < b.u.id ? -1 : 1 : a.u.lado === 'heroe' ? -1 : 1));
    const libre = new Set(activos.filter(x => !x.s.defensa)), out = [];
    for (const a of activos) { if (!libre.has(a)) continue; const b = activos.find(x => x !== a && libre.has(x) && x.u.id === a.p.meta && x.p.meta === a.u.id); if (b) { libre.delete(a); libre.delete(b); out.push({a, b}); } }
    for (const a of activos) { if (!libre.has(a)) continue; const b = activos.find(x => x !== a && libre.has(x) && x.u.id === a.p.meta && a.u.velocidad > x.u.velocidad); if (b) { libre.delete(a); libre.delete(b); out.push({a, b, intercepta: true}); } }
    for (const a of libre) out.push({a});
    return out.sort((x, y) => max(y.a.u.velocidad, y.b?.u.velocidad || 0) - max(x.a.u.velocidad, x.b?.u.velocidad || 0));
  }
  function lanza(u, s, n, r, extra = 0) { const caras = []; let poder = poderEn(u, s) + extra; for (let i = 0; i < n; i++) { const c = r() < cara(u); caras.push(c); if (c) poder += s.cara; } return {caras, poder: max(0, poder)}; }

  /* Qué tan probable es ganar ese choque: se juega muchas veces en la cabeza, sin tocar el combate. */
  const NOTAS = [[.9, 'Dominante'], [.6, 'Favorable'], [.4, 'Parejo'], [.1, 'Difícil'], [-1, 'Perdido']], recuerdo = new Map();
  function ventaja(a, sa, b, sb) {
    const clave = [a.id, a.sp, sa.id, a.estados.charge?.c || 0, b.id, b.sp, sb.id, b.estados.charge?.c || 0].join(); if (recuerdo.has(clave)) return recuerdo.get(clave);
    const r = azar({semilla: 77}), A = nivelBono(a.of, b.of), B = nivelBono(b.of, a.of); let gana = 0; const N = 240;
    for (let k = 0; k < N; k++) { let x = sa.monedas, y = sb.monedas; for (let i = 0; i < 40 && x && y; i++) { const p = lanza(a, sa, x, r, A).poder, q = lanza(b, sb, y, r, B).poder; if (p > q) y--; else if (q > p) x--; } if (!y) gana++; }
    const v = gana / N, o = {v, nota: NOTAS.find(n => v >= n[0])[1]}; if (recuerdo.size > 400) recuerdo.clear(); recuerdo.set(clave, o); return o;
  }
  function pronostico(e, planes) {
    return parejas(e, {...e.planes, ...planes}).map(({a, b, intercepta}) => { if (!b) return {a: a.u.id, b: a.p.meta, solo: true, defensa: !!a.s.defensa}; const h = a.u.lado === 'heroe' ? a : b, k = h === a ? b : a; return {a: a.u.id, b: b.u.id, intercepta: !!intercepta, ...ventaja(h.u, h.s, k.u, k.s)}; });
  }
  // El botón de elegir solo: para cada quien, la skill y el rival con más ventaja, sin amontonarse.
  function sugiere(e, planes = {}, quienes = lado(e, 'heroe')) {
    const out = {...planes}, tomado = new Set(Object.values(out).map(p => p.meta));
    for (const u of quienes.filter(puede).sort((a, b) => b.velocidad - a.velocidad)) { if (planes[u.id]) continue; let mejor = null;
      for (const m of otros(e, u)) for (const i of [0, 1]) { const s = skillDe(u, {accion: i}), pm = e.planes[m.id], sm = pm && skillDe(m, pm), choca = sm && !sm.defensa && (pm.meta === u.id || u.velocidad > m.velocidad) && !tomado.has(m.id), v = (choca ? ventaja(u, s, m, sm).v * 1.4 : .55) + s.tier * .06 + (choca && pm.meta === u.id ? .15 : 0) - (tomado.has(m.id) ? .2 : 0) + (1 - m.hp / m.maxHp) * .12; if (!mejor || v > mejor.v) mejor = {v, accion: i, meta: m.id}; }
      if (mejor) { out[u.id] = {accion: mejor.accion, meta: mejor.meta}; tomado.add(mejor.meta); } }
    return out;
  }

  // ---- el turno
  function resuelve(antes, planesHeroes) {
    const e = copia(antes), r = azar(e), ev = [], planes = {...e.planes, ...copia(planesHeroes)}, usados = new Set();
    const foto = ids => Object.fromEntries([...new Set(ids)].map(id => { const u = de(e, id); return [id, {hp: u.hp, sp: u.sp, estados: copia(u.estados), aturde: u.aturde, subido: u.subido, cruzados: u.cruzados, escudo: u.escudo || 0}]; })), dice = (tipo, datos, ids = []) => ev.push({e: tipo, ...datos, u: foto(ids)});
    const sp = (u, d, por) => { const v = max(-45, min(45, u.sp + d)); if (v === u.sp) return; d = v - u.sp; u.sp = v; dice('sp', {id: u.id, d, por}, [u.id]); };
    function quita(u, n) { const d = min(u.hp, max(0, round(n))); u.hp -= d; return d; }
    function umbral(u) { let nuevo = false; while (u.cruzados < u.umbrales.length && u.hp <= u.maxHp * u.umbrales[u.cruzados] / 100 + u.subido && u.hp > 0) { u.cruzados++; nuevo = true; } if (nuevo) { u.aturde = 2; dice('aturde', {id: u.id, nivel: u.cruzados}, [u.id]); } }
    function cae(u, por) {
      if (u.hp > 0 || u.cae) return; u.cae = true; u.estados = {}; u.escudo = 0; dice('cae', {id: u.id, por: por?.id}, [u.id]);
      if (por && por.lado !== u.lado && viva(por)) { sp(por, REGLAS.derribar, 'derribar'); for (const o of lado(e, por.lado)) if (o !== por) sp(o, REGLAS.aliadoDerriba, 'derribar'); } for (const o of lado(e, u.lado)) sp(o, REGLAS.caeAliado, 'caeAliado');
    }
    function efecto(u, m, [id, p, c, aQuien]) { const t = aQuien === 'yo' ? u : m; if (!viva(t)) return; if (id === 'explota') { const s = t.estados.tremor; if (s) { t.subido += s.p; dice('tiembla', {id: t.id, p: s.p}, [t.id]); gasta(t, 'tremor'); umbral(t); } return; }
      if (t !== u && p > 0 && u.moon.ingenio && !u.ingenioYa) { u.ingenioYa = true; p += REGLAS.estadoIngenio * u.moon.ingenio; } pone(t, id, p, c); dice('estado', {id: t.id, estado: id, p, c}, [t.id]); }
    function usa(u, s) { if (usados.has(u.id)) return; usados.add(u.id); const p = planes[u.id]; if (p && p.accion !== 'defensa') u.mano.splice(p.accion, 1); for (const x of s.usar) efecto(u, u, [x[0], x[1], x[2], 'yo']); }

    /* Las monedas que quedan pegan una por una; el poder se va juntando.
     * Irrompibles (s.irrompible): al perder una vuelta del choque no se destruyen, se agrietan. Van primero y su poder de moneda queda en 1. */
    function pega(u, s, m, enteras, choques, poder0, rotas = 0) {
      const n = enteras + rotas;
      let poder = poder0; const dm = planes[m.id], def = dm && dm.accion === 'defensa' && puede(m) && !usados.has(m.id) ? skillDe(m, dm) : null; let huye = false;
      if (def) { usa(m, def); const t = lanza(m, def, 1, r, nivelBono(m.df, u.of)); if (def.defensa === 'guard') { m.escudo = (m.escudo || 0) + t.poder; /* el escudo aguanta hasta que acaba el turno */ dice('guardia', {id: m.id, escudo: t.poder, cara: t.caras[0]}, [m.id]); } else huye = true; }
      for (let i = 0; i < n && viva(u) && viva(m) && u.aturde < 2; i++) {
        const sale = r() < cara(u), rota = i < rotas; if (sale) poder = max(0, poder + (rota ? Math.sign(s.cara) : s.cara)); const b = u.estados.bleed; let sangra = 0; if (b) { sangra = quita(u, b.p); gasta(u, 'bleed'); }
        if (huye) { const t = lanza(m, def, 1, r, nivelBono(m.df, u.of)), ok = t.poder >= poder; dice('esquiva', {de: u.id, a: m.id, i, n, cara: sale, poder, contra: t.poder, ok, sangra}, [u.id, m.id]); if (sangra) cae(u, null); if (ok) continue; huye = false; }
        const critico = u.estados.poise && r() < min(1, .05 * u.estados.poise.p), d = (u.of - m.df) / (Math.abs(u.of - m.df) + 25), fisica = m.aturde ? .5 + .5 * m.cruzados : resiste(m.res[s.tipo] ?? 1), k = max(.05, 1 + fisica + resiste(m.res[s.pecado] ?? 1) + d + (critico ? REGLAS.critico : 0) + .03 * choques), rup = m.estados.rupture, sink = m.estados.sinking;
        let dano = max(1, floor(poder * k)); if (rup) { dano += rup.p; gasta(m, 'rupture'); } const tapa = min(m.escudo || 0, dano); if (tapa) m.escudo -= tapa; const real = quita(m, dano - tapa); if (critico) gasta(u, 'poise'); let hunde = 0; if (sink) { hunde = min(m.sp + 45, sink.p); m.sp -= hunde; gasta(m, 'sinking'); }
        dice('golpe', {de: u.id, a: m.id, i, n, cara: sale, poder, dano: real, tapa, critico: !!critico, rota, ruptura: rup ? rup.p : 0, hunde, sangra, peso: k > 1.35 ? 'debil' : k < .85 ? 'resiste' : ''}, [u.id, m.id]);
        if (m.hp > 0) { for (const x of s.golpe) efecto(u, m, x); umbral(m); } cae(m, u); if (sangra) cae(u, null);
      }
    }
    for (const {a, b, intercepta} of parejas(e, planes)) {
      const A = a.u, sa = a.s; if (!puede(A) || sa.defensa) continue; let B = b?.u || de(e, a.p.meta);
      if (!b || !puede(B)) { // sin oposición; si la meta ya cayó, va por el rival más cercano a caer
        let u = A, s = sa; if (b && !viva(A)) continue; if (!viva(B)) B = otros(e, u).sort((x, y) => x.hp - y.hp)[0]; if (!B) continue; dice('accion', {tipo: 'directo', a: u.id, b: B.id, sa: s}); usa(u, s); const carga = s.gasta && (u.estados.charge?.c || 0) >= s.gasta[0], p0 = poderEn(u, s); if (carga) gasta(u, 'charge', s.gasta[0]); pega(u, s, B, s.monedas, 0, p0); dice('sigue', {a: u.id, b: B.id}); continue;
      }
      const sb = b.s; dice('accion', {tipo: 'choque', a: A.id, b: B.id, sa, sb, intercepta: !!intercepta}); usa(A, sa); usa(B, sb);
      const pa = poderEn(A, sa), pb = poderEn(B, sb); for (const [u, s] of [[A, sa], [B, sb]]) if (s.gasta && (u.estados.charge?.c || 0) >= s.gasta[0]) gasta(u, 'charge', s.gasta[0]);
      const xa = pa - poderEn(A, sa) + nivelBono(A.of, B.of), xb = pb - poderEn(B, sb) + nivelBono(B.of, A.of); let na = sa.monedas, nb = sb.monedas, k = 0;
      while (na && nb && k < REGLAS.tope) { k++; const x = lanza(A, sa, na, r, xa), y = lanza(B, sb, nb, r, xb), pierde = x.poder === y.poder ? null : x.poder < y.poder ? A.id : B.id; if (pierde === A.id) na--; else if (pierde) nb--; dice('lanza', {a: A.id, b: B.id, k, x, y, pierde, na, nb}); }
      if (na && nb) { dice('sigue', {a: A.id, b: B.id}); continue; }
      const [G, sg, n, P, p0, sp_, pp] = na ? [A, sa, na, B, pa, sb, pb] : [B, sb, nb, A, pb, sa, pa]; dice('gana', {id: G.id, contra: P.id, k, quedan: n}, [G.id]);
      sp(G, sg.cara < 0 ? REGLAS.inversaGana : floor(REGLAS.ganar * (1 + REGLAS.porChoque * (k - 1)) + 1e-9), 'choque');
      if (G.moon.presencia) { const amigos = lado(e, G.lado).filter(o => o !== G).sort((o, q) => o.sp - q.sp); if (amigos.length) sp(amigos[0], REGLAS.spPresencia * G.moon.presencia, 'presencia'); else if (viva(P)) sp(P, -REGLAS.spPresencia * G.moon.presencia, 'presencia'); }
      pega(G, sg, P, n, k, p0, sg.irrompible ? sg.monedas - n : 0);
      // quien perdió con monedas irrompibles pega después, con las agrietadas, si no cayó ni quedó aturdido
      if (sp_.irrompible && viva(P) && viva(G) && P.aturde < 2) { dice('grieta', {id: P.id, a: G.id, quedan: sp_.monedas}); pega(P, sp_, G, 0, k, pp, sp_.monedas); }
      dice('sigue', {a: G.id, b: P.id});
    }
    // ---- cierra el turno
    for (const u of e.unidades) { if (!viva(u)) continue; delete u.ingenioYa; const f = u.estados.burn; if (f) { const tapa = min(u.escudo || 0, f.p); if (tapa) u.escudo -= tapa; const d = quita(u, f.p - tapa); gasta(u, 'burn'); dice('arde', {id: u.id, d}, [u.id]); umbral(u); cae(u, null); } if (!viva(u)) continue; for (const id of ['tremor', 'poise', 'charge']) gasta(u, id);
      if (u.sp <= REGLAS.panico) { u.panico = (u.panico || 0) + 1; if (u.panico > 1) { u.panico = 0; sp(u, 45, 'calma'); } else dice('panico', {id: u.id}, [u.id]); } else if (u.sp <= REGLAS.desanimo) dice('desanimo', {id: u.id}, [u.id]); delete u.escudo; if (u.aturde && --u.aturde === 0) dice('repone', {id: u.id}, [u.id]); const p = planes[u.id]; if (p && p.accion !== 'defensa' && !usados.has(u.id)) u.mano.splice(p.accion, 1); }
    const H = lado(e, 'heroe').length, R = lado(e, 'rival').length; e.fin = !R ? 'gana' : !H ? 'pierde' : null; if (!e.fin) empieza(e); dice('finTurno', {turno: antes.turno, fin: e.fin}, e.unidades.map(u => u.id)); return {estado: e, eventos: ev};
  }
  // Para comprobar que dos pantallas acabaron igual.
  const huella = e => { let h = 7; for (const c of JSON.stringify([e.turno, e.semilla, e.fin, e.unidades.map(u => [u.id, u.hp, u.sp, u.mano, u.estados])])) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return (h >>> 0).toString(36); };
  return {REGLAS, FORMAS, skill, unidad, crea, resuelve, pronostico, sugiere, parejas, skillDe, puede, viva, de, huella, copia, rango, nivelBono};
});
