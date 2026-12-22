/* Taller de personajes: toma una ficha del Motor de personajes de Sok y entrega datos planos, listos para dibujar.
 * Corre igual en un hilo aparte (lo normal) o en la página. No toca el DOM ni three.js. */
import {BONES, CLIPS, bake, parentOf} from './motor/rig.js';
import {complete, build, paintAtlas, mapUV} from './motor/character.js';
import {effects} from './motor/effects.js';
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
export function clip(ch, name) {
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

const FIRST = ['Reposo'];
export function create({makeCanvas}) {
  const built = new Map();
  function actor(key, {spec, profile, size = 512, clips = FIRST}) {
    const raw = spec || roll(profile), chosen = complete(raw), grow = (Number(raw.tall) || chosen.body.height) / chosen.body.height, ch = build(chosen), canvas = makeCanvas(size);
    paintAtlas(canvas.getContext('2d'), ch, size);
    built.set(key, ch);
    return {key, spec: chosen, geometry: geometry(ch), bones: skeleton(ch), clips: clips.map(c => clip(ch, c)).filter(Boolean), height: ch.height * ch.scale * grow, scale: ch.scale * grow, canvas};
  }
  return {actor, clip: (key, name) => built.has(key) ? clip(built.get(key), name) : null, drop: key => built.delete(key), names: () => Object.keys(CLIPS)};
}

// Lista de memorias que se ceden en vez de copiarse.
export function buffers(value, out = []) {
  if (ArrayBuffer.isView(value)) out.push(value.buffer); else if (value && typeof value === 'object' && !(typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap)) for (const v of Object.values(value)) buffers(v, out);
  return out;
}
export {roll, complete, known, beings};
