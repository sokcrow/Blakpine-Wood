/* Lumen · las criaturas de cueva dentro del juego: le da a cada cuerpo de fh-mundo-bestias-cuerpo la misma forma que tiene el de una persona,
 * para que la vista, la pelea y la memoria de lo visto las traten igual. Aquí no se dibuja nada nuevo.
 * p: la persona del mapa (beingId, seed). p.lurk: sigue escondida, posada como mueble, estalagmita o estalactita. */
(function (root) {
  'use strict';
  const {min, max, abs} = Math;
  // Alto con el que camina: lo que ocupa de verdad en un paso. El cuerpo se dibuja a su tamaño.
  const WALK = 1.5;
  function create({THREE, view, place, Paso, Basto, p, at, yaw = 0, roll, tell}) {
    const Bodies = root.FHMundoBestiasCuerpo; let here = at[1];
    // Una pata que queda sobre un hoyo se apoya a la altura del cuerpo, no en el fondo.
    const floorAt = (x, z) => { const y = place.space.floorAt(x, z, here + .8).y; return Number.isFinite(y) && abs(y - here) < .9 ? y : here; };
    const c = Bodies.create({kind: p.beingId, seed: p.seed, flat: view.flat, floorAt, ...(p.beingId === 'mimic' && {pieza: {kind: 'baul'}, hacer: view.model})}), group = c.node, chest = p.beingId === 'mimic';
    // El mímico está hecho de los muebles del mapa: se ilumina y se ve igual que ellos.
    if (chest) group.traverse(o => { o.userData.own = true; });
    view.scene.add(group); if (view.flat) group.traverse(o => { o.frustumCulled = false; });
    const b = {group, height: c.height, beast: c, armed: false, sheath: null, once: null, data: {}, girth: {}, mueble: chest, warm: 0, fade() {}, play: () => false, has: () => false, learn() {}, step() {}, speak: null, closed() {},
      feel: mood => c.feel(mood), strike: () => c.strike(), dispose: () => c.dispose()};
    const traits = Paso.traits({str: 14, dex: 12, height: min(WALK, c.height), bound: place.bound}), w = Paso.walker(place.space, traits, {at, yaw, roll, tell}); w.perks = Basto || {};
    const where = (n, out) => { const v = [w.pos[0], w.pos[1] + c.height * .5, w.pos[2]]; if (out?.set) return out.set(...v); return v; };
    // Lo que se divide se encoge a la vista; el trozo nuevo brota chico y crece hasta su tamaño.
    const body = group.children[0], H = c.height, R = c.radius, S = body?.scale.x || 1; let big = p.bud ? .25 : 1, goal = big; b.grow = k => { goal = k; };
    const fit = () => { body?.scale.setScalar(S * big); b.height = c.height = H * big; c.radius = R * big; }, resize = dt => { if (big === goal) return; big += max(-dt * 1.2, min(dt * 1.2, goal - big)); fit(); }; if (p.bud) fit();
    let roof = null, roofAt = -1;
    b.pose = (w, at, dt, far, shade) => {
      here = at[1]; if (p.lurk && roofAt < 0) { roof = place.space.roomAbove(at[0], at[1] + .3, at[2]) + .3; roofAt = 1; }
      resize(dt); group.position.set(0, 0, 0); group.rotation.y = 0; const fallen = (w.prone || 0) > .35 || !!w.lying; if (fallen !== c.down) c.play(fallen ? 'caer' : 'levantar');
      c.step(dt, {x: at[0], z: at[2], yaw: w.yaw, y: at[1], far, posado: !!p.lurk, techo: p.lurk && roof < 9 ? roof : undefined});
      if (shade) { shade.visible = group.visible && !(p.lurk && p.beingId === 'darkmantle'); shade.position.set(at[0], floorAt(at[0], at[2]) + .03, at[2]); shade.rotation.set(-Math.PI / 2, 0, 0); shade.scale.setScalar(max(.7, c.radius * 1.9)); shade.material.opacity = view.state.shadows ? .45 : 1; }
    };
    return {b, w, traits, limbs: {resume() {}, set() {}, where}, key: 'bestia-' + p.id, yard: {drop() {}, ask: () => new Promise(() => {})}, face: null, spec: null};
  }
  root.FHMundoBestiasJuego = Object.freeze({create});
})(typeof globalThis !== 'undefined' ? globalThis : this);
