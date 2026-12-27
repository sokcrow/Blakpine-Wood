/* Atlas de campaña y borrador editable. El escenario 3D lo monta fh-mundo-juego. */
(function (root) {
  'use strict';
  const doc = root.document, MAP = root.FHMundoMapa, PT = root.FHMundoPartida;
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
    const response = await fetch(new URL('data/' + path, doc.baseURI));
    if (!response.ok) throw new Error('No se pudo cargar ' + path + '.');
    return response.json();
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

  function atlas(session, selected, canvas, zoom) {
    const {world, nodeById} = session.map, ctx = canvas.getContext('2d');
    const all = world.nodes, center = nodeById.get(selected), margin = 27;
    const minX = Math.min(...all.map(n => n.x)), minY = Math.min(...all.map(n => n.y));
    const spanX = Math.max(1, Math.max(...all.map(n => n.x)) - minX), spanY = Math.max(1, Math.max(...all.map(n => n.y)) - minY);
    const scale = Math.min((canvas.width - margin * 2) / spanX, (canvas.height - margin * 2) / spanY) * zoom;
    const cx = zoom === 1 ? minX + spanX / 2 : center.x, cy = zoom === 1 ? minY + spanY / 2 : center.y;
    const point = n => [canvas.width / 2 + (n.x - cx) * scale, canvas.height / 2 + (n.y - cy) * scale];
    const segment = (a, b) => { const p = point(a), q = point(b); ctx.moveTo(...p); ctx.lineTo(...q); };
    ctx.fillStyle = '#241e16'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const zone of world.dangerZones) {
      const g = zone.geometry, [x,y] = point(g), level = session.state.dangerZones[zone.id] ?? zone.dangerLevel ?? 1;
      ctx.beginPath(); ctx.ellipse(x, y, Math.max(3, (g.rx || 2) * scale), Math.max(3, (g.ry || 2) * scale), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(181,72,56,' + (.04 + level * .038) + ')'; ctx.fill();
    }
    for (const water of world.waterEcosystems) if (water.geometry) {
      const [x,y] = point(water.geometry);
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fillStyle = '#648894'; ctx.fill();
    }
    for (const type of ['terrestre', 'fluvial', 'maritima']) {
      ctx.strokeStyle = type === 'terrestre' ? '#665940' : '#4d7480'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (const edge of world.edges) if (edge.type === type) segment(nodeById.get(edge.from), nodeById.get(edge.to));
      ctx.stroke();
    }
    for (const node of all) {
      const [x,y] = point(node);
      const r = node.id === selected || node.id === session.nodeId ? 6 : node.type === 'ciudad' ? 4 : node.type === 'posta' ? 1.25 : 2.6;
      ctx.fillStyle = COLORS[node.type] || '#cdb588';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      if (node.id === session.nodeId || node.id === selected) {
        ctx.strokeStyle = node.id === session.nodeId ? '#fff2ce' : '#bcd6ba'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    for (const caravan of session.state.caravans) {
      if (!['en_transito', 'retrasada'].includes(caravan.status)) continue;
      const leg = caravan.route.legs[caravan.progress.legIndex];
      if (!leg) continue;
      const a = point(nodeById.get(leg.from)), b = point(nodeById.get(leg.to));
      const k = Math.min(1, caravan.progress.legDays / leg.travelDays);
      ctx.fillStyle = caravan.status === 'retrasada' ? '#df856b' : '#eac14f';
      ctx.fillRect(a[0] + (b[0] - a[0]) * k - 2.5, a[1] + (b[1] - a[1]) * k - 2.5, 5, 5);
    }
    return (x,y) => {
      let best = null, distance = 15;
      for (const node of all) {
        const [a,b] = point(node), d = Math.hypot(x - a, y - b);
        if (d < distance) { best = node.id; distance = d; }
      }
      return best;
    };
  }

  function show(drawer, hooks) {
    const title = el('header'), close = button('Cerrar', () => { if (!busy) hooks.close(); });
    title.append(el('h2', '', 'Mapa mundial'), close);
    const body = el('div', 'm-page m-world-page'), message = el('p', 'm-help');
    message.setAttribute('role', 'status');
    let session = hooks.session, selected = session?.nodeId, busy = false, zoom = 1;
    const holder = el('section'), actions = el('div', 'm-row');
    body.append(actions, message, holder);
    drawer.replaceChildren(title, body);
    drawer.className = 'm-panel m-world';
    drawer.setAttribute('aria-label', 'Mapa mundial');
    drawer.hidden = false;

    async function run(action, label) {
      if (busy || !hooks.alive()) return;
      busy = true; close.disabled = actions.inert = holder.inert = true; message.textContent = label;
      try { await action(); }
      catch (error) { if (hooks.alive()) message.textContent = error.message; }
      finally { busy = false; close.disabled = actions.inert = holder.inert = false; }
    }
    if (hooks.dm) {
      const mode = select(MODES, 'Mundo de campaña'), generation = form();
      const load = button('Abrir mundo', () => run(async () => {
        if (!hooks.ready()) throw new Error('Termina la actividad actual para abrir otro mundo.');
        const selectedMode = mode.value;
        hooks.sync();
        if (session?.map.world.meta.mode === selectedMode && selectedMode !== 'generate') {
          message.textContent = 'Ya estás en ' + session.map.world.meta.name + '.';
          return;
        }
        const generated = selectedMode === 'generate' ? await generation.generate() : null;
        const loaded = await openCampaign(selectedMode, hooks, generated);
        if (!hooks.alive() || drawer.hidden || !drawer.classList.contains('m-world') || !hooks.ready()) return;
        if (!hooks.enter(loaded, {atlas: true})) throw new Error('No se pudo entrar al mundo.');
      }, 'Cargando mapa…'), 'main');
      mode.value = session?.map.world.meta.mode || 'eirden';
      mode.onchange = () => { generation.sheet.hidden = mode.value !== 'generate'; load.textContent = mode.value === 'generate' ? 'Generar mundo' : 'Abrir mundo'; };
      mode.onchange();
      actions.append(mode, load, generation.sheet);
    }
    if (!session) {
      holder.append(el('p', 'm-help', hooks.dm ? 'Elige un mundo para comenzar.' : 'No hay un mundo abierto.'));
      return;
    }

    const {nodes} = session.map.world;
    const names = Object.fromEntries(nodes.map(n => [n.id, n.name + ' · ' + TYPES[n.type]]));
    const pick = select(names, 'Asentamiento'), search = Object.assign(el('input'), {type: 'search', placeholder: 'Buscar asentamiento'});
    search.setAttribute('aria-label', 'Buscar asentamiento');
    const canvas = el('canvas', 'm-world-atlas'); canvas.width = 800; canvas.height = 470;
    canvas.setAttribute('aria-label', 'Atlas interactivo. Usa el selector para elegir un asentamiento con el teclado.');
    const zoomIn = button('Acercar', () => { zoom = Math.min(8, zoom * 2); draw(); });
    const zoomOut = button('Alejar', () => { zoom = Math.max(1, zoom / 2); draw(); });
    const info = el('section', 'm-goods'), date = el('p', 'm-help'), controls = el('div', 'm-row');
    controls.append(zoomIn, zoomOut);
    holder.append(date, canvas, el('p', 'm-help', 'Cuadros dorados: caravanas · Áreas rojizas: peligro.'), controls, search, pick, info);
    let hit;
    canvas.onclick = e => { const box = canvas.getBoundingClientRect(); const id = hit?.((e.clientX - box.left) * canvas.width / box.width, (e.clientY - box.top) * canvas.height / box.height); if (id) choose(id); };
    search.oninput = () => {
      const filter = search.value.toLocaleLowerCase();
      for (const option of pick.options) option.hidden = !option.textContent.toLocaleLowerCase().includes(filter) && option.value !== selected;
      const first = Array.from(pick.options).find(option => option.textContent.toLocaleLowerCase().includes(filter));
      if (filter && first) choose(first.value);
    };
    pick.onchange = () => choose(pick.value);
    function choose(id) { selected = id; draw(); }
    function draw() {
      pick.value = selected;
      date.textContent = session.map.world.meta.name + ' · Día ' + session.state.day +
        ' · ' + session.map.nodeById.get(session.nodeId).name;
      hit = atlas(session, selected, canvas, zoom);
      const node = session.map.nodeById.get(selected), local = session.state.nodes[selected];
      const faction = session.map.factionById.get(node.factionId);
      const reserves = Object.entries(local.stock).map(([key, value]) => root.FHMundoEconomia.names[key] + ' ' + value + '%');
      const water = (node.waterIds || []).map(id => session.map.waterById.get(id)).map(w => w.name + ' (' + WATER[w.type] + ')');
      const orders = session.orders(selected).filter(order => order.urgent);
      const route = selected === session.nodeId ? null : session.router().findRoute(session.nodeId, selected);
      const go = button('Viajar', () => run(async () => {
        if (!hooks.ready()) throw new Error('Termina la actividad actual antes de viajar.');
        hooks.sync();
        const result = await session.journey(selected, () => !hooks.alive());
        if (!hooks.alive()) return;
        const stops = result.events.filter(event => event.type === 'posta').length;
        const delays = result.events.filter(event => event.type === 'retrasada').length;
        const report = (result.arrived ? 'Llegaste' : 'El viaje se interrumpió') + ' tras ' + result.days +
          ' jornadas · ' + stops + ' postas · ' + delays + ' retrasos.';
        if (!hooks.enter(session, {atlas: true, report})) throw new Error('No se pudo abrir el asentamiento.');
      }, 'Viajando…'), 'main');
      go.disabled = !route || !hooks.canTravel;
      const enter = button('Entrar al asentamiento', () => {
        if (!hooks.ready()) { message.textContent = 'Termina la actividad actual antes de entrar.'; return; }
        if (!hooks.enter(session)) message.textContent = 'No se pudo abrir el asentamiento.';
      });
      enter.disabled = selected !== session.nodeId;
      info.replaceChildren(el('h3', '', node.name), el('p', 'm-help', TYPES[node.type] + ' · ' + (faction?.name ?? 'Sin facción')),
        el('p', 'm-help', reserves.join(' · ')),
        el('p', 'm-help', water.length ? 'Agua para pesca · ' + water.join(' · ') : 'Sin aguas de pesca registradas.'),
        el('p', 'm-help', route ? route.travelDays.toFixed(1) + ' jornadas de marcha · ' + route.stops.length + ' postas' : enter.disabled ? 'Sin ruta accesible.' : 'Ubicación actual.'),
        go, enter);
      if (orders.length) {
        const list = el('ul', 'm-can');
        for (const order of orders) list.append(el('li', '', order.description + ' · ' + order.quantity + ' × ' + root.FHMundoRutina.GOODS[order.good].name));
        info.append(el('h3', '', 'Encargos urgentes'), list);
      }
    }
    draw();
  }

  root.FHMundoMapaUI = Object.freeze({show, openCampaign});
})(globalThis);
