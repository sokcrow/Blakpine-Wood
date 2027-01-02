'use strict';
const test = require('node:test'), assert = require('node:assert');
const B = require('../juego/rules/moon-system/fh-moon-batalla.js'), G = require('../juego/rules/moon-system/fh-moon-banda.js');
const nueva = semilla => B.crea({heroes: G.HEROES, rivales: G.RIVALES, semilla});
function juega(semilla, tope = 30) { let e = nueva(semilla), n = 0; const ev = []; while (!e.fin && n++ < tope) { const o = B.resuelve(e, B.sugiere(e)); e = o.estado; ev.push(o.eventos); } return {e, n, ev}; }

test('con la misma semilla y los mismos planes, todas las pantallas acaban igual', () => { for (const s of [1, 7, 99, 2026]) { const a = juega(s), b = juega(s); assert.equal(B.huella(a.e), B.huella(b.e)); assert.deepEqual(a.ev, b.ev); } });
test('resolver no toca el estado de antes', () => { const e = nueva(3), antes = JSON.stringify(e); B.resuelve(e, B.sugiere(e)); assert.equal(JSON.stringify(e), antes); });
test('las peleas terminan y casi siempre gana el equipo que elige con ventaja', () => { let gana = 0, turnos = 0; for (let s = 1; s <= 200; s++) { const o = juega(s); assert.ok(o.e.fin, 'sin final con semilla ' + s); gana += o.e.fin === 'gana'; turnos += o.n; } console.log('gana', gana / 2 + '%', 'turnos', turnos / 200); assert.ok(gana > 120 && gana < 200); });
test('cada lanzamiento quita una moneda a quien saca menos y ninguna si empatan', () => { for (let s = 1; s < 40; s++) for (const t of juega(s).ev) { let na, nb; for (const x of t) { if (x.e === 'accion') { na = x.sa.monedas; nb = x.sb?.monedas; } if (x.e !== 'lanza') continue; assert.equal(x.x.caras.length, na); assert.equal(x.y.caras.length, nb); if (x.x.poder === x.y.poder) assert.equal(x.pierde, null); else assert.equal(x.pierde, x.x.poder < x.y.poder ? x.a : x.b); if (x.pierde === x.a) na--; else if (x.pierde) nb--; assert.equal(x.na, na); assert.equal(x.nb, nb); } } });
test('la moneda inversa resta poder con cara', () => { const e = nueva(5), k = B.de(e, 'korgan'), s = k.skills[1]; assert.ok(s.cara < 0); assert.ok(s.base + s.cara * s.monedas < s.base); });
test('la vida y la sanidad siempre quedan dentro de sus límites', () => { for (let s = 1; s < 80; s++) for (const t of juega(s).ev) for (const x of t) for (const u of Object.values(x.u)) { assert.ok(u.hp >= 0); assert.ok(u.sp >= -45 && u.sp <= 45); } });
test('quien queda aturdido no actúa el turno siguiente', () => { let visto = 0; for (let s = 1; s < 60; s++) { let e = nueva(s); while (!e.fin) { const fuera = e.unidades.filter(u => u.aturde && !u.cae).map(u => u.id), o = B.resuelve(e, B.sugiere(e)); for (const id of fuera) { visto++; assert.ok(!o.eventos.some(x => x.e === 'accion' && x.tipo === 'choque' && (x.a === id || x.b === id))); assert.ok(!o.eventos.some(x => x.e === 'golpe' && x.de === id)); } e = o.estado; } } assert.ok(visto > 10); });
test('el más rápido intercepta a quien iba por un compañero', () => { const e = nueva(1); e.unidades.forEach(u => u.velocidad = 3); B.de(e, 'bruna').velocidad = 6; e.planes = {cuervo: {accion: 0, meta: 'nim'}}; const p = B.parejas(e, {...e.planes, bruna: {accion: 0, meta: 'cuervo'}}); assert.equal(p.length, 1); assert.ok(p[0].b && p[0].intercepta); B.de(e, 'bruna').velocidad = 2; assert.equal(B.parejas(e, {...e.planes, bruna: {accion: 0, meta: 'cuervo'}}).length, 2); });
test('la moneda irrompible perdida se agrieta y pega después con poder de moneda 1', () => {
  let perdio = 0, gano = 0;
  for (let s = 1; s <= 200; s++) for (const t of juega(s).ev) { let x0 = null; for (const x of t) {
    if (x.e === 'accion') x0 = x;
    if (x.e === 'grieta') { perdio++; const sk = x.id === x0.a ? x0.sa : x0.sb; assert.ok(sk.irrompible); const desde = t.slice(t.indexOf(x) + 1), golpes = []; for (const y of desde) { if (y.e === 'sigue') break; if (y.e === 'golpe' || y.e === 'esquiva') golpes.push(y); } for (const g of golpes) { assert.equal(g.de, x.id); assert.equal(g.n, sk.monedas); } for (let i = 1; i < golpes.length; i++) assert.ok(golpes[i].poder - golpes[i - 1].poder === (golpes[i].cara ? 1 : 0)); }
    if (x.e === 'golpe' && x.rota && x0.tipo === 'choque') gano++;
  } }
  assert.ok(perdio > 0 && gano > 0);
});
test('el escudo de la guardia dura todo el turno y se quita al empezar el siguiente', () => {
  let varios = 0;
  for (let s = 1; s <= 300; s++) { const e = nueva(s), m = B.de(e, 'mazo'); for (const u of e.unidades) u.velocidad = 3; e.planes = {mazo: {accion: 'defensa', meta: 'bruna'}};
    const o = B.resuelve(e, {bruna: {accion: 0, meta: 'mazo'}, korgan: {accion: 0, meta: 'mazo'}});
    const g = o.eventos.filter(x => x.e === 'guardia' && x.id === 'mazo'); assert.equal(g.length, 1);
    const golpes = o.eventos.filter(x => x.e === 'golpe' && x.a === 'mazo'); assert.equal(golpes.reduce((n, x) => n + x.tapa, 0), Math.min(g[0].escudo, golpes.reduce((n, x) => n + x.tapa + x.dano, 0)));
    if (golpes.some(x => x.de === 'korgan' && x.tapa) && golpes.some(x => x.de === 'bruna' && x.tapa)) varios++;
    assert.ok(!B.de(o.estado, 'mazo').escudo); }
  assert.ok(varios > 0);
});
test('con la sanidad baja avisa antes del pánico', () => { const e = nueva(2); B.de(e, 'bruna').sp = -35; const o = B.resuelve(e, {bruna: {accion: 'defensa', meta: 'mazo'}}), u = B.de(o.estado, 'bruna'); if (u.sp <= -30 && u.sp > -45) assert.ok(o.eventos.some(x => x.e === 'desanimo' && x.id === 'bruna')); assert.equal(B.REGLAS.desanimo, -30); });
