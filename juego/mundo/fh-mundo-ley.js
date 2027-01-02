/* Lumen · tomar lo ajeno: quién te vio, quién lo nota después, y qué hace la guardia.
 * Si alguien te mira, Juego de manos contra su Percepción pasiva. Si nadie mira, te lo llevas; el dueño lo descubre al volver, y denuncia sin atribuir culpas por cercanía.
 * Los arcones están junto a la cama de cada quien. Se abren con maña (CD 13) o a golpes (CD 15 y mucho ruido). Los bienes están en fh-mundo-bienes. */
(function (root) {
  'use strict';
  const {hypot, sin, cos, abs, floor, PI} = Math, C = root.FHMundoCosas, T = root.FHMundoRutina, B = root.FHMundoBienes;
  function create({view, place, map, people, bienes, market, hogar, el, hud, drawer, say, h}) {
    const chests = [], NEAR = 14; let node = null, key = '', wait = 0, ask = null, calm = 0;
    // El arcón, pegado a la cama y contra la pared: sin tapar el paso.
    for (const id in bienes.all) {
      const p = people.find(q => q.id === id), H = place.houses.find(v => v.id === p?.home), bed = place.seats.filter(s => s.kind === 'acuesta' && s.house === H)[p?.bed || 0]; if (!H || !bed) continue; let best = null, top = -1e9; const y = bed.y;
      for (let r = .8; r <= 1.7; r += .15) for (let i = 0; i < 16; i++) { const a = i * PI / 8, x = bed.at[0] + sin(a) * r, z = bed.at[1] + cos(a) * r, f = place.space.floorAt(x, z, y + .5).y; if (abs(f - y) > .12 || place.within(x, z, f + .5) !== H) continue; if ([[.3, 0], [-.3, 0], [0, .3], [0, -.3]].some(([u, v]) => abs(place.space.floorAt(x + u, z + v, f + 1).y - f) > .04) || chests.some(c => hypot(c.at[0] - x, c.at[1] - z) < .8 && abs(c.y - f) < 1) || Object.values(place.spots).some(s => hypot(s.at[0] - x, s.at[1] - z) < .7)) continue;
        let wall = 0, yaw = 0; for (let k = 0; k < 4; k++) { const d = H.yaw + k * PI / 2, hit = place.space.ray([x, f + .3, z], [sin(d), 0, cos(d)], .5); if (hit) { wall++; yaw = d + PI; } } const door = Math.min(9, ...place.doors.filter(d => d.house === H).map(d => hypot(d.hinge[0] - x, d.hinge[1] - z))), s = wall * 2 - r + Math.min(1.5, door); if (door > 1.1 && s > top) { top = s; best = {id, p, H, at: [x, z], y: f, yaw}; } }
      if (best) chests.push(best);
    }
    const inside = () => { const m = h.me().pos; return place.within(m[0], m[2], m[1] + .5); }, now = () => h.minute();
    function draw() { const H = inside(), list = H ? chests.filter(c => c.H === H) : [], k = list.map(c => c.id + bienes.all[c.id].abierta).join(); if (k === key) return; key = k; if (node) view.unmodel(node); node = null; if (list.length) node = view.model(list.flatMap(c => C.put([C.slab(.56, .26, .36, 'caja', {tint: '#c79a68'}), C.slab(.58, .09, .38, 'caja', {at: [0, .26, 0], tint: '#a3784b', ...(bienes.all[c.id].abierta && {tip: -.5})}), ...[-.18, .18].map(x => C.slab(.05, .36, .39, 'fierro', {at: [x, 0, 0]})), C.slab(.08, .09, .03, 'laton', {at: [0, .2, .19]})], {x: c.at[0], y: c.y, z: c.at[1], yaw: c.yaw}))); }
    const chest = () => { const m = h.me(), H = inside(); if (!H) return null; for (const c of chests) { if (c.H !== H || abs(c.y - m.pos[1]) > .8) continue; const dx = c.at[0] - m.pos[0], dz = c.at[1] - m.pos[2], d = hypot(dx, dz); if (d < 1.3 && (dx * sin(m.yaw) + dz * cos(m.yaw)) / (d || 1) > .65) return {what: 'arca', chest: c}; } return null; };
    // Quién está mirando ahora mismo.
    const eyes = () => { const m = h.me().pos; return people.filter(p => p.day && sees(p) && hypot(p.w.pos[0] - m[0], p.w.pos[2] - m[2]) < NEAR); }, passive = p => p.passive || 10 + floor(((p.wits?.wis ?? 10) - 10) / 2);
    const first = p => h.label(p);
    const cases = bienes.cases;
    const plazo = 3 * 1440, aviso = 60; // minutos del reloj del mundo
    const post = place.doors.find(d => d.house?.id === 'cuartel' && !d.room);
    const clear = (a, b) => {
      const delta = b.map((v,i) => v - a[i]), d = hypot(...delta);
      return d < .1 || !place.space.ray(a, delta.map(v => v/d), d-.05);
    };
    const eye = p => [p.w.pos[0], p.w.pos[1] + (p.w.height || 1.7)*.88, p.w.pos[2]];
    function sees(p) {
      const m = h.me();
      return p.saw && p.w && !p.mind?.asleep && !h.lost(p) &&
        clear(eye(p), [m.pos[0],m.pos[1]+(m.sneak ? .64 : 1.15),m.pos[2]]);
    }
    function report(p, value, witness = false, goods = []) {
      const file = {owner:p.id, value, witness, goods, state:'pendiente', found:now()};
      cases.push(file);
      if (cases.length > 60) {
        const old = cases.findIndex(c => c.state === 'cerrado' || c.state === 'pagado');
        if (old >= 0) cases.splice(old,1);
      }
      h.note(p.name + (witness ? ' vio el intento de robo.' : ' encontró un faltante. No conoce al responsable.'));
      h.keep();
    }
    // Atacar a alguien. witness: quién lo vio o lo sufrió; value: lo grave que fue. Se denuncia como lo demás y no se olvida.
    function crime(witness, value) { const file = {owner: witness.id, value, witness: true, goods: [], state: 'pendiente', found: now(), kind: 'agresion'}; cases.push(file); h.note(witness.name + ' sabe que atacaste a alguien.'); h.keep(); return file; }
    // Fue a más: sube la cuenta, y si ya te habían identificado se cobra la diferencia.
    function worsen(file, value) { if (!file || !(value > file.value) || ['pagado', 'cerrado'].includes(file.state)) return; if (file.state === 'identificado') bienes.charge(value - file.value); file.value = value; h.keep(); }
    // Un guardia lo sabe de primera mano: ya te identificaron.
    function identify(file, g) { if (!file || !['pendiente', 'investigando'].includes(file.state)) return false; file.state = 'identificado'; file.guard = g.id; file.filed = now(); const fine = bienes.charge(file.value); h.happen('agresion', 'La guardia sabe que atacaste a alguien. Multa de ' + T.coins(fine) + '.', [g.id]); h.keep(); return true; }
    // Un asalto al viajero también puede denunciarse, sin revelar quién ganó el combate.
    function asalto() {
      cases.push({owner:'viajero', state:'pendiente', found:now()});
      h.keep();
    }
    function denuncia(g) {
      const c = cases.find(v => v.owner === 'viajero' && v.state === 'pendiente');
      if (!g) return !!c;
      if (!g.watch || !c) return 'No queda ninguna denuncia por registrar.';
      c.state = 'investigando';
      c.filed = now();
      c.until = c.filed + plazo;
      h.happen('robo.denuncia', 'La guardia recibe tu denuncia.', [g.id]);
      h.keep();
      return 'Queda registrado. Buscaremos testigos durante tres días.';
    }
    // La coincidencia de tipo no basta: solo si todas las unidades que lleva
    // provienen del robo a este comerciante puede reconocer la que le ofrece.
    function reconoce(p, good) {
      const n = market.bag[good] || 0;
      if (!n || !(bienes.loot[p.shop]?.[good] >= n)) return false;
      const record = bienes.thefts.find(t => t.from === p.shop && t.good === good && !t.presented);
      if (!record) return true;
      record.presented = record.known = true;
      let file = cases.find(v => v.owner === p.id && v.goods?.includes(good) &&
        (v.state === 'pendiente' || v.state === 'investigando'));
      if (!file) {
        report(p, T.GOODS[good].cost, false, [good]);
        file = cases[cases.length - 1];
      }
      file.proof = good;
      file.state = 'pendiente';
      investigate(now());
      h.keep();
      return true;
    }
    function conoce(g) {
      return !!bienes.fine && g.watch && cases.some(c => c.state === 'identificado' &&
        (c.guard === g.id || now() >= c.filed + aviso));
    }
    function investigate(minute) {
      for (const c of cases) {
        if (c.state === 'marca') {
          const resident = people.find(p => p.home === c.home && p.w && !p.mind?.asleep &&
            !h.lost(p) && hypot(...p.w.pos.map((v,i)=>v-c.at[i])) < 3 &&
            clear(eye(p), [c.at[0],c.at[1]+1,c.at[2]]));
          if (!resident) continue;
          Object.assign(c,{owner:resident.id,state:'pendiente',value:0,goods:[],damage:true});
          h.voice(resident,'Alguien forzó el cierre. Voy a avisar a la guardia.', 'voz');
          h.keep();
        }
        if (!['pendiente','investigando'].includes(c.state)) continue;
        if (c.owner === 'viajero') {
          if (c.state === 'investigando' && minute >= c.until) {
            c.state = 'cerrado';
            const message = 'El cuartel cerró tu denuncia sin pruebas. No recuperaron tus pertenencias.';
            say(message, 'ya');
            h.happen('robo.archivado', message, []);
            h.keep();
          }
          continue;
        }
        const p = people.find(v => v.id === c.owner);
        if (!p) continue;
        if (c.state === 'investigando') {
          if (minute < c.until) continue;
          c.state = 'cerrado';
          const msg = c.damage ? 'Se archivó la denuncia por daños sin identificar al responsable.' : 'La guardia te informa que no hubo testigos ni pruebas. No pudimos recuperar tus pertenencias.';
          h.happen('robo.archivado', 'El cuartel notifica a ' + p.name + ' el cierre sin pruebas.', [p.id]);
          h.note('Aviso del cuartel para ' + p.name + ': ' + msg);
          if (p.w && p.b && !p.mind?.asleep) h.voice(p, c.damage ? msg : 'Me llegó el aviso del cuartel. No recuperaron lo mío.', 'ya');
          h.keep();
          continue;
        }
        if (!p.w || p.mind?.asleep || h.lost(p)) continue;
        const guard = people.find(g => g.watch && g.w && !g.mind?.asleep && !h.lost(g) &&
          hypot(...eye(g).map((x,i) => x-eye(p)[i])) < 3 && clear(eye(g),eye(p)));
        const q = p.w.pos;
        const atPost = post && hypot(q[0]-post.center[0], q[1]-post.y, q[2]-post.center[1]) < 2.4 &&
          clear(eye(p), post.handle(post.face(q)));
        if (!guard && !atPost && !p.watch) {
          if (post && !p.reportTo && minute >= (p.reportRetry || 0)) p.reportTo = [post.center[0],post.y,post.center[1]];
          continue;
        }
        p.reportTo = null;
        c.filed = minute;
        if (c.witness || c.proof) {
          c.state = 'identificado';
          c.guard = p.watch ? p.id : guard?.id;
          const fine = bienes.charge(c.value);
          const why = c.proof ? 'Intentaste venderle al dueño su mercancía robada.' : c.kind === 'agresion' ? 'Un testigo te vio atacar a alguien.' : 'Un testigo directo te identificó.';
          h.happen(c.kind === 'agresion' ? 'agresion' : 'robo.visto', why + ' Multa de ' + T.coins(fine) + '.', [p.id]);
        } else {
          c.state = 'investigando';
          c.until = minute + plazo;
          h.happen('robo.denuncia', p.name + (c.damage ? ' denunció una cerradura forzada.' : ' denunció un robo sin identificar al responsable.'), [p.id]);
        }
        h.keep();
      }
    }
    function lockMenu(e, attempt) {
      if (!drawer.hidden || h.busy()) return;
      h.still();
      const actor = h.me(), kit = () => market.bag.ganzuas > 0;
      const run = pick => {
        drawer.hidden = true;
        if (actor !== h.me() || h.busy() || (pick && !kit())) return;
        const witness = eyes().sort((a,b) => Number(b.watch)-Number(a.watch))[0];
        const ok = attempt(pick);
        if (ok == null) return say('Acércate y mira de nuevo la cerradura.');
        const at = [...actor.pos];
        h.noise({at, r: pick ? 2 : 14, what:'golpe'});
        if (witness) caught(witness,100);
        else if (ok && !pick) {
          const home = (e.door || e.shutter).house?.id;
          if (home && !cases.some(c => c.state === 'marca' && c.home === home))
            cases.push({home, at, state:'marca', found:now()});
        }
        h.keep();
      };
      const s = h.sheet(), bonus = n => n >= 0 ? '+' + n : String(n);
      panel(e.door ? 'Puerta con llave' : 'Postigo cerrado',
        'CD ' + e.dc + ' · Forzar hace ruido y puede dejar marcas. ' +
        (kit() ? 'La ganzúa es discreta.' : 'Para usar ganzúa necesitas un kit de ladrón.'),
        [['Forzar ' + bonus(s.athletics), () => run(false)],
         ['Ganzúa ' + bonus(s.tools ?? s.D), () => run(true), kit()]]);
    }
    function caught(p, value) {
      h.voice(p, '¡Ladrón! ¡Guardia!', 'bad');
      p.b?.feel('enojo', 2);
      for (const g of people) if (g.watch && g.w && g.mind && g !== p && hypot(...eye(g).map((x,i)=>x-eye(p)[i])) < 16)
        g.mind.hear({at:[...p.w.pos], r:16, what:'grito'});
      report(p, value, true);
      investigate(now());
      calm = 2;
    }
    // Intentar llevarse algo. value: lo que vale. take(): lo toma de verdad.
    function lift(value, take, what) { const seen = eyes(); if (seen.length) { const p = seen.sort((a, b) => passive(b) - passive(a))[0], dc = passive(p), d = h.roll(), t = d + h.hands(), ok = d === 20 || d > 1 && t >= dc; say(`Juego de manos: ${t} contra CD ${dc}. ${ok ? `Nadie notó nada: ${what}.` : 'Te vieron.'}`, ok ? 'good' : 'bad', {die: {n: t, dc, ok, name: 'Juego de manos'}}); if (!ok) { caught(p, value); return false; } } const ok = take(); if (ok && !seen.length) say(`Te llevas ${what}. Nadie te vio.`, 'ya', {short: what}); h.stow(); h.keep(); return ok; }
    const give = (g, n = 1) => { market.bag[g] = (market.bag[g] || 0) + n; }, fits = g => (h.room?.(g, 1) ?? 1) > 0 || (say('No te cabe.', 'bad'), false);
    const food = (home, f) => market && fits(f.good) && lift(T.GOODS[f.good].cost, () => bienes.takeFood(home, f.good, f.sal, now()) && (give(f.good), true), T.GOODS[f.good].name.toLowerCase());
    const shelf = (shop, good) => market && !T.GOODS[good].now && fits(good) && lift(T.GOODS[good].cost, () => bienes.takeShelf(shop, good, market, now()) && (give(good), true), T.GOODS[good].name.toLowerCase());
    function panel(title, text, acts) { const head = el('header'), x = el('button', '', '✕'), row = el('div', 'm-row'); x.type = 'button'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { drawer.hidden = true; }; head.append(el('h2', '', title), x); for (const [t, f, ok = true] of acts) { const b = el('button', '', t); b.type = 'button'; b.disabled = !ok; b.onclick = f; row.append(b); } drawer.className = 'm-panel talk'; drawer.setAttribute('aria-label', title); drawer.replaceChildren(head, el('p', 'm-words', text), row); drawer.hidden = false; x.focus({preventScroll: true}); }
    function peek(c) {
      const o = bienes.all[c.id], title = `Arcón · ${first(c.p)}`; if (!o.abierta) { const S = h.sheet(), pick = h.hands(), test = (name, bonus, dc, loud) => { drawer.hidden = true; const seen = eyes()[0]; if (seen) return caught(seen, 100); const d = h.roll(), t = d + bonus, ok = d === 20 || d > 1 && t >= dc; h.pass(1); if (loud) h.noise(12); say(`${name}: ${t} contra CD ${dc}. ${ok ? 'Se abre.' : 'No cede.'}`, ok ? 'good' : 'bad', {die: {n: t, dc, ok, name}}); if (ok) { bienes.open(c.id); h.keep(); peek(c); } }; return panel(title, 'Tiene llave.', [[`Abrir con maña · CD ${B.LOCK}`, () => test('Juego de manos', pick, B.LOCK, false)], [`Forzar · CD ${B.FORCE}`, () => test('Atletismo', S.athletics || 0, B.FORCE, true)]]); }
      const l = Object.keys(o.cosas), text = [o.arca && T.coins(o.arca), ...l.map(g => T.GOODS[g].name.toLowerCase())].filter(Boolean).join(', '); panel(title, text ? text[0].toUpperCase() + text.slice(1) + '.' : 'Está vacío.', text ? [['Llevarte todo', () => { drawer.hidden = true; lift(o.arca + bienes.worth(l.map(good => ({good}))), () => { const g = bienes.takeChest(c.id, now()); if (!g) return false; market.purse += g.coins; for (const k in g.bag) give(k, g.bag[k]); h.reach?.([c.at[0], c.y + .3, c.at[1]], {good: Object.keys(g.bag)[0] || null}); return true; }, text); }]] : []);
    }
    // El dueño volvió y miró. Si alguien te vio rondando por ahí a esa hora, ya saben quién fue.
    function noticed(p, list) {
      h.voice(p, list.some(t => t.owner) ? '¡Me vaciaron el arcón!' : 'Aquí faltan cosas. Voy a denunciarlo.', 'bad');
      p.b?.feel('enojo', 2);
      report(p, bienes.worth(list), false, list.map(t => t.good));
    }
    // La guardia te alcanzó: pagas, vas al calabozo o corres.
    function arrest(g, {given = false} = {}) {
      if (!bienes.fine || ask) return;
      ask = el('section', 'm-panel talk'); const row = el('div', 'm-row'), hot = bienes.stolen(market.bag), names = Object.keys(hot).map(k => T.GOODS[k].name.toLowerCase()).join(', '), done = () => { ask.remove(); ask = null; }, add = (t, ok, f) => { const b = el('button', '', t); b.type = 'button'; b.disabled = !ok; b.onclick = () => { done(); f(); h.keep(); }; row.append(b); }, back = () => { for (const k in hot) { market.bag[k] -= hot[k]; if (!(market.bag[k] > 0)) delete market.bag[k]; } bienes.clear(); h.stow(); };
      h.still(); add(`Pagar ${T.coins(bienes.fine)}`, market.purse >= bienes.fine, () => { market.purse -= bienes.fine; back(); say(names ? 'Pagas la multa y devuelves lo ajeno.' : 'Pagas la multa.', 'good', {short: 'Asunto arreglado'}); }); add('Calabozo · 8 h', true, () => { back(); h.jail(480); }); if (!given) { add('Correr', true, () => { calm = 9; }); if (h.resist) add('Resistir', true, () => { calm = 9; h.resist(g); }); } ask.setAttribute('role', 'dialog'); ask.setAttribute('aria-label', 'La guardia'); ask.append(el('header')); ask.firstChild.append(...[root.FHMundoMarco?.portrait(root.document, g.face)].filter(Boolean), el('h2', '', first(g))); ask.append(...(names ? [el('p', 'm-words', `Quiere de vuelta: ${names}.`)] : []), row); hud.append(ask); h.hold(g, given ? 'Bien. Así se evita lo peor.' : 'Tú. Sabemos lo que hiciste.'); row.querySelector('button:not(:disabled)')?.focus({preventScroll: true});
    }
    function step(dt) {
      calm = Math.max(0, calm - dt); if ((wait -= dt) > 0) return; wait = .3; draw(); const m = h.me(), minute = now(); investigate(minute);
      if (!bienes.fine || ask || calm > 0 || h.busy()) return; for (const g of people) if (conoce(g) && sees(g) && m.mode === 'ground' && hypot(g.w.pos[0] - m.pos[0], g.w.pos[2] - m.pos[2]) < 2.6) return arrest(g);
    }
    return {step, lockMenu, investigate, report, crime, worsen, identify, arrest, caught, jail: () => { for (const c of cases) if (c.state === 'identificado') c.state = 'pagado'; bienes.clear(); h.jail(480); }, reconoce, conoce, asalto, denuncia, chests, chest, peek, food, shelf, noticed, eyes, get asking() { return !!ask; }, get wanted() { return bienes.fine; }, mine: (shop, good) => bienes.loot[shop]?.[good] > 0, dispose() { if (node) view.unmodel(node); }};
  }
  root.FHMundoLey = Object.freeze({create});
})(typeof window !== 'undefined' ? window : globalThis);
