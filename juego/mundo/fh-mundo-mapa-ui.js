/* Atlas de campaña y borrador editable. El escenario 3D lo monta fh-mundo-juego. */
(function (root) {
  'use strict';
  const doc = root.document, MAP = root.FHMundoMapa, PT = root.FHMundoPartida;
  const assetBase = doc.currentScript?.src || doc.baseURI;
  const MODES = {eirden: 'Eirden', faerun: 'Faerûn', generate: 'Generar'};
  const TYPES = {villa: 'Villa', pueblo: 'Pueblo', ciudad: 'Ciudad', posta: 'Posta', fortaleza: 'Fortaleza', puerto: 'Puerto'};
  const COLORS = {ciudad: '#e8c576', villa: '#c2bb8d', pueblo: '#d8ab6d', posta: '#a5a296', fortaleza: '#d79480', puerto: '#88bdc0'};
  const PAINT = {agua: '#42687a', tierra: '#aa9470', bosque: '#5c723e', montana: '#817d75'};
  const WATER = {rio: 'Río', lago: 'Lago', estanque: 'Estanque', costa: 'Costa', mar_profundo: 'Mar profundo'};
  const el = (tag, cls = '', text = '') => Object.assign(doc.createElement(tag), {className: cls, textContent: text});
  const button = (name, run, cls = '') => Object.assign(el('button', cls, name), {type: 'button', onclick: run});
  function select(options, label) {
    const input = el('select');
    for (const [id, text] of Object.entries(options)) input.append(Object.assign(el('option', '', text), {value: id}));
    input.setAttribute('aria-label', label);
    return input;
  }
  async function json(path) {
    const url = new URL('data/' + path, assetBase);
    const response = await fetch(url);
    if (!response.ok) throw new Error('No se pudo cargar ' + url.pathname + ' (HTTP ' + response.status + ').');
    try { return await response.json(); }
    catch (cause) { throw new Error('El archivo '+url.pathname+' no devolvió JSON válido.', {cause}); }
  }
  let files;
  function catalogs() {
    if (!files) files = Promise.all(['world_map.schema.json', 'settlements.json', 'blacksmith.json',
      'fishing_fish.json', 'fishing_actions.json'].map(json)).then(([schema, settlements, blacksmith, fish, actions]) =>
      ({schema, settlements, blacksmith, fish, fishing: {...actions, fish}})
    ).catch(error => { files = null; throw error; });
    return files;
  }
  async function openCampaign(mode, hooks, generated) {
    if (!Object.hasOwn(MODES, mode)) throw new Error('Mundo desconocido.');
    const known = await catalogs(), saved = generated ? PT.worldRead(root.localStorage, generated.meta.id) :
      PT.worldRead(root.localStorage, hooks.restoreId || mode);
    const world = generated || saved?.world ||
      (mode === 'generate' ? null : await json('worlds/' + mode + '/world_map.json'));
    if (!world || world.meta.mode !== mode) throw new Error('No se encontró la definición del mundo.');
    // Los mapas del atlas anteriores a la herrería mundial no asignaban oficio urbano.
    // Conserva los perfiles regionales compartidos y da un perfil propio a cada ciudad.
    for (const node of world.nodes) {
      if (node.type !== 'ciudad') continue;
      const profile = Object.hasOwn(world.economyProfiles, node.economyProfileId)
        ? world.economyProfiles[node.economyProfileId] : null;
      if (profile?.blacksmithTier) continue;
      const id = 'armeria-' + node.id;
      Object.defineProperty(world.economyProfiles, id, {value: {...profile, blacksmithTier: 'city_swordsmith'}, enumerable: true, configurable: true});
      node.economyProfileId = id;
    }
    const map = MAP.build(world, known.schema);
    const start = mode === 'eirden' ? map.nodeById.get('PB-MUI1') : null;
    return root.FHMundoRed.openWorld({engine: root.FHMundoSimulacion, travel: root.FHMundoViaje,
      map, catalogs: known, saved, clock: hooks.clock(), market: hooks.traveler(),
      startNodeId: start?.id || world.nodes.find(n => n.type === 'ciudad')?.id,
      persist: record => PT.worldSave(root.localStorage, record)});
  }

  function form() {
    const sheet = el('div', 'm-world-form'), inputs = {};
    const options = {seed: ['Semilla', 42, -99999999, 99999999, 1], width: ['Ancho (km)', 480, 20, 3000, 1],
      height: ['Alto (km)', 360, 20, 3000, 1], waterRatio: ['Proporción de agua', .26, 0, .85, .01],
      mountainRatio: ['Proporción de montaña', .18, 0, .8, .01], majorCities: ['Ciudades', 3, 1, 12, 1],
      dangerBase: ['Peligro base', 1, 0, 5, 1]};
    for (const [key, [text, value, min, max, step]] of Object.entries(options)) {
      const label = el('label', '', text);
      inputs[key] = Object.assign(el('input'), {type: 'number', value, min, max, step});
      label.append(inputs[key]);
      sheet.append(label);
    }
    const image = Object.assign(el('input'), {type: 'file', accept: 'image/*'});
    const title = el('label', '', 'Imagen del mapa (opcional)'); title.append(image); sheet.append(title);
    const editor = el('div', 'm-world-edit');
    const paint = select({tierra: 'Tierra', agua: 'Agua y costa', bosque: 'Bosque', montana: 'Montaña',
      ciudad: 'Colocar ciudad', fortaleza: 'Colocar fortaleza', puerto: 'Colocar puerto', quitar: 'Retirar marcador'}, 'Editar borrador');
    const canvas = el('canvas', 'm-world-draft'), notice = el('p', 'm-help');
    canvas.setAttribute('aria-label', 'Borrador del mapa. Toca una celda para pintarla.');
    const keys = {x: 0, y: 0};
    const cx = Object.assign(el('input'), {type: 'number', min: 0, value: 0});
    const cy = Object.assign(el('input'), {type: 'number', min: 0, value: 0});
    cx.setAttribute('aria-label', 'Columna del borrador'); cy.setAttribute('aria-label', 'Fila del borrador');
    const name = Object.assign(el('input'), {type: 'text', placeholder: 'Nombre del marcador', maxLength: 60});
    name.setAttribute('aria-label', 'Nombre del marcador');
    let draft, loading = false, job = 0;
    function draw() {
      const ctx = canvas.getContext('2d'), size = 12;
      canvas.width = draft.cols * size; canvas.height = draft.rows * size;
      draft.cells.forEach((type, i) => {
        ctx.fillStyle = PAINT[type]; ctx.fillRect(i % draft.cols * size, Math.floor(i / draft.cols) * size, size, size);
      });
      for (const pin of draft.majorNodes) {
        ctx.fillStyle = COLORS[pin.type]; ctx.fillRect(pin.x * size + 2, pin.y * size + 2, 8, 8);
        ctx.strokeStyle = '#19160d'; ctx.strokeRect(pin.x * size + 2, pin.y * size + 2, 8, 8);
      }
      ctx.strokeStyle = '#fff'; ctx.strokeRect(keys.x * size + 1, keys.y * size + 1, 10, 10);
    }
    function apply(x, y) {
      if (!draft || !Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= draft.cols || y < 0 || y >= draft.rows) return;
      keys.x = cx.value = x; keys.y = cy.value = y;
      const index = y * draft.cols + x, type = paint.value;
      if (Object.hasOwn(PAINT, type)) draft.cells[index] = type;
      else {
        draft.majorNodes = draft.majorNodes.filter(pin => pin.x !== x || pin.y !== y);
        if (type !== 'quitar') {
          if (draft.cells[index] === 'agua') draft.cells[index] = 'tierra';
          draft.majorNodes.push({x, y, type, name: name.value.trim()});
        }
      }
      draw();
    }
    canvas.onclick = e => { const box = canvas.getBoundingClientRect(); apply(Math.floor((e.clientX - box.left) * draft.cols / box.width), Math.floor((e.clientY - box.top) * draft.rows / box.height)); };
    image.onchange = async () => {
      const ticket = ++job, file = image.files[0];
      draft = null; editor.hidden = true; loading = !!file; notice.textContent = '';
      if (!file) return;
      let bmp;
      try {
        bmp = await root.createImageBitmap(file);
        if (ticket !== job) return;
        const source = el('canvas'), ratio = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
        source.width = Math.max(1, Math.round(bmp.width * ratio));
        source.height = Math.max(1, Math.round(bmp.height * ratio));
        source.getContext('2d').drawImage(bmp, 0, 0, source.width, source.height);
        draft = root.FHMundoImportador.fromImage(source);
        cx.max = draft.cols - 1; cy.max = draft.rows - 1;
        keys.x = cx.value = 0; keys.y = cy.value = 0;
        editor.hidden = false; draw();
      } catch (error) {
        if (ticket === job) notice.textContent = 'No se pudo leer la imagen. ' + error.message;
      } finally {
        bmp?.close();
        if (ticket === job) loading = false;
      }
    };
    editor.append(paint, name, canvas, cx, cy, button('Aplicar en la celda', () => apply(cx.valueAsNumber, cy.valueAsNumber)));
    editor.hidden = true;
    sheet.append(editor, notice);
    return {sheet, async generate() {
      if (loading || image.files.length && !draft) throw new Error('La imagen aún no está lista.');
      if (Object.values(inputs).some(input => !input.checkValidity() || !Number.isFinite(input.valueAsNumber))) throw new Error('Revisa los parámetros del mapa.');
      const params = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.valueAsNumber]));
      const known = await catalogs();
      return root.FHMundoGenerador.generate({...params, draft, fishCatalog: known.fish});
    }};
  }

  function hull(points) {
    const sorted = points.slice().sort((a,b) => a.x - b.x || a.y - b.y);
    const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    function side(items) {
      const result = [];
      for (const p of items) {
        while (result.length >= 2 && cross(result.at(-2), result.at(-1), p) <= 0) result.pop();
        result.push(p);
      }
      return result;
    }
    return [...side(sorted).slice(0,-1), ...side(sorted.reverse()).slice(0,-1)];
  }

  function viewport(canvas) {
    const box = canvas.getBoundingClientRect();
    const width = Math.max(1, box.width || canvas.clientWidth || 320);
    const height = Math.max(1, box.height || canvas.clientHeight || 260);
    const density = Math.min(2, root.devicePixelRatio || 1);
    const w = Math.ceil(width * density), h = Math.ceil(height * density);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('El navegador no pudo abrir el lienzo 2D del atlas.');
    ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    return {ctx, width, height};
  }

  function createAtlas(session, canvas) {
    const {world, nodeById} = session.map;
    const {nodes} = world;
    const terrain = Object.entries(world.terrain).flatMap(([layer, features]) =>
      features.map(feature => ({feature, layer})));
    const land = hull([...nodes, ...terrain.map(t => t.feature)]);
    const anchors = [...nodes, ...terrain.map(t => t.feature),
      ...world.waterEcosystems.flatMap(w => w.geometry ? [w.geometry] : [])];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const {x,y} of anchors) {
      minX = Math.min(minX,x); minY = Math.min(minY,y);
      maxX = Math.max(maxX,x); maxY = Math.max(maxY,y);
    }
    if (!anchors.length) { minX = minY = 0; maxX = maxY = 1; }
    const cx = (maxX + minX) / 2, cy = (maxY + minY) / 2;
    const view = {zoom: 1, x: 0, y: 0};
    let hit = () => null;
    function draw(selected) {
      const {ctx, width, height} = viewport(canvas);
      const scale = Math.min(width * .82 / Math.max(1,maxX-minX), height * .82 / Math.max(1,maxY-minY)) * view.zoom;
      const point = n => [width/2 + view.x + (n.x-cx)*scale, height/2 + view.y + (n.y-cy)*scale];
      const circle = (n, r) => { ctx.beginPath(); ctx.arc(...point(n), r, 0, Math.PI * 2); };
      const ellipse = (n, rx, ry) => { ctx.beginPath(); ctx.ellipse(...point(n), rx, ry, 0, 0, Math.PI * 2); };
      ctx.fillStyle = '#294451'; ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#b6a07a'; ctx.strokeStyle = '#d5bd91'; ctx.lineWidth = 8; ctx.lineJoin = 'round';
      if (land.length >= 3) {
        ctx.beginPath();
        land.forEach((n, i) => i ? ctx.lineTo(...point(n)) : ctx.moveTo(...point(n)));
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        for (const n of nodes) { circle(n, 18); ctx.fill(); }
        for (const edge of world.edges) if (edge.type === 'terrestre') {
          ctx.beginPath(); ctx.moveTo(...point(nodeById.get(edge.from)));
          ctx.lineTo(...point(nodeById.get(edge.to))); ctx.stroke();
        }
      }
      for (const {feature, layer} of terrain) {
        const color = layer === 'forests' || /bosque|forest/i.test(feature.biome || '') ? '#637748' :
          layer === 'mountains' || layer === 'passes' ? '#817067' : '#aeb27a';
        ctx.fillStyle = color; ellipse(feature, Math.max(4, 9 * view.zoom), Math.max(3, 6 * view.zoom)); ctx.fill();
      }
      for (const water of world.waterEcosystems) if (water.geometry) {
        const g = water.geometry;
        ellipse(g, Math.max(3, (g.rx || 0) * scale), Math.max(2, (g.ry || 0) * scale));
        ctx.fillStyle = '#4c8197'; ctx.fill();
      }
      for (const zone of world.dangerZones) {
        const g = zone.geometry, level = session.state.dangerZones[zone.id] ?? zone.dangerLevel ?? 1;
        ellipse(g, Math.max(4,(g.rx || 2)*scale), Math.max(4,(g.ry || 2)*scale));
        ctx.fillStyle = 'rgba(149,43,36,' + (.12 + level * .045) + ')'; ctx.fill();
      }
      for (const type of ['terrestre','fluvial','maritima']) {
        ctx.beginPath(); ctx.strokeStyle = type === 'terrestre' ? '#54462f' : '#9dd0de'; ctx.lineWidth = 1.25;
        ctx.setLineDash(type === 'maritima' ? [5,3] : []);
        for (const edge of world.edges) if (edge.type === type) {
          ctx.moveTo(...point(nodeById.get(edge.from))); ctx.lineTo(...point(nodeById.get(edge.to)));
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      const prominent = n => n.id === selected || n.id === session.nodeId;
      const onScreen = nodes.filter(n => { const [x,y] = point(n); return x >= -12 && y >= -12 && x <= width+12 && y <= height+12; });
      for (const node of onScreen) {
        circle(node, prominent(node) ? 6.5 : node.type === 'ciudad' ? 4.6 : node.type === 'posta' ? 2.2 : 3.4);
        ctx.fillStyle = COLORS[node.type] || '#e2c78e'; ctx.fill();
        ctx.strokeStyle = prominent(node) ? '#fff7cc' : '#362c20'; ctx.lineWidth = prominent(node) ? 2.3 : 1; ctx.stroke();
      }
      for (const c of session.state.caravans) {
        if (!['en_transito','retrasada'].includes(c.status)) continue;
        const leg = c.route.legs[c.progress.legIndex]; if (!leg) continue;
        const a = nodeById.get(leg.from), b = nodeById.get(leg.to);
        const k = Math.min(1,c.progress.legDays / leg.travelDays);
        const [x,y] = point({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k});
        ctx.fillStyle = c.status === 'retrasada' ? '#dd6e57' : '#ffe073';
        ctx.fillRect(x-3,y-3,6,6); ctx.strokeStyle = '#392811'; ctx.strokeRect(x-3,y-3,6,6);
      }
      const labels = [];
      ctx.font = '600 13px system-ui'; ctx.textBaseline = 'top';
      const sorted = onScreen.slice().sort((a,b) => Number(prominent(b))-Number(prominent(a)) ||
        Number(b.type === 'ciudad')-Number(a.type === 'ciudad'));
      for (const n of sorted) {
        if (labels.length >= 50) break;
        if (!prominent(n) && onScreen.length > 100 && view.zoom < 2 && !['ciudad','puerto','fortaleza'].includes(n.type)) continue;
        let [x,y] = point(n);
        const name = n.name.length > 35 ? n.name.slice(0,32)+'…' : n.name;
        const w = Math.min(width-8,ctx.measureText(name).width+8), h = 19;
        x = Math.max(4, Math.min(width-w-4,x+8)); y = Math.max(4,Math.min(height-h-4,y-10));
        if (!prominent(n) && labels.some(b => x < b.x+b.w+3 && x+w+3 > b.x && y < b.y+b.h && y+h > b.y)) continue;
        labels.push({x,y,w,h});
        ctx.fillStyle = 'rgba(32,25,18,.91)'; ctx.fillRect(x,y,w,h);
        ctx.fillStyle = '#fff1d2'; ctx.fillText(name,x+4,y+2,w-8);
      }
      hit = (x,y) => {
        let best = null, distance = 24;
        for (const node of onScreen) {
          const [a,b] = point(node), d = Math.hypot(x-a,y-b);
          if (d < distance) { best = node.id; distance = d; }
        }
        return best;
      };
    }
    return {draw, hit: (x,y) => hit(x,y),
      pan: (dx,dy) => { view.x += dx; view.y += dy; },
      zoom: factor => {
        const next = Math.max(1,Math.min(12,view.zoom*factor)), ratio = next/view.zoom;
        view.x *= ratio; view.y *= ratio; view.zoom = next;
      },
      center: () => { view.zoom = 1; view.x = view.y = 0; }};
  }

  function show(drawer, hooks) {
    const header = el('header'), title = el('h2', '', 'Mapa mundial');
    const close = button('Cerrar', () => { if (!busy) hooks.close(); });
    header.append(title, close);
    const body = el('div', 'm-world-page'), message = el('p', 'm-help m-world-status');
    const holder = el('section', 'm-world-holder'), actions = el('div', 'm-row m-world-actions');
    const change = el('details', 'm-world-change'); change.append(el('summary', '', 'Cambiar mundo'), actions);
    message.setAttribute('role', 'status');
    message.hidden = true;
    let session = hooks.session, busy = false, cleanup = () => {};
    function status(text) { message.textContent = text; message.hidden = !text; }
    change.open = !session;
    if (hooks.dm) body.append(change);
    body.append(message, holder);
    drawer.replaceChildren(header, body);
    drawer.className = 'm-panel m-world';
    drawer.setAttribute('aria-label', 'Mapa mundial');
    drawer.hidden = false;

    async function run(action, label, detail) {
      if (busy || !hooks.alive()) return;
      busy = true; close.disabled = actions.inert = holder.inert = true; status(label);
      try { await action(); }
      catch (error) {
        console.error('[Lumen atlas] ' + detail, {worldId: session?.map.world.meta.id, from: session?.nodeId}, error);
        if (hooks.alive()) status(error.message || String(error));
      } finally { busy = false; close.disabled = actions.inert = holder.inert = false; }
    }

    if (hooks.dm) {
      const mode = select(MODES, 'Mundo de campaña'), generation = form();
      const load = button('Abrir mundo', () => run(async () => {
        const selectedMode = mode.value;
        hooks.sync();
        if (!(session && session.map.world.meta.mode === selectedMode && selectedMode !== 'generate')) {
          const generated = selectedMode === 'generate' ? await generation.generate() : null;
          const opened = await openCampaign(selectedMode, hooks, generated);
          if (!hooks.alive() || !drawer.contains(holder)) return;
          session = opened;
        }
        change.open = false;
        render();
        status('');
      }, 'Cargando mapa…', 'abrir mundo ' + mode.value), 'main');
      mode.value = session?.map.world.meta.mode || 'eirden';
      mode.onchange = () => { generation.sheet.hidden = mode.value !== 'generate'; load.textContent = mode.value === 'generate' ? 'Generar mundo' : 'Abrir mundo'; };
      mode.onchange(); actions.append(mode, load, generation.sheet);
    }

    function render(initial = session?.nodeId) {
      cleanup();
      holder.replaceChildren();
      if (!session) {
        holder.append(el('p', 'm-help', hooks.dm ? 'Elige un mundo para abrir el atlas.' : 'No hay un mundo abierto.'));
        return;
      }
      const {nodes} = session.map.world;
      let selected = initial;
      const picker = select(Object.fromEntries(nodes.map(n => [n.id, n.name + ' · ' + TYPES[n.type]])), 'Asentamiento');
      const search = Object.assign(el('input'), {type: 'search', placeholder: 'Buscar asentamiento'});
      search.setAttribute('aria-label', 'Buscar asentamiento');
      const canvas = el('canvas', 'm-world-atlas'); canvas.width = 320; canvas.height = 260;
      canvas.setAttribute('aria-label', 'Mapa mundial. Arrastra para moverlo o usa el selector de asentamientos.');
      const map = createAtlas(session, canvas);
      const tools = el('div', 'm-row m-world-tools');
      const control = (label, name, run) => { const b = button(label, () => { run(); map.draw(selected); }); b.setAttribute('aria-label', name); return b; };
      tools.append(control('−','Alejar',() => map.zoom(1/1.5)), control('+','Acercar',() => map.zoom(1.5)),
        control('Centrar','Centrar mapa',map.center));
      const frame = el('div', 'm-world-frame'); frame.append(canvas, tools);
      const date = el('p', 'm-help m-world-date'), filters = el('div', 'm-world-filters');
      filters.append(search,picker);
      const sheet = el('details','m-world-sheet'), summary = el('summary'), info = el('div','m-world-info'), travelButtons = el('div','m-row m-world-travel');
      sheet.append(summary,info);
      holder.append(date,frame,filters,sheet,travelButtons);

      let gesture = null;
      canvas.onpointerdown = e => {
        if (busy || gesture || e.button !== 0) return;
        e.preventDefault(); canvas.setPointerCapture(e.pointerId);
        gesture = {id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false};
      };
      canvas.onpointermove = e => {
        if (gesture?.id !== e.pointerId) return;
        if (!gesture.moved && Math.hypot(e.clientX-gesture.startX,e.clientY-gesture.startY) < 5) return;
        map.pan(e.clientX-gesture.x,e.clientY-gesture.y);
        gesture.x = e.clientX; gesture.y = e.clientY; gesture.moved = true; map.draw(selected);
      };
      canvas.onpointerup = e => {
        if (gesture?.id !== e.pointerId) return;
        if (!gesture.moved) {
          const box = canvas.getBoundingClientRect(), id = map.hit(e.clientX-box.left,e.clientY-box.top);
          if (id) choose(id);
        }
        gesture = null;
      };
      canvas.onpointercancel = canvas.onlostpointercapture = () => { gesture = null; };
      picker.onchange = () => choose(picker.value);
      search.oninput = () => {
        const filter = search.value.trim().toLocaleLowerCase();
        for (const option of picker.options) option.hidden = !option.textContent.toLocaleLowerCase().includes(filter);
        const found = Array.from(picker.options).find(option => !option.hidden);
        if (filter && found) choose(found.value);
      };

      function choose(id) {
        selected = id; draw();
      }
      function draw() {
        // La pintura no depende de la simulación, la ficha ni el escenario 3D.
        map.draw(selected);
        picker.value = selected;
        const node = session.map.nodeById.get(selected), local = session.state.nodes[selected];
        const faction = session.map.factionById.get(node.factionId);
        const reserves = Object.entries(local.stock).map(([key,value]) => root.FHMundoEconomia.names[key] + ' ' + value + '%');
        const orders = session.orders(selected).filter(order => order.urgent);
        const water = (node.waterIds || []).map(id => session.map.waterById.get(id)).filter(Boolean);
        const here = selected === session.nodeId;
        const route = here ? null : session.router().findRoute(session.nodeId, selected);
        date.textContent = session.map.world.meta.name + ' · Día ' + session.state.day + ' · ' + session.map.nodeById.get(session.nodeId).name;
        summary.textContent = node.name + ' · ' + TYPES[node.type];
        info.replaceChildren(el('p','m-help',faction?.name ?? 'Sin facción'),el('p','m-help',reserves.join(' · ')),
          el('p','m-help',water.length ? water.map(w => w.name+' ('+WATER[w.type]+')').join(' · ') : 'Sin aguas de pesca registradas.'));
        if (orders.length) {
          const list = el('ul','m-can');
          for (const order of orders) list.append(el('li','',order.description+' · '+order.quantity+' × '+root.FHMundoRutina.GOODS[order.good].name));
          info.append(el('h3','','Encargos urgentes'),list);
        }
        const go = button('Viaje rápido', () => run(async () => {
          if (!hooks.ready()) throw new Error('Termina la actividad actual antes de viajar.');
          const target = selected;
          hooks.sync();
          const trip = await session.journey(target, () => !hooks.alive(), days => status('Viajando · jornada '+days+'…'));
          if (!hooks.alive()) return;
          const stops = trip.events.filter(e => e.type === 'posta').length;
          const delays = trip.events.filter(e => e.type === 'retrasada').length;
          const report = (trip.arrived ? 'Llegaste' : 'El viaje se interrumpió') + ' tras ' + trip.days + ' jornadas · ' + stops + ' postas · ' + delays + ' retrasos.' + (trip.saved ? '' : ' El avance solo está en memoria.');
          choose(session.nodeId);
          status(report);
          if (!await hooks.enter(session,{atlas:true,report})) throw new Error('Llegaste al nodo. Pulsa Entrar al asentamiento para reintentar la carga 3D.');
        },'Preparando viaje…','viajar a '+selected),'main');
        go.disabled = !route || !hooks.canTravel;
        const enter = button('Entrar al asentamiento', () => run(async () => {
          if (!hooks.ready()) throw new Error('Termina la actividad actual antes de entrar.');
          if (!await hooks.enter(session)) throw new Error('No se pudo abrir el asentamiento.');
        },'Cargando asentamiento…','materializar '+selected),here ? 'main' : '');
        enter.disabled = !here;
        const walk = [];
        const first = route?.legs[0];
        const exit = hooks.walkingExits?.find(e => e.edgeId === first?.edgeId && e.to === first.to);
        if (exit && hooks.canTravel && session === hooks.session) {
          const next = session.map.nodeById.get(exit.to);
          const start = button('A pie hacia ' + next.name, () => {
            if (!hooks.ready()) return status('Termina la actividad actual y desmonta.');
            hooks.markRoad(exit);
          },'main');
          walk.push(start);
        }
        if (here && hooks.hexTravel && session === hooks.session) walk.push(button('Viajar por HEX', () => {
          if (!hooks.ready() || !hooks.hexTravel()) status('Termina la actividad actual antes de viajar.');
        }));
        if (hooks.walkingExit) walk.push(button('Quitar guía', () => hooks.markRoad(null)));
        travelButtons.replaceChildren(...walk,go,enter,el('small','m-world-distance', route ? route.travelDays.toFixed(1)+' jornadas · '+route.stops.length+' postas' : here ? 'Ubicación actual' : 'Sin ruta accesible'));
      }
      draw();
      const resize = root.ResizeObserver ? new root.ResizeObserver(() => map.draw(selected)) : null;
      resize?.observe(frame);
      const detach = new root.MutationObserver(() => { if (!drawer.contains(holder) || !holder.contains(frame)) cleanupThis(); });
      detach.observe(drawer,{childList:true,subtree:true});
      const cleanupThis = () => { resize?.disconnect(); detach.disconnect(); };
      cleanup = cleanupThis;
    }
    close.focus({preventScroll:true});
    try { render(); }
    catch (error) { console.error('[Lumen atlas] pintar',error); status(error.message || String(error)); }
  }

  root.FHMundoMapaUI = Object.freeze({show, openCampaign});
})(globalThis);
