'use strict';
const {test} = require('node:test'), assert = require('node:assert/strict'), D = '../juego/mundo/';
const C = require(D + 'fh-mundo-cielo.js'), L = require(D + 'fh-mundo-lugar.js'), M = require(D + 'fh-mundo-paso.js'), F = require(D + 'fh-mundo-forma.js'), Races = require('../juego/rules/dnd/fh-dnd-races.js');
const field = L.place(require(D + 'fh-mundo-campo.js')), sky = (hour, kind = 'clear', extra = {}) => { const s = C.create({saved: {clock: {year: 1492, month: 6, day: 5, minutes: hour * 60}, kind, ...extra}, random: () => .5}); return s; };
const run = (s, seconds) => { for (let i = 0; i < seconds * 30; i++) s.step(1 / 30); return s.view; };

test('la luz del día sigue la hora: clara, tenue al amanecer y al caer la tarde, oscura de noche', () => {
  assert.deepEqual([3, 5.6, 9, 12, 17, 19.3, 23].map(h => sky(h).level()), ['oscura', 'tenue', 'clara', 'clara', 'clara', 'tenue', 'oscura']);
  let last = null; for (let m = 0; m <= 1440; m += 2) { const s = sky(m / 60).view; for (const v of [s.skyPower, s.sunPower, ...s.zenith, ...s.horizon, ...s.tint]) assert.ok(Number.isFinite(v) && v >= 0 && v <= 1.01, 'fuera de rango a las ' + s.clock); if (last) for (const k of ['skyPower', 'sunPower']) assert.ok(Math.abs(s[k] - last[k]) < .03, `${k} brinca a las ${s.clock}`); last = {...s}; }
});
test('reglas de D&D: quieto no pasa el tiempo; andar 30 pies son 6 segundos; quien dirige puede dejarlo correr', () => {
  const s = sky(10), at = () => s.game.clock.minutes; run(s, 20); assert.equal(at(), 600); s.move(9.144); assert.ok(Math.abs(at() - 600.1) < 1e-6); s.action(); assert.ok(Math.abs(at() - 600.2) < 1e-6); s.tempo = 'corre'; run(s, 10); assert.ok(Math.abs(at() - 610.2) < .1); s.move(9); assert.ok(Math.abs(at() - 610.2) < .1, 'no se cobra dos veces');
});
test('esperar corre a la vista, llega a la hora exacta y cruza la medianoche', () => {
  const s = sky(22); s.until(C.RISE); let last = 22 * 60, steps = 0; while (s.view.moving || !steps) { s.step(1 / 30); steps++; assert.ok(steps < 600); } assert.ok(steps > 30); assert.ok(Math.abs(s.game.clock.minutes - C.RISE) < .01); assert.equal(s.view.day, 6);
});
test('la lluvia moja, el sol seca, la nieve cuaja y se derrite; todo se guarda', () => {
  const s = sky(10, 'storm'); run(s, 20); assert.ok(s.view.wet > .6); assert.ok(s.view.rain > .9); assert.equal(s.rules().slick, 2); assert.ok(s.rules().ranged && s.rules().deaf && s.rules().blurred);
  const again = C.create({saved: JSON.parse(JSON.stringify(s.save()))}); assert.equal(again.kind, 'storm'); assert.ok(Math.abs(again.view.wet - s.view.wet) < .01); assert.equal(again.view.clock, s.view.clock);
  s.kind = 'clear'; s.wait(480); run(s, 10); assert.ok(s.view.wet < .1); assert.equal(s.rules().slick, 0);
  const w = sky(8, 'snow'); w.season('invierno'); w.wait(300); run(w, 10); assert.ok(w.view.snow > .8); assert.equal(w.rules().slick, 5); assert.equal(w.rules().mire, .5); w.season('verano'); w.kind = 'clear'; assert.equal(w.view.snow, 0);
});
test('el relámpago solo sale con tormenta y dura un instante', () => { const s = sky(14, 'storm'); let lit = 0, flashes = 0, was = false; for (let i = 0; i < 1800; i++) { const v = s.step(1 / 30); if (v.lightning) lit++; if (v.lightning && !was) flashes++; was = v.lightning; } assert.ok(flashes >= 3 && lit / flashes < 13); const c = sky(14, 'rain'); for (let i = 0; i < 900; i++) assert.equal(c.step(1 / 30).lightning, false); });
test('un farol da luz clara a 30 pies y tenue otros 30, y una pared la corta', () => {
  const place = {space: F.space({}), within: () => null}, lamp = {p: [0, 1.2, 0], on: true, ...C.LANTERN}, at = d => C.levelAt(place, [lamp], 'oscura', [d, 0, 0]); assert.deepEqual([3, 8.8, 12, 17.5, 19].map(at), ['clara', 'clara', 'tenue', 'tenue', 'oscura']);
  lamp.on = false; assert.equal(at(3), 'oscura'); lamp.on = true; place.space.add(F.box(2, 0, 0, .3, 4, 8)); assert.equal(at(4), 'oscura'); assert.equal(C.levelAt(place, [], 'clara', [0, 0, 0]), 'clara');
});
test('bajo techo no llueve y cada casa tiene su lámpara y su farol', () => {
  const roof = C.canopy(field); assert.ok(roof.span < 20, 'una pieza se sale del mapa'); for (const h of field.houses) { assert.ok(roof.covered([h.center[0], h.y + .1, h.center[1]])); assert.ok(field.lamps.some(l => l.house === h)); for (const l of field.lamps.filter(l => l.house === h)) assert.ok(field.within(...[l.p[0], l.p[2], l.p[1]])); }
  assert.ok(!roof.covered([0, 0, -6])); assert.ok(field.lamps.filter(l => !l.house).length >= 7); for (const l of field.lamps.filter(l => !l.house)) assert.ok(!field.within(l.p[0], l.p[2], l.p[1]));
});
test('mojada, la pared cuesta 2 más y se sube más lento; la escalera de mano, igual. La nieve honda frena a la mitad', () => {
  const climb = (slick, ladder) => { const s = F.space({}); s.add(ladder ? [] : [{...F.box(0, 0, 3, 6, 14, 1), grip: 'hiedra'}]); s.slick = () => slick; const w = M.walker(s, M.traits({str: 16, prof: 3, athletics: 1, height: 1.75}), {at: [0, 0, 2]}); for (let i = 0; i < 60; i++) w.step(1 / 60, {x: 0, z: 1, act: i === 2}); assert.equal(w.mode, 'climb'); const y = w.pos[1]; for (let i = 0; i < 240; i++) w.step(1 / 60, {x: 0, z: 1}); return w.pos[1] - y; };
  assert.ok(climb(5) < climb(0) * .9); const walk = k => { const s = F.space({}); s.mire = () => k; const w = M.walker(s, M.traits({height: 1.7}), {at: [0, 0, 0]}); for (let i = 0; i < 120; i++) w.step(1 / 60, {x: 0, z: 1}); return w.pos[2]; }; assert.ok(Math.abs(walk(.5) / walk(1) - .5) < .06);
});
test('las copas y las piedras quedan enteras en cualquier parte del mapa', () => { for (const g of field.groups) for (const s of g.list) assert.ok(s.faces.length >= 4 && s.lo.every(Number.isFinite), g.id); const near = F.rock(0, 0, 0, 1, 'x', {}), far = F.rock(200, 5, -300, 1, 'x', {}); assert.equal(near.faces.length, far.faces.length); assert.ok(Math.abs((far.hi[0] - far.lo[0]) - (near.hi[0] - near.lo[0])) < 1e-6); });
test('la visión en la oscuridad coincide con las especies del reglamento', () => { const src = require('fs').readFileSync(require.resolve('../juego/rules/dnd/fh-dnd-races.js'), 'utf8'); for (const id of ['human', 'halfling', 'dragonborn', 'dwarf', 'elf', 'gnome', 'half-elf', 'half-orc', 'tiefling']) { const line = src.split('\n').find(l => l.trim().startsWith(id + ':') || l.trim().startsWith(`'${id}':`)); assert.ok(line, id); assert.equal(C.darkvision(id) > 0, /^[^]*?darkvisionFt:60/.test(line.split('variants')[0]), id); } assert.ok(Races); });
