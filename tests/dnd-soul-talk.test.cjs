'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), J = '../juego/';
const S = require(J + 'rules/dnd/fh-dnd-soul.js'), K = require(J + 'rules/dnd/fh-dnd-talk.js'), V = require(J + 'mundo/fh-mundo-villa.js'), Mente = require(J + 'mundo/fh-mundo-mente.js');
const folk = () => V.people.map(p => ({...p, soul: {...p.soul}})), who = (l, id) => l.find(p => p.id === id), W = {minute: 600, temp: 18, doing: () => ({act: 'vende', next: 'come', at: '14:00'})};
const BAD = /undefined|null|NaN|\{|\}|\||\bde el\b|\ba el\b|[,;:]\s*[.!?]|\.\.(?!\.)|\s{2}|\s[.,]/, neat = t => { assert.ok(t && !BAD.test(t), t); assert.match(t, /[.!?…»]$/, t); assert.match(t, /^[¿¡«]?[\p{Lu}]/u, t); };

test('el flujo de 2014: cada trasfondo tiene 8 rasgos, 6 ideales, 6 vínculos y 6 defectos que existen', () => {
  for (const [id, b] of Object.entries(S.BACKS)) for (const [k, T, n] of [['traits', S.TRAITS, 8], ['ideals', S.IDEALS, 6], ['bonds', S.BONDS, 6], ['flaws', S.FLAWS, 6]]) { assert.equal(new Set(b[k]).size, n, id + ' ' + k); for (const x of b[k]) assert.ok(T[x], id + ' ' + x); }
  for (const t in S.TRADES) assert.ok(S.BACKS[S.TRADES[t]], t);
});
test('el alma siempre sale igual para la misma persona, completa y sin rasgos que se peleen', () => {
  for (let i = 0; i < 600; i++) { const o = {id: 'n' + i, race: ['human', 'elf', 'halfling'][i % 3]}, a = S.create(o); assert.deepEqual(a, S.create(o)); assert.equal(a.traits.length, 2); assert.ok(!S.clash(...a.traits), a.traits.join()); assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(a))), a); const r = S.read(a); for (const k of S.AXES) assert.ok(Math.abs(r.temper[k]) <= 3); }
  assert.equal(S.normalize({v: 1, back: 'constructor', traits: ['a', 'b']}), null); assert.equal(S.normalize(null), null);
});
test('se respetan las estadísticas que ya tenía y lo que pide el DM', () => { const a = S.create({id: 'x', trade: 'Herrero', wits: {int: 17}, scores: {str: 15}, give: {bond: 'rio', flaw: 'no-existe'}}); assert.equal(a.back, 'artesano'); assert.equal(a.scores.int, 17); assert.equal(a.scores.str, 15); assert.equal(a.bond, 'rio'); assert.ok(S.FLAWS[a.flaw]); });
test('los rasgos cambian lo que necesita y lo que escoge', () => {
  const mk = give => S.attach({id: 'z'}, {give}); const loud = mk({traits: ['parlanchin', 'curioso'], ideal: 'gozo'}), shy = mk({traits: ['callado', 'paciente'], ideal: 'oficio'}); assert.ok(loud.nature.pace.trato > shy.nature.pace.trato); assert.ok(loud.nature.habit.platica < shy.nature.habit.platica); const a = {hambre: 0, sueno: 0, trato: 0, fe: 0, calma: 0}, b = {...a}; Mente.live(a, '', 60, loud.nature.pace); Mente.live(b, '', 60, shy.nature.pace); assert.ok(a.trato > b.trato);
  assert.equal(Mente.prudent(mk({flaw: 'chismoso'}), 'chisme', {stranger: true}).ok, true); assert.equal(Mente.prudent(mk({traits: ['desconfiado', 'callado'], flaw: 'rencor'}), 'chisme', {stranger: true}).ok, false);
});
test('dos mil charlas: frases bien escritas, por turnos y sin quedarse mudos', () => {
  const l = folk(), r = S.dice('uno'), t = K.create({people: l, random: r}), n = x => l[Math.floor(r() * l.length)], all = new Set(); let minute = 0, lines = 0; for (let i = 0; i < 2000; i++) { const a = n(), b = n(), c = n(); if (a === b) continue; minute += 17; const o = r() < .15 && t.gossip(a, b) || t.chat(a, b, {...W, minute, storm: r() < .2, night: r() < .3, temp: r() * 45 - 5, scare: r() < .05, third: c !== a && c !== b ? c : null}); assert.ok(o.lines.length >= 2 && o.lines.length <= 10, o.lines.length); for (const x of o.lines) { neat(x.text); assert.ok([a.id, b.id, c.id].includes(x.id)); all.add(x.text); lines++; } const said = o.lines.map(x => x.text); assert.equal(new Set(said).size, said.length, said.join(' / ')); }
  assert.ok(all.size > 1500, all.size + ' frases distintas de ' + lines);
});
test('el Director sopla lo que tienen en común, y lo urgente manda', () => {
  const l = folk(), t = K.create({people: l, random: S.dice('d')}); assert.equal(t.common(who(l, 'bastian'), who(l, 'ilda'), W)[0].topic, 'guardia'); assert.equal(t.common(who(l, 'marta'), who(l, 'hugo'), W).slice(0, 2).some(o => o.topic === 'campo'), true); assert.equal(t.common(who(l, 'rosa'), who(l, 'olmo'), {...W, scare: true})[0].topic, 'susto'); assert.ok(!t.common(who(l, 'rosa'), who(l, 'olmo'), W).some(o => ['lluvia', 'frio', 'susto'].includes(o.topic)), 'no habla de lluvia si no llueve');
});
test('la misma plática suena distinta según quién la dice', () => {
  const base = {id: 'a', name: 'Ana', oficio: 'Aldeana', fem: true}, mk = traits => S.attach({...base}, {give: {traits, ideal: 'oficio', flaw: 'celoso', back: 'vecino', age: 30}}), len = p => { const t = K.create({people: [p], random: S.dice('w')}); let s = 0; for (let i = 0; i < 60; i++) s += t.reply(p, {name: 'X'}, 'tema:mercado', {}).text.length; return s; }; assert.ok(len(mk(['parlanchin', 'curioso'])) > len(mk(['callado', 'timido'])) * 1.2);
});
test('con el jugador: saluda según cómo llega, y lo hondo pide confianza', () => {
  const l = folk(), t = K.create({people: l, random: S.dice('j')}), hero = {name: 'Bruna', fem: true, classId: 'fighter'}; for (const p of l) for (let i = 0; i < 25; i++) for (const c of [{ok: true}, {ok: false}, {tense: true}, {ok: true, wet: true}, {ok: true, night: true}]) neat(t.greet(p, hero, {...W, ...c}));
  const c = who(l, 'ciro'); assert.ok(!t.subjects(c, hero, W).some(o => o.id === 'pena')); assert.ok(!t.reply(c, hero, 'pena', {...W}).secret); t.warm('ciro', 4); assert.ok(t.subjects(c, hero, W).some(o => o.id === 'pena')); const s = t.reply(c, hero, 'pena', {...W}); assert.ok(s.secret && /río/.test(s.text), s.text);
  for (const p of l) for (const o of t.subjects(p, hero, W)) { const k = {...W}; neat(t.reply(p, hero, o.id, k).text); neat(o.title.replace(/([^?])$/, '$1.')); if (o.id.startsWith('tema:')) for (const w of ['porque', 'no', 'si']) neat(t.reply(p, hero, w, k).text); neat(t.name(p, true)); neat(t.name(p, false)); }
  const again = K.create({people: l, saved: JSON.parse(JSON.stringify(t.save()))}); assert.equal(again.bond('ciro'), t.bond('ciro'), 'se acuerda');
});
test('las noticias dicen de quién vienen', () => { const l = folk(), t = K.create({people: l, random: () => .1}), n = t.news(who(l, 'rosa'), who(l, 'olmo'), {text: 'subió el pan.', from: {rosa: 'ciro'}}); assert.equal(n[0].text, 'Me contó Ciro que subió el pan.'); });

test('cualquier oficio tiene algo que decir de su trabajo: nadie se queda sin frase', () => {
  const N = require(J + 'mundo/fh-mundo-vecinos.js'), people = [...V.people, ...N.crowd(V, V.people)].map((p, i) => ({...p, oficio: i % 9 ? p.oficio : 'Oficio raro'})); let n = 9; const random = () => (n = n * 16807 % 2147483647) / 2147483647, t = K.create({people, random});
  for (let i = 0; i < 1500; i++) { const a = people[Math.floor(random() * people.length)], b = people[Math.floor(random() * people.length)]; if (a === b) continue; const out = t.chat(a, b, {...W, minute: i * 7, topic: i % 3 ? 'trabajo' : undefined}); assert.ok(out && out.lines.length); for (const l of out.lines) neat(l.text); }
});
