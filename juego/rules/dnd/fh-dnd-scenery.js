/* Blakpine Wood — lo que se dibuja además de las fichas: muros mágicos, su vista previa y la ficha del personaje
 * transformado. Se llama una vez por cuadro; solo rehace la geometría cuando algo cambia. */
(function (root, factory) { const api = factory(root); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndScenery = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  const FT = .3048, TALL = 2.6;
  const LOOK = {'wall-of-fire': {c: ['#ffe08a', '#ff8a2b', '#b7200c'], a: .82, glow: true, move: .55}, 'wind-wall': {c: ['#ffffff', '#cfe9f2', '#9cc3d6'], a: .34, move: 1.3}, 'wall-of-stone': {c: ['#8d8778', '#6d675b', '#514c43'], a: 1, brick: true}, 'wall-of-force': {c: ['#bfe3ff', '#8dc4ff', '#7aa8ff'], a: .26, glow: true, grid: true},
    'wall-of-ice': {c: ['#eefcff', '#a9def2', '#6db3d8'], a: .72, crack: true}, 'wall-of-thorns': {c: ['#4c6a2c', '#33491d', '#20300f'], a: .96, thorn: true}, 'blade-barrier': {c: ['#ffffff', '#c9d2e4', '#8b97b5'], a: .7, blade: true, move: 1.6}};
  // Dibujo del muro: un trozo de 256×256 que se repite a lo largo.
  function paint(doc, look) {
    const c = doc.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, [hi, mid, low] = look.c;
    if (look.brick) { g.fillStyle = mid; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) { g.fillStyle = r() > .5 ? hi : r() > .5 ? low : mid; g.globalAlpha = .55; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } g.globalAlpha = 1; }
    else if (look.thorn) { g.fillStyle = low; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; for (let i = 0; i < 90; i++) { g.strokeStyle = r() > .5 ? mid : hi; g.lineWidth = 3 + r() * 6; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 80 - 40, y + r() * 60 - 30, x + r() * 90 - 45, y + r() * 90 - 45); g.stroke(); } g.fillStyle = '#d8c79a'; for (let i = 0; i < 80; i++) { const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y + 11); g.lineTo(x + 9, y + 1); g.fill(); } }
    else if (look.blade) { for (let i = 0; i < 26; i++) { const x = r() * 256, y = r() * 256, a = r() * 6.3, n = 26 + r() * 22; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = r() > .4 ? hi : mid; g.beginPath(); g.moveTo(-n, 0); g.lineTo(0, -5); g.lineTo(n, 0); g.lineTo(0, 5); g.fill(); g.restore(); } }
    else if (look.move && look.glow) { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, 'rgba(255,190,70,0)'); f.addColorStop(.45, mid); f.addColorStop(1, hi); g.fillStyle = f; for (let i = 0; i < 9; i++) { const x = i * 32, h = 90 + r() * 90; for (const q of [x, x - 256]) { g.beginPath(); g.moveTo(q - 26, 256); g.quadraticCurveTo(q - 20, 256 - h * .6, q + (r() * 20 - 10), 256 - h - 60); g.quadraticCurveTo(q + 26, 256 - h * .5, q + 34, 256); g.fill(); } } g.globalAlpha = .5; g.fillStyle = low; g.fillRect(0, 236, 256, 20); g.globalAlpha = 1; }
    else { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, hi); f.addColorStop(1, mid); g.globalAlpha = .55; g.fillStyle = f; g.fillRect(0, 0, 256, 256); g.globalAlpha = .8; g.strokeStyle = hi; if (look.grid) { g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.strokeRect(i * 64, 0, 64, 256); g.strokeRect(0, i * 64, 256, 64); } } else for (let i = 0; i < 26; i++) { g.lineWidth = look.crack ? 2 : 4 + r() * 6; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); if (look.crack) { g.lineTo(x + r() * 70 - 35, y + r() * 70 - 35); g.lineTo(x + r() * 90 - 45, y + r() * 90 - 45); } else g.bezierCurveTo(x + 40, y - 14, x + 80, y + 14, x + 130, y); g.stroke(); } }
    return c;
  }
  const keyOf = w => [w.id || 'nuevo', w.spell, w.floor, w.side, w.bad ? 1 : 0, w.a ? [w.a.x, w.a.z, w.b.x, w.b.z].map(n => n.toFixed(2)).join() : [w.c.x, w.c.z, w.r].map(n => n.toFixed(2)).join(), JSON.stringify(w.broken || {})].join('|');
  function create() {
    const made = new Map(), textures = new Map(); let form = null;
    function drop(m) { m.group.parent?.remove(m.group); m.group.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); }
    function build(THREE, doc, w) {
      const W = root.FHDndWalls, info = W.SPELLS[w.spell], look = LOOK[w.spell], group = new THREE.Group(), thick = Math.max(.12, info.thick * FT * .5); let tex = textures.get(w.spell);
      if (!tex) { tex = new THREE.CanvasTexture(paint(doc, look)); textures.set(w.spell, tex); }
      const mat = new THREE.MeshBasicMaterial({map: tex, color: w.bad ? 0xff6a5e : 0xffffff, transparent: true, opacity: w.preview ? Math.min(.55, look.a) : look.a, side: THREE.DoubleSide, depthWrite: look.a >= .95 && !w.preview});
      for (const p of W.standing(w)) {
        const dx = p.b.x - p.a.x, dz = p.b.z - p.a.z, len = Math.hypot(dx, dz), sheets = info.solid && look.a > .6 ? [0] : [-thick / 2, thick / 2];
        for (const off of sheets) {
          const geo = info.solid && look.a > .6 ? new THREE.BoxGeometry(len + .02, TALL, thick) : new THREE.PlaneGeometry(len, TALL), uv = geo.attributes.uv; if (p.i % 2) { for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); uv.needsUpdate = true; } // cada tramo usa el dibujo entero, uno sí y uno no al revés
          const mesh = new THREE.Mesh(geo, mat); mesh.position.set((p.a.x + p.b.x) / 2 - dz / len * off, TALL / 2, (p.a.z + p.b.z) / 2 + dx / len * off); mesh.rotation.y = -Math.atan2(dz, dx); mesh.renderOrder = 6; if (look.move) { mesh.userData.sway = p.i * 1.7 + (off > 0 ? 2.4 : 0); mesh.userData.move = look.move; } group.add(mesh);
        }
        // En el suelo, el borde del muro y hasta dónde quema.
        const foot = new THREE.Mesh(new THREE.PlaneGeometry(len, Math.max(.3, info.thick * FT)), new THREE.MeshBasicMaterial({color: w.bad ? 0xff6a5e : new THREE.Color(look.c[1]), transparent: true, opacity: .45, depthWrite: false})); foot.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); foot.position.set((p.a.x + p.b.x) / 2, .05, (p.a.z + p.b.z) / 2); foot.renderOrder = 4; group.add(foot);
        if (info.side && !w.c) { const s = W.sideOf(w, {x: (p.a.x + p.b.x) / 2 - dz / len, z: (p.a.z + p.b.z) / 2 + dx / len}) === w.side ? 1 : -1, wide = info.side * FT, heat = new THREE.Mesh(new THREE.PlaneGeometry(len, wide), new THREE.MeshBasicMaterial({color: 0xff7a2a, transparent: true, opacity: .2, depthWrite: false})); heat.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx)); heat.position.set((p.a.x + p.b.x) / 2 - dz / len * s * wide / 2, .04, (p.a.z + p.b.z) / 2 + dx / len * s * wide / 2); heat.renderOrder = 3; group.add(heat); }
      }
      if (info.side && w.c) { const wide = info.side * FT, heat = new THREE.Mesh(new THREE.RingGeometry(w.side > 0 ? Math.max(0, w.r - wide) : w.r, w.side > 0 ? w.r : w.r + wide, 40), new THREE.MeshBasicMaterial({color: 0xff7a2a, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide})); heat.rotation.x = -Math.PI / 2; heat.position.set(w.c.x, .04, w.c.z); heat.renderOrder = 3; group.add(heat); }
      return group;
    }
    function tick({THREE, doc = root.document, story, floor, hero, shadow, user, now, scene}) {
      const list = (scene?.walls || []).filter(w => w.floor === floor && root.FHDndWalls?.supports(w.spell)), keys = new Set(list.map(keyOf));
      for (const [k, m] of made) if (!keys.has(k) || m.group.parent !== story) { drop(m); made.delete(k); }
      if (story) for (const w of list) { const k = keyOf(w); if (!made.has(k)) { const group = build(THREE, doc, w); story.add(group); made.set(k, {group, born: now, preview: !!w.preview}); } }
      for (const m of made.values()) if (!m.preview) m.group.scale.y = Math.min(1, .05 + (now - m.born) / 420);
      for (const m of made.values()) for (const o of m.group.children) if (o.userData.sway !== undefined) { const k = 1 + .07 * Math.sin(now * .006 * o.userData.move + o.userData.sway); o.scale.y = k; o.position.y = TALL * k / 2; }
      // Transformado: en vez de su dibujo se ve la ficha de la criatura.
      const row = scene?.form && {id: 'form', species: scene.form.id || scene.form, type: scene.form.type, size: scene.form.size, relation: 'ally'}, key = row ? row.species : '';
      if (form && (form.key !== key || form.group.parent !== story)) { root.FHDndTokens?.dispose(form.group); form = null; }
      if (row && !form && story && root.FHDndTokens) { const group = root.FHDndTokens.build(THREE, doc, row, {ally: 0x338a80, neutral: 0xc2a34f, hostile: 0xa64e51}); story.add(group); form = {key, group}; }
      if (form) form.group.position.set(user.x, 0, user.z); const hide = !!form || scene?.inside === true;
      if (hero?.material && (hide || hero.userData.fhShape)) { hero.userData.fhShape = hide; hero.material.visible = !hide; if (hide && shadow) shadow.visible = false; }
    }
    return Object.freeze({tick, clear() { for (const m of made.values()) drop(m); made.clear(); if (form) { root.FHDndTokens?.dispose(form.group); form = null; } }});
  }
  return Object.freeze({create, keyOf, LOOK});
});
