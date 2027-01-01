/* Taller de personajes: toma una ficha del Motor de personajes de Sok y entrega datos planos, listos para dibujar.
 * Corre igual en un hilo aparte (lo normal) o en la página. No toca el DOM ni three.js. */
import {BONES, CLIPS, bake, parentOf} from './motor/rig.js';
import {complete, build, paintAtlas, mapUV, inkOf} from './motor/character.js';
import {effects} from './motor/effects.js';
import {targets, jawOf} from './motor/face.js';
import {lock} from './candado.js';
import {STYLES, pictured} from './ajuar.js';
import {roll, known, beings, palette, TINTS} from './azar.js';
import {CUTS} from './motor/cuts.js';

const MOVE = ['WeaponL', 'WeaponR', 'Gear1', 'Gear2'];
/* Cada cuerpo lleva solo los huesos que tiene: los de siempre, y los de mandíbula, cola, alas y dedos cuando le tocan.
 * Los de siempre van primero y en el mismo orden para todos; de ellos depende quien mueve el cuerpo (juego/mundo). */
// El motor trae además huesos de ayuda (cadera, rodilla, regazo, punta de los dedos) que solo se mueven en sus propias animaciones.
// Aquí el cuerpo también se mueve por su cuenta: lo que cuelga de ellos se reparte entre los huesos de verdad.
const AID = /^((Hip|Knee|Lap|Side|Drape)|(Index|Middle|Ring|Pinky)End)[LR]$/, HOLD = {Hip: s => ['Hips', 'Thigh' + s], Knee: s => ['Thigh' + s, 'Shin' + s], Lap: () => ['Hips'], Side: () => ['Hips'], Drape: s => ['Thigh' + s]};
const plain = w => { if (!Object.keys(w).some(b => AID.test(b))) return w; const o = {}; for (const b in w) { const s = b.at(-1), k = b.slice(0, -1), to = !AID.test(b) ? [b] : k.endsWith('End') ? [k.slice(0, -3) + 'Tip' + s] : HOLD[k](s); for (const t of to) o[t] = (o[t] || 0) + w[b] / to.length; } return o; };
const EXTRA = /^(Jaw|Tail\d|TailTip|Wing|Fae|(Index|Middle|Ring|Pinky)(Tip)?[LR]$|ThumbTip)/, OWN = BONES.filter(b => !AID.test(b)), CORE = OWN.filter(b => !EXTRA.test(b)), REST = OWN.filter(b => EXTRA.test(b));
export const bonesOf = ch => ch.boneList ||= [...CORE, ...REST.filter(b => ch.joints[b])];
const slots = ch => ch.boneAt ||= Object.fromEntries(bonesOf(ch).map((b, i) => [b, i]));
const byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
const rgb = c => [1, 3, 5].map(i => parseInt(String(c).slice(i, i + 2), 16) || 0);

// Los cuatro huesos que más pesan, en bytes que siempre suman 255.
function weights(w, at) {
  const e = Object.entries(plain(w)).filter(x => x[1] > .001).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = e.reduce((a, x) => a + x[1], 0) || 1;
  const bones = [0, 0, 0, 0], k = [0, 0, 0, 0]; let left = 255;
  e.forEach(([b, v], i) => { bones[i] = at[b] ?? 0; k[i] = i === e.length - 1 ? left : Math.min(left, Math.round(v / sum * 255)); left -= k[i]; });
  if (!e.length) k[0] = 255;
  return {bones, k};
}

export function geometry(ch) {
  const quads = ch.parts.reduce((n, p) => n + p.F.length, 0), n = quads * 4, light = ch.parts.reduce((n, p) => n + (p.mat === 'luz' ? p.F.length : 0), 0), at = slots(ch), list = m => n > 65535 ? new Uint32Array(m * 6) : new Uint16Array(m * 6), pen = inkOf(ch);
  const out = {position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Uint16Array(n * 2), color: new Uint8Array(n * 4), ink: new Uint8Array(n * 4), bones: new Uint8Array(n * 4), weights: new Uint8Array(n * 4), index: list(quads - light), /* lo translúcido (alas de hada) se dibuja aparte, sin contorno */ glow: light ? list(light) : null, /* grueso del contorno */ pen: pen.k};
  let v = 0, t = 0, u = 0;
  for (const p of ch.parts) {
    const N = p.ink(), W = p.W.map(w => weights(w, at)), ink = rgb(p.inkColor || pen.color).map(c => byte(Math.pow(c / 255, 2.2))), thin = p.mat === 'metal' ? .55 : 1;
    for (const F of p.F) {
      const b = v, shade = F.shade.map(s => byte(Math.pow(s, 2.2)));
      F.f.forEach((q, i) => {
        for (let k = 0; k < 3; k++) { out.position[v * 3 + k] = p.P[q][k]; out.normal[v * 3 + k] = N[q][k] * thin; out.color[v * 4 + k] = shade[k]; out.ink[v * 4 + k] = ink[k]; }
        out.color[v * 4 + 3] = out.ink[v * 4 + 3] = 255;
        const [x, y] = mapUV(ch.atlas[F.chart], F.uv[i]); out.uv[v * 2] = Math.max(0, Math.min(65535, Math.round(x * 65535))); out.uv[v * 2 + 1] = Math.max(0, Math.min(65535, Math.round(y * 65535)));
        out.bones.set(W[q].bones, v * 4); out.weights.set(W[q].k, v * 4); v++;
      });
      const two = [b, b + 1, b + 2, b, b + 2, b + 3]; if (p.mat === 'luz') { out.glow.set(two, u); u += 6; } else { out.index.set(two, t); t += 6; }
    }
  }
  return out;
}

export function skeleton(ch) {
  const at = slots(ch); return bonesOf(ch).map(b => { const p = parentOf(ch, b), j = ch.joints[b] || [0, 0, 0], q = p && ch.joints[p] || [0, 0, 0]; return {name: b, parent: p ? at[p] : -1, at: [j[0] - q[0], j[1] - q[1], j[2] - q[2]]}; });
}

// Una animación: giros de cada hueso en enteros cortos, dónde va la cadera, y los trazos de tinta del golpe.
// «Caminar·libre» es la misma animación con el arma guardada: las manos no la sostienen.
const FREE = '·libre';
export function clip(ch, name) {
  if (name.endsWith(FREE)) { const {shield} = ch.grip || {}, bare = ch.bare ||= {...ch, grip: shield ? {shield} : null}, c = clip(bare, name.slice(0, -FREE.length)); return c && {...c, name}; }
  if (!CLIPS[name]) return null;
  const own = bonesOf(ch), all = own.length, B = bake(ch, name), n = B.n, q = new Int16Array(n * all * 4), p = new Float32Array(n * 3), move = {};
  // la boca de quien tiene hocico descansa como diga su cara
  const jaw = ch.joints.Jaw && ch.face ? jawOf(ch.face().rest) : 0, rest = [Math.sin(jaw / 2), 0, 0, Math.cos(jaw / 2)];
  own.forEach((b, i) => { const Q = b === 'Jaw' ? null : B.q[b], calm = b === 'Jaw' ? rest : [0, 0, 0, 1]; for (let f = 0; f < n; f++) { const w = Q?.[f] || calm, o = (f * all + i) * 4; for (let k = 0; k < 4; k++) q[o + k] = Math.round(Math.max(-1, Math.min(1, w[k])) * 32767); } });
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
const HANDY = /^(Weapon|Gear|Hand|Fingers|Forearm|Index|Middle|Ring|Pinky|Thumb|Wing|Fae|Tail)/;
export function portrait(g, ch, atlas, size = 96) {
  const own = bonesOf(ch), away = own.map(b => HANDY.test(b)), head = slots(ch).Head, y0 = ch.joints.Head[1]; let top = y0; const n = g.position.length / 3;
  for (let v = 0; v < n; v++) if (g.bones[v * 4] === head && g.weights[v * 4] > 200) top = Math.max(top, g.position[v * 3 + 1]);
  const low = y0 - (top - y0) * .34, tall = Math.min(top - low, (y0 - low) * 5.2) * 1.08, k = size / tall, turn = .38, c = Math.cos(turn), s = Math.sin(turn), zc = ch.joints.Head[2], D = new Uint8ClampedArray(size * size * 4), Z = new Float32Array(size * size).fill(-1e9), S = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) { const x = g.position[v * 3], z = g.position[v * 3 + 2] - zc; S[v * 3] = size / 2 + (x * c + z * s) * k; S[v * 3 + 1] = size - (g.position[v * 3 + 1] - low) * k; S[v * 3 + 2] = z * c - x * s; }
  for (let i = 0; i < g.index.length; i += 3) {
    const a = g.index[i], b = g.index[i + 1], d = g.index[i + 2]; if (away[g.bones[a * 4]]) continue;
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
/* Lo que hace falta para pedirle más animaciones a un cuerpo que ya se entregó: articulaciones, agarre y proporciones.
 * La malla y las pinturas se sueltan: con la calle llena, guardarlas por cada vecino se comía la memoria del teléfono. */
export function bony(ch) {
  const {parts, charts, atlas, face, mode, spec, bare, ...own} = ch, rest = ch.joints.Jaw && face ? {rest: face().rest} : null;
  // El motor 2.44 mira las alas y el vuelo de capas y faldas en cada animación: de la malla se queda solo eso.
  const hang = w => Object.keys(w).some(b => /^(Cape|Skirt)/.test(b) && w[b] > .45), hems = (parts || []).map(({name, P, W}) => { if (/^Ala /.test(name)) return {name, P, W}; const keep = W.map((w, i) => hang(w) ? i : -1).filter(i => i >= 0); return keep.length ? {name, P: keep.map(i => P[i]), W: keep.map(i => W[i])} : null; }).filter(Boolean);
  bonesOf(ch); return {...own, parts: hems, boneList: ch.boneList, boneAt: slots(ch), face: rest && (() => rest)};
}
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
  // look: la persona que se hizo en el creador (raza, cuerpo, cara, pelo). La ropa, la armadura y las armas las sigue poniendo su equipo.
  function actor(key, {spec, profile, look = null, under = null, size = 512, clips = FIRST, live = false}) {
    const own = armed(spec, profile) || person(roll(profile), look, profile, under), raw = lock(under && !profile?.outfit && !profile?.style && own.armor?.chest && own.armor.chest !== 'ninguno' ? {...own, ...under} : own, {creature: known(profile?.beingId) || spec?.kind === 'criatura' && !profile?.classId, hero: !!profile?.classId}), chosen = complete(raw), grow = (Number(raw.tall) || chosen.body.height) / chosen.body.height, ch = build(chosen), canvas = makeCanvas(size);
    paintAtlas(canvas.getContext('2d'), ch, size, true);
    const shape = geometry(ch); let face = null; try { face = portrait(shape, ch, canvas.getContext('2d').getImageData(0, 0, size, size)); } catch {}
    // De cerca la cara es otra capa, con párpados, cejas y boca que se mueven; entonces no va pintada en la piel.
    let mimic = null; if (live) try { mimic = features(ch); paintAtlas(canvas.getContext('2d'), ch, size); } catch { mimic = null; }
    const first = clips.map(c => clip(ch, c)).filter(Boolean); built.set(key, bony(ch));
    return {key, spec: {...chosen, ...(known(profile?.beingId) || spec?.kind === 'criatura' && !profile?.classId ? {kind: 'criatura'} : {})}, geometry: shape, /* cada prenda, en el orden de la malla, y sus cuadros */ parts: ch.parts.map(p => ({name: p.name, n: p.F.length})), face, mimic, bones: skeleton(ch), grip: ch.grip?.side ? {side: ch.grip.side, kind: ch.grip.kind, off: (ch.grip.off || 0) * ch.grip.cm} : null, clips: first, height: ch.height * ch.scale * grow, scale: ch.scale * grow, canvas};
  }
  return {actor, guide, /* en una copia: así las cuentas de cada animación también se sueltan */ clip: (key, name) => built.has(key) ? clip({...built.get(key)}, name) : null, drop: key => built.delete(key), names: () => Object.keys(CLIPS)};
}

// Quién es (del creador) sobre lo que lleva puesto (del sorteo de su oficio y su equipo).
const SELF = ['race', 'skin', 'body', 'face', 'hair', 'glasses'];
export function person(gear, look, profile = {}, under = null) {
  if (!look) return gear; const out = {...gear}; for (const k of SELF) if (look[k] !== undefined) out[k] = look[k]; out.tall = Number(look.body?.height) || gear.tall;
  if (Array.isArray(look.accessories)) out.accessories = [...look.accessories, ...(gear.accessories || [])];
  // La ropa de una ficha hecha con imagen: se respeta por capas, con la armadura que de verdad trae su kit.
  if (profile.outfit) { Object.assign(out, pictured(gear, profile.outfit)); for (const k of SELF) if (look[k] !== undefined) out[k] = look[k]; return out; }
  // Sin armadura puede ir con la ropa de su oficio o con la que eligió.
  if (profile.plain && under && !(out.armor?.chest && out.armor.chest !== 'ninguno')) Object.assign(out, {dress: {type: 'ninguno'}, over: {type: 'ninguno'}, outer: {type: 'ninguno'}, armor: {...out.armor, helmet: 'ninguno'}}, under);
  return out;
}
// Lista de memorias que se ceden en vez de copiarse.
export function buffers(value, out = []) {
  if (ArrayBuffer.isView(value)) out.push(value.buffer); else if (value && typeof value === 'object' && !(typeof ImageBitmap !== 'undefined' && value instanceof ImageBitmap)) for (const v of Object.values(value)) buffers(v, out);
  return out;
}
// Una ficha pegada sin arma toma la que tu héroe lleva en el juego, con su escudo.
const armed = (spec, profile) => !spec || !profile || spec.weapon && spec.weapon.type !== 'ninguna' ? spec : {...spec, weapon: roll(profile).weapon};
export {roll, armed, complete, known, beings, lock};
/* Lo que el creador puede ofrecer para una raza: solo lo que ese pueblo tiene de verdad. Nada de aquí se salta el candado. */
const MANE = ['ninguna', 'bigote', 'perilla', 'corta', 'completa', 'larga', 'trenzada'], MORE = {humano: {beard: MANE}, elfo: {}, enano: {beard: MANE}, semiorco: {beard: MANE, tusks: ['ninguno', 'cortos', 'medianos']}, orco: {beard: MANE, tusks: ['ninguno', 'cortos', 'medianos']}, celestial: {beard: MANE}, goliat: {beard: MANE}, mediano: {beard: MANE.slice(0, 5)}, gnomo: {beard: MANE}, tiefling: {beard: MANE.slice(0, 5)}, lanae: {beard: MANE.slice(0, 5)},
  draconido: {horns: ['dragon', 'triples', 'rectos', 'curvos', 'cortos', 'ninguno'], crest: ['puas', 'placas', 'vela', 'abanico', 'ninguna'], tail: ['dragon', 'puas', 'ninguna']}, lizalin: {crest: ['puas', 'vela', 'peine', 'placas', 'ninguna']}, kobold: {horns: ['chicos', 'rectos', 'dragon'], crest: ['puas', 'peine', 'ninguna']}};
const DYES = ['#2b2629', '#3a2a24', '#5a3b2e', '#7a5236', '#a4502f', '#c08a4a', '#d9b067', '#e8e2da', '#8f8a88'], FIT = {fem: ['esbelta', 'atleta', 'reloj', 'voluptuosa'], masc: ['esbelto', 'atletico', 'musculoso', 'robusto']};
export function guide(profile = {}) {
  const p = palette(profile), many = Object.fromEntries(Object.entries(p.traits).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, [...new Set(v)]])), traits = {...many, ...(MORE[p.race] || {})}, muzzle = /^(draconido|lizalin|kobold|aviano|kenku)$/.test(p.race);
  return {id: p.id, race: p.race, tall: p.tall, skins: p.skins, hairs: [...new Set([...p.hairs, ...DYES])], irises: p.eyes, bald: p.bald, muzzle, traits, builds: FIT, styles: Object.entries(STYLES).map(([id, v]) => ({id, name: v.name})), tints: TINTS.map(t => t.slice(0, 3)), cuts: Object.entries(CUTS).map(([name, cut]) => ({name, cut: structuredClone(cut)})),
    eyes: ['sereno', 'redondo', 'dulce', 'atento', 'abierto', 'afilado', 'serio', 'desafiante', 'cansado', 'esceptico', 'triste', 'feroz'], brows: ['neutral', 'suave', 'firme', 'alta', 'serio', 'triste'], mouths: ['linea', 'sonrisa', 'seria', 'abierta'], chins: ['natural', 'redonda', 'punta', 'cuadrada']};
}
export {passes, ALLOWED} from './candado.js';
