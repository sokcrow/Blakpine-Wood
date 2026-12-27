'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), R = '../juego/mundo/', D = require(R + 'fh-mundo-doblez.js'), P = require(R + 'fh-mundo-ropero.js');
// Una tela de prueba: dos caras de 1.2 × 1.2 m, en cuadros que no caen justo en el doblez.
function sheet(name) {
  const N = 9, pos = [], nor = [], uv = [], col = []; for (const z of [.05, -.05]) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const u = (i + a) / N, v = (j + b) / N; pos.push(u * 1.2 - .6, v * 1.2 + .4, z); nor.push(0, 0, Math.sign(z)); uv.push(u * 65535, v * 65535); col.push(255, 255, 255, 255); }
  const bone = (n, parent, at) => ({name: n, parent, at}); return {scale: 1, parts: [{name, n: N * N * 2}, {name: 'Cuerpo', n: 0}], geometry: {position: pos, normal: nor, uv, color: col, ink: col, bones: [], weights: []}, bones: [bone('Root', -1, [0, 0, 0]), bone('UpperArmL', 0, [.17, 1.4, 0]), bone('HandL', 1, [.3, -.5, 0])]};
}
const size = m => [0, 1, 2].map(c => { const l = m.pos.filter((_, i) => i % 3 === c); return Math.max(...l) - Math.min(...l); });
const area = m => { let s = 0; for (let f = 0; f < m.pos.length; f += 12) { const q = i => m.pos.slice(f + i * 3, f + i * 3 + 3); for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) { const u = q(b).map((v, i) => v - q(a)[i]), w = q(c).map((v, i) => v - q(a)[i]); s += Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2; } } return s; };
test('doblar no estira ni pierde tela, y queda chica, acostada y en el piso', () => { for (const [id, part] of [['camisa', 'Torso'], ['pantalon', 'Pantalón'], ['capa', 'Capa']]) { const m = D.folded(sheet(part), id), s = size(m); assert.ok(m.pos.every(Number.isFinite) && m.uv.every(v => v >= -1e-6 && v <= 1 + 1e-6), id); assert.ok(s[0] < .48 && s[2] < .56 && s[1] < .2, id + s); assert.ok(Math.abs(area(m) - 2.88) < .03, id + ' ' + area(m)); assert.ok(Math.abs(Math.min(...m.pos.filter((_, i) => i % 3 === 1))) < 1e-6); } });
test('solo sale la prenda: ni cuerpo ni los calzones del maniquí', () => { assert.equal(D.folded(sheet('Cuerpo'), 'camisa').v.length, 0); assert.equal(D.folded(sheet('Pantalón'), 'camisa').v.length, 0); });
test('cada prenda tiene su foto en la hoja', () => {
  const b = fs.readFileSync(path.join(__dirname, '../juego/mundo/doblado.webp')); assert.equal(b.toString('latin1', 8, 12), 'WEBP'); const at = b.toString('latin1', 12, 16), [w, h] = at === 'VP8X' ? [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1] : at === 'VP8 ' ? [b.readUInt16LE(26) & 16383, b.readUInt16LE(28) & 16383] : [0, 0];
  assert.deepEqual([w, h], [D.SHEET.cols * D.SHEET.cell, D.SHEET.rows * D.SHEET.cell]); assert.deepEqual(D.IDS, Object.keys(P.PIECES)); assert.equal(new Set(D.IDS.map(i => D.cell(i).join())).size, D.IDS.length); assert.equal(D.cell('pan'), null);
});
