(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else if (typeof define === "function" && define.amd) {
    define([], factory);
  } else {
    root.FHMundoAtlas3D = factory();
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  const spacing = 4828.032;
  const radius = 1 / Math.sqrt(3);
  const neutral = 0xd6c6a5;
  const maxRise = 0.18;
  const tiltCos = 3 / Math.sqrt(13);
  const capacity = 19 * 19;
  const tokenLimit = 48;
  const moveDurationMs = 250;
  const edgeEpsilon = 0.002;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function finite(value) {
    if (!Number.isFinite(value)) throw new TypeError("Se requiere un número finito");
    return value;
  }

  function validColor(value) {
    return Number.isInteger(value) && value >= 0 && value <= 0xffffff ||
      typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  }

  // El borde común queda en y=0. Sólo el centro recibe relieve.
  function surface(THREE) {
    const half = radius / 2;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([
      0, 1, 0,  0, 0, -radius,  -0.5, 0, -half,  -0.5, 0, half,
      0, 0, radius,  0.5, 0, half,  0.5, 0, -half
    ], 3));
    geometry.setIndex([0,1,2, 0,2,3, 0,3,4, 0,4,5, 0,5,6, 0,6,1]);
    return geometry;
  }

  // Orden de terrain_manifest.json. El bosque tiene su propio suelo y flora.
  const groundColors = [0x407eb6, 0xe3ecf3, 0x659057, 0x76a563, 0xcf9e51,
    0x96ae61, 0x528048, 0x9c995b, 0xbba565, 0x668354, 0xc5b988];
  const forestGround = 0x416b42;
  const forestFlora = 0x6f9763;
  const reliefScale = 16;
  const reliefLimit = 0.48;
  const reliefTilt = 16 / Math.hypot(16, 15);
  const rimX = [0, -1, -2, -2, -2, -1, 0, 1, 2, 2, 2, 1];
  const rimZ = [-4, -3, -2, 0, 2, 3, 4, 3, 2, 0, -2, -3];

  function reliefSurface(THREE) {
    const geometry = new THREE.BufferGeometry();
    for (const name of ["position", "color"]) {
      const attribute = new THREE.BufferAttribute(new Float32Array(capacity * 36 * 3), 3);
      geometry.setAttribute(name, attribute.setUsage(THREE.DynamicDrawUsage));
    }
    return geometry;
  }

  // Recorte convexo en XZ. Interpolar también Y conserva el plano de la cara
  // incluso cuando los dos extremos del tramo quedan fuera de la vista.
  function clipPolygon(polygon, nx, nz, limit) {
    const result = [];
    let a = polygon[polygon.length - 1];
    let da = a.x * nx + a.z * nz - limit;
    for (const b of polygon) {
      const db = b.x * nx + b.z * nz - limit;
      if ((da > 0) !== (db > 0)) {
        const t = da / (da - db);
        result.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
          z: a.z + (b.z - a.z) * t });
      }
      if (db <= 0) result.push(b);
      a = b;
      da = db;
    }
    return result;
  }

  function ribbonBatch(THREE, scene, heightAt) {
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    const vertices = [];
    const colors = [];
    const tint = new THREE.Color();

    function strip(face, segment, left, right, rgb, lift) {
      const { ux, uz, a, b, across } = segment;
      let polygon = clipPolygon(face, b.nx, b.nz, b.limit);
      if (polygon.length) polygon = clipPolygon(polygon, -a.nx, -a.nz, -a.limit);
      if (polygon.length) polygon = clipPolygon(polygon, -uz, ux, across + right);
      if (polygon.length) polygon = clipPolygon(polygon, uz, -ux, -across - left);
      fill(polygon, rgb, lift);
    }

    function fill(polygon, rgb, lift) {
      tint.setHex(rgb);
      for (let i = 2; i < polygon.length; i++) {
        for (const p of [polygon[0], polygon[i - 1], polygon[i]]) {
          const y = heightAt?.(p.x, p.z) ?? p.y;
          vertices.push(p.x, y + lift, p.z);
          colors.push(tint.r, tint.g, tint.b);
        }
      }
    }

    function finish() {
      mesh.visible = vertices.length > 0;
      if (!mesh.visible) {
        mesh.geometry.setDrawRange(0, 0);
        return;
      }
      if ((mesh.geometry.attributes.position?.array.length || 0) < vertices.length) {
        mesh.geometry.dispose();
        mesh.geometry = new THREE.BufferGeometry();
        const size = 3 * 2 ** Math.ceil(Math.log2(vertices.length / 3));
        for (const name of ["position", "color"]) {
          const attr = new THREE.BufferAttribute(new Float32Array(size), 3);
          mesh.geometry.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
        }
      }
      const { position, color } = mesh.geometry.attributes;
      position.array.set(vertices);
      color.array.set(colors);
      position.needsUpdate = color.needsUpdate = true;
      mesh.geometry.setDrawRange(0, vertices.length / 3);
      vertices.length = colors.length = 0;
    }

    function dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    return { strip, fill, finish, dispose };
  }

  function metricPoint(p) {
    return Number.isFinite(p?.x) && Number.isFinite(p.z);
  }

  function segments(rows, origin, output, kind) {
    if (!Array.isArray(rows)) return;
    for (const row of rows) {
      if (!Array.isArray(row?.points)) continue;
      const width = row.widthM === undefined ? kind.width : row.widthM / spacing;
      if (!Number.isFinite(width) || width <= 0) continue;
      const half = Math.max(kind.width, width) / 2 + kind.border;
      let previous;
      let a;
      for (const point of row.points) {
        if (!metricPoint(point)) {
          a = previous = undefined;
          continue;
        }
        const x = (point.x - origin.x) / spacing;
        const z = (point.z - origin.z) / spacing;
        if (!a) {
          a = { x, z };
          continue;
        }
        const length = Math.hypot(x - a.x, z - a.z);
        if (length < 1e-9) continue;
        const ux = (x - a.x) / length;
        const uz = (z - a.z) / length;
        const start = a.x * ux + a.z * uz;
        // El corte común biseca el giro. Limitar la ingleta en curvas cerradas.
        let nx = ux;
        let nz = uz;
        if (previous && previous.ux * ux + previous.uz * uz > -0.5) {
          nx += previous.ux;
          nz += previous.uz;
          previous.b = { nx, nz, limit: nx * a.x + nz * a.z };
        }
        const end = start + length;
        previous = { kind, half, ux, uz, start, end, across: a.z * ux - a.x * uz,
          a: { nx, nz, limit: nx * a.x + nz * a.z }, b: { nx: ux, nz: uz, limit: end } };
        if (Math.min(a.x, x) <= 15 + half * 2 && Math.max(a.x, x) >= -15 - half * 2 &&
            Math.min(a.z, z) <= 9 + half * 2 && Math.max(a.z, z) >= -9 - half * 2) {
          output.push(previous);
        }
        a = { x, z };
      }
    }
  }

  // Cortar en coordenadas locales, con el paso anclado al mundo. Los dos
  // polígonos de un corte comparten exactamente los puntos de intersección.
  function splitGrid(polygons, axis, start, end, step, base) {
    const parts = [];
    const nx = axis === "x" ? 1 : 0;
    const nz = 1 - nx;
    for (let rest of polygons) {
      for (let i = Math.floor((start - base) / step) + 1; base + i * step < end; i++) {
        const cut = base + i * step;
        const left = clipPolygon(rest, nx, nz, cut);
        if (left.length >= 3) parts.push(left);
        rest = clipPolygon(rest, -nx, -nz, -cut);
        if (!rest.length) break;
      }
      if (rest.length >= 3) parts.push(rest);
    }
    return parts;
  }

  function detailedSurface(THREE, hex, getCell, source, scene) {
    const { calibration } = source;
    if (typeof source.getSampleAtAtlas !== "function" ||
        typeof calibration?.metricToAtlas !== "function" || typeof calibration.atlasToMetric !== "function") {
      throw new TypeError("terrainDetail requiere un muestreador y calibración bidireccional");
    }
    const step = 1171.875 / spacing;
    const samples = new Map();
    const buckets = new Map();
    const vertices = [];
    const colors = [];
    const outlines = [];
    const coast = source.coastFoam === true ? ribbonBatch(THREE, scene) : null;
    let origin, gridX, gridZ, minimum, board;

    function read(i, j, cells) {
      const key = i + "," + j;
      if (samples.has(key)) return;
      samples.set(key, null);
      const metric = calibration.atlasToMetric(i, j);
      if (!metricPoint(metric)) return;
      let owner;
      try {
        owner = hex.metricToAxial(metric.x, metric.z);
      } catch (error) {
        if (error instanceof RangeError) return;
        throw error;
      }
      const { q, r } = owner;
      if (!cells.get(q + "," + r)?.known || !validLandscape(getCell(q, r))) return;
      const sample = source.getSampleAtAtlas(i, j);
      if (sample?.then) throw new TypeError("Se requiere una muestra síncrona");
      if (!sample) return;
      const { elevationMeters, biome, water, forest } = sample;
      if (!Number.isFinite(elevationMeters) || elevationMeters < 0 ||
          !Number.isInteger(biome) || biome < 0 || biome >= groundColors.length ||
          typeof water !== "boolean" || typeof forest !== "boolean") return;
      samples.set(key, { elevationMeters, biome, water, forest });
      minimum = Math.min(minimum, elevationMeters);
    }

    function prepare(cells, anchor) {
      origin = anchor;
      board = cells;
      gridX = -origin.x / spacing;
      gridZ = -origin.z / spacing;
      minimum = Infinity;
      samples.clear();
      buckets.clear();
      vertices.length = colors.length = outlines.length = 0;
      for (const tile of cells.values()) {
        if (!tile.known) continue;
        const { localX: x, localZ: z } = tile;
        const hexagon = [];
        for (let i = 0; i < 12; i += 2) {
          hexagon.push({ x: x + rimX[i] / 4, y: 0, z: z + rimZ[i] * radius / 4 });
        }
        const columns = splitGrid([hexagon], "x", x - 0.5, x + 0.5, step, gridX);
        tile.patches = splitGrid(columns, "z", z - radius, z + radius, step, gridZ);
        for (const polygon of tile.patches) {
          for (const p of polygon) {
            const { x: u, y: v } = calibration.metricToAtlas(origin.x + p.x * spacing, origin.z + p.z * spacing);
            const i = Math.floor(finite(u));
            const j = Math.floor(finite(v));
            read(i, j, cells);
            read(i + 1, j, cells);
            read(i, j + 1, cells);
            read(i + 1, j + 1, cells);
          }
        }
      }
    }

    function interpolate(x, z, requireNearest = false) {
      const { x: u, y: v } = calibration.metricToAtlas(origin.x + x * spacing, origin.z + z * spacing);
      const i = Math.floor(u);
      const j = Math.floor(v);
      const a = samples.get(i + "," + j);
      const b = samples.get((i + 1) + "," + j);
      const c = samples.get(i + "," + (j + 1));
      const d = samples.get((i + 1) + "," + (j + 1));
      const dx = u - i;
      const dz = v - j;
      // Para plantar, una muestra ausente no se sustituye por otra más lejana.
      if (requireNearest) {
        const closest = dz <= 0.5 ? (dx <= 0.5 ? a : b) : (dx <= 0.5 ? c : d);
        if (!closest) return null;
      }
      let nearest = null;
      let distance = Infinity;
      for (const [sample, du, dv] of [[a, dx, dz], [b, 1 - dx, dz], [c, dx, 1 - dz], [d, 1 - dx, 1 - dz]]) {
        const squared = du * du + dv * dv;
        if (sample && squared < distance) {
          nearest = sample;
          distance = squared;
        }
      }
      if (!nearest) return null;
      let meters = nearest.elevationMeters;
      if (a && b && c && d) {
        const top = a.elevationMeters * (1 - dx) + b.elevationMeters * dx;
        const bottom = c.elevationMeters * (1 - dx) + d.elevationMeters * dx;
        meters = top * (1 - dz) + bottom * dz;
      }
      const y = (meters - minimum) * reliefScale / spacing;
      return Number.isFinite(Math.fround(y)) ? { y, sample: nearest } : null;
    }

    // Indexar cada cara en los cuadrados de lado 1/4 que toca su caja XZ.
    function indexFace(a, b, c, area) {
      const face = { a, b, c, area };
      const endX = Math.floor(4 * Math.max(a.x, b.x, c.x));
      const endZ = Math.floor(4 * Math.max(a.z, b.z, c.z));
      for (let i = Math.floor(4 * Math.min(a.x, b.x, c.x)); i <= endX; i++) {
        for (let j = Math.floor(4 * Math.min(a.z, b.z, c.z)); j <= endZ; j++) {
          const key = i + "," + j;
          if (!buckets.has(key)) buckets.set(key, []);
          buckets.get(key).push(face);
        }
      }
    }

    function heightAt(x, z) {
      const faces = buckets.get(Math.floor(x * 4) + "," + Math.floor(z * 4));
      if (!faces) return;
      for (const { a, b, c, area } of faces) {
        const u = ((z - a.z) * (c.x - a.x) - (x - a.x) * (c.z - a.z)) / area;
        const v = ((b.z - a.z) * (x - a.x) - (b.x - a.x) * (z - a.z)) / area;
        if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8) {
          return a.y + u * (b.y - a.y) + v * (c.y - a.y);
        }
      }
    }

    // A es el vértice aislado. El contorno t=0.5 une los puntos medios
    // de AB y AC. Cada corte interpola también Y en esas mismas aristas.
    function shoreline(a, b, c) {
      if (a.water === b.water && a.water === c.water) return;
      if (a.water === b.water) [a, b, c] = [c, a, b];
      else if (a.water === c.water) [a, b, c] = [b, c, a];
      const wet = a.water ? -1 : 1;
      const sand = 0.032, foam = 0.018;
      function along(p, offset) {
        const length = Math.hypot(p.x - a.x, p.z - a.z);
        const t = 0.5 + offset / Math.max(length, 4 * sand);
        return { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t,
          z: a.z + (p.z - a.z) * t };
      }
      function band(from, to, rgb) {
        if (from > to) [from, to] = [to, from];
        coast.fill([along(b, from), along(b, to), along(c, to), along(c, from)], rgb, 0.001);
      }
      band(-wet * sand, 0, 0xf1cc86);
      band(0, wet * foam * 0.4, 0xf2fffa);
      band(wet * foam * 0.4, wet * foam, 0x65dbd5);
    }

    function draw(tile, ribbons) {
      const center = interpolate(tile.localX, tile.localZ)?.sample;
      if (center) {
        tile.water = center.water ?? tile.water;
        tile.forest = !tile.water && (center.forest ?? tile.forest);
      }
      let seed = Math.imul(tile.q, 73856093) ^ Math.imul(tile.r, 19349663);
      patches: for (const polygon of tile.patches) {
        for (const p of polygon) {
          const point = interpolate(p.x, p.z);
          if (!point) continue patches;
          const { y, sample } = point;
          p.y = y;
          if (coast) p.water = sample.water;
          const rgb = sample.water ? groundColors[0] :
            sample.forest ? forestGround : groundColors[sample.biome];
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          p.color = new THREE.Color().setHex(rgb).multiplyScalar(0.86 + seed / 4294967296 * 0.27);
        }
        for (let i = 2; i < polygon.length; i++) {
          const a = polygon[0];
          const b = polygon[i - 1];
          const c = polygon[i];
          const area = (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z);
          if (area < 1e-12) continue;
          indexFace(a, b, c, area);
          if (coast) shoreline(a, b, c);
          for (const p of [a, b, c]) {
            vertices.push(p.x, p.y, p.z);
            colors.push(p.color.r, p.color.g, p.color.b);
          }
          if (tile.corridors?.length) ribbons(tile, [a, b, c]);
        }
        for (let i = 0; i < polygon.length; i++) {
          const a = polygon[i];
          const b = polygon[(i + 1) % polygon.length];
          const dx = (a.x + b.x) / 2 - tile.localX;
          const dz = (a.z + b.z) / 2 - tile.localZ;
          if (Math.max(2 * Math.abs(dx), Math.abs(dx) + Math.sqrt(3) * Math.abs(dz)) > 1 - 1e-9) {
            outlines.push(a.x, a.y + edgeEpsilon, a.z, b.x, b.y + edgeEpsilon, b.z);
            if (source.boardEdge === true) skirt(tile, a, b, dx, dz);
          }
        }
      }
      tile.patches = null;
      return !!center;
    }

    // El canto de tierra de la maqueta, donde termina lo conocido.
    function skirt(tile, a, b, dx, dz) {
      const k = (Math.round(Math.atan2(dz, dx) / (Math.PI / 3)) + 6) % 6;
      const [dq, dr] = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]][k];
      if (board.get((tile.q + dq) + "," + (tile.r + dr))?.known) return;
      const flip = (b.x - a.x) * dz - (b.z - a.z) * dx < 0;
      const [p, q] = flip ? [b, a] : [a, b];
      const layers = [[0, 0.07, tile.water ? 0x2f6596 : 0x7d5a38], [0.07, 0.3, 0x553a26]];
      for (const [top, bottom, rgb] of layers) {
        const c = new THREE.Color().setHex(rgb);
        for (const [v, drop] of [[p, top], [p, bottom], [q, top], [q, top], [p, bottom], [q, bottom]]) {
          vertices.push(v.x, v.y - drop, v.z);
          colors.push(c.r, c.g, c.b);
        }
      }
    }

    function finish(geometry, lines) {
      coast?.finish();
      const count = vertices.length / 3;
      if (geometry.attributes.position) geometry.dispose();
      if (geometry.attributes.normal?.count !== count) {
        geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      }
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
      geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
      geometry.computeVertexNormals();
      // Unificar normales entre biomas sin mezclar sus colores.
      const sums = new Map();
      const normal = geometry.attributes.normal;
      const shared = [];
      for (let i = 0; i < vertices.length; i += 3) {
        const key = Math.round(vertices[i] * 1e8) + "," + Math.round(vertices[i + 2] * 1e8);
        if (!sums.has(key)) sums.set(key, new THREE.Vector3());
        const sum = sums.get(key);
        sum.add(new THREE.Vector3().fromBufferAttribute(normal, i / 3));
        shared.push(sum);
      }
      for (const sum of sums.values()) sum.normalize();
      shared.forEach((n, i) => normal.setXYZ(i, n.x, n.y, n.z));
      geometry.setDrawRange(0, vertices.length / 3);
      geometry.boundingSphere = null;
      if (lines.attributes.position) lines.dispose();
      lines.setAttribute("position", new THREE.Float32BufferAttribute(outlines, 3));
      return outlines.length / 3;
    }

    function sampleAt(localX, localZ) {
      return interpolate(localX, localZ, true)?.sample;
    }

    return { prepare, draw, finish, heightAt, coast, sampleAt: source.organicForest === true ? sampleAt : null };
  }

  function landscapeGradient(THREE) {
    // r128 lee .rgb. Los escalones en N·L = 0 y 0.75 separan sombra,
    // ladera y cima incluso con la luz casi vertical sobre el terreno.
    const shade = [76, 98, 138];
    const slope = [164, 175, 193];
    const sun = [255, 255, 255];
    const data = new Uint8Array([...shade, ...shade, ...shade, ...shade, ...slope, ...slope, ...slope, ...sun]);
    const gradient = new THREE.DataTexture(data, 8, 1, THREE.RGBFormat);
    gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
    gradient.needsUpdate = true;
    return gradient;
  }

  function landscapeBatches(THREE, scene, geometry, features, hex, detail, gradientMap) {
    // Retícula entera relativa al origen. Cada esquina recibe hasta tres
    // muestras y cada punto medio dos. El agua tiene prioridad en la orilla.
    const stride = 117;
    const sums = new Float32Array(stride * stride);
    const counts = new Int8Array(sums.length);
    const heights = new Float32Array(capacity * 12);
    const tint = new THREE.Color();
    const matrix = new THREE.Matrix4();
    const light = new THREE.DirectionalLight(0xffefd0, 0.83);
    light.position.set(-5, 7, 3);
    const sky = new THREE.HemisphereLight(0xf0f6ff, 0xae9174, 0.65);
    scene.add(light, sky);

    const material = gradientMap ? new THREE.MeshToonMaterial({ gradientMap }) : new THREE.MeshLambertMaterial();
    function batch(shape, limit) {
      const mesh = new THREE.InstancedMesh(shape, material, limit);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // r128 dimensiona instanceColor con mesh.count en el primer setColorAt.
      // Reservar antes de vaciar el lote, incluso si empieza sin vegetación.
      mesh.setColorAt(0, tint);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      return mesh;
    }

    // Máximo por celda: 16 pinos (tronco y cuatro pisos) y 5 detalles.
    const trunks = batch(new THREE.CylinderGeometry(0.04, 0.055, 0.4, 6), 1024);
    const branches = batch(new THREE.CylinderGeometry(0.34, 1, 1, 8), 3072);
    const tips = batch(new THREE.ConeGeometry(1, 1, 8), 1024);
    const rocks = batch(new THREE.DodecahedronGeometry(1), 512);
    const grass = batch(new THREE.ConeGeometry(1, 1, 4), 1536);
    const batches = [trunks, branches, tips, rocks, grass];
    const roads = features && ribbonBatch(THREE, scene, detail?.heightAt);
    const rivers = features && ribbonBatch(THREE, scene, detail?.heightAt);
    const path = features && ribbonBatch(THREE, scene, detail?.heightAt);
    const corridors = [];
    const sites = [];
    const road = { batch: roads, width: 0.044, border: 0.009, rim: 0x855c36, fill: 0xdba45b, lift: 0.004 };
    const river = { batch: rivers, width: 0.068, border: 0.012, rim: 0x216e72, fill: 0x42c5c2, lift: 0.006 };
    const selected = { batch: path, width: 0.022, border: 0.005, rim: 0xb27424, fill: 0xffdc64, lift: 0.008 };

    function ribbons(tile, face) {
      for (const segment of tile.corridors) {
        const { half, kind } = segment;
        if (tile.water && kind !== river) continue;
        const core = half - kind.border;
        kind.batch.strip(face, segment, -half, -core, kind.rim, kind.lift);
        kind.batch.strip(face, segment, -core, core, kind.fill, kind.lift);
        kind.batch.strip(face, segment, core, half, kind.rim, kind.lift);
      }
    }

    function instance(mesh, x, y, z, w, h, d, angle, rgb, shade) {
      matrix.makeRotationY(angle);
      const e = matrix.elements;
      e[0] *= w;
      e[2] *= w;
      e[5] = h;
      e[8] *= d;
      e[10] *= d;
      matrix.setPosition(x, y, z);
      mesh.setMatrixAt(mesh.count, matrix);
      mesh.setColorAt(mesh.count++, tint.setHex(rgb).multiplyScalar(shade));
    }

    // Misma interpolación baricéntrica para las fichas y la vegetación.
    function ground(tile, x, z) {
      if (detail) return detail.heightAt(tile.localX + x, tile.localZ + z);
      const u = x * 4;
      const v = z * 4 / radius;
      for (let i = 0; i < 12; i++) {
        const j = (i + 1) % 12;
        const a = (rimZ[j] * u - rimX[j] * v) / -4;
        const b = (rimX[i] * v - rimZ[i] * u) / -4;
        if (a >= -1e-8 && b >= -1e-8) {
          return tile.rise * (1 - a - b) + heights[tile.offset + i] * a + heights[tile.offset + j] * b;
        }
      }
      return tile.rise;
    }

    function occupied(tile, x, z, size) {
      for (const site of sites) {
        if (Math.hypot(x - site.x, z - site.z) < site.size + size) return true;
      }
      for (const segment of tile.corridors) {
        const { ux, uz, start, end, across, half } = segment;
        const t = x * ux + z * uz;
        if (t >= start - size - 2 * half && t <= end + size + 2 * half &&
            Math.abs(z * ux - x * uz - across) < half + size) return true;
      }
      return false;
    }

    let seed;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function decorate(tile) {
      seed = Math.imul(tile.q, 73856093) ^ Math.imul(tile.r, 19349663) ^ 0x9e3779b9;
      const phase = random() * Math.PI * 2;
      const organic = detail?.sampleAt;
      const afterPhase = seed;
      if ((organic || tile.forest) && trunks.count + 16 <= trunks.instanceMatrix.count) {
        // Perfil del pino de fh-mundo-lugar, reducido a escala de maqueta.
        for (let cluster = 0; cluster < 4; cluster++) {
          const angle = organic ? random() * Math.PI * 2 : phase + cluster * Math.PI / 2 + random() * 0.45;
          const distance = organic ? 0.08 + random() * 0.26 : 0.29 + random() * 0.085;
          const trees = organic ? 4 : 2 + Math.floor(random() * 3);
          const density = organic ? 0.25 + random() * 0.75 : 1;
          for (let k = 0; k < trees; k++) {
            const azimuth = angle + k * 2.4 + (organic ? random() * 0.7 : 0);
            let spread = 0;
            if (k) spread = organic ? 0.075 + random() * 0.06 : 0.09 + random() * 0.025;
            const x = Math.cos(angle) * distance + Math.cos(azimuth) * spread;
            const z = Math.sin(angle) * distance + Math.sin(azimuth) * spread;
            const h = organic ? 0.13 + Math.floor(random() * 3) * 0.065 : 0.145 + random() * 0.12;
            const shade = 0.84 + random() * 0.35;
            const px = tile.localX + x;
            const pz = tile.localZ + z;
            if (organic) {
              if (random() >= density) continue;
              const sample = detail.sampleAt(px, pz);
              if (!sample?.forest || sample.water) continue;
            }
            const y = ground(tile, x, z);
            if (y === undefined) continue;
            if (features && occupied(tile, px, pz, h * 0.25 + 0.01)) continue;
            instance(trunks, px, y + h * 0.14, pz, h, h, h, angle, 0x995e35, 1);
            for (let layer = 0; layer < 4; layer++) {
              const w = h * 0.25 * (1 - layer * 0.185);
              const length = h * (layer === 3 ? 0.215 : 0.27);
              const bottom = y + h * (0.2 + layer * 0.195);
              instance(layer === 3 ? tips : branches, px, bottom + length / 2, pz,
                w, length, w, azimuth + layer, 0x367344, shade * (0.78 + layer * 0.14));
            }
          }
        }
      }
      // Fuera del bosque, el flujo original de detalles empieza justo tras la fase.
      if (organic && !tile.forest) seed = afterPhase;
      const stony = tile.stony;
      const count = stony ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const angle = phase + i * 2.4;
        const distance = 0.21 + random() * 0.22;
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;
        const y = ground(tile, x, z);
        if (y === undefined) continue;
        if (stony || random() < 0.23) {
          if (rocks.count >= rocks.instanceMatrix.count) continue;
          const size = 0.024 + random() * 0.046;
          const shade = 0.86 + random() * 0.3;
          if (organic && organic(tile.localX + x, tile.localZ + z)?.water !== false) continue;
          if (features && occupied(tile, tile.localX + x, tile.localZ + z, size)) continue;
          instance(rocks, tile.localX + x, y, tile.localZ + z, size, size * 0.85, size * 0.74,
            angle, 0xa2a4a6, shade);
        } else if (grass.count + 3 <= grass.instanceMatrix.count) {
          for (let blade = -1; blade <= 1; blade++) {
            const h = 0.028 + random() * 0.045;
            const shade = 0.78 + random() * 0.32;
            if (organic && organic(tile.localX + x + blade * 0.014, tile.localZ + z)?.water !== false) continue;
            if (features && occupied(tile, tile.localX + x + blade * 0.014, tile.localZ + z, 0.014)) continue;
            const base = detail ? ground(tile, x + blade * 0.014, z) : y;
            if (base === undefined) continue;
            instance(grass, tile.localX + x + blade * 0.014, base + h * 0.32, tile.localZ + z,
              0.012, h, 0.009, angle, tile.forest ? forestFlora : 0xc1bd68, shade);
          }
        }
      }
    }

    let walls;
    let roofs;
    // La huella cabe en un disco menor que la apotema. Sólo puede tocar
    // los seis vecinos. Ampliar sus semiplanos incluye también las esquinas.
    function visibleFootprint(cells, tile, x, z, extent) {
      const limit = 0.5 + extent;
      for (const [dq, dr] of [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]]) {
        const dx = Math.abs(x - tile.localX - dq - dr / 2);
        const dz = Math.abs(z - tile.localZ - dr * Math.sqrt(3) / 2);
        if (dx > limit || dx + Math.sqrt(3) * dz > 2 * limit) continue;
        if (!cells.get((tile.q + dq) + "," + (tile.r + dr))?.known) return false;
      }
      return true;
    }

    function collectSites(cells, origin) {
      sites.length = 0;
      if (!Array.isArray(features.settlements)) return;
      for (const row of features.settlements) {
        if (!metricPoint(row) || typeof row.type !== "string") continue;
        const x = (row.x - origin.x) / spacing;
        const z = (row.z - origin.z) / spacing;
        if (Math.abs(x) > 14 || Math.abs(z) > 9) continue;
        let axial;
        try {
          axial = hex.metricToAxial(row.x, row.z);
        } catch (error) {
          if (error instanceof RangeError) continue;
          throw error;
        }
        const tile = cells.get(axial.q + "," + axial.r);
        if (!tile?.known) continue;
        const type = row.type.trim().toLowerCase();
        if (type === "barrio") {
          const center = metricPoint(row.center) ? [(row.center.x - origin.x) / spacing, (row.center.z - origin.z) / spacing] : null;
          sites.push({ x, z, tile, type, size: 0.36, rank: row.rank, sides: row.sides, center });
          continue;
        }
        if (!["villa", "pueblo", "ciudad", "fort", "fortaleza", "port", "puerto", "posta",
          "caserio", "abandonado", "ruina", "estanque", "cueva"].includes(type)) continue;
        const size = found.has(type) ? 0.17 : type === "posta" ? 0.095 : type === "ciudad" ? 0.225 : 0.175;
        // La bandera de la posta llega a 0.119. Margen para redondeo en Float32.
        if (!visibleFootprint(cells, tile, x, z, Math.max(size, 0.12) + 1e-5)) continue;
        sites.push({ x, z, tile, type, size });
      }
      const barrios = sites.reduce((n, site) => n + (site.type === "barrio"), 0);
      const blocks = sites.length * 10 + barrios * 24;
      const peaks = sites.length * 6 + barrios * 8;
      if (!sites.length || walls && walls.instanceMatrix.count >= blocks && roofs.instanceMatrix.count >= peaks) return;
      if (walls) {
        for (const mesh of [walls, roofs]) {
          scene.remove(mesh);
          batches.pop();
          mesh.dispose();
          mesh.geometry.dispose();
        }
      }
      const room = n => 2 ** Math.ceil(Math.log2(Math.max(16, n)));
      walls = batch(new THREE.BoxGeometry(), room(Math.max(160, blocks)));
      roofs = batch(new THREE.ConeGeometry(1, 1, 4), room(Math.max(96, peaks)));
      walls.count = roofs.count = 0;
      batches.push(walls, roofs);
    }

    const found = new Set(["caserio", "abandonado", "ruina", "estanque", "cueva"]);

    // Símbolos volumétricos centrados en la coordenada publicada.
    function settlement(site) {
      const { x, z, tile, type } = site;
      if (type === "barrio") return quarter(site);
      const y = ground(tile, x - tile.localX, z - tile.localZ);
      if (y === undefined) return;
      const stone = 0xbfae91;
      const timber = 0x704327;
      // Los hallazgos son chicos de por sí: se agrandan para que se distingan en el teléfono.
      const k = found.has(type) ? 1.55 : 1;
      function block(dx, dz, bottom, w, h, d, rgb) {
        instance(walls, x + dx * k, y + (bottom + h / 2) * k, z + dz * k, w * k, h * k, d * k, 0, rgb, 1);
      }
      function house(dx, dz, w, h, rgb = 0xb24e32) {
        block(dx, dz, -0.025, w, h + 0.025, w, 0xeed4a2);
        instance(roofs, x + dx * k, y + (h + w * 0.4) * k, z + dz * k, w * 0.86 * k, w * 0.8 * k, w * 0.86 * k,
          Math.PI / 4, rgb, 1);
      }
      switch (type) {
        case "fort":
        case "fortaleza":
          block(0, 0, -0.035, 0.19, 0.14, 0.15, 0x998a77);
          for (const dx of [-0.09, 0.09]) {
            for (const dz of [-0.07, 0.07]) {
              block(dx, dz, -0.04, 0.062, 0.21, 0.062, stone);
              block(dx, dz, 0.17, 0.076, 0.024, 0.076, 0x786554);
            }
          }
          break;
        case "port":
        case "puerto":
          house(-0.05, 0, 0.112, 0.088, 0x36596b);
          block(0.053, 0, -0.012, 0.065, 0.04, 0.24, timber);
          block(0.052, 0, 0, 0.014, 0.24, 0.014, timber);
          block(0.052, 0, 0.175, 0.128, 0.012, 0.012, timber);
          block(0.081, 0, 0.083, 0.058, 0.086, 0.012, 0xffedbc);
          break;
        case "posta":
          house(0, 0, 0.093, 0.064, 0x85442b);
          block(0.067, 0, -0.02, 0.01, 0.19, 0.01, timber);
          block(0.093, 0, 0.126, 0.052, 0.039, 0.009, 0xd88931);
          break;
        case "ciudad":
          house(0, 0, 0.102, 0.217, 0x455067);
          house(-0.11, -0.055, 0.09, 0.14);
          house(0.11, -0.055, 0.09, 0.17);
          house(-0.095, 0.074, 0.083, 0.086);
          house(0.095, 0.074, 0.083, 0.094);
          block(0, 0.135, -0.03, 0.31, 0.085, 0.032, stone);
          break;
        case "villa":
          house(0, -0.032, 0.1, 0.16, 0x653842);
          house(-0.081, 0.047, 0.078, 0.075);
          house(0.081, 0.047, 0.078, 0.075);
          break;
        case "caserio":
          house(-0.06, 0.02, 0.066, 0.05, 0xc98a3c);
          house(0.05, -0.035, 0.06, 0.046, 0xb9772f);
          house(0.04, 0.065, 0.056, 0.042, 0xc98a3c);
          break;
        case "abandonado":
          house(-0.05, 0, 0.066, 0.05, 0x5f6a5c);
          block(0.045, -0.03, -0.02, 0.07, 0.06, 0.014, 0x8d8778);
          block(0.076, 0.004, -0.02, 0.014, 0.045, 0.07, 0x8d8778);
          block(0.02, 0.07, -0.02, 0.05, 0.035, 0.014, 0x8d8778);
          break;
        case "ruina":
          for (const [dx, dz, h] of [[-0.07, -0.05, 0.13], [0, -0.07, 0.07], [0.07, -0.05, 0.16], [0.08, 0.03, 0.05], [-0.08, 0.03, 0.09]]) {
            block(dx, dz, -0.03, 0.034, h + 0.03, 0.034, 0xb9b2a2);
          }
          block(0, 0.04, -0.02, 0.07, 0.035, 0.045, 0x9a9384);
          break;
        case "cueva":
          block(0, -0.02, -0.03, 0.15, 0.11, 0.1, 0x8f8a80);
          block(-0.055, 0.01, -0.03, 0.075, 0.07, 0.11, 0x857f76);
          block(0.06, 0.015, -0.03, 0.07, 0.085, 0.1, 0x99948a);
          block(0.004, 0.037, -0.03, 0.045, 0.078, 0.02, 0x1d1a18);
          break;
        case "estanque":
          for (let i = 0; i < 3; i++) instance(walls, x, y + 0.006, z, 0.27, 0.03, 0.156, i * Math.PI / 3, 0x8b9a5f, 1);
          for (let i = 0; i < 3; i++) instance(walls, x, y + 0.012, z, 0.22, 0.03, 0.127, i * Math.PI / 3, 0x407eb6, 1);
          break;
        case "pueblo":
          house(-0.049, 0.012, 0.084, 0.076);
          house(0.049, -0.012, 0.084, 0.095, 0xcb6338);
          break;
      }
    }

    // Casas de una casilla de pueblo o ciudad, y su tramo de muralla si da al campo.
    function quarter({ x, z, tile, rank, sides, center }) {
      seed = Math.imul(tile.q, 73856093) ^ Math.imul(tile.r, 19349663) ^ 0x51f15e;
      const grand = rank === "metropolis" ? 2 : rank === "ciudad_grande" ? 1 : 0;
      const built = [];
      for (let i = 0; i < 24 && built.length < (rank === "pueblo" ? 4 : 6 + grand); i++) {
        const angle = random() * Math.PI * 2;
        const far = 0.06 + Math.sqrt(random()) * 0.28;
        const dx = Math.cos(angle) * far;
        const dz = Math.sin(angle) * far;
        const w = 0.07 + random() * 0.03;
        if (center && Math.hypot(x + dx - center[0], z + dz - center[1]) < 0.2 + w ||
            built.some(b => Math.hypot(b[0] - dx, b[1] - dz) < 0.115) || onRoad(tile, x + dx, z + dz, w * 0.6)) continue;
        const y = ground(tile, dx, dz);
        if (y === undefined) continue;
        built.push([dx, dz]);
        const h = 0.055 + random() * (0.035 + grand * 0.045);
        const turn = random() * 0.6 - 0.3;
        instance(walls, x + dx, y + h / 2 - 0.0125, z + dz, w, h + 0.025, w, turn, 0xeed4a2, 1);
        instance(roofs, x + dx, y + h + w * 0.4, z + dz, w * 0.86, w * 0.8, w * 0.86, Math.PI / 4 + turn,
          [0xb24e32, 0xcb6338, 0x9a4630][Math.floor(random() * 3)], 1);
      }
      if (rank === "pueblo" || !Array.isArray(sides)) return;
      for (let k = 0; k < 6; k++) {
        if (!sides[k]) continue;
        const angle = k * Math.PI / 3;
        const nx = Math.cos(angle);
        const nz = Math.sin(angle);
        for (let i = -1; i <= 1; i++) {
          const t = i * 0.176;
          const dx = nx * 0.455 - nz * t;
          const dz = nz * 0.455 + nx * t;
          if (onRoad(tile, x + dx, z + dz, 0.03)) continue; // la puerta: por donde entra el camino
          const y = ground(tile, dx, dz);
          if (y === undefined) continue;
          instance(walls, x + dx, y + 0.02, z + dz, 0.18, 0.1 + grand * 0.015, 0.03, -angle - Math.PI / 2, 0xbfae91, 1);
        }
      }
    }

    function onRoad(tile, x, z, size) {
      return corridors.some(({ ux, uz, start, end, across, half }) => {
        const t = x * ux + z * uz;
        return t >= start - size && t <= end + size && Math.abs(z * ux - x * uz - across) < half + size;
      });
    }

    function corner(tile, i) {
      return tile.center + rimX[i] + stride * rimZ[i];
    }

    function prepareRelief(cells) {
      sums.fill(0);
      counts.fill(0);
      // Recalcular desde los metros originales también al reutilizar celdas.
      let minimum = Infinity;
      for (const tile of cells.values()) {
        if (tile.known) minimum = Math.min(minimum, tile.meters);
      }
      let offset = 0;
      for (const tile of cells.values()) {
        tile.offset = offset;
        offset += 12;
        if (!tile.known) continue;
        const delta = (tile.meters - minimum) / spacing * reliefScale;
        tile.rise = reliefLimit * (delta / (reliefLimit + delta));
        for (let i = 0; i < 12; i++) {
          const k = corner(tile, i);
          if (tile.water && counts[k] > 0) {
            sums[k] = 0;
            counts[k] = 0;
          }
          if (tile.water || counts[k] >= 0) {
            sums[k] += tile.rise;
            counts[k] += tile.water ? -1 : 1;
          }
        }
      }

    }

    function rebuild(cells, lines, origin) {
      if (detail) detail.prepare(cells, origin);
      else prepareRelief(cells);
      for (const mesh of batches) mesh.count = 0;
      if (features) {
        corridors.length = 0;
        segments(features.roads, origin, corridors, road);
        segments(features.rivers, origin, corridors, river);
        segments([{ points: features.selectedPath }], origin, corridors, selected);
        collectSites(cells, origin);
      }
      const { position, color } = geometry.attributes;
      let vertex = 0;
      let edge = 0;
      for (const tile of cells.values()) {
        const x = tile.localX;
        const z = tile.localZ;
        if (features && tile.known) {
          tile.corridors = corridors.filter(({ ux, uz, start, end, across, half }) => {
            const t = x * ux + z * uz;
            const range = radius + 0.15 + 2 * half;
            return t >= start - range && t <= end + range && Math.abs(z * ux - x * uz - across) <= range;
          });
        }
        if (detail) {
          if (tile.known && detail.draw(tile, ribbons)) {
            if (!tile.water) decorate(tile);
          }
          tile.corridors = null;
          continue;
        }
        for (let i = 0; i < 12; i++) {
          const k = corner(tile, i);
          heights[tile.offset + i] = sums[k] / (Math.abs(counts[k]) || 1);
        }
        tint.set(tile.color);
        for (let i = 0; i < 12; i++) {
          const j = (i + 1) % 12;
          const ax = rimX[i] / 4;
          const az = rimZ[i] * radius / 4;
          const bx = rimX[j] / 4;
          const bz = rimZ[j] * radius / 4;
          const a = heights[tile.offset + i];
          const b = heights[tile.offset + j];
          position.setXYZ(vertex, x, tile.rise, z);
          position.setXYZ(vertex + 1, x + ax, a, z + az);
          position.setXYZ(vertex + 2, x + bx, b, z + bz);
          if (features && tile.known && tile.corridors.length) {
            ribbons(tile, [{ x, y: tile.rise, z }, { x: x + ax, y: a, z: z + az },
              { x: x + bx, y: b, z: z + bz }]);
          }
          // Luz rasante por cara, horneada en los colores al cambiar la vista.
          const nx = az * (b - tile.rise) - bz * (a - tile.rise);
          const ny = radius / 4;
          const nz = bx * (a - tile.rise) - ax * (b - tile.rise);
          const sun = (-0.75 * nx + 0.55 * ny + 0.36 * nz) / Math.hypot(nx, ny, nz);
          const shade = tile.known ? 1 + 0.55 * (sun - 0.55) : 1;
          for (let n = 0; n < 3; n++) {
            const value = shade * (n === 0 && tile.known && !tile.water ? 1.07 : 1);
            color.setXYZ(vertex++, tint.r * value, tint.g * value, tint.b * value);
          }
          if (!tile.fog) {
            lines.setXYZ(edge++, x + ax, a + edgeEpsilon, z + az);
            lines.setXYZ(edge++, x + bx, b + edgeEpsilon, z + bz);
          }
        }
        if (tile.known && !tile.water) decorate(tile);
        if (features) tile.corridors = null;
      }
      if (features) {
        for (const site of sites) settlement(site);
        roads.finish();
        rivers.finish();
        path.finish();
      }
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      if (detail) return detail.finish(geometry, lines);
      geometry.setDrawRange(0, vertex);
      geometry.boundingSphere = null;
      position.needsUpdate = color.needsUpdate = true;
      return edge;
    }

    function dispose() {
      scene.remove(light, sky);
      detail?.coast?.dispose();
      roads?.dispose();
      rivers?.dispose();
      path?.dispose();
      corridors.length = sites.length = 0;
      for (const mesh of batches) {
        scene.remove(mesh);
        mesh.dispose();
        mesh.geometry.dispose();
      }
      material.dispose();
    }
    return { rebuild, ground, dispose };
  }

  function validLandscape(cell) {
    return cell?.visible === true && cell.known === true &&
      Number.isInteger(cell.biome) && cell.biome >= 0 && cell.biome <= 10 &&
      Number.isFinite(cell.elevationMeters) && cell.elevationMeters >= 0 &&
      typeof cell.water === "boolean" && typeof cell.forest === "boolean";
  }

  // landscape:true exige celdas visibles y conocidas con los campos de validLandscape.
  // features opcional en landscape: roads/rivers con points y widthM,
  // settlements con type y posición, selectedPath con puntos. Todo en metros.
  // getCell(q,r) síncrono. visible:false siempre gana. Sólo known:true
  // admite color RGB entero o #rrggbb, biome en biomeColors y elevationMeters.
  // setView({x,z,zoom}) usa metros. Tras cambios de datos o visibilidad,
  // llamar a setView({refresh:true}). pick(x,y) usa píxeles locales del lienzo.
  // setTokens(rows, nowMs) anima en metros sólo al llamar a render(nowMs).
  // Sin reloj, setTokens coloca de inmediato y render conserva la posición.
  // El proveedor conserva los recursos de cada miniatura estática y los
  // recupera mediante releaseMiniature.
  function create({ THREE, canvas, hex, getCell, biomeColors = {}, width, height, x = 0, z = 0, zoom = 1,
    makeMiniature, releaseMiniature, landscape = false, features, terrainDetail }) {
    if ((makeMiniature !== undefined || releaseMiniature !== undefined) &&
        (typeof makeMiniature !== "function" || typeof releaseMiniature !== "function")) {
      throw new TypeError("Se requieren makeMiniature y releaseMiniature juntos");
    }
    if (!hex || hex.CENTER_DISTANCE_M !== spacing || hex.RADIUS_M !== spacing / Math.sqrt(3) ||
        hex.AXIAL_LIMIT !== 1000000 || typeof hex.axialToMetric !== "function" ||
        typeof hex.metricToAxial !== "function" || typeof getCell !== "function" ||
        !THREE || !canvas || !biomeColors) {
      throw new TypeError("Se requieren THREE, canvas, Hex publicado y getCell");
    }

    const scene = new THREE.Scene();
    const detail = terrainDetail && detailedSurface(THREE, hex, getCell, terrainDetail, scene);
    const relief = landscape === true || !!detail;
    const tilt = detail ? 9 / Math.hypot(7, 9, 10) : relief ? reliefTilt : tiltCos;
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    if (detail) camera.position.set(7, 9, 10);
    else camera.position.set(0, relief ? 16 : 18, relief ? 15 : 12);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const geometry = detail ? new THREE.BufferGeometry() : relief ? reliefSurface(THREE) : surface(THREE);
    const gradientMap = terrainDetail?.toonLandscape === true ? landscapeGradient(THREE) : null;
    const material = gradientMap ? new THREE.MeshToonMaterial({ vertexColors: true, gradientMap }) :
      detail ? new THREE.MeshLambertMaterial({ vertexColors: true }) :
        new THREE.MeshBasicMaterial({ vertexColors: relief });
    const mesh = relief ? new THREE.Mesh(geometry, material) : new THREE.InstancedMesh(geometry, material, capacity);
    const terrain = relief ? landscapeBatches(THREE, scene, geometry, features, hex, detail, gradientMap) : null;
    const pool = relief ? Array.from({ length: capacity * 2 }, () => ({})) : null;
    let bank = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const corners = geometry.attributes.position;
    const edgeGeometry = new THREE.BufferGeometry();
    const edgePositions = new THREE.BufferAttribute(new Float32Array(capacity * (relief ? 24 : 12) * 3), 3);
    edgeGeometry.setAttribute("position", edgePositions);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x302a22, transparent: true, opacity: terrainDetail?.boardEdge === true ? 0.34 : detail ? 0.12 : relief ? 0.045 : 0.25, depthWrite: false
    });
    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    edges.frustumCulled = false;
    scene.add(edges);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setClearColor(terrainDetail?.boardEdge === true ? 0x1d2a30 : detail ? 0 : neutral);
    let disposed = false;
    let view;
    let anchor;
    let cells = new Map();
    let tokens = [];
    let lastMs = -Infinity;
    const placed = new Map();
    const used = new WeakSet();
    let baseGeometry;
    let baseMaterial;

    function active() {
      if (disposed) throw new Error("Atlas3D cerrado");
    }

    function sample(q, r) {
      const cell = getCell(q, r);
      const flat = { color: neutral, rise: 0 };
      if (!cell || typeof cell !== "object") return flat;
      const visible = cell.visible;
      if (visible === false) return { color: 0, rise: 0, fog: true };
      if (visible !== undefined && visible !== true) return flat;
      if (cell.known !== true) return flat;
      let tint = cell.color;
      if (!validColor(tint)) {
        const biome = cell.biome;
        tint = typeof biome === "string" && Object.prototype.hasOwnProperty.call(biomeColors, biome)
          ? biomeColors[biome] : neutral;
      }
      const meters = cell.elevationMeters;
      return {
        showTokens: visible === true,
        color: validColor(tint) ? tint : neutral,
        rise: Number.isFinite(meters) ? clamp(meters / spacing, 0, maxRise) : 0
      };
    }

    // Dos bancos para conservar la vista activa si falla el proveedor.
    function readLandscape(tile, q, r, cached) {
      tile.q = q;
      tile.r = r;
      if (cached) {
        Object.assign(tile, cached);
        return;
      }
      tile.color = tile.meters = tile.rise = 0;
      tile.fog = true;
      tile.known = tile.showTokens = tile.forest = tile.water = tile.stony = false;
      const cell = getCell(q, r);
      if (!validLandscape(cell)) return;
      tile.fog = false;
      tile.known = tile.showTokens = true;
      tile.meters = cell.elevationMeters;
      tile.water = cell.water;
      tile.forest = !tile.water && cell.forest;
      tile.stony = cell.biome === 1 || cell.biome === 4;
      tile.color = tile.water ? groundColors[0] : tile.forest ? forestGround : groundColors[cell.biome];
    }

    function buildToken({ id, appearanceKey }) {
      const obj = makeMiniature({ id, appearanceKey });
      if (!obj || !obj.isObject3D || obj.parent || used.has(obj)) {
        throw new TypeError("Se requiere un Object3D nuevo sin padre");
      }
      used.add(obj);
      try {
        obj.traverse(node => {
          if (node.isSkinnedMesh || node.skeleton || node.isBone || node.animations?.length) {
            throw new TypeError("La miniatura debe ser estática");
          }
        });
        const bounds = new THREE.Box3().setFromObject(obj);
        const height = finite(bounds.max.y - bounds.min.y);
        if (height <= 0) throw new RangeError("Miniatura sin altura");
        const center = bounds.getCenter(new THREE.Vector3());
        const model = new THREE.Group();
        model.scale.setScalar(finite(0.45 / height));
        model.position.set(-finite(center.x), -bounds.min.y, -finite(center.z))
          .multiplyScalar(model.scale.x);
        baseGeometry ??= new THREE.CircleGeometry(0.16, 32);
        baseMaterial ??= new THREE.MeshBasicMaterial({ color: 0x493b2c });
        const base = new THREE.Mesh(baseGeometry, baseMaterial);
        base.rotation.x = -Math.PI / 2;
        const group = new THREE.Group();
        group.add(base, model);
        model.add(obj);
        scene.add(group);
        return { group, obj, appearanceKey };
      } catch (error) {
        if(obj.parent) obj.parent.remove(obj);
        releaseMiniature(obj);
        throw error;
      }
    }

    function removeToken(id) {
      const { group, obj } = placed.get(id);
      placed.delete(id);
      scene.remove(group);
      if(obj.parent) obj.parent.remove(obj);
      releaseMiniature(obj);
    }

    function checkTime(nowMs) {
      if (nowMs !== undefined && finite(nowMs) < lastMs) {
        throw new RangeError("El tiempo no puede retroceder");
      }
    }

    function authorized(q, r) {
      if (!cells.get(q + "," + r)?.showTokens) return false;
      // La visibilidad puede revocarse antes del próximo refresh del terreno.
      const cell = getCell(q, r);
      if (relief) return validLandscape(cell);
      return cell?.visible === true && cell.known === true;
    }

    function clearPath(start, end) {
      // El margen cubre el redondeo axial incluso junto a vértices.
      const minQ = Math.min(start.q, end.q) - 1;
      const maxQ = Math.max(start.q, end.q) + 1;
      const minR = Math.min(start.r, end.r) - 1;
      const maxR = Math.max(start.r, end.r) + 1;
      if ((maxQ - minQ + 1) * (maxR - minR + 1) > cells.size) return false;
      for (let r = minR; r <= maxR; r++) {
        for (let q = minQ; q <= maxQ; q++) {
          if (!authorized(q, r)) return false;
        }
      }
      return true;
    }

    function positionToken(token, nowMs) {
      const { target } = token;
      if (token.motion && !clearPath(token.motion.start, target)) token.motion = null;
      if (token.motion && nowMs !== undefined) {
        const { start, started } = token.motion;
        const t = (nowMs - started) / moveDurationMs;
        if (t >= 1) {
          token.motion = null;
        } else {
          const x = start.x + (target.x - start.x) * t;
          const z = start.z + (target.z - start.z) * t;
          const { q, r } = hex.metricToAxial(x, z);
          if (authorized(q, r)) token.position = { x, z, q, r };
          else token.motion = null;
        }
      }
      if (!token.motion) token.position = target;
      const { x, z, q, r } = token.position;
      const tile = cells.get(q + "," + r);
      const localX = (x - anchor.x) / spacing;
      const localZ = (z - anchor.z) / spacing;
      if (terrain) {
        const y = terrain.ground(tile, localX - tile.localX, localZ - tile.localZ);
        if (detail) token.group.visible = y !== undefined;
        if (y === undefined) return;
        token.group.position.set(localX, y + edgeEpsilon, localZ);
        return;
      }
      // El relieve desciende linealmente desde el centro a cada arista.
      const dx = Math.abs(localX - tile.localX);
      const dz = Math.abs(localZ - tile.localZ);
      const rise = tile.rise * Math.max(0, 1 - Math.max(2 * dx, dx + Math.sqrt(3) * dz));
      token.group.position.set(localX, rise + edgeEpsilon, localZ);
    }

    function syncTokens(nowMs) {
      if (!makeMiniature) return;
      const selected = new Map();
      for (const row of tokens) {
        if (!authorized(row.q, row.r)) continue;
        selected.set(row.id, row);
        if (selected.size === tokenLimit) break;
      }
      for (const [id, token] of placed) {
        if (selected.get(id)?.appearanceKey !== token.appearanceKey) removeToken(id);
      }
      for (const [id, row] of selected) {
        if (!placed.has(id)) placed.set(id, buildToken(row));
        const token = placed.get(id);
        if (token.target !== row) {
          const previous = token.target;
          if (nowMs === undefined || !previous) {
            token.motion = null;
          } else if (previous.x !== row.x || previous.z !== row.z) {
            token.motion = { start: token.position, started: nowMs };
          }
          token.target = row;
        }
        positionToken(token);
      }
    }

    function validKey(value) {
      return typeof value === "string" ? value.trim().length > 0 : Number.isFinite(value);
    }

    function setTokens(rows, nowMs) {
      active();
      checkTime(nowMs);
      if (!Array.isArray(rows)) throw new TypeError("Se requiere un arreglo de fichas");
      const ids = new Set();
      const next = [];
      for (const { id, appearanceKey, x, z, visible } of rows) {
        if (!validKey(id) || !validKey(appearanceKey) || ids.has(id)) {
          throw new TypeError("Ficha inválida o id duplicado");
        }
        ids.add(id);
        const { q, r } = hex.metricToAxial(finite(x), finite(z));
        if (![q, r, q + r].every(n => Number.isInteger(n) && Math.abs(n) <= hex.AXIAL_LIMIT)) {
          throw new RangeError("Ficha fuera del mundo");
        }
        if (visible === true) next.push({ id, appearanceKey, x, z, q, r });
      }
      next.sort((a, b) => {
        if (typeof a.id !== typeof b.id) return typeof a.id === "number" ? -1 : 1;
        return a.id < b.id ? -1 : 1;
      });
      if (nowMs !== undefined) lastMs = nowMs;
      tokens = next;
      syncTokens(nowMs);
    }

    function update(next, refresh = false) {
      const center = hex.metricToAxial(next.x, next.z);
      const origin = hex.axialToMetric(center.q, center.r);
      const dx = (next.x - origin.x) / spacing;
      const dz = (next.z - origin.z) / spacing;
      // Limitar el encuadre en ambos ejes axiales incluso en pantallas anchas.
      const depth = next.height / tilt;
      const scale = detail ? Math.max(next.height * next.zoom / 5.5,
        Math.hypot(next.width, depth) / (terrainDetail.fitRegion === true ? 20 : 13)) :
        Math.max(168 * next.zoom, (next.width + depth * radius) / 16,
        depth * 2 * radius / 16);
      const halfWidth = next.width / (2 * scale);
      const halfHeight = next.height / (2 * scale);
      const nextCells = new Map();
      const margin = relief ? (reliefLimit + 0.28) * 15 / 16 : 0;
      const limit = hex.AXIAL_LIMIT;
      for (let r = Math.max(-limit, center.r - 9); r <= Math.min(limit, center.r + 9); r++) {
        const start = Math.max(-limit, -limit - r, center.q - 9);
        const end = Math.min(limit, limit - r, center.q + 9);
        for (let q = start; q <= end; q++) {
          const world = relief ? null : hex.axialToMetric(q, r);
          const localX = relief ? q - center.q + (r - center.r) / 2 : (world.x - origin.x) / spacing;
          const localZ = relief ? (r - center.r) * Math.sqrt(3) / 2 : (world.z - origin.z) / spacing;
          if (detail) {
            const across = (10 * (localX - dx) - 7 * (localZ - dz)) / Math.sqrt(149);
            const along = (7 * (localX - dx) + 10 * (localZ - dz)) / Math.sqrt(149);
            if (Math.abs(across) > halfWidth + radius ||
                Math.abs(along) > halfHeight / tilt + radius + 1) continue;
          } else if (Math.abs(localX - dx) > halfWidth + 0.5 ||
                     Math.abs(localZ - dz) > halfHeight / tilt + radius + margin) continue;
          const key = q + "," + r;
          const cached = refresh || detail ? undefined : cells.get(key);
          if (relief) {
            const tile = pool[bank + nextCells.size];
            readLandscape(tile, q, r, cached);
            tile.localX = localX;
            tile.localZ = localZ;
            tile.center = 58 * 118 + localX * 4 + (r - center.r) * 6 * 117;
            nextCells.set(key, tile);
            continue;
          }
          const { color, rise, fog, showTokens } = cached || sample(q, r);
          nextCells.set(key, { color, rise, fog, showTokens, localX, localZ });
        }
      }

      if (!view || next.width !== view.width || next.height !== view.height) {
        renderer.setSize(next.width, next.height, false);
      }
      camera.left = -halfWidth;
      camera.right = halfWidth;
      camera.top = halfHeight;
      camera.bottom = -halfHeight;
      if (detail) {
        const focus = nextCells.get(center.q + "," + center.r);
        terrain.rebuild(nextCells, edgeGeometry, origin);
        camera.position.set(dx + 7, 9 + (focus?.known ? detail.heightAt(dx, dz) ?? 0 : 0), dz + 10);
      } else camera.position.set(dx, relief ? 16 : 18, dz + (relief ? 15 : 12));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (terrain) {
        const vertices = detail ? edgeGeometry.attributes.position.count : terrain.rebuild(nextCells, edgePositions, origin);
        edgeGeometry.setDrawRange(0, vertices);
        edgePositions.needsUpdate = true;
        bank = capacity - bank;
      } else {
        rebuildClassic(nextCells);
      }
      cells = nextCells;
      view = next;
      anchor = origin;
      syncTokens();
      return { ...view, count: cells.size, pixelsPerCenter: scale };
    }

    function rebuildClassic(nextCells) {
      let index = 0;
      let vertex = 0;
      for (const tile of nextCells.values()) {
        // La inversa de la instancia debe existir para Raycaster.
        matrix.makeScale(1, tile.rise || 1e-8, 1);
        matrix.setPosition(tile.localX, 0, tile.localZ);
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, color.set(tile.color));
        index++;
        if (tile.fog) continue;
        // El anillo exterior ocupa los vértices 1 a 6 de la superficie.
        for (let i = 1; i <= 6; i++) {
          const j = i === 6 ? 1 : i + 1;
          edgePositions.setXYZ(vertex++, tile.localX + corners.getX(i),
            corners.getY(i) * tile.rise + edgeEpsilon, tile.localZ + corners.getZ(i));
          edgePositions.setXYZ(vertex++, tile.localX + corners.getX(j),
            corners.getY(j) * tile.rise + edgeEpsilon, tile.localZ + corners.getZ(j));
        }
      }
      edgeGeometry.setDrawRange(0, vertex);
      edgePositions.needsUpdate = true;
      mesh.count = index;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    function setView(options = {}) {
      active();
      const nextX = finite(options.x ?? view.x);
      const nextZ = finite(options.z ?? view.z);
      const nextZoom = clamp(finite(options.zoom ?? view.zoom), 0.25, 4);
      return update({ ...view, x: nextX, z: nextZ, zoom: nextZoom }, options.refresh === true);
    }

    function resize(w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height) {
      active();
      return update({ ...view, width: clamp(Math.round(finite(w)), 1, 8192),
        height: clamp(Math.round(finite(h)), 1, 8192) });
    }

    function render(nowMs) {
      active();
      checkTime(nowMs);
      if (nowMs !== undefined) lastMs = nowMs;
      for (const [id, token] of placed) {
        const { q, r } = token.target;
        if (!authorized(q, r)) removeToken(id);
        else positionToken(token, nowMs);
      }
      renderer.render(scene, camera);
    }

    function pick(px, py) {
      active();
      if (!Number.isFinite(px) || !Number.isFinite(py) ||
          px < 0 || py < 0 || px >= view.width || py >= view.height) return null;
      ray.setFromCamera(point.set(2 * px / view.width - 1, 1 - 2 * py / view.height, 0), camera);
      const hit = ray.intersectObject(mesh, false)[0];
      if (!hit) return null;
      const x = anchor.x + hit.point.x * spacing;
      const z = anchor.z + hit.point.z * spacing;
      try {
        const { q, r } = hex.metricToAxial(x, z);
        if (detail && !authorized(q, r)) return null;
        return cells.has(q + "," + r) ? { x, z, q, r } : null;
      } catch (error) {
        if (error instanceof RangeError) return null;
        throw error;
      }
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (const id of placed.keys()) removeToken(id);
      tokens = [];
      baseGeometry?.dispose();
      baseMaterial?.dispose();
      cells.clear();
      scene.remove(mesh);
      scene.remove(edges);
      edgeGeometry.dispose();
      edgeMaterial.dispose();
      if (terrain) terrain.dispose();
      else mesh.dispose();
      geometry.dispose();
      material.dispose();
      gradientMap?.dispose();
      renderer.dispose();
    }

    try {
      view = { x: finite(x), z: finite(z), zoom: clamp(finite(zoom), 0.25, 4) };
      resize(width, height);
      return Object.freeze({ setView, setTokens, resize, render, pick, dispose });
    } catch (error) {
      dispose();
      throw error;
    }
  }

  return Object.freeze({ create });
});
