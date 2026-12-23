'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), R = '../juego/mundo/';
const Mente = require(R + 'fh-mundo-mente.js'), Tiempo = require(R + 'fh-mundo-tiempo.js'), Rumor = require(R + 'fh-mundo-rumor.js'), Eirden = require(R + 'fh-mundo-eirden.js'), N = require(R + 'fh-mundo-gente.js'), L = require(R + 'fh-mundo-lugar.js'), V = require(R + 'fh-mundo-villa.js');
const dice = seed => { let s = seed * 7919; return () => (s = s * 16807 % 2147483647) / 2147483647; }, who = id => V.people.find(p => p.id === id);

test('tiempo: sin hacer nada, un día dura cuatro horas reales', () => { const t = Tiempo.create(); assert.ok(Math.abs(t.step(4 * 3600).minutes - 1440) < 1e-6); });
test('tiempo: mientras más compañeros ocupados, más aprisa corre para quien explora', () => {
  const t = Tiempo.create(), rate = [t.rate().times]; for (const id of ['a', 'b', 'c']) t.join(id); for (const id of ['a', 'b', 'c']) { t.begin('largo', 480, id); rate.push(t.rate().times); }
  for (let i = 1; i < rate.length; i++) assert.ok(rate[i] > rate[i - 1], rate.join()); assert.ok(rate[3] < Infinity);
});
test('tiempo: esperar solo termina en segundos y nunca se pasa de la hora pedida', () => { const t = Tiempo.create(); t.begin('espera', 60); let sum = 0, s = 0, done = []; while (!done.length && s < 20) { const r = t.step(1 / 30); sum += r.minutes; done = r.done; s += 1 / 30; } assert.ok(s < 4, s); assert.ok(Math.abs(sum - 60) < 1e-6); });
test('tiempo: con peligro el Director lo frena; el DM lo detiene o lo dobla', () => { const t = Tiempo.create(); t.join('a'); t.begin('largo', 480, 'a'); const fast = t.rate().times; t.danger = 1; assert.equal(t.rate().times, 1); t.danger = 0; t.scale = 2; assert.equal(t.rate().times, fast * 2); t.scale = 0; assert.equal(t.step(60).minutes, 0); });

test('identidad: por fuera solo se ve el oficio; el nombre se aprende', () => {
  const book = {}, seen = new Set(V.people.map(p => Mente.label(p, book))); for (const p of V.people) assert.ok(!Mente.label(p, book).includes(Mente.first(p)), p.id); for (const o of ['Herrero', 'Monja', 'Guardia']) assert.ok(seen.has(o), o);
  const b = who('baldo'); assert.equal(Mente.veil('Baldo mira a Alba.', V.people, book), 'El herrero mira a la monja.'); assert.deepEqual(Mente.overhear('Dile a Baldo que venga', V.people, book), ['Baldo']); assert.equal(Mente.label(b, book), 'Herrero', 'oír un nombre no dice de quién es'); book.baldo = 'trato'; assert.equal(Mente.label(b, book), 'Baldo');
});
test('atención: los pasos de quien pasa no distraen a quien trabaja; un golpe fuerte sí, y repetido cansa', () => {
  const alba = {...who('alba')}; for (let i = 0; i < 20; i++) assert.equal(Mente.notice(alba, {what: 'pasos', r: 6}, {busy: true}, i), 0); const first = Mente.notice(alba, {what: 'portazo', r: 14}, {busy: true}, 30); assert.ok(first > 0); let last = first; for (let i = 0; i < 6; i++) last = Mente.notice(alba, {what: 'portazo', r: 14}, {busy: true}, 31 + i); assert.equal(last, 0);
});
test('prudencia: cada quien pesa lo que gana contra lo que arriesga', () => {
  const g = who('bastian'), r = who('rosa'); assert.ok(Mente.prudent(g, 'encara', {armed: true}).ok); assert.ok(!Mente.prudent(r, 'encara', {armed: true, alone: true}).ok); assert.ok(Mente.prudent(r, 'avisa', {armed: true, guard: true}).ok); assert.ok(!Mente.prudent(r, 'chisme', {subject: true}).ok); assert.ok(!Mente.prudent(g, 'sale', {duty: 'puerta'}).ok);
});
test('necesidades: crecen, el día las quita, y con hambre busca comida', () => { const p = who('rosa'), n = Mente.needs(p); Mente.live(n, 'vende', 600); assert.ok(n.hambre > .9); assert.equal(Mente.choose(p, {...n, sueno: 0, trato: 0, fe: 0, calma: 0}, {inn: true, market: true}).need, 'hambre'); Mente.live(n, 'come', 40); assert.ok(n.hambre < .2); });

test('sentidos: el guardia veterano ve y oye más lejos que el novato, y desde sus ojos', () => {
  const p = r => ({watch: true, rango: r, passive: 12, w: {pos: [0, 0, 0], height: 1.8}}); assert.ok(N.sight(p(3)) > N.sight(p(0)) + 8); assert.ok(N.ear(p(3)) > N.ear(p(0)) * 1.3); const e = N.eye(p(0)); assert.ok(e[1] > 1.55 && e[1] < 1.8, e[1]);
});

const crowd = ids => ids.map((id, i) => { const p = {...who(id), w: {pos: [i * 1.4, 0, 0], mode: 'ground'}}; p.mind = {want: 'rutina', day: {needs: Mente.needs(p)}, meet: (q, done) => { done(true); return true; }, part() {}}; return p; });
const me = {pos: [2, 0, 6]}, world = m => ({minute: m, me, near: p => Math.hypot(p.w.pos[0] - me.pos[0], p.w.pos[2] - me.pos[2])});
test('rumores: la gente platica entre sí, por turnos, y las noticias pasan de boca en boca', () => {
  const people = crowd(['ciro', 'nuria', 'olmo', 'telma', 'rosa', 'hugo']), said = [], R1 = Rumor.create({people, guiones: V.guiones, news: V.news, random: dice(5), line: (id, text) => said.push([id, text])}), knew = R1.facts.reduce((s, f) => s + f.known.length, 0);
  for (let i = 0; i < 20 * 400; i++) R1.step(.05, world(600 + i / 200)); assert.ok(said.length > 24, said.length); assert.ok(new Set(said.map(s => s[0])).size >= 5); assert.ok(R1.facts.reduce((s, f) => s + f.known.length, 0) > knew); for (const [, t] of said) assert.ok(t && !/undefined|null|\{/.test(t), t);
});
test('rumores: la historia solo usa gente que está en el mapa, y se guarda', () => {
  for (const n of [14, 17]) { const people = V.people.slice(0, n).map(p => ({...p})); for (let i = 0; i < V.guiones.length; i++) { const r = Rumor.create({people, guiones: V.guiones, news: V.news, random: dice(i + 1), saved: {turn: i}}); r.begin(); assert.ok(r.story, n + ' personas'); const v = V.guiones.find(g => g.villain === r.story.villain); assert.ok(v, r.story.villain); assert.ok(people.some(p => p.id === r.story.villain)); const again = Rumor.create({people, guiones: V.guiones, saved: JSON.parse(JSON.stringify(r.save()))}); assert.equal(again.story.villain, r.story.villain); } }
});
test('rumores: con peligro o en silencio de guardia nadie se pone a platicar', () => { const people = crowd(['ciro', 'nuria', 'olmo']), said = [], r = Rumor.create({people, guiones: V.guiones, random: dice(2), line: () => said.push(1)}); for (let i = 0; i < 1200; i++) r.step(.05, {...world(600), danger: true}); assert.equal(said.length, 0); });

test('Eirden: la villa tiene los habitantes, casas y guardias de su tamaño', () => { const e = Eirden.settle(1800, {realm: 'ARE', kind: 'villa'}), big = Eirden.settle(9000, {realm: 'ARE'}); assert.ok(e.houses > 250 && e.houses < 500); assert.ok(e.guards > 5 && e.stalls > 5); assert.ok(big.houses > e.houses && big.guards > e.guards); });

const place = L.place(V);
test('la muralla no se escala fácil, ni por dentro ni por fuera', () => {
  const solids = place.groups.filter(g => /^muralla/.test(g.id)).flatMap(g => g.list), grips = new Set(solids.map(s => s.grip).filter(Boolean)); assert.deepEqual([...grips], ['liso']); assert.ok(Math.max(...solids.map(s => s.hi[1])) >= 6);
  assert.ok(!V.things.some(t => t.kind === 'ladder' && Math.abs(t.z ?? t.at?.[1] ?? 0) > 53), 'sin escalera de mano al adarve');
});
test('nadie parpadea: ninguna pieza grande de una casa queda a paño con otra de distinto color', () => {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], bad = []; for (const g of place.groups.filter(g => /^casa.*shell/.test(g.id)).slice(0, 12)) { const l = g.list.filter(s => !s.hidden); for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (a.mat === b.mat || [0, 1, 2].some(k => Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]) < (k === 1 ? .05 : -.001))) continue; for (const P of a.planes) if (Math.abs(P[1]) < .1) for (const Q of b.planes) if (dot(P, Q) > .9995 && Math.abs(P[3] - Q[3]) < .002) { const u = [0, 2].map(k => Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k])), wide = Math.abs(P[0]) > .5 ? u[1] : u[0]; if (wide > .1) bad.push(g.id + ' ' + a.mat + '/' + b.mat); } } } assert.deepEqual([...new Set(bad)].slice(0, 5), []);
});
