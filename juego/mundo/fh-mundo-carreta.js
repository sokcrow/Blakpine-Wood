/* Lumen · la carreta en el juego: se sube, se maneja con el mando, van otros y las riendas cambian de manos.
 * Lleva las riendas quien maneja; se le pueden pasar a cualquiera que vaya arriba. Se guarda en metros del mundo. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-carretas.js') : root.FHMundoCarretas));
  if (node) module.exports = api;
  root.FHMundoCarreta = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (K) {
  'use strict';
  const {sin, cos, abs, min, max, hypot, round} = Math;
  const STORE = 'lumen.carretas', PASO = 2.4, ATRAS = .8, GIRO = .75, CABALLO = 3.35, LARGO = 4.7;
  // Con su caballo de tiro, en po. La militar solo se consigue en la caballeriza de la guardia.
  const VENTA = {carga: ['Carreta de carga', 85], caravana: ['Carreta de caravana', 120], nobles: ['Carroza de nobles', 250], militar: ['Carro militar', 200]};

  const guardadas = store => { try { const v = JSON.parse(store?.getItem(STORE) || '[]'); return Array.isArray(v) ? v.filter(c => Array.isArray(c.en) && c.en.every(Number.isFinite)) : []; } catch { return []; } };
  const escribe = (store, l) => { try { store?.setItem(STORE, JSON.stringify(l)); } catch { /* sin almacén dura la sesión */ } };
  const compra = (store, en, tipo = 'carga') => { const l = guardadas(store), c = {id: 'carreta-' + (l.length + 1), tipo, en}; escribe(store, [...l, c]); return c; };

  /* Lo que se mueve, sin nada que dibujar. c: {x, z, yaw, v}; mando: {x: timón, y: adelante}; libre(x, z, yaw, sentido): si cabe. */
  function avanza(c, mando, dt, libre = () => true) {
    const quiere = max(-1, min(1, mando?.y || 0)), meta = quiere > .15 ? quiere * PASO : quiere < -.15 ? quiere * ATRAS : 0;
    c.v = (c.v || 0) + (meta - (c.v || 0)) * min(1, dt * 1.6); if (abs(c.v) < .02 && !meta) c.v = 0; if (!c.v) return 0;
    const yaw = c.yaw - max(-1, min(1, mando?.x || 0)) * GIRO * dt * min(1, abs(c.v) / 1.2) * (c.v < 0 ? -1 : 1), d = c.v * dt, x = c.x + sin(yaw) * d, z = c.z + cos(yaw) * d;
    if (!libre(x, z, yaw, d < 0 ? -1 : 1)) { c.v = 0; return 0; }
    c.x = x; c.z = z; c.yaw = yaw; return d;
  }
  const enMundo = (c, q) => [c.x + q.x * cos(c.yaw) + q.z * sin(c.yaw), c.z - q.x * sin(c.yaw) + q.z * cos(c.yaw)];

  /* Los asientos y las riendas. quien: cualquier cosa con sit(asiento) y rise() (quien juega o alguien del lugar). */
  function tripulacion(puestos) {
    const lugares = [puestos.conductor, ...puestos.pasajeros], van = []; let riendas = null;
    const de = quien => van.find(v => v.quien === quien);
    return {
      van, de, get riendas() { return riendas; },
      libre: () => lugares.findIndex((_, i) => !van.some(v => v.i === i)),
      // Quien sube al pescante vacío toma las riendas; i: 0 el de manejar.
      entra(quien, i, asiento) { if (de(quien) || i < 0 || i >= lugares.length || van.some(v => v.i === i)) return null; const v = {quien, i, q: lugares[i], asiento}; van.push(v); if (!riendas) riendas = quien; return v; },
      sale(quien) { const v = de(quien); if (!v) return null; van.splice(van.indexOf(v), 1); if (riendas === quien) riendas = van[0]?.quien || null; return v; },
      pasa(a) { if (!de(a) || a === riendas) return false; riendas = a; return true; },
    };
  }

  /* La carreta puesta en el lugar. place, view: los del juego; datos: una de guardadas(); origen: dónde cae el (0,0). */
  function crea({place, view, doc, hud, datos, origen, say = () => {}}) {
    const m = K.modelo(datos.tipo, {}), [ox, oz] = origen, c = {x: datos.en[0] - ox, z: datos.en[1] - oz, yaw: datos.en[2] || 0, v: 0};
    const alto = (x, z, y) => place.space.floorAt(x, z, y + .6, s => !s.ghost).y;
    let y = place.land.ground(c.x, c.z).y;
    const cuerpo = view.model(m.cuerpo), ruedas = m.ruedas.map(w => { const n = view.model(w.piezas); cuerpo.add(n); n.position.set(...w.pivot); return {n, w}; });
    const tiro = {id: 'tiro-' + datos.id, x: 0, z: 0, y: 0, yaw: 0, rideable: false, tiro: true, riendas: true, talla: 1.1};
    (place.animals ||= []).push(tiro);
    const gente = tripulacion(m.puestos);
    function coloca() {
      y = alto(c.x, c.z, y);
      cuerpo.position.set(c.x, y, c.z); cuerpo.rotation.y = c.yaw;
      const [hx, hz] = enMundo(c, {x: 0, z: CABALLO}); Object.assign(tiro, {x: hx, z: hz, y: alto(hx, hz, y), yaw: c.yaw});
      for (const v of gente.van) { const [x, z] = enMundo(c, v.q); v.asiento.at[0] = x; v.asiento.at[1] = z; v.asiento.y = y + v.q.y; v.asiento.yaw = c.yaw + v.q.yaw;
        // El juego fija dónde queda el sentado al sentarse: aquí viaja con su asiento.
        const r = v.quien.rest, t = v.asiento; if (r && !r.up) { r.edge = [x, t.y, z]; r.stand = [x + sin(t.yaw) * .3, t.y, z + cos(t.yaw) * .3]; r.face = t.yaw; } }
    }
    // Cabe si nada sólido queda entre el carro y el morro del caballo (o la cola, en reversa), ni hay escalón.
    function libre(x, z, yaw, sentido) {
      const d = [sin(yaw) * sentido, cos(yaw) * sentido], lado = [cos(yaw), -sin(yaw)], largo = sentido > 0 ? LARGO : 2;
      for (const k of [-.85, 0, .85]) if (place.space.ray([x + lado[0] * k, y + .75, z + lado[1] * k], [d[0], 0, d[1]], largo, {want: s => !s.ghost})) return false;
      return abs(alto(x + d[0] * (largo - .8), z + d[1] * (largo - .8), y + .4) - y) < 1.2;
    }
    // Al bajar, uno queda a un lado del carro.
    const junto = lado => { const [x, z] = enMundo(c, {x: 1.75 * lado, z: 1.3}); return [x, alto(x, z, y), z]; };
    function sube(quien, i = gente.libre()) {
      const asiento = {kind: 'sienta', at: [0, 0], y: 0, h: .5, yaw: 0, by: null};
      const v = gente.entra(quien, i, asiento); if (!v) return false;
      coloca(); if (!quien.sit(asiento)) { gente.sale(quien); return false; } return true;
    }
    function baja(quien) {
      const v = gente.sale(quien); if (!v) return false; const p = junto(v.q.x >= 0 ? 1 : -1), r = quien.rest;
      if (r) r.from = r.stand = r.edge = p; quien.rise(); return true;
    }
    const cerca = p => hypot(p[0] - c.x, p[2] - c.z) < 4;

    // Los botones: solo los que hoy sirven.
    const barra = doc?.createElement('div'); let pintado = '', invitado = null;
    if (barra) { barra.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:8px;display:flex;gap:6px;z-index:6;pointer-events:auto;flex-wrap:wrap;justify-content:center;max-width:60%'; hud.append(barra); }
    function botones(me, otros) {
      if (!barra) return;
      const yo = gente.de(me), lista = [];
      if (!yo && me.mode === 'ground' && cerca(me.pos)) {
        const i = gente.libre(); if (i >= 0) lista.push([i === 0 ? 'Subir a manejar' : 'Subir a la carreta', () => sube(me, i)]);
      } else if (yo) {
        lista.push(['Bajar', () => baja(me)]);
        for (const v of gente.van) if (v.quien !== me) {
          const n = v.quien.nombre || 'quien va contigo';
          lista.push(gente.riendas === me ? [`Pasar riendas a ${n}`, () => { gente.pasa(v.quien); say(`${n} lleva las riendas.`); }] : ['Tomar las riendas', () => gente.pasa(me)]);
          lista.push([`Bajar a ${n}`, () => { baja(v.quien); v.quien.alBajar?.(); }]);
        }
        // El mismo mientras siga a la mano: que el botón no cambie de nombre con cada quien que pasa.
        const libre_ = gente.libre(), hay = libre_ >= 0 ? otros().filter(o => !gente.de(o) && cerca(o.pos)) : [], otro = invitado = hay.includes(invitado) ? invitado : hay[0] || null;
        if (otro) lista.push([`Subir a ${otro.nombre}`, () => { if (sube(otro, libre_)) otro.alSubir?.(); }]);
      }
      const firma = lista.map(v => v[0]).join('|'); if (firma === pintado) return; pintado = firma;
      barra.replaceChildren(...lista.map(([t, f]) => { const b = doc.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'font:600 14px Georgia,serif;color:#f3e6c4;background:#1d1610ee;border:1px solid #c9a85c;border-radius:10px;padding:10px 14px;min-height:42px'; b.onclick = () => { pintado = ''; f(); }; return b; }));
    }

    coloca();
    return {
      gente, sube, baja, junto, caballo: tiro, estado: c,
      get modelo() { return m; },
      // Maneja quien lleva las riendas; mando es el de ese.
      paso(dt, quien, mando) {
        // Quien se levanta por su cuenta (o pelea, o cae) ya no va arriba, y queda a un lado.
        for (const v of [...gente.van]) { const r = v.quien.rest; if (r && !r.up) continue; if (r) r.from = r.stand = r.edge = junto(v.q.x >= 0 ? 1 : -1); gente.sale(v.quien); v.quien.alBajar?.(); }
        const d = avanza(c, gente.riendas && gente.riendas === quien ? mando : null, dt, libre);
        if (d) { for (const {n, w} of ruedas) n.rotation.x += K.giro(w, d); coloca(); }
        return d;
      },
      botones,
      guarda(store) { const l = guardadas(store), o = l.find(v => v.id === datos.id); if (!o) return; o.en = [round((c.x + ox) * 100) / 100, round((c.z + oz) * 100) / 100, round(c.yaw * 1000) / 1000]; escribe(store, l); },
      dispose() { barra?.remove(); view.unmodel(cuerpo); const i = place.animals.indexOf(tiro); if (i >= 0) place.animals.splice(i, 1); },
    };
  }

  return {STORE, VENTA, guardadas, compra, avanza, enMundo, tripulacion, crea};
});
