/* Forest Horror — editor inspector layout.
 * Groups the fields that openInspector (and its plugins) append to #fields into
 * collapsible sections, and shows a turntable 3D preview of the selected model.
 * Purely presentational: never changes map data.
 */
(function (global) {
  'use strict';
  const doc = global.document;
  const SELF = doc.currentScript ? doc.currentScript.src : global.location.href;
  const STORE = 'fh_inspector_sections_v1';
  const SECTIONS = [
    {id: 'dm', title: 'Notas y vínculos del DM', open: true},
    {id: 'model', title: 'Modelo y aspecto', open: true},
    {id: 'place', title: 'Posición y tamaño', open: false},
    {id: 'behaviour', title: 'Comportamiento', open: true},
    {id: 'lock', title: 'Cerradura', open: true},
    {id: 'advanced', title: 'Avanzado', open: false}
  ];
  const RULES = [
    ['lock', /^(cerradura|id de llave|flag que atranca)/i],
    ['place', /^(inicio|final|centro|ancho|alto \(|alto$|rotación|altura|frente del objeto|largo|profundidad|posición|x$|y$|piso|nivel)/i],
    ['model', /^(variante|color|modelo|etiqueta|nombre|textura|acabado|apariencia|estilo|tipo de luz|intensidad|tono)/i],
    ['behaviour', /^(estado|bloquea|interacción|almacenamiento|tipo de puerta|ventana en hoja|abiert|cerrad|contenido|bloque)/i]
  ];
  const CLASS_RULES = [
    ['dm', 'fh-dm-panel'],
    ['behaviour', 'fh-mech-editor'],
    ['behaviour', 'fh-life-place'],
    ['behaviour', 'fh-water-natural'],
    ['lock', 'fh-lock-editor'], ['behaviour', 'interaction-editor'], ['behaviour', 'fh-storage-editor'],
    ['place', 'fh-object-front-controls'], ['advanced', 'fhAccessPanel'], ['advanced', 'fhStructurePanel']
  ];

  function remembered() { try { return JSON.parse(global.localStorage.getItem(STORE) || '{}'); } catch (_) { return {}; } }
  function remember(id, open) { const s = remembered(); s[id] = open; try { global.localStorage.setItem(STORE, JSON.stringify(s)); } catch (_) {} }

  function headline(el) {
    const own = el.querySelector(':scope > h3, :scope > h4, :scope > b, :scope > strong, :scope > summary, :scope > header');
    const text = (own ? own.textContent : el.textContent) || '';
    return text.replace(/\s+/g, ' ').trim();
  }

  function classify(el, previous) {
    if (el.tagName === 'CANVAS' || el.tagName === 'INPUT') return previous || 'model';
    if (el.classList.contains('tip')) return previous || 'model';
    for (const [id, cls] of CLASS_RULES) if (el.classList.contains(cls)) return id;
    const text = headline(el);
    for (const [id, re] of RULES) if (re.test(text)) return id;
    return previous && el.tagName === 'DIV' ? previous : 'advanced';
  }

  let busy = false;
  function group() {
    const fields = doc.getElementById('fields');
    if (!fields || busy) return;
    const loose = [...fields.children].filter(el => !el.classList.contains('fh-isec') && !el.classList.contains('fh-ipreview'));
    if (!loose.length) return;
    busy = true;
    try {
      const state = remembered();
      const boxes = new Map();
      for (const s of SECTIONS) {
        let box = fields.querySelector(`:scope > .fh-isec[data-sec="${s.id}"]`);
        if (!box) {
          box = doc.createElement('details');
          box.className = 'fh-isec';
          box.dataset.sec = s.id;
          box.open = state[s.id] ?? s.open;
          const sum = doc.createElement('summary');
          sum.textContent = s.title;
          const body = doc.createElement('div');
          body.className = 'fh-isec-body';
          box.append(sum, body);
          box.addEventListener('toggle', () => remember(s.id, box.open));
        }
        boxes.set(s.id, box);
      }
      let previous = null;
      for (const el of loose) {
        const id = classify(el, previous);
        previous = id;
        boxes.get(id).querySelector(':scope > .fh-isec-body').append(el);
      }
      for (const s of SECTIONS) {
        const box = boxes.get(s.id);
        const count = box.querySelector(':scope > .fh-isec-body').children.length;
        if (count > 0) fields.append(box); else box.remove();
        const sum = box.querySelector('summary');
        if (sum) sum.dataset.count = String(count);
      }
      // Lone sections read better open.
      const shown = fields.querySelectorAll(':scope > .fh-isec');
      if (shown.length === 1) shown[0].open = true;
      preview.update(fields);
    } finally {
      busy = false;
    }
  }

  /* ---------- 3D preview ---------- */
  const preview = (function () {
    const base = new URL('../../forest-horror/biblioteca/', SELF);
    let libs = null, catalogs = null, renderer = null, scene = null, camera = null, holder = null, spin = 0.6, drag = null, raf = 0, shownKey = '';
    const cache = new Map();

    function script(src) {
      return new Promise((resolve, reject) => {
        const s = doc.createElement('script');
        s.src = src; s.onload = resolve; s.onerror = reject;
        doc.head.append(s);
      });
    }
    function loadLibs() {
      if (!libs) {
        const vendor = new URL('vendor/', SELF);
        libs = (global.THREE ? Promise.resolve() : script(new URL('three.min.js', vendor).href))
          .then(() => global.THREE.GLTFLoader ? null : script(new URL('GLTFLoader.js', vendor).href));
      }
      return libs;
    }
    function json(path) { return fetch(new URL(path, base).href).then(r => r.ok ? r.json() : null).catch(() => null); }
    function loadCatalogs() {
      if (!catalogs) {
        catalogs = Promise.all([json('catalogo_muebles.json'), json('arquitectura/catalogo_arquitectura.json')]).then(([f, a]) => {
          const map = new Map();
          for (const e of (f && f.furniture) || []) if (e.glb) map.set('m:' + e.id, {glb: new URL(e.glb, base).href, name: e.name});
          for (const e of (a && a.architecture) || []) if (e.glb) map.set('a:' + (e.architectureSkin || e.id), {glb: new URL('arquitectura/' + e.glb, base).href, name: e.name});
          return map;
        });
      }
      return catalogs;
    }
    function keyFor(it) {
      if (!it) return '';
      if (it.modelId) return 'm:' + it.modelId;
      if (it.architectureSkin) return 'a:' + it.architectureSkin;
      return '';
    }
    function selected() {
      try { return typeof current === 'function' && typeof selection !== 'undefined' ? current().items.find(v => v.id === selection) : null; } catch (_) { return null; }
    }
    function setup(canvas) {
      const T = global.THREE;
      renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true});
      renderer.setPixelRatio(Math.min(2, global.devicePixelRatio || 1));
      if ('outputEncoding' in renderer) renderer.outputEncoding = T.sRGBEncoding;
      scene = new T.Scene();
      scene.add(new T.HemisphereLight(0xffffff, 0x445566, 1.15));
      const key = new T.DirectionalLight(0xffeedd, 0.85); key.position.set(3, 5, 4); scene.add(key);
      camera = new T.PerspectiveCamera(32, 1, 0.05, 80);
      holder = new T.Group(); scene.add(holder);
    }
    function frame(target) {
      const T = global.THREE;
      const box = new T.Box3().setFromObject(target), size = box.getSize(new T.Vector3()), center = box.getCenter(new T.Vector3());
      target.position.sub(center);
      const r = Math.max(size.x, size.y, size.z) || 1;
      camera.position.set(r * 1.25, r * 0.85, r * 1.7);
      camera.lookAt(0, 0, 0);
    }
    function loop() {
      raf = 0;
      const canvas = renderer && renderer.domElement;
      if (!canvas || !canvas.isConnected) return;
      const w = canvas.clientWidth || 300, h = canvas.clientHeight || 170;
      if (canvas.width !== Math.round(w * renderer.getPixelRatio())) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
      if (!drag) holder.rotation.y += spin * 0.016;
      renderer.render(scene, camera);
      raf = global.requestAnimationFrame(loop);
    }
    function glb(url) {
      if (!cache.has(url)) cache.set(url, new Promise((resolve, reject) => new global.THREE.GLTFLoader().load(url, g => resolve(g.scene), undefined, reject)));
      return cache.get(url);
    }
    function wire(canvas) {
      canvas.addEventListener('pointerdown', e => { drag = {x: e.clientX, r: holder ? holder.rotation.y : 0}; canvas.setPointerCapture?.(e.pointerId); });
      canvas.addEventListener('pointermove', e => { if (drag && holder) holder.rotation.y = drag.r + (e.clientX - drag.x) * 0.012; });
      const end = () => { drag = null; };
      canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    }
    async function update(fields) {
      const it = selected(), key = keyFor(it);
      const old = fields.querySelector(':scope > .fh-ipreview');
      if (!key) { old?.remove(); shownKey = ''; return; }
      const map = await loadCatalogs();
      const entry = map.get(key);
      if (!entry) { old?.remove(); shownKey = ''; return; }
      let box = old;
      if (!box) {
        box = doc.createElement('div');
        box.className = 'fh-ipreview';
        box.innerHTML = '<canvas aria-label="Vista previa 3D"></canvas><span></span>';
        fields.prepend(box);
      } else if (fields.firstElementChild !== box) fields.prepend(box);
      box.querySelector('span').textContent = entry.name + ' · arrastra para girar';
      const canvas = box.querySelector('canvas');
      if (shownKey === key && renderer && renderer.domElement === canvas) return;
      shownKey = key;
      try {
        await loadLibs();
        if (!renderer || renderer.domElement !== canvas) { renderer?.dispose(); setup(canvas); wire(canvas); }
        const model = (await glb(entry.glb)).clone(true);
        if (shownKey !== key) return;
        holder.clear(); holder.rotation.y = -0.6; holder.add(model); frame(model);
        if (!raf) raf = global.requestAnimationFrame(loop);
      } catch (_) {
        box.querySelector('span').textContent = entry.name + ' · vista previa no disponible';
      }
    }
    return {update};
  })();

  function start() {
    const fields = doc.getElementById('fields');
    if (!fields) return;
    let pending = false;
    new MutationObserver(() => {
      if (busy || pending) return;
      pending = true;
      Promise.resolve().then(() => { pending = false; group(); });
    }).observe(fields, {childList: true});
    const css = doc.createElement('style');
    css.textContent = `
#fields>.fh-isec,#fields>.fh-ipreview{grid-column:1/-1}
#fields .fh-isec-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-content:start}
#fields .fh-isec-body>section,#fields .fh-isec-body>.tip,#fields .fh-isec-body>canvas,#fields .fh-isec-body>div,#fields .fh-isec-body>label.full{grid-column:1/-1}
#fields>.fh-isec{border:1px solid #33415a;border-radius:10px;margin:0 0 8px;background:#101725}
#fields>.fh-isec>summary{cursor:pointer;list-style:none;padding:8px 10px;font-weight:700;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:#cfd8ea;display:flex;justify-content:space-between;align-items:center;user-select:none}
#fields>.fh-isec>summary::-webkit-details-marker{display:none}
#fields>.fh-isec>summary::before{content:'▸';margin-right:7px;transition:transform .15s}
#fields>.fh-isec[open]>summary::before{transform:rotate(90deg)}
#fields>.fh-isec>summary::after{content:attr(data-count);margin-left:auto;font-size:10px;color:#8592ab;background:#1d2738;border-radius:9px;padding:1px 7px}
#fields>.fh-isec[open]{padding:0 9px 9px}
#fields>.fh-isec[open]>summary{margin:0 -9px 6px;border-bottom:1px solid #2a3549}
#fields>.fh-ipreview{position:relative;margin:0 0 9px;border-radius:10px;overflow:hidden;background:radial-gradient(circle at 50% 40%,#2b3850,#0d131e)}
#fields>.fh-ipreview canvas{display:block;width:100%;height:170px;cursor:grab;touch-action:none}
#fields>.fh-ipreview span{position:absolute;left:8px;bottom:6px;font-size:11px;color:#aab6cc;pointer-events:none}`;
    doc.head.append(css);
    group();
  }

  global.FHInspectorSections = Object.freeze({group, classify});
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(window);
