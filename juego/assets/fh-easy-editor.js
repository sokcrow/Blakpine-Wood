/* Lumen — editor fácil: el mismo mapa del editor avanzado con diez botones y pensado para el dedo.
 * No tiene formato propio: cambia `project` con record()/undo() del editor, así que guardar, exportar
 * y jugar en 3D siguen siendo los de siempre. La geometría vive en fh-easy-map.js.
 */
(function (root) {
  'use strict';
  const doc = root.document, G = root.FHEasyMap; if (!doc || !G) return;
  const query = new URLSearchParams(root.location.search), cartridge = query.get('lumenCartridge') === '1';
  if (query.get('lumenPlayer') === '1') return;
  const MODE = 'lumen_editor_mode_v1', LIB = 'lumen_my_maps_v1', LIB_MAP = 'lumen_map_', HINTS = 'lumen_easy_hints_v1';
  const TOOLS = [
    ['hand', '✋', 'Mover', 'Arrastra para mover el mapa. Toca algo para cambiarlo.'],
    ['room', '🏠', 'Sala', 'Arrastra el dedo: sale la sala con piso y muros. Si dos salas se pisan, se unen.'],
    ['ground', '🌿', 'Terreno', 'Arrastra para pintar el suelo, sin muros.'],
    ['wall', '🧱', 'Muro', 'Arrastra en línea recta para levantar un muro.'],
    ['door', '🚪', 'Puerta', 'Toca un muro para abrir una puerta.'],
    ['thing', '🪑', 'Cosas', 'Toca el mapa para colocarlo.'],
    ['creature', '👺', 'Criaturas', 'Toca el mapa para colocarla.'],
    ['start', '🚩', 'Inicio', 'Toca donde empieza tu héroe.'],
    ['erase', '🧽', 'Borrar', 'Toca lo que quieras quitar. Tocar el piso borra la sala.']
  ];
  const FLOOR_KINDS = [['cobblestone', 'Piedra', '#6f6a62'], ['concrete', 'Losa', '#7d7a75'], ['wood_floor', 'Madera', '#8a6238'], ['tile_floor', 'Baldosa', '#8b7f74'], ['carpet', 'Alfombra', '#7a3f3f']];
  const GROUND_KINDS = [['grass', 'Pasto', '#4a6b35'], ['dirt', 'Camino', '#86663f'], ['cobblestone', 'Empedrado', '#6f6a62'], ['gravel', 'Grava', '#8d8574'], ['water', 'Agua', '#2f6f93']];
  const TINT = Object.fromEntries([...GROUND_KINDS, ...FLOOR_KINDS].map(([id, , c]) => [id, c]));
  Object.assign(TINT, {hall: '#75695a', building: '#6b655c', outside: '#4f6a3d', asphalt: '#4d4d50', alley: '#5c574d', sidewalk: '#87837a', pavement: '#807c76', parking: '#6a6c70'});
  // id del modelo, nombre, ancho, fondo y alto en pies.
  const THINGS = [
    ['Muebles', [['mesa_taberna_medieval', 'Mesa larga', 6.2, 3, 2.8], ['mesa_pequena', 'Mesa pequeña', 2.75, 2.75, 2.5], ['silla_madera', 'Silla', 1.75, 1.75, 3.25], ['banco_largo_medieval', 'Banco', 6, 1.6, 1.75], ['cama_paja_medieval', 'Cama de paja', 3.4, 6.4, 1.8], ['cama_individual', 'Cama', 3.25, 6.5, 2.75], ['estanteria_madera_medieval', 'Estantería', 4.5, 1.65, 6.1], ['armario_rustico_medieval', 'Armario', 4.2, 2.3, 6.3], ['comoda_cajones_medieval', 'Cómoda', 3.4, 1.9, 3.2]]],
    ['Cofres y bodega', [['arcon_reforzado_medieval', 'Cofre', 3.6, 2.2, 2.4], ['baul_viaje_medieval', 'Baúl', 2.6, 1.7, 1.9], ['barril_madera_medieval', 'Barril', 2.5, 2.5, 3.1], ['tonel_bodega_medieval', 'Tonel', 5.1, 3.4, 3.7]]],
    ['Luz', [['brasero_medieval', 'Brasero', 2.5, 2.5, 2.4, 'brazier'], ['fogata_medieval', 'Fogata', 4, 4, 1.2, 'campfire'], ['chimenea_medieval', 'Chimenea', 4.2, 2.1, 5, 'fireplace'], ['candelabro_medieval', 'Candelabro', 2.2, 1.4, 4, 'candelabrum'], ['antorcha_pared_medieval', 'Antorcha de muro', 1.1, 1, 2.3, 'wall_torch'], ['farol_aceite_medieval', 'Farol', 1.2, 1.2, 1.9, 'oil_lantern'], ['cristal_magico_medieval', 'Cristal mágico', 2.1, 2.1, 3.1, 'magic_crystal']]]
  ];
  const THING = Object.fromEntries(THINGS.flatMap(([, list]) => list).map(([id, name, w, d, h, light]) => [id, {id, name, widthFt: w, depthFt: d, heightFt: h, light}]));
  const RELATIONS = [['hostile', 'Enemigo', '#c4473f'], ['neutral', 'Neutral', '#c9a24a'], ['ally', 'Aliado', '#3f9c8c']];
  const PEOPLE = ['commoner', 'guard', 'noble', 'priest', 'acolyte', 'mage', 'knight', 'veteran', 'scout', 'spy', 'druid', 'bandit', 'bandit-captain', 'thug', 'cultist', 'cult-fanatic', 'berserker', 'gladiator', 'assassin', 'archmage'];
  const PEACEFUL = new Set(PEOPLE.slice(0, 11));
  const COMMON = ['goblin', 'wolf', 'skeleton', 'zombie', 'orc', 'bandit', 'giant-rat', 'kobold', 'giant-spider', 'hobgoblin', 'bugbear', 'ghoul', 'ogre', 'brown-bear', 'cultist', 'mimic', 'troll', 'minotaur', 'young-red-dragon', 'commoner', 'guard', 'noble', 'priest', 'mage'];
  const TYPES = [['', 'Comunes'], ['all', 'Todas'], ['people', 'Gente'], ['beast', 'Animales'], ['undead', 'No muertos'], ['monstrosity', 'Monstruos'], ['giant', 'Gigantes'], ['fiend', 'Demonios'], ['dragon', 'Dragones'], ['elemental', 'Elementales'], ['other', 'Otros']];

  const store = (() => { try { return root.localStorage; } catch { return null; } })();
  const read = (k, d = null) => { try { return JSON.parse(store.getItem(k) || 'null') ?? d; } catch { return d; } };
  const write = (k, v) => { try { store.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); return true; } catch { return false; } };
  const el = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const btn = (cls, text, click) => { const b = el('button', cls, text); b.type = 'button'; if (click) b.onclick = click; return b; };
  const names = () => root.FH_DND_BESTIARY_TEXT?.names || {};
  const monsters = () => { try { return root.FHDndBestiary.search({}, names()); } catch { return []; } };
  let byId = null; const monster = id => (byId ||= new Map(monsters().map(m => [m.id, m]))).get(id);
  const glyph = id => root.FHDndTokens?.glyph(id, monster(id)?.type) || '👤';
  const crText = v => v === .125 ? '1/8' : v === .25 ? '1/4' : v === .5 ? '1/2' : String(v ?? '—');
  const items = () => current().items, people = () => Array.isArray(project.dndPopulation) ? project.dndPopulation : [];
  const cols = () => project.units.columns, rowsN = () => project.units.rows;

  let shell = null, canvas = null, g = null, cam = {s: 20, x: 0, y: 0}, tool = 'hand', picked = null, frame = 0, ready = false, active = false, snackTimer = 0;
  let floorKind = 'cobblestone', groundKind = 'grass', thing = 'mesa_taberna_medieval', creature = 'goblin', relation = 'hostile';
  const pointers = new Map(); let gesture = null, act = null, ghost = null, playedStamp = '';

  /* ——— Dibujo ——— */
  const sx = x => x * cam.s + cam.x, sy = y => y * cam.s + cam.y;
  const cellAt = p => ({x: (p.x - cam.x) / cam.s, y: (p.y - cam.y) / cam.s});
  const pictures = new Map();
  function picture(id) {
    if (!pictures.has(id)) { const im = new Image(); pictures.set(id, im); im.onload = paint; im.onerror = () => { im.failed = true; }; im.src = new URL('./forest-horror/biblioteca/miniaturas/' + id + '.png', doc.baseURI).href; }
    const im = pictures.get(id); return im.complete && im.naturalWidth ? im : null;
  }
  const personAt = row => row.pos && Number.isFinite(row.pos.x) ? row.pos : (() => { const it = items().find(i => i.id === row.at); return it && Number.isFinite(it.x) ? (G.isArea(it) ? {x: it.x + it.w / 2, y: it.y + it.h / 2} : {x: it.x, y: it.y + .8}) : null; })();
  function label(text, x, y, size, color = '#fff6df') { g.font = '600 ' + size + 'px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#000b'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y); }
  function paint() { if (active && !frame) frame = root.requestAnimationFrame(() => { frame = 0; draw(); }); }
  function draw() {
    const w = canvas.clientWidth, h = canvas.clientHeight, d = Math.min(root.devicePixelRatio || 1, 2); if (!w || !h) return;
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#0d0b08'; g.fillRect(0, 0, w, h);
    const s = cam.s, C = cols(), R = rowsN(), outdoors = !!project.environment?.enabled, list = items();
    g.fillStyle = outdoors ? '#26361f' : '#1d1812'; g.fillRect(sx(0), sy(0), C * s, R * s);
    const im = loadedImgs[floorIndex], ref = current().reference;
    if (im && ref?.visible !== false) { const r = root.FHMapGrid.referenceRect(project.units, ref), u = root.FHMapGrid.cellSize(project.units), o = project.units.originPx || {x: 0, y: 0}; g.globalAlpha = ref.opacity ?? .75; g.drawImage(im, sx((r.x - o.x) / u), sy((r.y - o.y) / u), r.width / u * s, r.height / u * s); g.globalAlpha = 1; }
    if (outdoors && !im && s > 7) { g.font = Math.round(s * 1.1) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = .5; const areas = list.filter(G.isArea); for (let y = 1; y < R; y += 3) for (let x = 1 + y % 2; x < C; x += 3) { const px = sx(x + .5), py = sy(y + .5); if (px < -s || py < -s || px > w + s || py > h + s || areas.some(a => G.inside(a, x + .5, y + .5))) continue; g.fillText('🌲', px, py); } g.globalAlpha = 1; }
    for (const it of list) if (G.isArea(it) && it.type !== 'room') { g.fillStyle = TINT[it.type] || '#6b665e'; g.globalAlpha = it.type === 'water' ? .9 : 1; for (const r of G.rects(it)) g.fillRect(sx(r.x), sy(r.y), r.w * s + .5, r.h * s + .5); g.globalAlpha = 1; if (picked?.item === it) { g.strokeStyle = '#ffd98a'; g.lineWidth = 3; for (const r of G.rects(it)) g.strokeRect(sx(r.x), sy(r.y), r.w * s, r.h * s); } }
    if (s >= 9) { g.strokeStyle = 'rgba(255,240,205,.13)'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= C; x++) { g.moveTo(sx(x), sy(0)); g.lineTo(sx(x), sy(R)); } for (let y = 0; y <= R; y++) { g.moveTo(sx(0), sy(y)); g.lineTo(sx(C), sy(y)); } g.stroke(); }
    g.strokeStyle = '#a98a55'; g.lineWidth = 2; g.strokeRect(sx(0), sy(0), C * s, R * s);
    for (const it of list) if (it.lightRadiusFt && it.lightOn !== false && s > 5) { const r = it.lightRadiusFt / 5 * s, x = sx(it.x), y = sy(it.y), glow = g.createRadialGradient(x, y, 0, x, y, r); glow.addColorStop(0, 'rgba(255,196,96,.34)'); glow.addColorStop(1, 'rgba(255,170,70,0)'); g.fillStyle = glow; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    // Muros gruesos y claros; puertas en madera y ventanas en azul.
    const line = (it, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.moveTo(sx(it.a.x), sy(it.a.y)); g.lineTo(sx(it.b.x), sy(it.b.y)); g.stroke(); };
    g.lineCap = 'square'; const thick = Math.max(3, s * .2);
    for (const it of list) if (G.WALLS.has(it.type) && it.a) line(it, '#0b0907', thick + 3);
    for (const it of list) if (G.WALLS.has(it.type) && it.a) line(it, it.type === 'fence' || it.type === 'half_wall' ? '#8c7a5c' : '#d8ccb4', thick);
    g.lineCap = 'butt';
    for (const it of list) if (G.DOORS.has(it.type) && it.a) { if (it.type === 'opening') continue; const on = picked?.item === it; line(it, on ? '#ffd98a' : '#0b0907', thick * 1.7 + 4); line(it, it.type === 'window' ? '#8fd3e8' : it.open ? '#d9a65b' : '#8a4f22', thick * 1.7); if (it.locked && s > 12) { g.font = Math.round(s * .55) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔒', sx((it.a.x + it.b.x) / 2), sy((it.a.y + it.b.y) / 2)); } }
    g.lineCap = 'butt';
    for (const it of list) if (!G.isArea(it) && !it.a && it.type !== 'spawn') prop(it, s);
    if (s > 8) for (const it of list) if (it.type === 'room' && it.label && !/^Habitación \d+$/.test(it.label)) { const r = G.rects(it)[0]; label(it.label, sx(r.x + r.w / 2), sy(it.y) + Math.min(18, s * .6), Math.max(10, Math.min(14, s * .6)), '#f0dcae'); }
    for (const row of people()) token(row, s);
    const start = list.find(i => i.type === 'spawn'); if (start) { g.font = Math.round(Math.max(20, s * 1.1)) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚩', sx(start.x), sy(start.y)); if (s > 14) label('Inicio', sx(start.x), sy(start.y) + s * .85, 11); }
    for (const p of closed()) { const x = sx(p.x), y = sy(p.y); g.font = '22px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚪', x, y); label('Falta una puerta', x, y + 20, 11, '#ffcf8a'); }
    if (ghost) drawGhost(s);
  }
  // El editor ya detecta los recintos cerrados sin salida.
  // Si todo el mapa es un solo recinto no hay a dónde salir: no es un error.
  function closed() { try { const space = spaceCache[floorIndex] || {}, list = (space.pending || []).map(p => p.center).filter(Boolean); return list.length === 1 && !items().some(i => i.type === 'room') ? [] : list; } catch { return []; } }
  function prop(it, s) {
    const x = sx(it.x), y = sy(it.y), w = Math.max(8, (it.w || 1) * s), h = Math.max(8, (it.h || 1) * s), on = picked?.item === it, im = it.modelId ? picture(it.modelId) : null;
    g.save(); g.translate(x, y); g.rotate((it.rotation || 0) * Math.PI / 180); g.fillStyle = on ? '#ffd98a66' : im ? '#00000038' : '#a88b5c'; g.strokeStyle = on ? '#ffd98a' : '#00000088'; g.lineWidth = on ? 3 : 1; g.beginPath(); g.rect(-w / 2, -h / 2, w, h); g.fill(); g.stroke(); g.restore();
    if (im) { const k = Math.max(w, h, 18) * 1.25; g.drawImage(im, x - k / 2, y - k / 2 - k * .06, k, k); }
    else if (s > 22) label(it.label || '', x, y, 10);
  }
  function token(row, s) {
    const p = personAt(row); if (!p) return;
    const m = monster(row.bestiaryId), k = root.FHDndTokens?.scale(m?.size) || 1, r = Math.max(10, s * .42 * k), x = sx(p.x), y = sy(p.y), color = RELATIONS.find(q => q[0] === row.relation)?.[2] || '#c9a24a';
    if (picked?.row === row) { g.fillStyle = '#ffd98a88'; g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.fill(); }
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#1b130b'; g.fill(); g.lineWidth = Math.max(2.5, r * .16); g.strokeStyle = color; g.stroke();
    g.font = Math.round(r * 1.15) + 'px "Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(glyph(row.bestiaryId), x, y + r * .08);
    if (row.npc?.name && s > 16) label(row.npc.name, x, y + r + 9, 11);
  }
  function drawGhost(s) {
    if (ghost.rect) { const r = ghost.rect; g.fillStyle = ghost.erase ? '#ff6a5a55' : (TINT[ghost.kind] || '#caa86a') + 'bb'; g.fillRect(sx(r.x), sy(r.y), r.w * s, r.h * s); g.strokeStyle = '#ffe2a0'; g.lineWidth = 3; g.strokeRect(sx(r.x), sy(r.y), r.w * s, r.h * s); label(r.w + ' × ' + r.h, sx(r.x + r.w / 2), sy(r.y + r.h / 2) - 8, 16); label(r.w * 5 + ' × ' + r.h * 5 + ' pies', sx(r.x + r.w / 2), sy(r.y + r.h / 2) + 10, 11); }
    if (ghost.a) { g.strokeStyle = '#ffe2a0'; g.lineCap = 'round'; g.lineWidth = Math.max(5, s * .24); g.beginPath(); g.moveTo(sx(ghost.a.x), sy(ghost.a.y)); g.lineTo(sx(ghost.b.x), sy(ghost.b.y)); g.stroke(); g.lineCap = 'butt'; }
  }
  function fit() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    // Encuadra lo dibujado; un mapa vacío se ve de cerca para que una casilla quepa bajo el dedo.
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; const grow = (x, y) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); };
    for (const it of items()) if (it.a) { grow(it.a.x, it.a.y); grow(it.b.x, it.b.y); } else if (G.isArea(it)) for (const r of G.rects(it)) { grow(r.x, r.y); grow(r.x + r.w, r.y + r.h); } else grow(it.x, it.y);
    if (!(x1 > x0)) { const s = Math.max(w, h) / Math.min(24, Math.max(cols(), rowsN())); cam = {s, x: w / 2 - cols() / 2 * s, y: h / 2 - rowsN() / 2 * s}; paint(); return; }
    x0 -= 1; y0 -= 1; x1 += 1; y1 += 1; const s = Math.max(5, Math.min(44, w / (x1 - x0), h / (y1 - y0))); cam = {s, x: w / 2 - (x0 + x1) / 2 * s, y: h / 2 - (y0 + y1) / 2 * s}; paint();
  }

  /* ——— Cambios ——— */
  const commit = next => { if (next) current().items = next; selection = null; record(); G.finishRooms(items()); refresh(); };
  function build(list) { if (list === items()) return false; commit(list); return true; }
  const opts = extra => ({newId: numId, columns: cols(), rows: rowsN(), ...extra});
  function placeThing(p) {
    const T = THING[thing]; let it;
    if (T.light) it = createObject('light_medieval_' + T.light, {...p}); // Avisa solo si la antorcha queda lejos de un muro.
    else { it = {id: numId(), type: 'misc', x: p.x, y: p.y, w: 1, h: 1, rotation: 0, label: T.name, heightFt: 2, roomId: '', apartmentId: '', blocksMovement: true}; root.FHFurnitureRules.applyCatalogModel(it, {id: T.id, name: T.name, widthFt: T.widthFt, depthFt: T.depthFt, heightFt: T.heightFt}, ForestShared, Number(project.units.feetPerCell) || 5); }
    if (!it) return; if (!it.modelId) it.modelId = T.id;
    const room = items().find(r => r.type === 'room' && G.inside(r, it.x, it.y)); it.roomId = room?.roomId || it.roomId || '';
    commit([...items(), it]); picked = null;
  }
  const round = (v, step = .25) => Math.round(v / step) * step;
  function placeCreature(p) {
    if (people().length >= 24) { snack('Caben 24 criaturas por mapa.'); return; }
    const row = {bestiaryId: creature, relation, pos: {x: Math.floor(p.x) + .5, y: Math.floor(p.y) + .5}};
    project.dndPopulation = [...people(), row]; commit();
  }
  const inMap = p => p.x >= 0 && p.y >= 0 && p.x < cols() && p.y < rowsN();
  function setStart(p) { commit([...items().filter(i => i.type !== 'spawn'), {id: numId(), type: 'spawn', x: p.x, y: p.y, w: .4, h: .4, blocksMovement: false}]); }
  /* Qué hay bajo el dedo, de lo pequeño a lo grande. */
  function pick(p, {floors = true} = {}) {
    const reach = Math.max(.35, 16 / cam.s); let best = null;
    const near = (o, x, y, r) => { const d = Math.hypot(p.x - x, p.y - y) - r; if (d < reach && (!best || d < best.d)) best = {...o, d}; };
    for (const row of people()) { const q = personAt(row); if (q) near({row}, q.x, q.y, .35 * (root.FHDndTokens?.scale(monster(row.bestiaryId)?.size) || 1)); }
    if (best) return best;
    for (const it of items()) if (!G.isArea(it) && !it.a) near({item: it}, it.x, it.y, Math.min(it.w || 1, it.h || 1) / 2);
    const door = G.pickEdge(items(), p, G.DOORS, Math.max(.3, 14 / cam.s)); if (door && (!best || best.d > .15)) return {item: door.item};
    if (best) return best;
    const wall = G.pickEdge(items(), p, G.WALLS, Math.max(.2, 9 / cam.s)); if (wall) return {item: wall.item, edge: wall.edge};
    if (!floors) return null;
    for (let i = items().length - 1; i >= 0; i--) { const it = items()[i]; if (G.isArea(it) && it.type !== 'room' && G.inside(it, p.x, p.y)) return {item: it}; }
    return null;
  }
  function erase(hit, quiet) {
    if (!hit) return false;
    if (hit.row) { project.dndPopulation = people().filter(r => r !== hit.row); commit(); return true; }
    const it = hit.item;
    if (hit.edge) commit(G.removeWallAt(items(), hit.edge, numId));
    else if (G.DOORS.has(it.type)) commit(G.closeDoor(items(), it, {newId: numId}));
    else if (G.isArea(it)) { const out = G.removeFloor(items(), it); if (out.gone) project.dndPopulation = people().filter(r => { const q = personAt(r); return !q || !out.gone(q.x, q.y); }); commit(out.items); if (!quiet) snack(G.FLOORS.has(it.type) ? 'Sala borrada' : 'Terreno borrado', 'Deshacer', stepBack); }
    else commit(items().filter(i => i.id !== it.id));
    return true;
  }
  function stepBack() { picked = null; undo(); G.finishRooms(items()); refresh(); }

  /* ——— Dedo ——— */
  const local = e => { const r = canvas.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
  const cellRect = (a, b) => { const x = Math.min(Math.floor(a.x), Math.floor(b.x)), y = Math.min(Math.floor(a.y), Math.floor(b.y)); return {x, y, w: Math.max(Math.floor(a.x), Math.floor(b.x)) - x + 1, h: Math.max(Math.floor(a.y), Math.floor(b.y)) - y + 1}; };
  const clampCell = p => ({x: Math.max(0, Math.min(cols() - .01, p.x)), y: Math.max(0, Math.min(rowsN() - .01, p.y))});
  const corner = p => ({x: Math.max(0, Math.min(cols(), Math.round(p.x))), y: Math.max(0, Math.min(rowsN(), Math.round(p.y)))});
  function down(e) {
    if (e.button > 1) return; e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch { /* Puntero ya suelto. */ }
    const p = local(e); pointers.set(e.pointerId, p);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; gesture = {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, c: cellAt({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}), s: cam.s}; if (act?.drag) cancelDrag(); act = null; ghost = null; paint(); return; }
    if (pointers.size > 2) return;
    const at = cellAt(p); act = {from: p, at, last: p, moved: false, pan: {...cam}};
    if (tool === 'hand' && e.button !== 1) { const hit = pick(at, {floors: false}); if (hit?.row || hit?.item && !hit.item.a) { const q = hit.row ? personAt(hit.row) : hit.item; act.drag = hit; act.was = {x: q.x, y: q.y}; } }
  }
  function cancelDrag() { moveTo(act.drag, act.was); }
  function moveTo(hit, p) { if (hit.row) { hit.row.pos = {x: p.x, y: p.y}; delete hit.row.at; } else { hit.item.x = p.x; hit.item.y = p.y; } }
  function move(e) {
    if (!pointers.has(e.pointerId)) return; const p = local(e); pointers.set(e.pointerId, p);
    if (gesture && pointers.size >= 2) { const [a, b] = [...pointers.values()], c = {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}, s = Math.max(4, Math.min(120, gesture.s * Math.hypot(a.x - b.x, a.y - b.y) / gesture.d)); cam = {s, x: c.x - gesture.c.x * s, y: c.y - gesture.c.y * s}; paint(); return; }
    if (!act) return; if (Math.hypot(p.x - act.from.x, p.y - act.from.y) > 8) act.moved = true; act.last = p; if (!act.moved) return;
    const at = cellAt(p);
    if (tool === 'room' || tool === 'ground') ghost = {rect: cellRect(clampCell(act.at), clampCell(at)), kind: tool === 'room' ? floorKind : groundKind};
    else if (tool === 'wall') { const a = corner(act.at), b = corner(at); ghost = {a, b: Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? {x: b.x, y: a.y} : {x: a.x, y: b.y}}; }
    else if (tool === 'erase') { const hit = pick(at, {floors: false}); if (hit) { erase(hit, true); act.erased = true; } }
    else if (act.drag) { const q = {x: act.was.x + at.x - act.at.x, y: act.was.y + at.y - act.at.y}, c = act.drag.row || act.drag.item.type === 'spawn'; if (inMap(q)) moveTo(act.drag, c ? {x: Math.floor(q.x) + .5, y: Math.floor(q.y) + .5} : {x: round(q.x), y: round(q.y)}); }
    else cam = {s: cam.s, x: act.pan.x + p.x - act.from.x, y: act.pan.y + p.y - act.from.y};
    paint();
  }
  function up(e) {
    if (!pointers.has(e.pointerId)) return; pointers.delete(e.pointerId);
    if (gesture) { if (pointers.size < 2) gesture = null; act = null; return; }
    const a = act, g0 = ghost; act = null; ghost = null; if (!a) return;
    const p = a.at, point = {x: round(p.x), y: round(p.y)};
    if (a.moved) {
      if (g0?.rect && tool === 'room') { build(G.addRoom(items(), g0.rect, opts({floor: floorKind}))); hintAfterRoom(); }
      else if (g0?.rect) build(G.addGround(items(), g0.rect, opts({type: groundKind, extra: groundKind === 'water' ? {waterKind: 'lake', depthFt: 5, label: 'Agua'} : {}})));
      else if (g0?.a) build(G.addWall(items(), g0.a, g0.b, {newId: numId}));
      else if (a.drag) { if (a.drag.item) { const room = items().find(r => r.type === 'room' && G.inside(r, a.drag.item.x, a.drag.item.y)); a.drag.item.roomId = room?.roomId || ''; } commit(); }
      paint(); return;
    }
    if (!inMap(p)) { select(null); return; }
    if (tool === 'hand') select(pick(p));
    else if (tool === 'room' || tool === 'ground' || tool === 'wall') snack('Arrastra el dedo para dibujar.');
    else if (tool === 'door') { const there = G.pickEdge(items(), p, G.DOORS, .5); if (there) { use('hand'); select({item: there.item}); return; } const made = G.addDoor(items(), p, {newId: numId}); if (made) commit(made.items); else snack('Toca justo sobre un muro.'); }
    else if (tool === 'thing') placeThing(point);
    else if (tool === 'creature') placeCreature(p);
    else if (tool === 'start') setStart({x: Math.floor(p.x) + .5, y: Math.floor(p.y) + .5});
    else if (tool === 'erase') { if (!erase(pick(p))) snack('Ahí no hay nada que borrar.'); }
  }
  let hinted = !!read(HINTS);
  function hintAfterRoom() { if (hinted) return; hinted = true; write(HINTS, 1); snack('¡Sala lista! Dibuja otra pegada o llena ésta.', 'Cosas', () => use('thing')); }

  /* ——— Pantalla ——— */
  function select(hit) { picked = hit; refresh(); }
  function use(id) { tool = id; picked = null; if (id === 'thing' || id === 'creature') { refresh(); if (!use[id]) { use[id] = true; id === 'thing' ? thingSheet() : creatureSheet(); } } else refresh(); }
  function snack(text, action, run) {
    const n = shell.snack; n.replaceChildren(el('span', '', text)); if (action) n.append(btn('', action, () => { n.hidden = true; run(); })); n.hidden = false; clearTimeout(snackTimer); snackTimer = root.setTimeout(() => { n.hidden = true; }, action ? 6000 : 2600);
  }
  function chips(list, value, pickOne) { const row = el('div', 'le-chips'); for (const [id, text, color] of list) { const b = btn('le-chip', '', () => pickOne(id)); if (color) { const dot = el('i'); dot.style.background = color; b.append(dot); } b.append(text); b.setAttribute('aria-pressed', String(id === value)); row.append(b); } return row; }
  function thumb(id) { const im = el('img'); im.alt = ''; im.loading = 'lazy'; im.width = im.height = 56; im.src = new URL('./forest-horror/biblioteca/miniaturas/' + id + '.png', doc.baseURI).href; return im; }
  function refresh() {
    if (!active) return;
    shell.title.textContent = project.title || 'Mi mapa';
    shell.undo.disabled = historyIndex <= 0; shell.redo.disabled = historyIndex >= history.length - 1;
    for (const b of shell.tools.children) if (b.dataset.tool) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
    shell.root.dataset.tool = tool;
    const strip = shell.strip, T = TOOLS.find(t => t[0] === tool); strip.replaceChildren();
    if (picked && (picked.row ? !people().includes(picked.row) : !items().includes(picked.item))) picked = null;
    if (picked) card(strip);
    else {
      if (tool === 'room') strip.append(chips(FLOOR_KINDS, floorKind, id => { floorKind = id; refresh(); }));
      if (tool === 'ground') strip.append(chips(GROUND_KINDS, groundKind, id => { groundKind = id; refresh(); }));
      if (tool === 'thing') { const b = btn('le-choice', '', thingSheet); b.append(thumb(thing), el('strong', '', THING[thing].name), el('span', '', 'Cambiar')); strip.append(b); }
      if (tool === 'creature') { const b = btn('le-choice', '', creatureSheet); b.append(el('span', 'le-glyph', glyph(creature)), el('strong', '', names()[creature] || creature), el('span', '', 'Cambiar')); strip.append(b, chips(RELATIONS, relation, id => { relation = id; refresh(); })); }
      if (project.floors.length > 1 && tool === 'hand') strip.append(chips(project.floors.map((f, i) => [i, f.name]), floorIndex, i => { floorIndex = i; picked = null; refresh(); fit(); }));
      strip.append(el('p', 'le-hint', items().length || tool !== 'hand' ? T[3] : 'Tu mapa está vacío. Toca Sala y arrastra el dedo para dibujar la primera.'));
    }
    paint();
  }
  const action = (icon, text, run, danger) => { const b = btn('le-act' + (danger ? ' danger' : ''), '', run); b.append(el('span', '', icon), text); return b; };
  function card(strip) {
    const {row, item: it, edge} = picked, acts = el('div', 'le-acts'), head = el('div', 'le-card-head'), title = el('strong'); head.append(title, btn('le-x', '✕', () => select(null)));
    if (row) {
      title.textContent = glyph(row.bestiaryId) + ' ' + (row.npc?.name ? row.npc.name + ' · ' : '') + (names()[row.bestiaryId] || row.bestiaryId);
      strip.append(head, chips(RELATIONS, row.relation, id => { row.relation = id; commit(); }));
      acts.append(action('✏️', 'Nombre y frase', () => personSheet(row)), action('⧉', 'Otra igual', () => { const q = personAt(row), c = JSON.parse(JSON.stringify(row)); delete c.at; delete c.life; c.pos = {x: Math.min(cols() - .5, q.x + 1), y: q.y}; if (people().length >= 24) return snack('Caben 24 criaturas por mapa.'); project.dndPopulation = [...people(), c]; commit(); select({row: people()[people().length - 1]}); }), action('🗑', 'Quitar', () => { erase({row}); select(null); }, true));
    } else if (it.type === 'spawn') { title.textContent = '🚩 Aquí empieza tu héroe'; strip.append(head, el('p', 'le-hint', 'Arrástrala para cambiarla de lugar.')); return; }
    else if (G.DOORS.has(it.type)) {
      const isDoor = it.type === 'door' || it.type === 'peephole_door'; title.textContent = isDoor ? '🚪 Puerta' : '🪟 ' + (it.type === 'window' ? 'Ventana' : 'Paso abierto'); strip.append(head);
      if (isDoor) strip.append(chips([['shut', 'Cerrada'], ['open', 'Abierta'], ['locked', 'Con llave']], it.locked ? 'locked' : it.open ? 'open' : 'shut', v => { it.locked = v === 'locked'; it.open = v === 'open'; if (it.locked && !it.lockDC) { it.lockDC = 12; it.breakDC = 15; } commit(); }));
      if (it.locked) strip.append(chips([[10, 'Fácil'], [12, 'Normal'], [15, 'Difícil'], [20, 'Muy difícil']], it.lockDC, v => { it.lockDC = v; it.breakDC = v + 3; commit(); }));
      acts.append(...(isDoor ? [action('🪟', 'Volver ventana', () => { it.type = 'window'; it.label = 'Ventana'; it.locked = it.open = false; it.widthFt = 0; commit(); })] : []), action('🗑', 'Quitar', () => { erase({item: it}); select(null); }, true));
    } else if (it.a) { title.textContent = '🧱 Muro'; strip.append(head); acts.append(action('🚪', 'Poner puerta', () => { const m = {x: 0, y: 0}, q = G.edgesOf(it).length && edge; if (!q) return; m.x = q.x + (q.dir === 'h' ? .5 : 0); m.y = q.y + (q.dir === 'v' ? .5 : 0); const made = G.addDoor(items(), m, {newId: numId}); if (made) { commit(made.items); select({item: made.door}); } }), action('🗑', 'Quitar este tramo', () => { erase(picked); select(null); }, true)); }
    else if (G.isArea(it)) {
      const indoor = G.FLOORS.has(it.type), r = G.rects(it)[0], room = items().find(q => q.type === 'room' && G.inside(q, r.x + r.w / 2, r.y + r.h / 2));
      title.textContent = indoor ? '🏠 ' + (room?.label || 'Sala') : '🌿 ' + (GROUND_KINDS.find(k => k[0] === it.type)?.[1] || 'Terreno'); strip.append(head, chips(indoor ? FLOOR_KINDS : GROUND_KINDS, it.type, id => { it.type = id; if (room && G.FINISH[id]) room.surfaceStyle = {preset: G.FINISH[id][0], color: G.FINISH[id][1], pattern: null}; if (id === 'water') Object.assign(it, {waterKind: 'lake', depthFt: 5}); else { delete it.waterKind; delete it.depthFt; } commit(); select({item: items().find(i => i.id === it.id)}); }));
      if (indoor && room) acts.append(action('✏️', 'Nombre', () => ask('Nombre de la sala', room.label, v => { room.label = v; commit(); })));
      acts.append(action('🗑', indoor ? 'Borrar sala' : 'Borrar terreno', () => { erase({item: it}); select(null); }, true));
    } else {
      title.textContent = it.label || THING[it.modelId]?.name || 'Objeto'; strip.append(head);
      acts.append(...(it.wallId ? [] : [action('⟳', 'Girar', () => { it.rotation = ((it.rotation || 0) + 90) % 360; commit(); })]), action('✏️', 'Nombre', () => ask('Nombre', it.label || '', v => { it.label = v; commit(); })), ...(it.wallId ? [] : [action('⧉', 'Otro igual', () => { const c = JSON.parse(JSON.stringify(it)); c.id = numId(); if (c.interact) c.interact.id = 'usar_' + c.id; c.x = Math.min(cols() - .5, c.x + 1); commit([...items(), c]); select({item: items().find(i => i.id === c.id)}); })]), action('🗑', 'Quitar', () => { erase({item: it}); select(null); }, true));
    }
    strip.append(acts);
  }

  /* ——— Hojas ——— */
  function sheet(title, ...body) {
    closeSheet(); const back = el('div', 'le-sheet'), panel = el('section', 'le-panel'), head = el('header'), h = el('h2', '', title); h.tabIndex = -1; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', title);
    head.append(h, btn('le-x', '✕', closeSheet)); panel.append(head, ...body); back.append(panel); back.onclick = e => { if (e.target === back) closeSheet(); }; shell.root.append(back); shell.sheet = back; h.focus({preventScroll: true}); return panel;
  }
  function closeSheet() { shell.sheet?.remove(); shell.sheet = null; }
  function ask(title, value, done) {
    const input = el('input'); input.value = value; input.maxLength = 60; input.setAttribute('aria-label', title); const save = () => { const v = input.value.trim(); closeSheet(); if (v) done(v); refresh(); };
    input.onkeydown = e => { if (e.key === 'Enter') save(); }; sheet(title, input, btn('le-main', 'Guardar', save)); input.focus(); input.select();
  }
  function confirmSheet(title, text, buttons) { sheet(title, el('p', '', text), ...buttons.map(([t, run, cls]) => btn(cls || 'le-line', t, () => { closeSheet(); run(); }))); }
  function thingSheet() {
    const body = []; for (const [title, list] of THINGS) { const grid = el('div', 'le-grid'); for (const [id, name] of list) { const b = btn('le-tile', '', () => { thing = id; closeSheet(); refresh(); }); b.append(thumb(id), el('span', '', name)); b.setAttribute('aria-pressed', String(id === thing)); grid.append(b); } body.push(el('h3', '', title), grid); }
    sheet('¿Qué quieres poner?', ...body);
  }
  let filter = {type: '', text: ''};
  function creatureSheet() {
    const search = el('input'); search.type = 'search'; search.placeholder = 'Buscar: lobo, esqueleto, guardia…'; search.setAttribute('aria-label', 'Buscar criatura'); search.value = filter.text;
    const kinds = el('div'), grid = el('div', 'le-grid'), known = new Set(TYPES.map(t => t[0]));
    const fill = () => {
      kinds.replaceChildren(chips(TYPES, filter.type, id => { filter.type = id; fill(); }));
      const fold = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), q = fold(filter.text), N = names();
      let list = monsters().filter(m => (!q || fold(N[m.id] || m.id).includes(q)) && (q || filter.type === 'all' || (!filter.type ? COMMON.includes(m.id) : filter.type === 'people' ? PEOPLE.includes(m.id) : filter.type === 'other' ? !known.has(m.type) && !PEOPLE.includes(m.id) : m.type === filter.type)));
      list.sort((a, b) => !filter.type && !q ? COMMON.indexOf(a.id) - COMMON.indexOf(b.id) : filter.type === 'people' ? PEOPLE.indexOf(a.id) - PEOPLE.indexOf(b.id) : a.cr - b.cr || (N[a.id] || a.id).localeCompare(N[b.id] || b.id, 'es'));
      grid.replaceChildren(...list.map(m => { const b = btn('le-tile', '', () => { creature = m.id; relation = PEACEFUL.has(m.id) ? 'neutral' : 'hostile'; closeSheet(); refresh(); }); b.append(el('span', 'le-glyph', root.FHDndTokens?.glyph(m.id, m.type) || '👤'), el('span', '', N[m.id] || m.id), el('small', '', 'Desafío ' + crText(m.cr))); b.setAttribute('aria-pressed', String(m.id === creature)); return b; }));
      if (!list.length) grid.append(el('p', '', 'No hay ninguna con ese nombre.'));
    };
    search.oninput = () => { filter.text = search.value; fill(); }; fill(); sheet('¿Qué criatura?', search, kinds, grid);
  }
  function personSheet(row) {
    const field = (text, input) => { const l = el('label', 'le-field'); l.append(el('span', '', text), input); return l; }, name = el('input'), says = el('textarea'), note = el('textarea');
    name.maxLength = 40; name.value = row.npc?.name || ''; name.placeholder = 'Marta la tabernera'; says.maxLength = 280; says.rows = 2; says.value = row.npc?.greeting || ''; says.placeholder = '¿Qué te sirvo?'; note.maxLength = 1000; note.rows = 2; note.value = row.npc?.dmNote || ''; note.placeholder = 'Sabe dónde está el medallón.';
    const T = root.FHDndTongues, base = T ? T.ofSpecies(row.bestiaryId, monster(row.bestiaryId)?.type) : [], talks = el('div', 'le-chips'); let langs = T ? T.clean(row.npc?.languages) : [];
    const paintTalks = () => { const now = langs.length ? langs : base; talks.replaceChildren(...['common', ...(T?.CHOICES || [])].map(id => { const b = btn('le-chip', T.name(id), () => { langs = now.includes(id) ? now.filter(k => k !== id) : [...now, id]; paintTalks(); }); b.setAttribute('aria-pressed', String(now.includes(id))); return b; })); }; if (T) paintTalks();
    sheet('Personaje', field('Nombre', name), field('Qué dice al hablarle', says), ...(T ? [el('span', 'le-caption', 'Idiomas que habla'), talks] : []), field('Secreto (sólo para quien dirige)', note), btn('le-main', 'Guardar', () => {
      const n = {...(row.npc || {}), name: name.value.trim(), greeting: says.value.trim(), dmNote: note.value.trim()}; if (langs.length && langs.join() !== base.join()) n.languages = langs; else delete n.languages; for (const k of Object.keys(n)) if (!n[k]) delete n[k];
      if (!n.name && (n.greeting || n.dmNote || n.languages)) n.name = names()[row.bestiaryId] || 'Desconocido'; if (n.name) row.npc = n; else delete row.npc; closeSheet(); commit();
    }));
  }

  /* ——— Mapas guardados en el teléfono ——— */
  const library = () => { const l = read(LIB, []); return Array.isArray(l) ? l : []; };
  const drawn = () => project.floors.some(f => f.items.some(i => i.type !== 'spawn'));
  function keep() {
    if (cartridge || !drawn()) return true; project.lumenMapId ||= numId();
    if (!write(LIB_MAP + project.lumenMapId, JSON.stringify(project))) return false;
    return write(LIB, [{id: project.lumenMapId, title: project.title, at: Date.now()}, ...library().filter(m => m.id !== project.lumenMapId)]);
  }
  function replaceMap(map) {
    const go = () => { importProject(map); active = true; use('hand'); root.setTimeout(fit, 30); shell.snack.hidden = true; doc.getElementById('toast').style.display = 'none'; };
    if (keep()) go(); else confirmSheet('No queda espacio', 'Tu mapa actual no cabe en Mis mapas. Descárgalo antes de abrir otro.', [['Descargarlo y seguir', () => { exportJSON(true); go(); }, 'le-main'], ['Abrir el otro sin guardar', go]]);
  }
  function blank(outdoors) {
    const id = numId(), size = 40;
    return {schema: 'forest-horror-map-v1', version: 1, title: outdoors ? 'Mi mapa al aire libre' : 'Mi mazmorra', createdAt: new Date().toISOString(), units: {gridPx: 70, columns: size, rows: size, fitGridToImage: false, feetPerCell: 5, metersPerCell: 1.524, snapCell: 1, originPx: {x: 0, y: 0}}, itemDefs: [], mainFloorId: 'planta', lumenMapId: id,
      ...(outdoors ? {environment: {enabled: true, version: 1, terrain: {seed: id, amplitudeM: 1, wavelengthM: 60, transitionM: 8, meshStepM: 1.5}, forest: {seed: id, density: .7, spacingM: 5, sectorM: 24}}} : {}),
      floors: [{id: 'planta', name: 'Planta', elevationFt: 0, ceilingHeightFt: 10, reference: null, roof: {enabled: false}, items: outdoors ? [{id: 'claro', type: 'grass', x: 10, y: 10, w: 20, h: 20, label: 'Claro'}] : []}],
      initialGameState: {flags: {}, inventory: [], clock: {year: 2026, month: 6, day: 1, minutes: 9 * 60}}, dndPopulation: []};
  }
  function ready4(kind) { const map = root.FHPlayHub.buildMap({kind, seed: Math.random().toString(36).slice(2, 8), level: 1, players: 4}); map.createdAt = new Date().toISOString(); return map; }
  function newSheet() {
    const tiles = list => { const n = el('div', 'le-grid big'); for (const [icon, name, copy, make] of list) { const b = btn('le-tile', '', () => { closeSheet(); replaceMap(make()); }); b.append(el('span', 'le-glyph', icon), el('span', '', name), el('small', '', copy)); n.append(b); } return n; };
    sheet('Mapa nuevo', el('h3', '', 'Empezar en blanco'), tiles([['🏰', 'Interior', 'Salas y pasillos', () => blank(false)], ['🌲', 'Exterior', 'Un claro en el bosque', () => blank(true)]]),
      el('h3', '', 'Uno ya hecho, para cambiarlo'), tiles([['⚔️', 'Mazmorra', 'Salas con enemigos', () => ready4('dungeon')], ['🍺', 'Taberna', 'Con gente dentro', () => ready4('tavern')], ['🏹', 'Emboscada', 'Camino en el bosque', () => ready4('ambush')], ['🏘️', 'Aldea', 'Casas y vecinos', () => ready4('village')]]));
  }
  function mapsSheet() {
    keep(); const list = el('div', 'le-list'), all = library(); if (!all.length) list.append(el('p', '', 'Aquí aparecerán los mapas que hagas.'));
    for (const m of all) {
      const row = el('div', 'le-row'), here = m.id === project.lumenMapId, open = btn('le-line', '', () => { if (here) return closeSheet(); const map = read(LIB_MAP + m.id); closeSheet(); if (map) replaceMap(map); else snack('Ese mapa ya no se puede abrir.'); });
      open.append(el('strong', '', m.title || 'Sin nombre'), el('small', '', here ? 'Abierto ahora' : new Date(m.at).toLocaleDateString('es', {day: 'numeric', month: 'long'}))); row.append(open);
      if (!here) row.append(btn('le-x', '🗑', () => confirmSheet('¿Borrar «' + (m.title || 'Sin nombre') + '»?', 'Se quita de este teléfono y no se puede recuperar.', [['Borrar', () => { try { store.removeItem(LIB_MAP + m.id); } catch { /* Sin almacenamiento. */ } write(LIB, library().filter(q => q.id !== m.id)); mapsSheet(); }, 'le-line danger'], ['Conservar', mapsSheet, 'le-main']])));
      list.append(row);
    }
    sheet('Mis mapas', list, btn('le-main', '＋ Mapa nuevo', newSheet));
  }
  function sizeSheet() {
    const now = Math.max(cols(), rowsN()); sheet('Tamaño del mapa', el('p', '', 'Ahora mide ' + cols() + ' × ' + rowsN() + ' casillas. Cada casilla son 5 pies.'), chips([[20, 'Chico 20'], [40, 'Mediano 40'], [60, 'Grande 60'], [80, 'Enorme 80']], now, n => {
      const far = items().reduce((m, it) => it.a ? Math.max(m, it.a.x, it.a.y, it.b.x, it.b.y) : Math.max(m, ...(G.isArea(it) ? G.rects(it).map(r => Math.max(r.x + r.w, r.y + r.h)) : [it.x, it.y])), 0); closeSheet();
      if (far > n) return snack('Hay cosas dibujadas más allá de ' + n + ' casillas.'); project.units.columns = project.units.rows = n; project.units.fitGridToImage = false; recalcAllSpaces(); commit(); fit();
    }));
  }
  function menuSheet() {
    const line = (icon, text, run, small) => { const b = btn('le-line', '', () => { closeSheet(); run(); }); b.append(el('span', 'le-glyph', icon), el('strong', '', text)); if (small) b.append(el('small', '', small)); return b; };
    const list = el('div', 'le-list');
    if (!cartridge) list.append(line('➕', 'Mapa nuevo', newSheet), line('🗂️', 'Mis mapas', mapsSheet));
    else list.append(line('💾', 'Guardar en la campaña', () => modalProject()));
    list.append(line('✏️', 'Cambiar nombre', rename), line('📐', 'Tamaño del mapa', sizeSheet), line('🖼️', 'Imagen de fondo', () => doc.getElementById('imageInput').click(), 'Para dibujar encima'));
    if (!cartridge) list.append(line('⬇️', 'Descargar mapa', () => exportJSON(true), 'Un archivo para guardar o compartir'), line('📂', 'Abrir archivo', () => { keep(); doc.getElementById('jsonInput').click(); }));
    if (!cartridge) list.append(line('🏠', 'Inicio de Lumen', () => { root.location.href = './portal/'; }));
    list.append(line('🔧', 'Modo avanzado', () => setMode('advanced'), 'Pisos, electricidad, agua, estilos'));
    sheet('Mapa', list);
  }
  const rename = () => ask('Nombre del mapa', project.title || '', v => { project.title = v; saveSoon(); });

  /* ——— Jugar ——— */
  const stamp = () => JSON.stringify([project.floors.map(f => f.items), people()]);
  function play() {
    picked = null; if (!drawn()) { snack('Dibuja al menos una sala.', 'Sala', () => use('room')); return; }
    if (!project.floors.some(f => f.items.some(i => i.type === 'spawn'))) setStart(G.defaultSpawn(items(), cols(), rowsN()));
    const doors = closed().length, go = () => {
      if (cartridge) { root.LumenEditor.play(root.LumenEditor.read()); return; }
      keep(); const last = read('lumen_play_last_v1'), open = () => root.FHPlayHub.open({map: 'editor'});
      if (last?.mapId && last.mapId === project.createdAt && project.lumenPlayed !== hash(stamp())) confirmSheet('Cambiaste el mapa', 'Tienes una partida empezada en la versión anterior.', [['Empezar de nuevo con los cambios', () => { project.createdAt = new Date().toISOString(); played(); open(); }, 'le-main'], ['Seguir mi partida', open]]);
      else { played(); open(); }
    };
    if (doors) confirmSheet(doors === 1 ? 'Hay una sala sin puerta' : 'Hay ' + doors + ' salas sin puerta', 'No se podrá entrar ni salir de ahí.', [['Poner puertas', () => use('door'), 'le-main'], ['Jugar así', go]]); else go();
  }
  const hash = t => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  function played() { project.lumenPlayed = hash(stamp()); saveSoon(); }

  /* ——— Montaje ——— */
  function mount() {
    const r = el('div'); r.id = 'lumenEasy'; shell = {root: r};
    const top = el('header', 'le-top'), menu = btn('le-icon', '☰', menuSheet); menu.setAttribute('aria-label', 'Menú del mapa'); shell.title = btn('le-title', '', rename); shell.title.title = 'Cambiar nombre';
    shell.undo = btn('le-icon', '↶', stepBack); shell.undo.setAttribute('aria-label', 'Deshacer'); shell.redo = btn('le-icon', '↷', () => { picked = null; redo(); G.finishRooms(items()); refresh(); }); shell.redo.setAttribute('aria-label', 'Rehacer');
    const go = btn('le-play', '▶ Jugar', play); go.id = 'lumenEasyPlay'; top.append(menu, shell.title, shell.undo, shell.redo, go);
    const stage = el('main', 'le-stage'); canvas = el('canvas'); canvas.setAttribute('aria-label', 'Mapa'); g = canvas.getContext('2d'); shell.snack = el('div', 'le-snack'); shell.snack.setAttribute('role', 'status'); shell.snack.hidden = true;
    const zoom = el('div', 'le-zoom'); for (const [t, n, f] of [['＋', 'Acercar', 1.35], ['－', 'Alejar', 1 / 1.35], ['⛶', 'Ver todo', 0]]) { const b = btn('le-icon', t, () => { if (!f) return fit(); const w = canvas.clientWidth / 2, h = canvas.clientHeight / 2, c = cellAt({x: w, y: h}), s = Math.max(4, Math.min(120, cam.s * f)); cam = {s, x: w - c.x * s, y: h - c.y * s}; paint(); }); b.setAttribute('aria-label', n); zoom.append(b); }
    stage.append(canvas, zoom, shell.snack);
    shell.strip = el('section', 'le-strip'); shell.strip.setAttribute('aria-live', 'polite'); shell.tools = el('nav', 'le-tools'); shell.tools.setAttribute('aria-label', 'Herramientas');
    for (const [id, icon, name] of TOOLS) { const b = btn('le-tool', '', () => use(id)); b.dataset.tool = id; b.append(el('span', '', icon), el('small', '', name)); shell.tools.append(b); }
    const foot = el('footer', 'le-foot'); foot.append(shell.strip, shell.tools); r.append(top, stage, foot); doc.body.append(r);
    canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', e => { pointers.delete(e.pointerId); if (act?.drag) cancelDrag(); act = null; ghost = null; gesture = null; paint(); }); canvas.addEventListener('contextmenu', e => e.preventDefault());
    canvas.addEventListener('wheel', e => { e.preventDefault(); const p = local(e), c = cellAt(p), s = Math.max(4, Math.min(120, cam.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); cam = {s, x: p.x - c.x * s, y: p.y - c.y * s}; paint(); }, {passive: false});
    doc.addEventListener('keydown', e => { if (!active || e.key !== 'Escape') return; if (shell.sheet) closeSheet(); else if (picked) select(null); });
    let seen = 0; new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; if (!seen || Math.abs(seen - w) > 60) fit(); else paint(); seen = w; }).observe(stage);
    // Cualquier cambio hecho fuera (abrir archivo, deshacer, volver de jugar) también se ve aquí.
    const base = render; render = function (...a) { const out = base(...a); if (active && ready) { paint(); shell.title.textContent = project.title || 'Mi mapa'; } return out; };
    const load = importProject; importProject = function (...a) { const out = load(...a); if (active) root.setTimeout(() => { picked = null; refresh(); fit(); }, 160); return out; };
    ready = true;
  }
  function setMode(mode) {
    write(MODE, mode); active = mode !== 'advanced'; if (active && !ready) mount(); if (shell) shell.root.hidden = !active; doc.body.classList.toggle('lumen-easy', active);
    if (active) { closeInspector(); closeModal(); refresh(); fit(); } else { root.FHEditorLayout?.refresh(); root.setTimeout(() => { resize(); fitMap(); }, 60); }
  }
  function install() {
    const anchor = doc.getElementById('menuBtn'); if (anchor && !doc.getElementById('lumenEasyBtn')) { const b = btn('', '✨ Modo fácil', () => setMode('easy')); b.id = 'lumenEasyBtn'; anchor.after(b); root.FHEditorLayout?.refresh(); }
    let mode = null; try { mode = store?.getItem(MODE); } catch { /* Sin almacenamiento. */ }
    if (String(mode).includes('advanced')) return;
    if (cartridge) { // El mapa de la campaña llega después; el modo fácil es sólo para D&D.
      let tries = 0; const wait = root.setInterval(() => { if (++tries > 300) return clearInterval(wait); let dnd = false; try { dnd = lumenEditorRuleset === 'dnd' && !!lumenEditorOriginal; } catch { /* Todavía cargando. */ } if (dnd) { clearInterval(wait); setMode('easy'); } }, 200); return;
    }
    setMode('easy'); if (!drawn() && query.get('jugar') !== '1') newSheet();
  }
  root.FHEasyEditor = Object.freeze({setMode, isActive: () => active, welcome: () => { if (active && !drawn()) newSheet(); }});
  // Va al final de la página: el editor, sus catálogos y el lanzador ya están listos.
  install();
})(typeof window !== 'undefined' ? window : globalThis);
