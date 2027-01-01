/* Lumen · mucha gente a la vez sin que se trabe. No hay un tope de cuerpos: caben los que el aparato pueda mover (y guardar en su memoria).
 *  - figura(): la misma persona con menos caras, para verla de lejos. Se elige según cuánto mide en la pantalla, así que no se nota.
 *  - turno(): quien está lejos o a espaldas de la cámara acomoda su cuerpo cada dos, tres o más cuadros; caminar, camina siempre.
 *  - aforo(): mide qué tan fluido va el juego. Mientras alcance, entra otro vecino; si se atora, primero simplifica a los de lejos y solo al final suelta al más lejano. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoGentio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const {max, min, sqrt, abs, tan, PI} = Math;
  // Lado de la cuadrícula con que se junta la malla, en metros, y cuántos puntos de pantalla puede medir antes de que se note.
  const CELLS = [.065, .12], FINE = 2.1;

  /* Junta los vértices que caen en el mismo cuadrito, miran hacia el mismo lado y son del mismo miembro (limb: brazo o pierna, izquierda o derecha).
   * src y lo que devuelve: {position, normal, bones, weights, rgb, ink, index}. No usa nada de afuera: también corre en un trabajador aparte. */
  function cluster(src, cell, limb) {
    const P = src.position, N = src.normal, B = src.bones, n = P.length / 3, at = new Uint32Array(n), size = 1 << Math.ceil(Math.log2(n * 2)), slot = new Int32Array(size).fill(-1), keys = new Float64Array(n), from = new Uint32Array(n), many = new Uint32Array(n), S = new Float32Array(n * 13); let count = 0;
    for (let i = 0; i < n; i++) {
      const a = i * 3, b = i * 4, key = (((Math.floor(P[a] / cell) + 64) * 128 + Math.floor(P[a + 1] / cell) + 64) * 128 + Math.floor(P[a + 2] / cell) + 64) * 64 + limb[B[b]] * 8 + (N[a] < 0 ? 4 : 0) + (N[a + 1] < 0 ? 2 : 0) + (N[a + 2] < 0 ? 1 : 0);
      let h = Math.imul(key | 0, 2654435761) >>> 0 & size - 1; while (slot[h] >= 0 && keys[slot[h]] !== key) h = h + 1 & size - 1; let k = slot[h]; if (k < 0) { k = slot[h] = count++; keys[k] = key; from[k] = i; }
      at[i] = k; many[k]++; const s = k * 13; for (let j = 0; j < 3; j++) { S[s + j] += P[a + j]; S[s + 3 + j] += N[a + j]; S[s + 6 + j] += src.rgb[a + j]; } for (let j = 0; j < 4; j++) S[s + 9 + j] += src.ink[b + j];
    }
    const out = {position: new Float32Array(count * 3), normal: new Float32Array(count * 3), bones: new B.constructor(count * 4), weights: new src.weights.constructor(count * 4), rgb: new Float32Array(count * 3), ink: new Float32Array(count * 4), index: null};
    for (let k = 0; k < count; k++) { const s = k * 13, l = Math.hypot(S[s + 3], S[s + 4], S[s + 5]) || 1; for (let j = 0; j < 3; j++) { out.position[k * 3 + j] = S[s + j] / many[k]; out.normal[k * 3 + j] = S[s + 3 + j] / l; out.rgb[k * 3 + j] = S[s + 6 + j] / many[k]; } for (let j = 0; j < 4; j++) { out.bones[k * 4 + j] = B[from[k] * 4 + j]; out.weights[k * 4 + j] = src.weights[from[k] * 4 + j]; out.ink[k * 4 + j] = S[s + 9 + j] / many[k]; } }
    const I = src.index, list = [], seen = new Set(); for (let i = 0; i < I.length; i += 3) { const a = at[I[i]], b = at[I[i + 1]], c = at[I[i + 2]]; if (a === b || b === c || a === c) continue; const lo = Math.min(a, b, c), hi = Math.max(a, b, c), id = (lo * count + a + b + c - lo - hi) * count + hi; if (seen.has(id)) continue; seen.add(id); list.push(a, b, c); }
    out.index = new Uint16Array(list); return out;
  }
  // El color de cada vértice, sacado de la pintura del cuerpo: de lejos no hace falta la lámina.
  function painted(g, image, canvas) {
    const S = 256, n = g.uv.length / 2, rgb = new Float32Array(n * 3), c = canvas(S), x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(image, 0, 0, S, S); const px = x.getImageData(0, 0, S, S).data, U = g.uv, C = g.color, full = a => a instanceof Float32Array ? 1 : a instanceof Uint16Array ? 65535 : 255, u1 = full(U), c1 = full(C);
    for (let i = 0; i < n; i++) { const u = Math.min(S - 1, Math.max(0, Math.floor(U[i * 2] / u1 * S))), v = Math.min(S - 1, Math.max(0, Math.floor(U[i * 2 + 1] / u1 * S))), k = (v * S + u) * 4; for (let j = 0; j < 3; j++) rgb[i * 3 + j] = Math.pow(px[k + j] / 255, 2.2) * C[i * 4 + j] / c1; }
    return rgb;
  }
  function levels(g, image, cells, limb, canvas) { const k = g.ink instanceof Float32Array ? 1 : g.ink instanceof Uint16Array ? 65535 : 255; let s = {position: g.position, normal: g.normal, bones: g.bones, weights: g.weights, index: g.index, rgb: painted(g, image, canvas), ink: Float32Array.from(g.ink, v => v / k)}; return cells.map(c => s = cluster(s, c, limb)); }
  /* Las figuras se calculan aparte para que el juego no dé tirones; si el navegador no deja, aquí mismo. */
  let hand = null, broken = false, serial = 0; const waiting = new Map();
  function simplify(g, image, cells, limb, doc) {
    const here = () => levels(g, image, cells, limb, S => { const c = doc.createElement('canvas'); c.width = c.height = S; return c; });
    if (broken || typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' || typeof createImageBitmap !== 'function') return Promise.resolve().then(here);
    const {position, normal, bones, weights, index, uv, color, ink} = g;
    return createImageBitmap(image, {resizeWidth: 256, resizeHeight: 256}).then(small => new Promise(done => {
      const fall = () => { broken = true; hand = null; const l = [...waiting.values()]; waiting.clear(); for (const f of l) f(null); };
      if (!hand) { const src = [cluster, painted, levels].map(f => f.toString()).join(';\n') + ';onmessage=e=>{const d=e.data;let out=null;try{out=levels(d.g,d.image,d.cells,d.limb,S=>new OffscreenCanvas(S,S))}catch(_){}d.image.close();postMessage({id:d.id,out})}'; hand = new Worker(URL.createObjectURL(new Blob([src], {type: 'text/javascript'}))); hand.onmessage = e => { const f = waiting.get(e.data.id); waiting.delete(e.data.id); f?.(e.data.out); }; hand.onerror = fall; }
      const id = ++serial; waiting.set(id, done); hand.postMessage({id, g: {position, normal, bones, weights, index, uv, color, ink}, image: small, cells, limb}, [small]);
    })).then(out => out || here(), () => { broken = true; return here(); });
  }
  /* Le pone a un cuerpo sus figuras de lejos. Se llama antes de velarlo, para que se tiñan igual que él. */
  function figura(THREE, b, doc) {
    const g = b.data?.geometry, image = b.data?.image || b.data?.canvas; if (!g?.uv || !image || !b.meshes?.[1] || !b.frame) return b;
    const at = (a, s, norm) => new THREE.BufferAttribute(a, s, norm), limb = Uint8Array.from(b.data.bones, o => (/L$/.test(o.name) ? 1 : /R$/.test(o.name) ? 2 : 0) * 2 + (/Arm|Hand|Thumb|Index|Finger|Middle|Ring|Pinky|Fore/.test(o.name) ? 1 : 0));
    const wrap = list => list.map(src => { const q = {position: at(src.position, 3), normal: at(src.normal, 3), skinIndex: at(src.bones, 4), skinWeight: at(src.weights, 4, true)}; b.giro?.remap(q); const index = at(src.index, 1), geo = new THREE.BufferGeometry(), rim = new THREE.BufferGeometry(); for (const o of [geo, rim]) { for (const k in q) o.setAttribute(k, q[k]); o.setIndex(index); o.boundingSphere = b.meshes[0].geometry.boundingSphere; } geo.setAttribute('color', at(src.rgb, 3)); rim.setAttribute('color', at(src.ink, 4)); return {geo, rim, faces: src.index.length / 3}; });
    let far = null, gone = false;
    const [skin, line] = b.meshes, near = line.geometry, plain = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({vertexColors: true, skinning: true, side: THREE.DoubleSide})); plain.bind(skin.skeleton, new THREE.Matrix4()); plain.frustumCulled = false; plain.visible = false; b.frame.add(plain);
    let now = 0; const end = b.dispose;
    b.far = {get geos() { return (far || []).flatMap(f => [f.geo, f.rim]); }, get faces() { return far?.map(f => f.faces); }, get level() { return now; }, set(n) { if (n === now || !far) return; now = n; skin.visible = !n; plain.visible = !!n; if (n) plain.geometry = far[n - 1].geo; line.geometry = n ? far[n - 1].rim : near; b.face(!n); }};
    b.dispose = () => { gone = true; b.far.set(0); end(); for (const f of far || []) { f.geo.dispose(); f.rim.dispose(); } plain.material.dispose(); };
    b.far.ready = simplify(g, image, CELLS.map(c => c / (b.data.scale || 1)), limb, doc).then(l => { if (!gone) far = wrap(l); }, () => {}); return b;
  }
  // A qué distancia se cambia de figura en esta pantalla. ahorro: 0 normal, 1 y 2 cuando el aparato va justo.
  const reach = (high, fov = 46, ahorro = 0) => CELLS.map(c => c * high / (2 * tan(fov * PI / 360) * FINE * (1 + ahorro * .7)));
  // Cada cuántos cuadros se acomoda un cuerpo a tantos metros. Fuera de cuadro casi no importa.
  const pace = (d, shown, ahorro = 0) => !shown ? d < 5 ? 2 : 8 : d < 8 - ahorro * 2 ? 1 : d < 15 - ahorro * 4 ? 2 : d < 24 - ahorro * 5 ? 3 : 5;
  /* Junta el tiempo de los cuadros que se salta y lo entrega de una vez: la animación no se atrasa. */
  function turno(p, dt, tick, every) { p.owed = (p.owed || 0) + dt; if (every > 1 && (tick + (p.seed8 || 0)) % every) return 0; const t = min(p.owed, .2); p.owed = 0; return t; }
  // Lo que ve la cámara, con margen para brazos y herramientas.
  function lens(camera) { const e = camera.matrixWorld.elements, w = tan((camera.fov || 46) * PI / 360) * (camera.aspect || 1), f = [-e[8], -e[9], -e[10]], r = [e[0], e[1], e[2]], o = [e[12], e[13], e[14]], slope = sqrt(1 + w * w); return q => { const x = q[0] - o[0], y = q[1] + .9 - o[1], z = q[2] - o[2], a = x * f[0] + y * f[1] + z * f[2]; return a > -1.4 && abs(x * r[0] + y * r[1] + z * r[2]) < max(0, a) * w + 1.4 * slope; }; }

  /* piso: los cuerpos que siempre caben, los mismos de antes. De ahí para arriba manda la fluidez.
   * Con menos de 34 cuadros por segundo ya no entra nadie y se simplifica a los de lejos; si aun así baja de 27, se suelta al más lejano. Al recuperarse, vuelven.
   * gigas: la memoria que dice tener el aparato (navigator.deviceMemory). Cada vecino ocupa unos 10 MB; con poca memoria el navegador cierra la página, así que ahí hay cupo. */
  const cabida = (piso, gigas) => gigas > 0 && gigas < 8 ? max(piso, Math.round(gigas * 22)) : Infinity;
  function aforo(piso, gigas) {
    const cupo = cabida(piso, gigas);
    const me = {piso, cupo, most: Infinity, ahorro: 0, fps: 60, open: true}; let sum = 0, n = 0, slow = 0, stuck = 0, good = 0, warm = 8;
    me.step = (dt, bodies) => {
      if (!(dt > 0)) return me; sum += dt; n++; if (sum < 1) return me; me.fps = n / sum; sum = n = 0;
      if (warm > 0) { warm--; me.open = true; return me; } // al entrar, el aparato va lento por estar cargando el pueblo, no por la gente
      me.open = me.fps >= 34;
      if (me.open) { good++; slow = stuck = 0; if (me.most !== Infinity && (good >= 3 || me.fps >= 45)) { if (bodies >= me.most - 1) me.most += me.fps >= 45 ? 3 : 1; good = 0; } else if (good >= 20 && me.ahorro) { good = 0; me.ahorro--; } return me; }
      good = 0; if (++slow >= 2 && me.ahorro < 2) { slow = 0; me.ahorro++; } else if (me.ahorro === 2 && me.fps < 27 && ++stuck >= 2) { stuck = 0; me.most = max(piso, min(me.most, bodies) - 2); } return me;
    };
    me.room = bodies => min(cupo, me.most, me.open ? Infinity : max(piso, bodies)); return me;
  }
  return {figura, cluster, simplify, reach, pace, turno, lens, aforo, CELLS};
});
