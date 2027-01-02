/* Dibujante de respaldo para el motor 3D cuando el navegador no ofrece WebGL.
 * Proyecta la misma escena de Three.js con Canvas 2D (algoritmo del pintor): sin texturas
 * finas ni sombreadores, pero con el mismo mapa, cámara, visión y fichas. Una tarjeta gráfica
 * bloqueada deja de impedir la partida.
 */
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FHSoftRenderer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const LENS = 1.3, NEAR = .12, REACH = 17, PIECE = 1.6, LIMIT = 9000, TRAZOS = 4000;

  function hasWebGL(doc) {
    try {
      const probe = doc.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl') || probe.getContext('experimental-webgl');
      if (!gl) return false;
      gl.getExtension?.('WEBGL_lose_context')?.loseContext?.();
      return true;
    } catch { return false; }
  }

  function create(THREE, options, extra = {}) {
    const doc = extra.document || root.document;
    if (!extra.force && hasWebGL(doc)) return new THREE.WebGLRenderer(options);
    return soft(THREE, options, extra);
  }

  function soft(THREE, options = {}, extra = {}) {
    const canvas = options.canvas || root.document.createElement('canvas');
    const ctx = canvas.getContext('2d', { alpha: false });
    const now = extra.now || (() => root.performance.now());
    let ratio = 1, width = canvas.width, height = canvas.height, target = null, sight = null, clear = '#000';
    let mask = null, maskAt = -1e9, lastEnd = -1e9, cost = 0, seat = [Infinity, 0, 0, 0];
    const viewport = new THREE.Vector4(), scissor = new THREE.Vector4();
    const viewProjection = new THREE.Matrix4(), frustum = new THREE.Frustum(), sphere = new THREE.Sphere();
    const instance = new THREE.Matrix4(), world = new THREE.Matrix4(), cameraAt = new THREE.Vector3(), focus = new THREE.Vector3();
    const tints = new WeakMap(), scratch = root.document?.createElement?.('canvas');
    const scratchContext = scratch?.getContext?.('2d', { willReadFrequently: true });

    // Color medio de una textura: suficiente para distinguir madera, piedra o pasto.
    function tint(map) {
      const image = map?.image;
      if (!image || !scratchContext || !(image.width || image.videoWidth)) return null;
      const known = tints.get(image);
      if (known) return known;
      try {
        scratch.width = scratch.height = 4;
        scratchContext.clearRect(0, 0, 4, 4); scratchContext.drawImage(image, 0, 0, 4, 4);
        const data = scratchContext.getImageData(0, 0, 4, 4).data, sum = [0, 0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255; sum[0] += data[i] * a; sum[1] += data[i + 1] * a; sum[2] += data[i + 2] * a; sum[3] += a;
        }
        if (!sum[3]) return null;
        const color = [sum[0] / sum[3] / 255, sum[1] / sum[3] / 255, sum[2] / sum[3] / 255];
        tints.set(image, color); return color;
      } catch { return null; }
    }
    // Un cuerpo del Motor de personajes: se dobla hueso por hueso y se pinta con su propia profundidad en un lienzo chico.
    const bodies = new WeakMap(), pixels = new WeakMap();
    function atlas(image) {
      if (pixels.has(image)) return pixels.get(image); let out = null;
      try { const c = root.document.createElement('canvas'); c.width = image.width; c.height = image.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0); out = { w: c.width, h: c.height, data: g.getImageData(0, 0, c.width, c.height).data }; } catch { /* sin permiso para leerlo */ }
      pixels.set(image, out); return out;
    }
    function puppet(o, e, W, H) {
      const image = o.material.map?.image, tex = image?.width ? atlas(image) : null, g = o.geometry.attributes, m = o.matrixWorld.elements; if (!tex || !o.skeleton) return null;
      const spot = (x, y, z) => { const w = e[3] * x + e[7] * y + e[11] * z + e[15]; return [((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * .5 + .5) * W, (.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * .5) * H, w]; };
      const foot = spot(m[12], m[13], m[14]); if (!(foot[2] > NEAR)) return null; let b = bodies.get(o); const t = now();
      // Quien pasa pegado a la lente no se dibuja: taparía la pantalla entera.
      if (Math.min(foot[2], spot(m[12], m[13] + 1.2, m[14])[2]) < LENS) return null;
      // La figura guardada sirve mientras siga casi a la misma distancia; si no, se estiraría hasta cubrirlo todo.
      const grown = b ? b.deep / foot[2] : 1;
      if (b && t - b.at < 90 + b.cost * 3 && grown < 1.3 && grown > .6) return { b, foot };
      if (!b) bodies.set(o, b = { canvas: root.document.createElement('canvas'), at: 0, cost: 0 });
      o.skeleton.update(); const B = o.skeleton.boneMatrices, P = g.position.array, I = g.skinIndex.array, K = g.skinWeight.array, n = g.position.count, S = b.spots?.length === n * 3 ? b.spots : b.spots = new Float32Array(n * 3); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let v = 0; v < n; v++) {
        const px = P[v * 3], py = P[v * 3 + 1], pz = P[v * 3 + 2]; let x = 0, y = 0, z = 0;
        for (let k = v * 4; k < v * 4 + 4; k++) { const q = K[k] / 255; if (!q) break; const a = I[k] * 16; x += q * (B[a] * px + B[a + 4] * py + B[a + 8] * pz + B[a + 12]); y += q * (B[a + 1] * px + B[a + 5] * py + B[a + 9] * pz + B[a + 13]); z += q * (B[a + 2] * px + B[a + 6] * py + B[a + 10] * pz + B[a + 14]); }
        const p = spot(x, y, z); S[v * 3] = p[0]; S[v * 3 + 1] = p[1]; S[v * 3 + 2] = p[2]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1];
      }
      x0 = Math.floor(Math.max(x0, -40)) - 2; y0 = Math.floor(Math.max(y0, -40)) - 2; const w = Math.min(700, Math.ceil(Math.min(x1, W + 40)) + 2 - x0), h = Math.min(900, Math.ceil(Math.min(y1, H + 40)) + 2 - y0); if (!(w > 3 && h > 3)) { b.w = 0; b.at = t; b.deep = foot[2]; return null; }
      const c = b.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const ctx2 = c.getContext('2d'), img = ctx2.createImageData(w, h), D = img.data, Z = new Float32Array(w * h), U = g.uv.array, C = g.color.array, X = o.geometry.index.array, tone = o.material.color, glow = !!o.userData.glow;
      const gamma = b.gamma || (b.gamma = Uint8Array.from({ length: 256 }, (_, i) => Math.round(Math.pow(i / 255, 1 / 2.2) * 255)));
      for (let i = 0; i < X.length; i += 3) {
        const a = X[i], q = X[i + 1], r = X[i + 2], ax = S[a * 3] - x0, ay = S[a * 3 + 1] - y0, bx = S[q * 3] - x0, by = S[q * 3 + 1] - y0, cx = S[r * 3] - x0, cy = S[r * 3 + 1] - y0, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (!area) continue;
        const u0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), u1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx))), v0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), v1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy))), za = 1 / S[a * 3 + 2], zb = 1 / S[q * 3 + 2], zc = 1 / S[r * 3 + 2];
        const kr = gamma[C[a * 4]] / 255 * tone.r, kg = gamma[C[a * 4 + 1]] / 255 * tone.g, kb = gamma[C[a * 4 + 2]] / 255 * tone.b;
        for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
          const s = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, l = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area, f = 1 - s - l; if (s < 0 || l < 0 || f < 0) continue;
          const d = f * za + s * zb + l * zc, j = y * w + x; if (d <= Z[j]) continue; Z[j] = d;
          const tx = Math.min(tex.w - 1, (f * U[a * 2] + s * U[q * 2] + l * U[r * 2]) / 65535 * tex.w | 0), ty = Math.min(tex.h - 1, (f * U[a * 2 + 1] + s * U[q * 2 + 1] + l * U[r * 2 + 1]) / 65535 * tex.h | 0), k = (ty * tex.w + tx) * 4;
          D[j * 4] = tex.data[k] * kr; D[j * 4 + 1] = tex.data[k + 1] * kg; D[j * 4 + 2] = tex.data[k + 2] * kb; D[j * 4 + 3] = glow ? tex.data[k + 3] : 255;
        }
      }
      if (!glow) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const j = y * w + x; if (!Z[j] && (Z[j - 1] || Z[j + 1] || Z[j - w] || Z[j + w])) { D[j * 4] = 13; D[j * 4 + 1] = 10; D[j * 4 + 2] = 12; D[j * 4 + 3] = 255; } }
      ctx2.putImageData(img, 0, 0); Object.assign(b, { at: t, cost: now() - t, w, h, dx: x0 - foot[0], dy: y0 - foot[1], deep: foot[2] }); return { b, foot };
    }
    function readMask() {
      if (!sight || !scratchContext) return null;
      if (mask && now() - maskAt < 160) return mask;
      maskAt = now();
      const w = 192, h = 240, extent = sight.extent();
      try {
        scratch.width = w; scratch.height = h; scratchContext.drawImage(sight.canvas, 0, 0, w, h);
        mask = { w, h, x: extent[0], z: extent[1], data: scratchContext.getImageData(0, 0, w, h).data };
      } catch { mask = null; }
      return mask;
    }
    function seen(m, x, z) {
      const u = Math.floor(x / m.x * m.w), v = Math.floor(z / m.z * m.h);
      return u >= 0 && v >= 0 && u < m.w && v < m.h && m.data[(v * m.w + u) * 4] > 100;
    }

    function render(scene, camera) {
      if (target || !ctx) return;
      // Si el teléfono tarda en dibujar, deja respirar a los controles entre cuadros.
      const start = now();
      // Con la cámara quieta el descanso es mayor: así tocar un botón responde al instante.
      const eye = camera.matrixWorld.elements, still = Math.abs(eye[12] - seat[0]) + Math.abs(eye[13] - seat[1]) + Math.abs(eye[14] - seat[2]) + Math.abs(eye[0] - seat[3]) < .004;
      if (start - lastEnd < Math.min(still ? 420 : 220, cost * (still ? 2 : .7))) return;
      seat = [eye[12], eye[13], eye[14], eye[0]];
      if (scene.autoUpdate !== false) scene.updateMatrixWorld();
      if (!camera.parent) camera.updateMatrixWorld();
      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(viewProjection);
      cameraAt.setFromMatrixPosition(camera.matrixWorld);
      camera.getWorldDirection(focus); focus.multiplyScalar(9).add(cameraAt);
      let drawn = 0, trazos = 0; // Los contornos tienen su propio tope: no le quitan lugar a los muros.
      const fog = readMask(), faces = [], W = canvas.width, H = canvas.height, e = viewProjection.elements;
      let ambient = .34;
      // Lo que pisa la heroína es la base: los suelos se pintan primero y de abajo arriba, sin pelear por el orden.
      let base = Infinity, hero = null;
      scene.traverseVisible(o => { if (o.isAmbientLight || o.isHemisphereLight) ambient = Math.max(ambient, Math.min(.8, o.intensity)); if (o.userData.fhPlayerVisual) { base = Math.min(base, o.matrixWorld.elements[13]); hero = o.matrixWorld.elements; } });
      if (base === Infinity) base = 0; base += .16;

      const project = p => {
        const w = e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15];
        return [((e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]) / w * .5 + .5) * W,
          (.5 - (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]) / w * .5) * H, w];
      };
      const near = p => e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15] > NEAR;

      function face(a, b, c, look, depth) {
        if (faces.length - trazos >= LIMIT) return;
        const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
        const ab = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), bc = Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]),
          ca = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]), longest = Math.max(ab, bc, ca);
        if (Math.hypot(cx - focus.x, cz - focus.z) - longest > self.reach) return;
        // De lejos bastan pedazos más grandes: así alcanza para dibujar más casas.
        if (depth && longest > Math.max(PIECE, Math.hypot(cx - ox, cz - oz) * .22)) {
          const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
          if (longest === ab) { const m = mid(a, b); face(a, m, c, look, depth - 1); face(m, b, c, look, depth - 1); }
          else if (longest === bc) { const m = mid(b, c); face(a, b, m, look, depth - 1); face(a, m, c, look, depth - 1); }
          else { const m = mid(c, a); face(a, b, m, look, depth - 1); face(m, b, c, look, depth - 1); }
          return;
        }
        // Un muro está justo en el borde de lo visible: vale si se ve el suelo a su lado, hacia la heroína.
        if (!look.always && fog && !seen(fog, cx, cz)) {
          if (!hero || cy < base) return;
          const hx = hero[12] - cx, hz = hero[14] - cz, far = Math.hypot(hx, hz) || 1, step = Math.min(.42, far);
          if (!seen(fog, cx + hx / far * step, cz + hz / far * step)) return;
        }
        // Quien dibuja puede quitar lo que estorba (techos, muros entre la cámara y el personaje).
        if (self.skip && look.owner && self.skip(cx, cy, cz, look.owner)) return;
        if (!near(a) || !near(b) || !near(c)) return;
        const A = project(a), B = project(b), C = project(c);
        if (Math.max(A[0], B[0], C[0]) < 0 || Math.min(A[0], B[0], C[0]) > W ||
          Math.max(A[1], B[1], C[1]) < 0 || Math.min(A[1], B[1], C[1]) > H) return;
        const turn = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
        if (!turn || look.side === 0 && turn > 0 || look.side === 1 && turn < 0) return;
        let shade = 1, ground = null;
        if (cy < base && cameraAt.y > base && Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) < .02 && look.lift < 1) ground = Math.round((cy + look.lift * .1) * 500);
        if (!look.flat) {
          const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
          const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = Math.hypot(nx, ny, nz) || 1;
          shade = Math.min(1.1, ambient + .28 + .3 * Math.abs(ny / n) + .14 * Math.abs(nx / n));
        }
        faces.push({ ground, d: (A[2] + B[2] + C[2]) / 3 - look.lift, A, B, C, look, shade, ka: a[3], kb: b[3], kc: c[3] });
      }

      function mesh(o, matrix) {
        const g = o.geometry, position = g?.attributes?.position;
        if (!position) return;
        if (o.isSkinnedMesh) {
          if (o.material.side === THREE.BackSide) return; const p = puppet(o, e, W, H); if (!p || !p.b.w) return; const k = p.b.deep / p.foot[2];
          faces.push({ d: p.foot[2] - (o.material.depthTest === false ? 50 : .45), sprite: p.b.canvas, x: p.foot[0] + p.b.dx * k, y: p.foot[1] + p.b.dy * k, w: p.b.w * k, h: p.b.h * k, alpha: o.material.transparent ? o.material.opacity : 1 }); return;
        }
        if (!g.boundingSphere) g.computeBoundingSphere();
        sphere.copy(g.boundingSphere).applyMatrix4(matrix);
        if (!frustum.intersectsSphere(sphere) ||
          Math.hypot(sphere.center.x - focus.x, sphere.center.z - focus.z) - sphere.radius > self.reach) return;
        const materials = Array.isArray(o.material) ? o.material : [o.material], index = g.index, m = matrix.elements;
        const total = index ? index.count : position.count, from = Math.max(0, g.drawRange.start), to = Math.min(total, from + g.drawRange.count);
        const groups = materials.length > 1 && g.groups.length ? g.groups : [{ start: from, count: to - from, materialIndex: 0 }];
        const at = i => {
          const k = index ? index.getX(i) : i, x = position.getX(k), y = position.getY(k), z = position.getZ(k);
          return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], k];
        };
        for (const group of groups) {
          const material = materials[group.materialIndex || 0];
          if (!material || material.visible === false || material.opacity <= .02) continue;
          const image = material.map?.image, picture = image && (image.width || image.videoWidth) && g.attributes.uv && (o.userData.fhPicture || total <= 6 && sphere.radius < 2.2) && Math.abs(material.map.repeat.x) <= 1.01 && Math.abs(material.map.repeat.y) <= 1.01;
          const average = material.map ? tint(material.map) : null, c = material.color || { r: 1, g: 1, b: 1 };
          const vertex = material.vertexColors && g.attributes.color;
          const look = {
            owner: o, n: ++drawn, // Dos suelos a la misma altura: gana el que se dibujó después, como en el mapa.
            r: c.r * (average?.[0] ?? 1), g: c.g * (average?.[1] ?? 1), b: c.b * (average?.[2] ?? 1),
            alpha: material.transparent ? material.opacity : 1, side: material.side, flat: !!material.isMeshBasicMaterial,
            always: o.userData.fhPlayerVisual === true, lift: (material.depthTest === false ? 50 : 0) + (material.polygonOffset ? .03 : 0) + (o.userData.fhPlayerVisual ? .2 : 0),
            picture: picture ? material.map : null, uv: picture ? g.attributes.uv : null
          };
          const end = Math.min(to, group.start + group.count);
          for (let i = Math.max(from, group.start); i + 2 < end; i += 3) {
            const a = at(i), b = at(i + 1), d = at(i + 2);
            if (vertex) {
              const k = a[3];
              face(a, b, d, { ...look, r: look.r * vertex.getX(k), g: look.g * vertex.getY(k), b: look.b * vertex.getZ(k) }, 13);
            } else face(a, b, d, look, picture ? 0 : 13);
          }
        }
      }

      // Fichas y rótulos que siempre miran a la cámara.
      function sprite(o) {
        const image = o.material?.map?.image; if (!image?.width || o.material.opacity <= .02) return;
        const m = o.matrixWorld.elements, at = [m[12], m[13], m[14]];
        if (Math.hypot(at[0] - focus.x, at[2] - focus.z) > self.reach || !near(at)) return;
        const P = project(at), zoom = camera.projectionMatrix.elements[5] / P[2] * H / 2;
        const w = Math.hypot(m[0], m[1], m[2]) * zoom, h = Math.hypot(m[4], m[5], m[6]) * zoom;
        if (P[0] + w < 0 || P[0] - w > W || P[1] + h < 0 || P[1] - h > H) return;
        faces.push({ d: P[2] - (o.material.depthTest === false ? 50 : .35), sprite: image, x: P[0] - w * o.center.x, y: P[1] - h * (1 - o.center.y), w, h, alpha: o.material.opacity });
      }
      // Cuadrícula y contornos: tramos cortos para respetar la visión.
      function lines(o) {
        const position = o.geometry?.attributes?.position, m = o.matrixWorld.elements, c = o.material?.color; if (!position || !c || o.material.opacity <= .02) return;
        const index = o.geometry.index, n = index ? index.count : position.count, look = { r: c.r, g: c.g, b: c.b, alpha: o.material.transparent ? o.material.opacity : 1 };
        const at = i => { const k = index ? index.getX(i) : i, x = position.getX(k), y = position.getY(k), z = position.getZ(k); return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; };
        for (let i = 0; i + 1 < n && i < 4000; i += 2) {
          const a = at(i), b = at(i + 1), long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), parts = Math.max(1, Math.min(60, Math.ceil(long / 1.6))), part = k => [a[0] + (b[0] - a[0]) * k / parts, a[1] + (b[1] - a[1]) * k / parts, a[2] + (b[2] - a[2]) * k / parts];
          for (let k = 0; k < parts; k++) {
            const p = part(k), q = part(k + 1), cx = (p[0] + q[0]) / 2, cz = (p[2] + q[2]) / 2;
            if (Math.hypot(cx - focus.x, cz - focus.z) > self.reach || fog && o.material.depthTest !== false && !seen(fog, cx, cz) || !near(p) || !near(q)) continue;
            // El contorno se quita junto con la cara que estorba: si no, queda el alambre del muro.
            if (self.skip && self.skip(cx, (p[1] + q[1]) / 2, cz, o)) continue;
            const A = project(p), B = project(q); if (trazos < TRAZOS) trazos++, faces.push({ d: (A[2] + B[2]) / 2 - .5, line: [A, B], look });
          }
        }
      }

      // Hay un tope de caras: primero lo que está junto al personaje, para que se quede fuera lo de lejos y no el muro de enfrente. `drawn` guarda el orden del mapa.
      const cola = [], ox = hero ? hero[12] : focus.x, oz = hero ? hero[14] : focus.z;
      scene.traverseVisible(o => {
        if (!o.isMesh && !o.isSprite && !o.isLineSegments) return;
        let far = 0;
        if (!o.isSkinnedMesh && !o.isInstancedMesh && !o.isSprite && !o.userData.fhPlayerVisual && o.geometry?.attributes?.position) {
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
          far = Math.max(0, Math.hypot(sphere.center.x - ox, sphere.center.z - oz) - sphere.radius);
        }
        cola.push({ o, far, n: cola.length });
      });
      cola.sort((a, b) => a.far - b.far || a.n - b.n);
      for (const { o, n } of cola) {
        drawn = n * 64;
        if (o.isInstancedMesh) {
          for (let i = 0; i < Math.min(o.count, 600); i++) { o.getMatrixAt(i, instance); world.multiplyMatrices(o.matrixWorld, instance); mesh(o, world); }
        } else if (o.isMesh) mesh(o, o.matrixWorld);
        else if (o.isSprite) sprite(o);
        else lines(o);
      }
      faces.sort((a, b) => a.ground != null && b.ground != null ? a.ground - b.ground || a.look.n - b.look.n || b.d - a.d : a.ground != null ? -1 : b.ground != null ? 1 : b.d - a.d);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = clear; ctx.fillRect(0, 0, W, H);
      ctx.lineWidth = 1; ctx.lineJoin = 'round';
      const byte = v => Math.max(0, Math.min(255, Math.round(v * 255)));
      for (const f of faces) {
        if (f.sprite) { ctx.globalAlpha = f.alpha; ctx.imageSmoothingEnabled = true; try { ctx.drawImage(f.sprite, f.x, f.y, f.w, f.h); } catch { /* imagen aún no lista */ } continue; }
        if (f.line) { ctx.globalAlpha = f.look.alpha; ctx.strokeStyle = 'rgb(' + byte(f.look.r) + ',' + byte(f.look.g) + ',' + byte(f.look.b) + ')'; ctx.beginPath(); ctx.moveTo(f.line[0][0], f.line[0][1]); ctx.lineTo(f.line[1][0], f.line[1][1]); ctx.stroke(); continue; }
        const { A, B, C, look } = f;
        if (look.picture) { textured(f); continue; }
        const color = 'rgb(' + byte(look.r * f.shade) + ',' + byte(look.g * f.shade) + ',' + byte(look.b * f.shade) + ')';
        ctx.globalAlpha = look.alpha; ctx.fillStyle = color;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.closePath(); ctx.fill();
        if (look.alpha === 1) { ctx.strokeStyle = color; ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      function textured(f) {
        const { A, B, C, look } = f, map = look.picture, image = map.image;
        const w = image.videoWidth || image.width, h = image.videoHeight || image.height;
        const uv = [f.ka, f.kb, f.kc].map(k => [(look.uv.getX(k) * map.repeat.x + map.offset.x) * w, (1 - look.uv.getY(k) * map.repeat.y - map.offset.y) * h]);
        const [p, q, r] = uv, det = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]);
        if (!det) return;
        const a = ((B[0] - A[0]) * (r[1] - p[1]) - (C[0] - A[0]) * (q[1] - p[1])) / det, c = ((C[0] - A[0]) * (q[0] - p[0]) - (B[0] - A[0]) * (r[0] - p[0])) / det;
        const b = ((B[1] - A[1]) * (r[1] - p[1]) - (C[1] - A[1]) * (q[1] - p[1])) / det, d = ((C[1] - A[1]) * (q[0] - p[0]) - (B[1] - A[1]) * (r[0] - p[0])) / det;
        ctx.save(); ctx.globalAlpha = look.alpha; ctx.imageSmoothingEnabled = false;
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.closePath(); ctx.clip();
        ctx.transform(a, b, c, d, A[0] - a * p[0] - c * p[1], A[1] - b * p[0] - d * p[1]);
        try { ctx.drawImage(image, 0, 0); } catch { /* imagen aún no lista */ }
        ctx.restore();
      }
      info.render.frame++; info.render.triangles = faces.length;
      lastEnd = now(); cost = lastEnd - start;
    }

    const info = { render: { frame: 0, calls: 0, triangles: 0 }, memory: { geometries: 0, textures: 0 }, programs: [] };
    globalThis.FHSoftRendererActive = true;
    const self = {
      isSoftRenderer: true, domElement: canvas, info, shadowMap: { enabled: false, autoUpdate: false }, xr: { enabled: false },
      debug: { checkShaderErrors: false }, outputEncoding: 0, toneMapping: 0, localClippingEnabled: false,
      capabilities: { isWebGL2: false, maxTextures: 8, maxTextureSize: 2048, getMaxAnisotropy: () => 1, precision: 'mediump' },
      extensions: { get: () => null, has: () => false },
      setSight(source, extent) { sight = { canvas: source, extent }; mask = null; },
      setClearColor(color) { clear = '#' + new THREE.Color(color).getHexString(); },
      setPixelRatio(value) { ratio = Math.min(1, value || 1); this.setSize(width, height, false); },
      getPixelRatio: () => ratio,
      setSize(w, h, style = true) {
        width = w; height = h; canvas.width = Math.max(1, Math.round(w * ratio)); canvas.height = Math.max(1, Math.round(h * ratio));
        if (style) { canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; }
        lastEnd = -1e9;
      },
      getSize: v => v.set(width, height), getDrawingBufferSize: v => v.set(canvas.width, canvas.height),
      setViewport: (x, y, w, h) => { x?.isVector4 ? viewport.copy(x) : viewport.set(x, y, w, h); }, getViewport: v => v.copy(viewport),
      setScissor: (x, y, w, h) => { x?.isVector4 ? scissor.copy(x) : scissor.set(x, y, w, h); }, getScissor: v => v.copy(scissor),
      setScissorTest() {}, getScissorTest: () => false, setRenderTarget(value) { target = value; }, getRenderTarget: () => target,
      readRenderTargetPixels(_, x, y, w, h, out) { out?.fill?.(0); }, clear() {}, compile() {}, dispose() {}, forceContextLoss() {},
      getContext: () => ctx, render, skip: null, reach: REACH
    };
    return self;
  }
  return Object.freeze({ create, hasWebGL });
});
