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

  function landscapeBatches(THREE, scene, geometry) {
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

    const material = new THREE.MeshLambertMaterial();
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

    let seed;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    function decorate(tile) {
      seed = Math.imul(tile.q, 73856093) ^ Math.imul(tile.r, 19349663) ^ 0x9e3779b9;
      const phase = random() * Math.PI * 2;
      if (tile.forest && trunks.count + 16 <= trunks.instanceMatrix.count) {
        // Perfil del pino de fh-mundo-lugar, reducido a escala de maqueta.
        for (let cluster = 0; cluster < 4; cluster++) {
          const angle = phase + cluster * Math.PI / 2 + random() * 0.45;
          const distance = 0.29 + random() * 0.085;
          const trees = 2 + Math.floor(random() * 3);
          for (let k = 0; k < trees; k++) {
            const azimuth = angle + k * 2.4;
            const spread = k ? 0.09 + random() * 0.025 : 0;
            const x = Math.cos(angle) * distance + Math.cos(azimuth) * spread;
            const z = Math.sin(angle) * distance + Math.sin(azimuth) * spread;
            const y = ground(tile, x, z);
            const h = 0.145 + random() * 0.12;
            const shade = 0.84 + random() * 0.35;
            const px = tile.localX + x;
            const pz = tile.localZ + z;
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
      const stony = tile.stony;
      const count = stony ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const angle = phase + i * 2.4;
        const distance = 0.21 + random() * 0.22;
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;
        const y = ground(tile, x, z);
        if (stony || random() < 0.23) {
          if (rocks.count >= rocks.instanceMatrix.count) continue;
          const size = 0.024 + random() * 0.046;
          instance(rocks, tile.localX + x, y, tile.localZ + z, size, size * 0.85, size * 0.74,
            angle, 0xa2a4a6, 0.86 + random() * 0.3);
        } else if (grass.count + 3 <= grass.instanceMatrix.count) {
          for (let blade = -1; blade <= 1; blade++) {
            const h = 0.028 + random() * 0.045;
            instance(grass, tile.localX + x + blade * 0.014, y + h * 0.32, tile.localZ + z,
              0.012, h, 0.009, angle, tile.forest ? forestFlora : 0xc1bd68, 0.78 + random() * 0.32);
          }
        }
      }
    }

    function corner(tile, i) {
      return tile.center + rimX[i] + stride * rimZ[i];
    }

    const { position, color } = geometry.attributes;
    function rebuild(cells, lines) {
      sums.fill(0);
      counts.fill(0);
      for (const mesh of batches) mesh.count = 0;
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

      let vertex = 0;
      let edge = 0;
      for (const tile of cells.values()) {
        for (let i = 0; i < 12; i++) {
          const k = corner(tile, i);
          heights[tile.offset + i] = sums[k] / (Math.abs(counts[k]) || 1);
        }
        const x = tile.localX;
        const z = tile.localZ;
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
      }
      for (const mesh of batches) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      geometry.setDrawRange(0, vertex);
      geometry.boundingSphere = null;
      position.needsUpdate = color.needsUpdate = true;
      return edge;
    }

    function dispose() {
      scene.remove(light, sky);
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
  // getCell(q,r) síncrono. visible:false siempre gana. Sólo known:true
  // admite color RGB entero o #rrggbb, biome en biomeColors y elevationMeters.
  // setView({x,z,zoom}) usa metros. Tras cambios de datos o visibilidad,
  // llamar a setView({refresh:true}). pick(x,y) usa píxeles locales del lienzo.
  // setTokens(rows, nowMs) anima en metros sólo al llamar a render(nowMs).
  // Sin reloj, setTokens coloca de inmediato y render conserva la posición.
  // El proveedor conserva los recursos de cada miniatura estática y los
  // recupera mediante releaseMiniature.
  function create({ THREE, canvas, hex, getCell, biomeColors = {}, width, height, x = 0, z = 0, zoom = 1,
    makeMiniature, releaseMiniature, landscape = false }) {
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

    const relief = landscape === true;
    const tilt = relief ? reliefTilt : tiltCos;
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    camera.position.set(0, relief ? 16 : 18, relief ? 15 : 12);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const geometry = relief ? reliefSurface(THREE) : surface(THREE);
    const material = new THREE.MeshBasicMaterial({ vertexColors: relief });
    const mesh = relief ? new THREE.Mesh(geometry, material) : new THREE.InstancedMesh(geometry, material, capacity);
    const terrain = relief ? landscapeBatches(THREE, scene, geometry) : null;
    const pool = relief ? Array.from({ length: capacity * 2 }, () => ({})) : null;
    let bank = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    const corners = geometry.attributes.position;
    const edgeGeometry = new THREE.BufferGeometry();
    const edgePositions = new THREE.BufferAttribute(new Float32Array(capacity * (relief ? 24 : 12) * 3), 3);
    edgeGeometry.setAttribute("position", edgePositions);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x302a22, transparent: true, opacity: relief ? 0.045 : 0.25, depthWrite: false
    });
    const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    edges.frustumCulled = false;
    scene.add(edges);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setClearColor(neutral);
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
      const scale = Math.max(168 * next.zoom, (next.width + depth * radius) / 16,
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
          if (Math.abs(localX - dx) > halfWidth + 0.5 ||
              Math.abs(localZ - dz) > halfHeight / tilt + radius + margin) continue;
          const key = q + "," + r;
          const cached = refresh ? undefined : cells.get(key);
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
      camera.position.set(dx, relief ? 16 : 18, dz + (relief ? 15 : 12));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (terrain) {
        const vertices = terrain.rebuild(nextCells, edgePositions);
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
