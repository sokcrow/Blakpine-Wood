/* Lumen · mundo sin cuadrícula — qué quiere cada quien y con cuánta urgencia.
 * La rutina, volver a casa de noche o con lluvia, ir a ver un ruido, perseguir a quien se esconde. Decide a dónde; el cómo lo resuelve fh-mundo-ruta con su hoja:
 * con calma se camina y se abren puertas; con necesidad (perseguir, huir) también se saltan bardas, se entra por la ventana y se escala, si se puede. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory(typeof module === 'object' && module.exports ? require('./fh-mundo-ruta.js') : root.FHMundoRuta));
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoVida = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Ruta) {
  'use strict';
  const {hypot, abs, atan2, PI} = Math;
  // Las hojas del SRD 5.1 (CC-BY-4.0), solo lo que toca al movimiento. Las de una prueba se comparan con el bestiario completo.
  const SHEETS = Object.freeze({
    commoner: {str: 10, dex: 10}, guard: {str: 13, dex: 12}, skeleton: {str: 10, dex: 14}, bandit: {str: 11, dex: 12}, thug: {str: 15, dex: 11}, scout: {str: 11, dex: 14, stealth: 2}, spy: {str: 10, dex: 15, stealth: 1, tools: 1}, noble: {str: 11, dex: 12}, veteran: {str: 16, dex: 13, athletics: 1}, 'bandit-captain': {str: 15, dex: 16, athletics: 1}, zombie: {str: 13, dex: 6, speed: 20}, ghoul: {str: 13, dex: 15}
  });
  const sheet = p => ({...(SHEETS[p.beingId] || {}), ...(p.sheet || {})}), NOTICE = 9, NIGHT = 1152 + 25, DAWN = 342 + 15;
  const turn = (a, b) => (((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI;

  /* p.w es su cuerpo. now(): {me, seen, bare, sneak, minutes, fall, cold} — lo que pasa alrededor en este momento. say(texto, tono): lo que dice en voz alta. */
  function mind(p, place, {say = () => {}} = {}) {
    const w = p.w, who = w.who, home = p.home === undefined ? null : place.houses[p.home], keys = d => !!home && d.house === home; w.keys = keys;
    const m = Ruta.map(place.space, who), pilot = Ruta.pilot(w, m, {hands: p.hands !== false, keys, tidy: true}), start = [w.pos[0], w.pos[2]], yaw = p.yaw || 0; let want = 'rutina', leg = 0, wait = 0, wet = 0, dry = 9, lost = 0, calm = 0, close = 0, ripe = 0, asked = 0, place0 = null, told = false, look = 0, base = 0, stood = 0;
    // Dónde se queda en su casa: piso libre, lejos de la puerta, no encima de la mesa.
    const nest = home && (() => { let best = null, top = -1; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = home.center[0] + i * .5, z = home.center[1] + j * .5, y = home.y; if (place.within(x, z, y + .5) !== home || abs(place.space.floorAt(x, z, y + 1.6).y - y) > .25 || m.stand(x, y, z) !== 1) continue; const s = Math.min(3, ...place.space.doors.filter(d => d.house === home).map(d => hypot(x - d.center[0], z - d.center[2]))) - hypot(i, j) * .1; if (s > top) { top = s; best = [x, y, z]; } } return best || [home.center[0], home.y, home.center[1]]; })();
    const go = (x, z, o = {}) => pilot.go([x, z, o.y ?? place.space.floorAt(x, z, o.from ?? 1e9).y], o), far = q => hypot(q[0] - w.pos[0], q[2] - w.pos[2]);
    const set = s => { if (want === s) return; want = s; pilot.stop(); wait = look = ripe = 0; place0 = null; }, inside = () => !!home && place.within(w.pos[0], w.pos[2], w.pos[1] + .5) === home;
    const me = {pilot, map: m, get want() { return want; }, get chasing() { return want === 'persigue' || want === 'busca'; }};
    // Oyó algo fuerte: si está de guardia, va a ver.
    me.hear = e => { if (!p.watch || me.chasing || e.r < NOTICE || far(e.at) < 1.3) return; set('curiosea'); place0 = [...e.at]; wait = .9; told = false; };
    me.scare = from => { if (p.watch) { alarm(from); return; } if (home) { p.back = 0; set('huye'); wait = .25; } };
    function alarm(at) { if (want !== 'persigue') { set('persigue'); say('¡Alto ahí!', 'bad'); } place0 = [...at]; lost = calm = 0; ripe = 0; }
    const scan = dt => { if (!look) base = w.yaw; look += dt; w.yaw += turn(w.yaw, base + Math.sin(look * 1.1) * 1.25) * Math.min(1, dt * 2.5); };

    // Devuelve los controles de este paso; null: que haga lo que ya hacía (platicar, mirar).
    me.step = (dt, now) => {
      const night = now.minutes >= NIGHT || now.minutes < DAWN, foe = now.me; if (now.fall > .12) { wet += dt; dry = 0; } else { dry += dt; if (dry > 5) wet = 0; }
      if (p.watch) {
        // Lo que lo mueve: quien anda a escondidas, o con el arma desnuda sin guardarla.
        if (!me.chasing && now.seen && (now.sneak || now.bare)) ripe += dt; else ripe = Math.max(0, ripe - dt * .5); if (!me.chasing && ripe > (now.sneak ? .4 : 2.2)) alarm(foe.pos);
      } else if (home && want !== 'huye') { const shelter = night || wet > 1.2; if (shelter && want !== 'casa') set('casa'); else if (!shelter && want === 'casa' && dry > 5) set('rutina'); }

      if (want === 'persigue') {
        const d = far(foe.pos), level = abs(foe.pos[1] - w.pos[1]) < 1; if (now.seen) { lost = 0; place0 = [...foe.pos]; } else lost += dt; if (now.seen && !now.bare && !now.sneak && d < 7) calm += dt; else calm = 0;
        if (calm > 1.6) { say('Así está mejor. Circula.', 'good'); set('rutina'); wait = 1.5; return {}; } if (lost > 2.5 && (!pilot.busy || lost > 14)) { set('busca'); say('¿Dónde te metiste?'); return {}; }
        if (now.seen && d < 1.9 && level && w.mode === 'ground') { pilot.stop(); close += dt; if (close > .3 && !told) { told = true; say(now.bare ? 'Guarda esa arma. No lo repito.' : 'De pie, y a la vista.', 'bad'); } w.yaw += turn(w.yaw, atan2(foe.pos[0] - w.pos[0], foe.pos[2] - w.pos[2])) * Math.min(1, dt * 7); return {}; } close = 0; if (d > 4) told = false;
        asked -= dt; const g = pilot.goal, target = place0, moved = !g || hypot(g[0] - target[0], g[2] - target[2]) > (d > 8 ? 2 : .9) || abs(g[1] - target[1]) > 1; if ((moved || !pilot.busy && pilot.state !== 'espera' && d > 2) && asked <= 0) { asked = pilot.state === 'cerca' || pilot.state === 'fallo' ? 2 : .5; go(target[0], target[2], {y: place.space.floorAt(target[0], target[2], target[1] + .4).y, need: true, run: d > 5 || foe.speed > 1.8, near: 1}); }
        // Hasta aquí llega: no tiene cómo subir. Se queda vigilando.
        if (pilot.state === 'cerca' || pilot.state === 'fallo') { stood += dt; w.yaw += turn(w.yaw, atan2(foe.pos[0] - w.pos[0], foe.pos[2] - w.pos[2])) * Math.min(1, dt * 5); if (stood > .8 && stood - dt <= .8) say(foe.pos[1] - w.pos[1] > 1 ? '¡Baja de ahí!' : '¡Sal de ahí!', 'bad'); } else if (stood) stood = Math.max(0, stood - dt * .3); return pilot.drive(dt);
      }
      if (want === 'busca') { wait += dt; scan(dt); if (now.seen && (now.sneak || now.bare)) alarm(foe.pos); else if (wait > 5) { say('Habrá sido el viento.'); set('rutina'); look = 0; } return {}; }
      if (want === 'curiosea') { if (wait > 0) { wait -= dt; if (wait <= 0) go(place0[0], place0[2], {y: place.space.floorAt(place0[0], place0[2], place0[1] + .4).y, near: 1.3}); return {}; } if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); scan(dt); if (look > 4.5) { look = 0; set('rutina'); } return {}; }
      if (want === 'casa' || want === 'huye') {
        if (wait > 0) { wait -= dt; return {}; } if (pilot.state === 'quieto' && !(inside() && far(nest) < .8)) go(nest[0], nest[2], {y: nest[1], need: want === 'huye', run: want === 'huye' || now.fall > .12 && !inside()}); else if (pilot.state === 'fallo' || pilot.state === 'cerca') { pilot.stop(); wait = 6; }
        if (pilot.state === 'llego' && want === 'huye') { stood += dt; if (stood > 18) { stood = 0; set('rutina'); } return {}; } return pilot.busy || pilot.state === 'espera' ? pilot.drive(dt) : {};
      }
      if (now.talking) { return w.mode === 'ground' ? {} : pilot.drive(dt); } if (wait > 0) { wait -= dt; return {}; }
      if (p.path) {
        if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); if (pilot.state === 'llego' || pilot.state === 'cerca' || pilot.state === 'fallo') { pilot.stop(); leg = (leg + 1) % p.path.length; wait = p.path[leg].pause ?? (p.brisk ? .5 : 1.6); return {}; }
        const t = p.path[leg]; go(t[0], t[1], {y: t[2] === undefined ? undefined : place.space.floorAt(t[0], t[1], t[2]).y, need: !!p.brisk, run: !!p.brisk, pace: .62}); return pilot.drive(dt);
      }
      // Quien no tiene ronda regresa a su sitio.
      if (pilot.busy || pilot.state === 'espera') return pilot.drive(dt); if (hypot(w.pos[0] - start[0], w.pos[2] - start[1]) > .6) { if (pilot.state === 'cerca' || pilot.state === 'fallo') { wait = 5; pilot.stop(); return {}; } go(...start, {pace: .7}); return pilot.drive(dt); } if (pilot.state !== 'quieto') { pilot.stop(); } if (abs(turn(w.yaw, yaw)) > .1 && !p.behind) w.yaw += turn(w.yaw, yaw) * Math.min(1, dt * 3); return {};
    }; return me;
  }
  return {SHEETS, sheet, mind};
});
