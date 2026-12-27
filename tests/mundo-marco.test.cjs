'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const D = path.join(__dirname, '../juego/mundo'), I = require('../juego/mundo/fh-mundo-marco.js'), src = f => fs.readFileSync(path.join(D, f), 'utf8');
function doc() { const make = tag => ({tag, kids: [], className: '', dataset: {}, attrs: {}, classList: {add() {}}, setAttribute(k, v) { this.attrs[k] = v; }, append(...n) { for (const k of n) { if (k && typeof k === 'object') k.up = this; this.kids.push(k); } }, replaceChildren(...n) { this.kids = []; this.append(...n); }, remove() { if (this.up) this.up.kids = this.up.kids.filter(k => k !== this); }}); return {createElement: make, createElementNS: (_, t) => make(t)}; }

test('solo se muestra lo que importa ahora; lo demás va al registro', () => {
  assert.equal(I.plan('La luz baja: penumbra.').show, false); assert.equal(I.plan('Te vieron', 'bad').show, true); assert.equal(I.plan('Guarda el arma', 'ya').show, true); assert.equal(I.plan('«¡Alto!»', 'bad', {quiet: true}).show, false);
});
test('una tirada se ve como un dado, sin el párrafo', () => {
  const p = I.plan('Trepar: Atletismo 12 +3 = 15 contra CD 13. Te sujetas.', 'good', {die: {n: 15, dc: 13, ok: true}}); assert.equal(p.line, ''); assert.ok(p.secs <= 2.2);
});
test('hay un aviso a la vez, dura poco y el texto entero queda guardado', () => {
  const d = doc(), note = d.createElement('div'), waits = []; let t = 0; const T = I.teller({doc: d, note, now: () => t, timer: (f, ms) => waits.push([f, ms])});
  T.say('Farol encendido'); assert.equal(note.kids.length, 0); T.say('El agua apagó tu farol.', 'bad', {short: 'Farol apagado'}); t = 100; T.say('No cabes', 'bad'); assert.equal(note.kids.length, 1); assert.equal(T.log.length, 3); assert.equal(T.log[1].text, 'El agua apagó tu farol.');
  waits[0][0](); assert.equal(note.kids.length, 1, 'el aviso viejo no borra al nuevo'); waits[1][0](); assert.equal(note.kids.length, 0); assert.ok(waits.every(w => w[1] <= 3400));
  T.say('No cabes', 'bad'); assert.equal(T.log.length, 3, 'no se repite enseguida');
});
test('cada acción del mundo tiene su dibujo y una sola palabra', () => {
  const all = ['fh-mundo-juego.js', 'fh-mundo-paso.js'].map(src).join('\n'), acts = new Set([...all.matchAll(/act: (?:[^'{},]*\? )?'([A-ZÁÉÍÓÚ][^']+)'/g)].map(m => m[1])); for (const a of ['Forzar', 'Abrir con llave', 'Abrir cerradura', 'Saltar por la ventana', 'Sentarse', 'Acostarse', 'Cerrar']) acts.add(a);
  assert.ok(acts.size > 12); for (const a of acts) { assert.notEqual(I.forAct(a), 'mano', a); assert.ok(I.DRAW[I.forAct(a)], a); assert.ok(I.word(a).length <= 11, a); }
});
test('los dibujos que se piden por nombre existen', () => {
  const all = ['fh-mundo-juego.js', 'fh-mundo-trato.js', 'fh-mundo-alcoba.js', 'fh-mundo-faena.js'].map(src).join('\n'); const ids = [...all.matchAll(/(?:I\.icon\(doc, |\btile\(|\bfact\(|\bst\(|icon: |tool\('[^']+', )'([a-z]+)'/g)].map(m => m[1]); assert.ok(ids.length > 25); for (const id of ids) assert.ok(I.DRAW[id], id);
});
test('sentarse y acostarse viven en Descanso: no hay un botón siempre puesto', () => {
  const j = src('fh-mundo-juego.js'); assert.doesNotMatch(j, /restBtn|m-rest/); assert.match(j, /name: 'Descanso'/); assert.doesNotMatch(src('fh-mundo.css'), /\.m-rest/);
});
test('cada control lleva ícono y palabra, y no se vuelve a pintar si no cambió', () => {
  const d = doc(), b = d.createElement('button'); let painted = 0; const set = b.replaceChildren; b.replaceChildren = (...n) => { painted++; set.apply(b, n); };
  I.face(d, b, 'espada', 'Golpear', 'G', 'Golpear'); I.face(d, b, 'espada', 'Golpear', 'G', 'Golpear'); assert.equal(painted, 1); assert.equal(b.kids.at(-1).tag, 'em'); assert.equal(b.kids.at(-1).textContent, 'Golpear'); assert.equal(b.dataset.key, 'G');
});
test('mover el mundo es de quien dirige: a un invitado no le salen Dirigir, Clima ni Ritmo', () => {
  const j = src('fh-mundo-juego.js'); assert.match(j, /manda = banco \|\| !!mesa\.dirige \|\| !!mesa\.solo/); assert.match(j, /\.\.\.\(manda \? \[\{id: 'dirigir'/); assert.match(j, /\.\.\.\(manda \? \[\{id: 'clima'/);
});
test('el toque que abre una hoja no escoge lo que quedó debajo del dedo', () => { assert.match(src('fh-mundo-juego.js'), /if \(on && e\.detail && on !== pressed\) \{ e\.stopPropagation/); });
test('el celular va acostado: la pantalla se arregla antes que nada y el marco suelto existe', () => {
  const h = src('mesa.html'), p = src('fh-mundo-pantalla.js'); assert.ok(h.indexOf('fh-mundo-pantalla.js') < h.indexOf('fh-mundo.css')); assert.match(src('pantalla.html'), /mesa\.html'\+location\.search/); assert.match(p, /requestFullscreen/); assert.match(p, /lock\('landscape'\)/); assert.match(p, /rotate\(90deg\)/); assert.match(p, /pointer:coarse/);
});
test('el índice trae todo lo del jugador, y Dirigir solo a quien dirige', () => {
  const j = src('fh-mundo-juego.js'), l = j.slice(j.indexOf("index.setAttribute('aria-label'"), j.indexOf('hud.append(index)')); for (const w of ['Mochila', 'Hoja', 'Conjuros', 'Diario', 'Descanso', 'Partida']) assert.ok(l.includes(`'${w}'`), w); assert.match(l, /manda \? \[\['dirigir'/); for (const [, i] of l.matchAll(/\['[a-z]+', '[A-Z][a-z]+', '([a-z]+)'\]/g)) assert.ok(I.DRAW[i], i);
});
