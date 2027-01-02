/* Lumen · mundo sin cuadrícula — lanzar un conjuro fuera de combate: escoger cuál, decir a quién o dónde, pagar su espacio y lo que hace ahí.
 * Nada sale al aire: sin blanco no hay conjuro, y lo que lastima a alguien se pregunta antes. Qué tiene cada quien está en fh-mundo-grimorio. */
(function (root) {
  'use strict';
  const D = root.FHMundoDuelo, G = root.FHMundoGrimorio, FT = D.FT, {hypot, sin, cos, atan2, min, max, abs, round, PI} = Math, HOUR = 60;
  function create({THREE, view, place, doc, el, hud, drawer, say, I, fx, h}) {
    let aiming = null, asking = false; const lights = [], swinging = new Set();
    const me = () => h.me(), spells = () => G.of(h.hero()), look = s => s.shape ? s : h.effect(s.id), mod = () => D.hero(h.hero()).spell?.mod ?? 0;
    const chest = w => [w.pos[0], w.pos[1] + w.height * (.62 - .3 * (w.crouch || 0)), w.pos[2]], eye = () => { const w = me(), o = w.shift?.() || [0, 0, 0]; return [w.pos[0] + o[0], w.pos[1] + h.body().height * (.9 - .36 * w.crouch), w.pos[2] + o[2]]; };
    const clear = (to, skip = null) => { const a = eye(), v = [to[0] - a[0], to[1] - a[1], to[2] - a[2]], l = hypot(...v); return l < .5 || !place.space.ray(a, v.map(c => c / l), l - .35, {land: true, want: x => !x.ghost && (!skip || x.door !== skip)}); };
    const doorAt = d => [d.center[0], d.y + 1.05, d.center[2]];
    const slots = level => h.life().slots.slice(level - 1).reduce((a, b) => a + b, 0), can = s => !s.level || slots(s.level) > 0, cost = s => s.level ? `Nivel ${s.level}, quedan ${slots(s.level)}` : 'Truco';

    // ---- la lista
    function close() { if (asking) { drawer.hidden = true; asking = false; } }
    function panel(title, words, buttons, safe = false) {
      h.still(); const head = el('header'), x = el('button', '', '✕'), row = el('div', 'm-row'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = close; head.append(el('h2', '', title), x);
      for (const [text, f, {ok = true, small = '', main = false, icon = null, tone = ''} = {}] of buttons) { const b = el('button', main ? 'main' : ''); b.type = 'button'; b.disabled = !ok; if (icon) b.append(I.icon(doc, icon)); b.append(el('span', '', text)); if (small) b.append(el('small', '', small)); if (tone) b.style.setProperty('--tono', tone); b.onclick = () => { close(); f(); }; row.append(b); }
      drawer.className = 'm-panel talk m-conjuros'; drawer.setAttribute('aria-label', title); drawer.replaceChildren(head, ...(words ? [el('p', 'm-words', words)] : []), row); drawer.hidden = false; asking = true; (safe ? row.lastElementChild : row.querySelector('button:not(:disabled)') || x).focus({preventScroll: true});
    }
    const button = s => [s.name || look(s).name, () => choose(s.id), {ok: can(s), small: `${cost(s)}. ${s.use}`, icon: h.icon(look(s)), tone: h.tone(look(s))}];
    function open() { if (asking && !drawer.hidden) return close(); stop(); const list = spells(); if (!list.length) return say('No sabes ningún conjuro.', 'ya'); panel('Conjuros', '', list.map(button)); }

    // ---- apuntar: el conjuro está listo y falta decir a quién o dónde
    const bar = el('div', 'm-apunta'), words = el('p'), acts = el('div'); bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Apuntando'); bar.append(words, acts); hud.append(bar);
    function stop() { aiming = null; bar.hidden = true; hud.classList.remove('apuntando'); }
    const ASK = {persona: 'Toca a quién', puerta: 'Toca una puerta', lugar: 'Toca dónde', dano: 'Toca a quién o dónde'};
    function choose(id) {
      const s = spells().find(v => v.id === id); if (!s) return; if (!can(s)) return say('No te quedan espacios de conjuro.', 'ya'); close(); h.picked(s, look(s));
      aiming = s; words.replaceChildren(el('strong', '', look(s).name || s.name), el('span', '', `${ASK[s.blanco]} · hasta ${s.reach} pies`));
      const add = (text, f, main) => { const b = el('button', main ? 'main' : '', text); b.type = 'button'; b.onclick = f; return b; };
      acts.replaceChildren(...(s.self ? [add(s.id === 'trueno' ? 'A mi alrededor' : 'En mí', () => aim({kind: 'yo'}))] : []), add('Al frente', () => aim(front(s)), true), add('Cancelar', stop)); bar.hidden = false; hud.classList.add('apuntando');
    }
    // Lo que está más de frente, sin pasar de su alcance.
    function front(s) {
      const w = me(), far = s.reach * FT + .9, f = [sin(w.yaw), cos(w.yaw)], ahead = at => { const dx = at[0] - w.pos[0], dz = at[2] - w.pos[2], d = hypot(dx, dz) || 1; return {d, k: (dx * f[0] + dz * f[1]) / d}; };
      const pick = list => list.map(v => ({v, ...ahead(v.at)})).filter(v => v.d <= far && v.k > .6).sort((a, b) => b.k * 2 - b.d / far - (a.k * 2 - a.d / far))[0]?.v;
      if (s.blanco === 'persona' || s.blanco === 'dano') { const t = pick(h.people().map(p => ({at: chest(p.w), p})).filter(v => clear(v.at))); if (t) return {kind: 'persona', p: t.p}; }
      if (s.blanco === 'puerta' || s.id === 'taumaturgia') { const t = pick(place.doors.map(d => ({at: doorAt(d), d})).filter(v => clear(v.at, v.d))); if (t) return {kind: 'puerta', d: t.d}; }
      if (s.blanco === 'persona') return s.self ? {kind: 'yo'} : null; if (s.blanco === 'puerta') return null;
      const d = min(s.reach * FT, 7), a = [w.pos[0], w.pos[1] + 1.1, w.pos[2]], v = place.space.ray(a, [f[0], 0, f[1]], d, {land: true}), k = v ? max(.3, v.t - .2) : d, x = w.pos[0] + f[0] * k, z = w.pos[2] + f[1] * k;
      return {kind: 'lugar', at: [x, place.space.floorAt(x, z, w.pos[1] + 2).y, z]};
    }
    // Un toque en la pantalla (de 0 a 1): primero gente, luego puertas, luego el piso o la pared.
    function tap(x, y) {
      if (!aiming) return false; const s = aiming, near = (at, r) => { const q = view.screen(at); if (!q || q[2] > 1) return 9; const k = hypot((q[0] - x) * root.innerWidth, (q[1] - y) * root.innerHeight); return k < r ? k : 9; };
      const closest = list => list.map(v => ({v, k: near(v.at, 52)})).filter(v => v.k !== 9).sort((a, b) => a.k - b.k)[0]?.v;
      if (s.blanco === 'persona' || s.blanco === 'dano') { const t = closest(h.people().flatMap(p => [{at: chest(p.w), p}, {at: [p.w.pos[0], p.w.pos[1] + p.w.height * .92, p.w.pos[2]], p}, {at: [p.w.pos[0], p.w.pos[1] + p.w.height * .3, p.w.pos[2]], p}]).filter(v => clear(chest(v.p.w)))); if (t) return aim({kind: 'persona', p: t.p}), true; if (s.self && near(chest(me()), 60) !== 9) return aim({kind: 'yo'}), true; }
      if (s.blanco === 'puerta' || s.id === 'taumaturgia') { const t = closest(place.doors.flatMap(d => [.4, 1.05, 1.7].map(k => ({at: [d.center[0], d.y + k, d.center[2]], d}))).filter(v => clear(doorAt(v.d), v.d))); if (t) return aim({kind: 'puerta', d: t.d}), true; }
      if (s.blanco === 'persona' || s.blanco === 'puerta') return say(s.blanco === 'puerta' ? 'Ahí no hay puerta.' : 'Ahí no hay nadie.', 'ya'), true;
      const c = view.camera; if (!c || !THREE) return say('Usa «Al frente».', 'ya'), true; const ray = new THREE.Raycaster(); ray.setFromCamera({x: x * 2 - 1, y: 1 - y * 2}, c);
      const v = place.space.ray(ray.ray.origin.toArray(), ray.ray.direction.toArray(), 80, {land: true, want: o => !o.ghost}); if (!v) return say('Toca el suelo, una pared o a alguien.', 'ya'), true; return aim({kind: 'lugar', at: [...v.p]}), true;
    }

    // ---- ya con blanco: si se puede, qué va a pasar y si es un ataque
    const spot = t => t.kind === 'yo' ? [me().pos[0], me().pos[1] + .9, me().pos[2]] : t.kind === 'persona' ? chest(t.p.w) : t.kind === 'puerta' ? doorAt(t.d) : [t.at[0], t.at[1] + .15, t.at[2]];
    // Por qué no: nada se gasta cuando no iba a servir.
    function refuse(s, t, at) {
      const w = me(), d = hypot(at[0] - w.pos[0], at[2] - w.pos[2]), far = t.kind === 'persona' ? D.gap(d) : max(0, d - .9) / FT;
      if (t.kind !== 'yo' && !(s.id === 'trueno') && (far > s.reach + .3 || abs(at[1] - w.pos[1]) > s.reach * FT + 2)) return `Está a ${round(d / FT)} pies y llega a ${s.reach}.`;
      if (t.kind !== 'yo' && !clear(at, t.kind === 'puerta' ? t.d : null)) return 'Algo lo tapa.';
      if (s.heal && t.kind === 'yo') { const L = h.life(); if (L.hp >= L.max) return 'No tienes heridas que cerrar.'; }
      if (s.heal && t.kind === 'persona' && !h.hurtOne(t.p)) return `${h.label(t.p)} no tiene heridas.`;
      if (s.blanco === 'puerta' || s.id === 'taumaturgia' && t.kind === 'puerta') { if (t.kind !== 'puerta') return 'Apunta a una puerta.'; if (s.id === 'abrir') return t.d.locked ? '' : 'Esa puerta no tiene llave.'; if (t.d.locked) return 'Tiene llave: esto no la abre.'; if (t.d.busy || t.d.spin) return 'Alguien la está moviendo.'; }
      return '';
    }
    function aim(t) {
      const s = aiming; if (!s) return; if (!t) return say('No hay nada al frente.', 'ya'); const at = spot(t), why = refuse(s, t, at); if (why) return say(why, 'ya'); stop();
      if (!s.harm) return run(s, t);
      const w = me(), people = h.people().map(p => ({pos: p.w.pos, who: p})), area = G.reached(s.id, w.pos, at, people), hit = [...new Set([...(t.kind === 'persona' ? [t.p] : []), ...area])];
      if (!hit.length) return run(s, t, hit);
      sure(look(s).name, hit, () => run(s, t, hit));
    }
    // Antes de lastimar a alguien se pregunta, y «no» es lo que queda bajo el dedo: un toque de más no empieza una pelea.
    function sure(title, hit, go) { const names = hit.map(h.label); panel(title, `Vas a atacar a ${names.length > 1 ? names.slice(0, -1).join(', ') + ' y ' + names.at(-1) : names[0]}. Empieza una pelea.`, [['Atacar', go, {main: true}], ['Mejor no', () => {}]], true); }
    function run(s, t, hit = []) {
      const e = look(s), w = me(); if (!w || w.mode !== 'ground') return say('Así no puedes conjurar.', 'ya');
      if (!h.ready(() => run(s, t, hit))) return;
      // Lo que se mueve pudo cambiar mientras sacabas el foco.
      const at = spot(t), why = refuse(s, t, at); if (why) return say(why, 'ya');
      if (hit.length && h.attack(hit, s)) return;
      const paid = h.life().pay(s.level); if (paid === false) return say('No te quedan espacios de conjuro.', 'ya');
      h.throw(e, at, () => land(s, t, at), t.kind === 'yo' && s.id !== 'trueno'); h.spent(s);
    }
    const toggle = (d, boom) => { const w = d.open ? -Math.sign(d.angle) : d.only || -d.side(me().pos); if (!d.open) d.way = 0; d.thrower = null; d.spin = w * (boom ? 3.6 : 2); swinging.add(d); };
    function land(s, t, at) {
      const name = look(s).name || s.name;
      if (s.heal) { const n = G.heal(s, mod(), h.die); if (t.kind === 'persona') return h.mend(t.p, n); const L = h.life(), was = L.hp; if (L.cursed) return say('Una maldición no deja que cierren tus heridas. Se quita al dormir la noche.', 'bad', {short: 'Maldito'}); L.hp = min(L.max, L.hp + n); h.vital(); return say(`${name}: recuperas ${L.hp - was} PG.`, 'good'); }
      if (s.id === 'luz') { lit(t.kind === 'yo' ? null : at); return say(t.kind === 'yo' ? 'Tu equipo brilla: luz clara a 20 pies y tenue otros 20, por una hora.' : 'Queda una luz ahí por una hora.', 'good', {short: 'Luz'}); }
      if (s.id === 'abrir') { t.d.cancelDeferred(); t.d.locked = false; h.noise({at: doorAt(t.d), r: 30, what: 'golpe'}); h.forced(t.d); return say('El cerrojo salta con un golpe que se oye en toda la calle.', 'good', {short: 'Sin llave'}); }
      if (t.kind === 'puerta') { const was = t.d.open; toggle(t.d, s.id === 'taumaturgia'); return say(was ? 'La puerta se cierra.' : 'La puerta se abre sola.', 'good'); }
      if (s.id === 'taumaturgia') { h.noise({at: [...me().pos], r: 22, what: 'grito'}); return say('Tu voz truena. Todos voltean.', 'good'); }
      if (s.harm) { h.noise({at: [...at], r: s.id === 'trueno' ? 30 : s.level ? 20 : 11, what: 'golpe'}); }
    }
    // La luz: la tuya te sigue; la otra se queda donde la pusiste. Volver a lanzarla mueve la anterior.
    function drop(i) { const l = lights.splice(i, 1)[0]; if (l.mesh) { view.scene.remove(l.mesh); l.mesh.geometry.dispose(); l.mesh.material.dispose(); } }
    function lit(at) {
      while (lights.length) drop(0); const l = {p: at ? [at[0], at[1] + .25, at[2]] : [0, 0, 0], tone: [.74, .82, 1], on: true, bright: 20 * FT, dim: 40 * FT, carried: true, until: h.minute() + HOUR, follow: !at};
      if (THREE && view.scene && !view.flat) { l.mesh = new THREE.Mesh(new THREE.SphereGeometry(.06, 10, 8), new THREE.MeshBasicMaterial({color: 0xdfe9ff, fog: false})); view.scene.add(l.mesh); }
      lights.push(l); follow(l);
    }
    function follow(l) { if (l.follow) { const w = me(), s = h.body().height; l.p = [w.pos[0] + cos(w.yaw) * .34, w.pos[1] + s * .93, w.pos[2] - sin(w.yaw) * .34]; } l.mesh?.position.set(...l.p); }
    function step(dt) { for (const d of swinging) { d.tick(dt); if (!d.spin) swinging.delete(d); } if (aiming && (h.fighting() || me()?.mode !== 'ground')) stop(); for (let i = lights.length - 1; i >= 0; i--) if (h.minute() >= lights[i].until) { drop(i); say('Tu luz se apaga.'); } else follow(lights[i]); }
    return {open, choose, tap, step, stop, close, sure, ask: (title, words, list) => panel(title, words, list, false), button, spells, get asking() { return asking && !drawer.hidden; }, confirm: () => aiming ? (aim(front(aiming)), true) : false, get aiming() { return aiming?.id || null; }, get lamps() { return lights; }, dispose() { while (lights.length) drop(0); bar.remove(); }};
  }
  root.FHMundoLanzar = Object.freeze({create});
})(typeof window !== 'undefined' ? window : globalThis);
