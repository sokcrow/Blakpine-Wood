/* Taller de personajes: toma una ficha del Motor de personajes de Sok y entrega datos planos, listos para dibujar.
 * Corre igual en un hilo aparte (lo normal) o en la página. No toca el DOM ni three.js. */
import {BONES, CLIPS, bake, parentOf} from './motor/rig.js';
import {complete, build, paintAtlas, mapUV} from './motor/character.js';
import {effects} from './motor/effects.js';
import {targets} from './motor/face.js';
import {roll, known, beings} from './azar.js';

const MOVE = ['WeaponL', 'WeaponR', 'Gear1', 'Gear2'];
const at = Object.fromEntries(BONES.map((b, i) => [b, i]));
const byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
const rgb = c => [1, 3, 5].map(i => parseInt(String(c).slice(i, i + 2), 16) || 0);

// Los cuatro huesos que más pesan, en bytes que siempre suman 255.
function weights(w) {
  const e = Object.entries(w).filter(x => x[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = e.reduce((a, x) => a + x[1], 0) || 1;
  const bones = [0, 0, 0, 0], k = [0, 0, 0, 0]; let left = 255;
  e.forEach(([b, v], i) => { bones[i] = at[b] ?? 0; k[i] = i === e.length - 1 ? left : Math.min(left, Math.round(v / sum * 255)); left -= k[i]; });
  if (!e.length) k[0] = 255;
  return {bones, k};
}

export function geometry(ch) {
  const quads = ch.parts.reduce((n, p) => n + p.F.length, 0), n = quads * 4;
  const out = {position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Uint16Array(n * 2), color: new Uint8Array(n * 4), ink: new Uint8Array(n * 4), bones: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), index: n > 65535 ? new Uint32Array(quads * 6) : new Uint16Array(quads * 6)};
  let v = 0, t = 0;
  for (const p of ch.parts) {
    const N = p.ink(), W = p.W.map(weights), ink = rgb(p.inkColor || '#0d0a0c'), thin = p.mat === 'metal' ? .55 : 1;
    for (const F of p.F) {
      const b = v, shade = F.shade.map(s => byte(Math.pow(s, 2.2)));
      F.f.forEach((q, i) => {
        for (let k = 0; k < 3; k++) { out.position[v * 3 + k] = p.P[q][k]; out.normal[v * 3 + k] = N[q][k] * thin; out.color[v * 4 + k] = shade[k]; out.ink[v * 4 + k] = ink[k]; }
        out.color[v * 4 + 3] = out.ink[v * 4 + 3] = 255;
        const [x, y] = mapUV(ch.atlas[F.chart], F.uv[i]); out.uv[v * 2] = Math.max(0, Math.min(65535, Math.round(x * 65535))); out.uv[v * 2 + 1] = Math.max(0, Math.min(65535, Math.round(y * 65535)));
        out.bones.set(W[q].bones, v * 4); out.weights.set(W[q].k, v * 4); v++;
      });
      out.index.set([b, b + 1, b + 2, b, b + 2, b + 3], t); t += 6;
    }
  }
  return out;
}

export function skeleton(ch) {
  return BONES.map(b => { const p = parentOf(ch, b), j = ch.joints[b] || [0, 0, 0], q = p && ch.joints[p] || [0, 0, 0]; return {name: b, parent: p ? at[p] : -1, at: [j[0] - q[0], j[1] - q[1], j[2] - q[2]]}; });
}

// Una animación: giros de cada hueso en enteros cortos, dónde va la cadera, y los trazos de tinta del golpe.
// «Caminar·libre» es la misma animación con el arma guardada: las manos no la sostienen.
const FREE = '·libre';
export function clip(ch, name) {
  if (name.endsWith(FREE)) { const {shield} = ch.grip || {}, bare = ch.bare ||= {...ch, grip: shield ? {shield} : null}, c = clip(bare, name.slice(0, -FREE.length)); return c && {...c, name}; }
  if (!CLIPS[name]) return null;
  const B = bake(ch, name), n = B.n, q = new Int16Array(n * BONES.length * 4), p = new Float32Array(n * 3), move = {};
  BONES.forEach((b, i) => { const Q = B.q[b]; for (let f = 0; f < n; f++) { const w = Q?.[f] || [0, 0, 0, 1], o = (f * BONES.length + i) * 4; for (let k = 0; k < 4; k++) q[o + k] = Math.round(Math.max(-1, Math.min(1, w[k])) * 32767); } });
  for (let f = 0; f < n; f++) p.set(B.p[f], f * 3);
  for (const b of MOVE) if (B.mv?.[b]) { const m = new Float32Array(n * 4); for (let f = 0; f < n; f++) { m.set(B.mv[b].p[f], f * 4); m[f * 4 + 3] = B.mv[b].s[f]; } move[b] = m; }
  const strokes = CLIPS[name].fx == null ? [] : effects(ch, name).map(e => {
    const position = [], color = [];
    e.F.forEach((f, i) => { const c = rgb(e.C[i]).map(x => Math.pow(x / 255, 2.2)); for (const k of [0, 1, 2, 0, 2, 3]) { position.push(...e.P[f[k]]); color.push(...c); } });
    return {position: new Float32Array(position), color: new Float32Array(color), t0: e.t0, t1: e.t1};
  });
  return {name, n, dur: B.dur, go: CLIPS[name].go || 0, q, p, move, strokes};
}

// Retrato: la cabeza y los hombros, de frente y apenas de lado, en un cuadro chico con su propia profundidad.
const HANDY = new Set(['WeaponL', 'WeaponR', 'Gear1', 'Gear2', 'Gear3', 'Gear4', 'HandL', 'HandR', 'FingersL', 'FingersR', 'ForearmL', 'ForearmR'].map(b => at[b]));
export function portrait(g, ch, atlas, size = 96) {
  const head = at.Head, y0 = ch.joints.Head[1]; let top = y0; const n = g.position.length / 3;
  for (let v = 0; v < n; v++) if (g.bones[v * 4] === head && g.weights[v * 4] > 200) top = Math.max(top, g.position[v * 3 + 1]);
  const low = y0 - (top - y0) * .34, tall = Math.min(top - low, (y0 - low) * 5.2) * 1.08, k = size / tall, turn = .38, c = Math.cos(turn), s = Math.sin(turn), zc = ch.joints.Head[2], D = new Uint8ClampedArray(size * size * 4), Z = new Float32Array(size * size).fill(-1e9), S = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { const x = g.position[v * 3], z = g.position[v * 3 + 2] - zc; S[v * 3] = size / 2 + (x * c + z * s) * k; S[v * 3 + 1] = size - (g.position[v * 3 + 1] - low) * k; S[v * 3 + 2] = z * c - x * s; }
  for (let i = 0; i < g.index.length; i += 3) {
    const a = g.index[i], b = g.index[i + 1], d = g.index[i + 2]; if (HANDY.has(g.bones[a * 4])) continue;
    const ax = S[a * 3], ay = S[a * 3 + 1], bx = S[b * 3], by = S[b * 3 + 1], cx = S[d * 3], cy = S[d * 3 + 1], area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
    const u0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), u1 = Math.min(size - 1, Math.ceil(Math.max(ax, bx, cx))), v0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), v1 = Math.min(size - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
      const q = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, r = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area, p = 1 - q - r; if (p < 0 || q < 0 || r < 0) continue;
      const z = p * S[a * 3 + 2] + q * S[b * 3 + 2] + r * S[d * 3 + 2], j = y * size + x; if (z <= Z[j]) continue; Z[j] = z;
      const tx = Math.min(atlas.width - 1, (p * g.uv[a * 2] + q * g.uv[b * 2] + r * g.uv[d * 2]) / 65535 * atlas.width | 0), ty = Math.min(atlas.height - 1, (p * g.uv[a * 2 + 1] + q * g.uv[b * 2 + 1] + r * g.uv[d * 2 + 1]) / 65535 * atlas.height | 0), o = (ty * atlas.width + tx) * 4;
      for (let m = 0; m < 3; m++) D[j * 4 + m] = atlas.data[o + m] * Math.pow(g.color[a * 4 + m] / 255, 1 / 2.2); D[j * 4 + 3] = 255;
    }
  }
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const j = y * size + x; if (Z[j] < -1e8 && (Z[j - 1] > -1e8 || Z[j + 1] > -1e8 || Z[j - size] > -1e8 || Z[j + size] > -1e8)) { D[j * 4] = 13; D[j * 4 + 1] = 10; D[j * 4 + 2] = 12; D[j * 4 + 3] = 255; } }
  return {size, data: D};
}

const FIRST = ['Reposo'];
const MIMIC = {parpadeo: 'Parpadear', izquierda: 'Mirar izquierda', derecha: 'Mirar derecha', arriba: 'Mirar arriba', abajo: 'Mirar abajo', feliz: 'Feliz', risa: 'Risa', enojo: 'Enojo', triste: 'Triste', sorpresa: 'Sorpresa', sueno: 'Sueño', dolor: 'Dolor'}, FINE = 20000;
// La cara viva: puntos en reposo, colores y cuánto se corre cada punto en cada gesto.
export function features(ch) {
  const R = ch.face?.(); if (!R) return null; const T = targets(R.face), n = R.n * 3, rest = R.pose(R.rest, new Float32Array(n)), now = new Float32Array(n), moves = {}, color = new Uint8Array(R.n * 3);
  for (const [k, name] of Object.entries(MIMIC)) { R.pose(T[name], now); const d = moves[k] = new Int16Array(n); for (let i = 0; i < n; i++) d[i] = Math.max(-32767, Math.min(32767, Math.round((now[i] - rest[i]) * FINE))); }
  R.C.forEach((c, i) => color.set(rgb(c), i * 3)); return {rest, moves, color, index: new Uint16Array(R.I), fine: FINE};
}
export function create({makeCanvas}) {
  const built = new Map();
  // under: la ropa que va bajo la armadura. Solo se cambia a quien trae armadura; a los demás, su atuendo es su ropa.
  function actor(key, {spec, profile, under = null, size = 512, clips = FIRST, live = false}) {
    const own = armed(spec, profile) || roll(profile), raw = under && own.armor?.chest && own.armor.chest !== 'ninguno' ? {...own, ...under} : own, chosen = complete(raw), grow = (Number(raw.tall) || chosen.body.height) / chosen.body.height, ch = build(chosen), canvas = makeCanvas(size);
    paintAtlas(canvas.getContext('2d'), ch, size, true);
    built.set(key, ch);
    const shape = geometry(ch); let face = null; try { face = portrait(shape, ch, canvas.getContext('2d').getImageData(0, 0, size, size)); } catch {}
    // De cerca la cara es otra capa, con párpados, cejas y boca que se mueven; entonces no va pintada en la piel.
    let mimic = null; if (live) try { mimic = features(ch); paintAtlas(canvas.getContext('2d'), ch, size); } catch { mimic = null; }
    return {key, spec: chosen, geometry: shape, /* cada prenda, en el orden de la malla, y sus cuadros */ parts: ch.parts.map(p => ({name: p.name, n: p.F.length})), face, mimic, bones: skeleton(ch), grip: ch.grip?.side ? {side: ch.grip.side, kind: ch.grip.kind, off: (ch.grip.off || 0) * ch.grip.cm} : null, clips: clips.map(c => clip(ch, c)).filter(Boolean), height: ch.height * ch.scale * grow, scale: ch.scale * grow, canvas};
  }
  return {actor, clip: (key, name) => built.has(key) ? clip(built.get(key), name) : null, drop: key => built.delete(key), names: () => Object.keys(CLIPS)};
}

// Lista de memorias que se ceden en vez de copiarse.
export function buffers(value, out = []) {
  if (ArrayBuffer.isView(value)) out.push(value.buffer); else if (value && typeof value === 'object' && !(typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap)) for (const v of Object.values(value)) buffers(v, out);
  return out;
}
// Una ficha pegada sin arma toma la que tu héroe lleva en el juego, con su escudo.
const armed = (spec, profile) => !spec || !profile || spec.weapon && spec.weapon.type !== 'ninguna' ? spec : {...spec, weapon: roll(profile).weapon};
export {roll, armed, complete, known, beings};
