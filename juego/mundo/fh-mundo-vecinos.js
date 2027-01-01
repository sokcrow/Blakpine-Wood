/* Lumen · los vecinos de las casas que nadie escribió a mano: familias, oficio, día, alma. Siempre los mismos en el mismo pueblo.
 * Existen aunque no los veas: ganan, compran, comen y notan si algo les falta. Solo tienen cuerpo mientras andas cerca (fh-mundo-juego).
 * Puro: ni cuerpos ni dibujo. Raza por casa, dos adultos cuando mucho: una cama por persona. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, api = Object.freeze(factory(node ? require('./fh-mundo-rutina.js') : root.FHMundoRutina, node ? require('../rules/dnd/fh-dnd-soul.js') : root.FHDndSoul));
  if (node) module.exports = api;
  root.FHMundoVecinos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Rutina, Soul) {
  'use strict';
  const {floor, hypot, min, max} = Math;
  const dice = text => { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return () => { h = (h + 0x6D2B79F5) >>> 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // Nombres que no son también palabras corrientes: lo que se cuenta de alguien se reconoce por su nombre.
  const FEM = 'Aldara Berta Catalina Dorotea Elvira Fermina Gertrudis Herminia Inés Juana Leonor Matilda Noelia Otilia Petra Quiteria Rufina Sabina Teresa Úrsula Valeria Ximena Yolanda Zoraida Brígida Casilda Eulalia Griselda'.split(' '), MASC = 'Anselmo Benito Cosme Damián Evaristo Fabián Gaspar Hilario Isidro Jacinto Lázaro Mateo Nicanor Octavio Pascual Quintín Ramiro Saturnino Tobías Ubaldo Valentín Wenceslao Zacarías Baltasar Crispín Eliseo Gonzalo Leandro'.split(' ');
  const KIN = [['human', 60], ['half-elf', 9], ['dwarf', 9, 'hill'], ['halfling', 8, 'lightfoot'], ['half-orc', 6], ['undae', 8]];
  // Cada oficio: cómo se llama y su día. {cupo}: cuántos puestos fijos hay de ese trabajo (un muelle, dos parcelas). No limita quién sale: todos pasean, compran y platican.
  const JOBS = [
    {id: 'pesca', cupo: 1, name: ['Pescador', 'Pescadora'], day: ['5:10 come casa', '6:00 pesca muelle', '12:40 come casa', '13:50 pesca muelle', '17:30 compra mercado', '18:40 bebe posada', '20:40 duerme']},
    {id: 'campo', cupo: 2, name: ['Granjero', 'Granjera'], spots: ['campo.b2', 'campo.a3'], day: ['5:20 come casa', '6:20 cava @', '12:15 come casa', '13:20 cava @', '17:20 platica plaza', '18:40 come casa', '20:20 duerme']},
    {id: 'aguador', cupo: 2, name: ['Aguador', 'Aguadora'], day: ['5:50 come casa', '6:40 acarrea panaderia', '8:00 acarrea casa', '9:30 acarrea tienda', '11:00 platica plaza', '12:30 come posada', '14:00 acarrea herreria', '16:00 compra mercado', '18:30 come casa', '20:30 duerme']},
    {id: 'tejido', cupo: 6, name: ['Tejedor', 'Tejedora'], day: ['6:40 come casa', '7:40 labora casa', '9:00 pasea', '10:40 compra mercado', '11:50 labora casa', '13:10 come casa', '14:10 labora casa', '15:30 pasea', '17:20 platica plaza', '19:00 come casa', '21:00 duerme']},
    {id: 'costura', cupo: 6, name: ['Sastre', 'Costurera'], day: ['6:20 come casa', '7:10 acarrea casa', '8:20 labora casa', '10:10 pasea', '11:20 labora casa', '12:40 come posada', '13:50 labora casa', '15:00 pasea', '16:20 compra mercado', '17:30 oye templo', '18:50 come casa', '20:40 duerme']},
    {id: 'talla', cupo: 6, name: ['Carpintero', 'Carpintera'], day: ['6:00 come casa', '7:00 labora casa', '9:30 pasea', '10:50 labora casa', '12:10 come casa', '13:10 pasea', '14:20 labora casa', '16:50 compra mercado', '18:10 bebe posada', '21:10 duerme']},
    {id: 'cesto', cupo: 4, name: ['Cestero', 'Cestera'], day: ['7:00 come casa', '8:00 platica plaza', '9:20 labora casa', '11:00 pasea', '12:50 come casa', '14:00 labora casa', '15:40 pasea', '17:00 acarrea casa', '18:20 come casa', '19:20 platica plaza', '21:00 duerme']},
    {id: 'mandados', cupo: 5, name: ['Recadero', 'Recadera'], day: ['6:30 come casa', '7:30 compra mercado', '9:00 platica plaza', '10:20 compra mercado', '12:20 come posada', '13:40 descansa casa', '14:20 pasea', '15:20 compra mercado', '17:10 acarrea casa', '19:10 come casa', '21:20 duerme']},
    {id: 'retiro', old: true, name: ['Anciano', 'Anciana'], day: ['7:10 come casa', '8:30 oye templo', '10:00 platica plaza', '12:30 come casa', '13:30 descansa casa', '14:50 pasea', '16:00 platica plaza', '18:10 come casa', '19:50 duerme']}
  ];
  const shift = (text, by) => { const [h, ...r] = text.split(' '), [a, b] = h.split(':').map(Number), m = a * 60 + b + by; return `${floor(m / 60)}:${String(m % 60).padStart(2, '0')} ${r.join(' ')}`; };
  /* map: el pueblo. homes: [{id, beds}] de las casas. Devuelve la gente de las casas de vivienda sin dueño. */
  function create(map, homes) {
    const ALL = map.oficios ? JOBS.filter(j => map.oficios.includes(j.id)) : JOBS; // un lugar puede decir qué oficios caben en él
    const out = [], used = new Set((map.people || []).map(p => String(p.name).split(/[ ,]/)[0])), full = {}, lived = new Set((map.people || []).map(p => p.home)), have = new Set(Object.keys(map.shops || {})), seats = {fem: [...FEM], masc: [...MASC]};
    for (const h of homes) {
      if (lived.has(h.id) || !(h.beds > 0) || have.has(h.id)) continue; const r = dice(map.id + '/' + h.id), roll = r(); if (roll < .06) continue; // alguna casa está de veras vacía
      let n = r() * 100, kin = KIN[0]; for (const k of KIN) if ((n -= k[1]) < 0) { kin = k; break; }
      const many = h.beds > 1 && roll > .24 ? 2 : 1, tie = many < 2 ? 'solo' : r() < .62 ? 'pareja' : r() < .5 ? 'hermanos' : 'padres', mates = [];
      for (let i = 0; i < many; i++) {
        const fem = tie === 'pareja' && i && r() < .9 ? !mates[0].fem : r() < .5, pool = seats[fem ? 'fem' : 'masc'], at = floor(r() * pool.length), first = pool.splice(at, 1)[0] || (fem ? 'Vecina ' : 'Vecino ') + (out.length + 1); if (used.has(first)) { i--; continue; } used.add(first);
        const old = tie === 'padres' && !i || many < 2 && r() < .3, open = ALL.filter(j => !!j.old === old && (!j.cupo || (full[j.id] || 0) < j.cupo) && !(mates[0]?.job === j.id)), choice = open.length ? open : ALL.filter(j => j.day.some(t => /labora/.test(t))), job = choice[floor(r() * choice.length)], k = full[job.id] = (full[job.id] || 0) + 1, by = (floor(r() * 9) - 3) * 5, id = `${h.id}.${i + 1}`, ages = Soul.AGES?.[kin[0]] || [18, 68], span = ages[1] - ages[0];
        const spot = job.spots?.[k - 1], day = Rutina.day(job.day.map(t => shift(spot ? t.replace('@', spot) : t, by))), v = n => 8 + floor(r() * n), wits = {int: v(6), wis: v(7)}, name = job.name[fem ? 1 : 0];
        const p = {id, job: job.id, tie, name: `${first}, ${name.toLowerCase()}`, oficio: name, fem, body: fem ? 'fem' : 'masc', beingId: 'commoner', seed: `${map.id}/${id}/${first}`, dc: 9 + floor(r() * 4), home: h.id, bed: i, day, wits, rango: 0, extra: true, ...(kin[0] !== 'human' && {speciesId: kin[0], ...(kin[2] && {subraceId: kin[2]})}), race: kin[0]};
        if (r() < .15) p.devout = true; Soul.attach(p, {give: {age: floor(old ? ages[0] + span * (.88 + r() * .1) : ages[0] + span * (.08 + r() * .55)), ...(many > 1 && {bond: 'familia'})}}); mates.push(p); out.push(p);
      }
    }
    // Segunda pasada para conservar las semillas, nombres y oficios de las partidas existentes.
    // Las plazas de huéspedes, servicio y guardia no son vivienda familiar.
    const households = new Map();
    for (const p of [...(map.people || []), ...out]) {
      if (!households.has(p.home)) households.set(p.home, []);
      households.get(p.home).push(p);
    }
    for (const h of homes) {
      if (have.has(h.id) || ['cuartel', 'salon', 'templo', 'capilla', 'posada', 'refugio'].includes(h.id)) continue;
      const family = households.get(h.id) || [], taken = new Set(family.map(p => p.bed ?? 0));
      const race = family[0]?.speciesId || 'human', subraceId = family[0]?.subraceId;
      for (let bed = 0; bed < h.beds; bed++) {
        if (taken.has(bed)) continue;
        const id = h.id + '.' + (bed + 1), seed = map.id + '/' + id, r = dice(seed);
        const fem = r() < .5, pool = seats[fem ? 'fem' : 'masc'];
        let first;
        while (pool.length && !first) {
          const name = pool.splice(floor(r() * pool.length), 1)[0];
          if (!used.has(name)) first = name;
        }
        first ||= (fem ? 'Alda-' : 'Aldo-') + id;
        used.add(first);
        const by = 5 * floor(r() * 10), square = map.id === 'odhar' ? 'patio' : 'plaza';
        const day = Rutina.day(['6:20 come casa', '7:20 labora casa', '9:20 pasea', '11:00 platica ' + square,
          '12:20 come casa', '13:10 labora casa', '15:00 pasea', '17:00 platica ' + square, '18:50 come casa', '21:00 duerme'].map(t => shift(t, by)));
        const crafts = ALL.filter(j => j.day.some(t => t.includes('labora casa')));
        const job = crafts[floor(r() * crafts.length)], oficio = job.name[fem ? 1 : 0];
        const p = {id, seed, name: first + ', ' + oficio.toLowerCase(), oficio, job: job.id, fem,
          body: fem ? 'fem' : 'masc', beingId: 'commoner', home: h.id, bed, day, race, speciesId: race,
          subraceId, dc: 9 + floor(r() * 4), rango: 0, extra: true, wits: {int: 10, wis: 11}};
        Soul.attach(p, {give: {bond: 'familia'}});
        out.push(p);
      }
    }
    return out;
  }
  /* La gente que entra al pedazo dibujado: el pueblo tiene mil y tantos y aquí solo caben unas casas. Vienen por la mañana, andan por la calle y al anochecer se van.
   * No ocupan cama ni despensa. Siempre los mismos en el mismo pueblo. */
  const NEW_F = 'Abril Adela Amparo Anselma Beatriz Blanca Camila Carlota Celia Clotilde Consuelo Damiana Delfina Edelmira Emilia Estela Eufemia Felisa Florencia Gala Graciela Hilda Imelda Irene Jimena Josefa Lorenza Lucrecia Macaria Marcela Micaela Nieves Odilia Paloma Perla Ramona Regina Rosenda Salomé Serafina Tecla Tomasa Trinidad Victoria'.split(' '), NEW_M = 'Abelardo Agustín Alonso Ambrosio Andrés Aurelio Bernabé Bruno Calixto Camilo Casimiro Clemente Delfín Dionisio Edmundo Elías Emiliano Esteban Eugenio Ezequiel Felipe Florencio Fulgencio Germán Guillermo Heriberto Horacio Ignacio Joaquín Julián Leopoldo Macario Marcelino Melchor Modesto Norberto Onofre Plácido Remigio Rodrigo Severino Sixto Teodoro Vicente'.split(' ');
  const STREET = [
    {name: ['Barrendero', 'Barrendera'], carry: 'escoba', work: 'barre'}, {name: ['Cargador', 'Cargadora'], carry: 'caja'}, {name: ['Lavandero', 'Lavandera'], carry: 'cubeta'}, {name: ['Buhonero', 'Buhonera']}, {name: ['Mensajero', 'Mensajera'], pace: 1.05},
    {name: ['Leñador', 'Leñadora'], carry: 'hacha'}, {name: ['Jornalero', 'Jornalera'], carry: 'horca'}, {name: ['Aprendiz', 'Aprendiz']}, {name: ['Arriero', 'Arriera']}, {name: ['Albañil', 'Albañila'], carry: 'pala'}, {name: ['Peregrino', 'Peregrina'], pace: .66}, {name: ['Viajero', 'Viajera']}
  ];
  const SHIFTS = [['6:40 pasea', '9:40 compra mercado', '10:40 pasea', '12:40 come @inn', '13:40 pasea', '17:10 platica @square', '18:10 pasea', '19:50 fuera'], ['7:20 pasea', '11:20 compra mercado', '12:20 pasea', '16:10 compra mercado', '17:00 pasea', '20:40 fuera'], ['5:40 pasea', '8:30 platica @square', '9:30 pasea', '14:30 compra mercado', '15:30 pasea', '19:10 fuera'], ['10:30 pasea', '15:00 compra mercado', '16:00 pasea', '19:10 bebe @inn', '20:50 pasea', '23:00 fuera']];
  const SHARE = .055;
  function crowd(map, others = []) {
    const size = map.settlement?.people || 0; if (!size || !map.streets || Rutina.promenade(map).points.length < 4) return [];
    const used = new Set(others.map(p => String(p.name).split(/[ ,]/)[0])), F = NEW_F.filter(n => !used.has(n)), M = NEW_M.filter(n => !used.has(n)), groups = new Set((map.things || []).map(t => t.group).filter(Boolean)), ids = new Set((map.things || []).map(t => t.id).filter(Boolean)), inn = ['posada', 'refugio'].find(k => ids.has(k)), square = ['plaza', 'patio'].find(k => groups.has(k)), shops = Object.keys(map.shops || {}).length > 1, out = [];
    for (let i = 0; i < Math.round(size * SHARE); i++) {
      const id = 'calle.' + (i + 1), r = dice(map.id + '/' + id), fem = r() < .5, pool = fem ? F : M, first = pool.splice(floor(r() * pool.length), 1)[0]; if (!first) break;
      let n = r() * 100, kin = KIN[0]; for (const k of KIN) if ((n -= k[1]) < 0) { kin = k; break; }
      const job = STREET[(i * 5 + floor(r() * 2)) % STREET.length], name = job.name[fem ? 1 : 0], by = floor(r() * 10) * 5, shift_ = SHIFTS[i % SHIFTS.length], day = Rutina.day(shift_.filter(t => (!t.includes('@inn') || inn && i % 3 === 0) && (!t.includes('@square') || square && i % 2 === 0) && (!t.includes('compra') || shops)).map(t => shift(t.replace('@inn', inn).replace('@square', square), by)));
      const p = {id, seed: `${map.id}/${id}/${first}`, name: `${first}, ${name.toLowerCase()}`, oficio: name, job: 'calle', fem, body: fem ? 'fem' : 'masc', beingId: 'commoner', day, stray: true, extra: true, rango: 0, dc: 9 + floor(r() * 4), wits: {int: 8 + floor(r() * 6), wis: 8 + floor(r() * 7)}, carry: job.carry || null, chore: job.work || null, stride: job.pace || .74 + r() * .2, race: kin[0], ...(kin[0] !== 'human' && {speciesId: kin[0], ...(kin[2] && {subraceId: kin[2]})})};
      if (i % 7 === 3) p.thief = true; Soul.attach(p); out.push(p); // la mano larga: fh-mundo-ratero
    }
    return out;
  }
  // El reloj de Vida incluye el adelanto individual incluso en el turno de madrugada.
  function watchPost(p, minutes, place, e) {
    if (!e.duty || !p.watch || p.home !== 'cuartel' || !place.houses?.some(h => h.id === p.home)) return null;
    const since = ((minutes + Rutina.slack(p.id) - e.at) % Rutina.DAY + Rutina.DAY) % Rutina.DAY;
    // Sin cuerpo estimamos un tramo cada media hora. Con cuerpo, Vida sigue su recorrido.
    const path = place.spec?.rounds?.[e.where];
    const at = e.act === 'guardia' ? place.spots[e.where]?.at : path?.[floor(since / 30) % path.length];
    return at && {id: p.id, act: e.act, where: e.where, at: [...at], since};
  }
  // Un titular por puesto o circuito. En el solape toma prioridad quien inicia turno.
  function watchRotation(list, minutes, place) {
    const posts = new Map(), seen = new Set();
    for (const p of list) {
      if (!p.watch || p.home !== 'cuartel' || !p.day?.length || p.gone || p.busy || p.mind?.day?.away || p.mind?.asleep || seen.has(p.id)) continue;
      const post = watchPost(p, minutes, place, Rutina.agenda(p, minutes, Rutina.slack(p.id)));
      if (!post) continue;
      seen.add(p.id);
      const key = post.act + '/' + post.where, prev = posts.get(key);
      const rank = Number.isInteger(p.rango) && p.rango >= 0 ? p.rango : 0;
      if (!prev || post.since < prev.post.since || (post.since === prev.post.since &&
          (rank > prev.rank || (rank === prev.rank && post.id < prev.post.id)))) posts.set(key, {post, rank});
    }
    return [...posts.values()].map(entry => entry.post);
  }
  function watchCoverage(roster, minutes, place, planner) {
    if (typeof planner?.planWatchCoverage !== 'function') throw new TypeError('Se requiere planner.planWatchCoverage');
    const agendaFor = (p, m) => {
      const late = Rutina.slack(p.id), event = Rutina.agenda(p, m, late);
      return {event, since: ((m + late - event.at) % Rutina.DAY + Rutina.DAY) % Rutina.DAY};
    };
    return planner.planWatchCoverage({roster, minutes, place, watchRotation, agendaFor});
  }
  // Dónde andaría a esa hora quien no tiene cuerpo: [x, z]. Quien ya se fue del pueblo no anda en ningún lado.
  function whereabouts(p, minutes, place) {
    if (!p.day?.length) return {act: 'espera', where: null, at: p.at || p.path?.[0] || null};
    const e = Rutina.agenda(p, minutes, Math.round(Rutina.slack(p.id) * (p.watch ? 1 : Math.min(1.5, p.nature?.late ?? 1)))), house = id => place.houses.find(h => h.id === id)?.center, seat = g => place.seats.find(s => s.group === g)?.at;
    const post = watchPost(p, minutes, place, e);
    if (post) return {act: e.act, where: e.where, in: false, at: post.at};
    if (e.away) return {act: e.act, where: null, at: null}; if (e.stroll) return {act: e.act, where: null, at: Rutina.wander(place.spec, p.id, minutes) || house(p.home) || null};
    return {act: e.act, where: e.where, in: !!e.rest && !!(e.where === 'casa' || house(e.where)), at: (e.where === 'casa' ? house(p.home) : place.spots[e.where]?.at || house(e.where) || seat(e.where) || place.spec?.rounds?.[e.where]?.[0]) || (e.act === 'compra' && seat('plaza')) || house(p.home) || p.at || p.path?.[0] || (p.stray ? Rutina.wander(place.spec, p.id, minutes) : null)};
  }
  /* Activos vivos solo en el área; no descontar cuerpos que no se pueden liberar. */
  const IN = 40, OUT = 58, HOME = 24; // HOME: a quien está dentro de una casa no se le ve desde la calle; su cuerpo espera a que te acerques
  function pick(list, on, me, minutes, place, most = Infinity, retained = () => false) {
    const far = v => Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1]) ? hypot(v[0] - me[0], v[1] - me[2]) : Infinity;
    const active = new Set(on), distance = p => p.w ? hypot(p.w.pos[0] - me[0], p.w.pos[2] - me[2]) : Infinity;
    // Quien ya entró a una casa y quedó lejos también suelta su cuerpo: así el lugar es para los de la calle.
    const gone = on.filter(p => p.w && (p.gone || p.mind?.day?.away || distance(p) > OUT || distance(p) > HOME + 6 && p.day && whereabouts(p, minutes, place).in) && !retained(p));
    // Los servicios locales necesitan cuerpo antes que un transeúnte, no antes que el radio.
    const duty = new Set(watchRotation(list, minutes, place).map(post => post.id));
    const priority = p => p.shop || p.watch && (p.home !== 'cuartel' || duty.has(p.id)) ? 12 : 0;
    let next = null, top = Infinity;
    for (const p of list) if (!active.has(p) && !p.busy && !p.gone) {
      const at = whereabouts(p, minutes, place), away = far(at.at), /* quien pasea sin que nadie lo vea anda por cualquier lado: le toca pasar por tu calle */ d = p.stray && at.act === 'pasea' ? away * .5 : away, score = d - priority(p) + (at.in ? 12 : 0)
        - (d < 14 && at.act === "misa" ? 36 : d < 14 && at.act === "asiste" ? 30 : 0);
      if (d < (at.in ? HOME : IN) && score < top) { top = score; next = p; }
    }
    if (!next) return {gone, next: null};
    if (on.length - gone.length >= most) {
      const free = on.filter(p => !gone.includes(p) && !retained(p) && distance(p) > 22)
        .sort((a,b) => (distance(b)-priority(b)) - (distance(a)-priority(a)))[0];
      if (!free || distance(free) - priority(free) < top + 10) return {gone, next: null};
      gone.push(free);
    }
    return {gone, next};
  }
  /* La vida de los que no ves: quien está en casa mira su despensa, y cada cuarto de hora uno compra lo que cree que falta, con su dinero y donde de veras atienden. */
  const EVERY = 15;
  function absent({list, on, people, market, hogar, bienes, place, rnd = Math.random}) {
    let last = null, turn = 0; return minute => { if (last === null || minute < last || minute - last > 720) { last = minute; return; } while (minute - last >= EVERY) { last += EVERY; const idle = list.filter(p => !on().includes(p)); if (!idle.length) continue; const m = ((last % 1440) + 1440) % 1440, buyers = idle.filter(q => !q.watch && !q.shop), p = buyers.length ? buyers[turn++ % buyers.length] : null;
      for (const q of idle) { const w = whereabouts(q, m, place); if (w.where === 'casa' && w.act !== 'duerme') { const l = bienes.look(q, last); if (l.length) bienes.noticed?.(q, l); } }
      if (!p || m < 420 || m > 1110) continue; const want = bienes.wants(p), shops = Object.keys(market.shops).filter(id => people.some(q => q.shop === id && q.day && Rutina.at(q.day, m).sells)); for (const g of (want || []).slice(0, 4)) { const s = shops.find(id => market.shops[id].stock[g] > 0); if (!s) continue; const v = market.visit(s, rnd, [g], bienes.purse(p)); if (v) { bienes.pay(p, v.cost); hogar.store(p.home, v.good, last); break; } } } };
  }
  return {create, crowd, whereabouts, watchRotation, watchCoverage, pick, absent, IN, OUT, JOBS, FEM, MASC, KIN};
});
