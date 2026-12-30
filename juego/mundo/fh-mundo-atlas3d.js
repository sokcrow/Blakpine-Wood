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

  // getCell(q,r) síncrono. visible:false siempre gana. Sólo known:true
  // admite color RGB entero o #rrggbb, biome en biomeColors y elevationMeters.
  // setView({x,z,zoom}) usa metros. Tras cambios de datos o visibilidad,
  // llamar a setView({refresh:true}). pick(x,y) usa píxeles locales del lienzo.
  // setTokens(rows, nowMs) anima en metros sólo al llamar a render(nowMs).
  // Sin reloj, setTokens coloca de inmediato y render conserva la posición.
  // El proveedor conserva los recursos de cada miniatura estática y los
  // recupera mediante releaseMiniature.
  function create({ THREE, canvas, hex, getCell, biomeColors = {}, width, height, x = 0, z = 0, zoom = 1,
    makeMiniature, releaseMiniature }) {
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
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
    camera.position.set(0, 18, 12);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    const geometry = surface(THREE);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const corners = geometry.attributes.position;
    const edgeGeometry = new THREE.BufferGeometry();
    const edgePositions = new THREE.BufferAttribute(new Float32Array(capacity * 12 * 3), 3);
    edgeGeometry.setAttribute("position", edgePositions);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x302a22, transparent: true, opacity: 0.25, depthWrite: false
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
      const depth = next.height / tiltCos;
      const scale = Math.max(168 * next.zoom, (next.width + depth * radius) / 16,
        depth * 2 * radius / 16);
      const halfWidth = next.width / (2 * scale);
      const halfHeight = next.height / (2 * scale);
      const nextCells = new Map();
      const limit = hex.AXIAL_LIMIT;
      for (let r = Math.max(-limit, center.r - 9); r <= Math.min(limit, center.r + 9); r++) {
        const start = Math.max(-limit, -limit - r, center.q - 9);
        const end = Math.min(limit, limit - r, center.q + 9);
        for (let q = start; q <= end; q++) {
          const world = hex.axialToMetric(q, r);
          const localX = (world.x - origin.x) / spacing;
          const localZ = (world.z - origin.z) / spacing;
          if (Math.abs(localX - dx) > halfWidth + 0.5 ||
              Math.abs(localZ - dz) > halfHeight / tiltCos + radius) continue;
          const key = q + "," + r;
          const cached = refresh ? undefined : cells.get(key);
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
      camera.position.set(dx, 18, dz + 12);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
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
      cells = nextCells;
      view = next;
      anchor = origin;
      syncTokens();
      return { ...view, count: index, pixelsPerCenter: scale };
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
      mesh.dispose();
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
