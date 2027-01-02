/* Moon System en 3D: junta la mesa, la escena, la interfaz y el sonido, y atiende los toques de un jugador.
 * La mesa va por delante: decide el turno en cuanto todos están listos. Aquí se ve, un turno tras otro. */
(function (root, factory) { 'use strict'; const api = Object.freeze(factory(root)); if (typeof module === 'object' && module.exports) module.exports = api; root.FHMoonJuego = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  function create({THREE, canvas, renderer, clase, lienzo, doc = root.document, win = root, sonido = null, semilla = Date.now() % 1e9, quieto = false, cambio = () => {}}) {
    const B = root.FHMoonBatalla, G = root.FHMoonBanda, M = root.FHMoonMesa, NOMBRE = {dm: 'DM', ...Object.fromEntries([...G.HEROES, ...G.RIVALES].map(h => [h.id, h.nombre]))}, suena = (...a) => sonido?.toca(...a), escena = root.FHMoonEscena.create({THREE, canvas, renderer, clase, win, doc, suena, quieto}), g = lienzo.getContext('2d'), L = root.FHMoonLienzo.create({g, escena, iconos: root.FHMoonIconos, reglas: B});
    let mesa = null, E = B.crea({heroes: G.HEROES, rivales: G.RIVALES, semilla}), mio = {}, activo = null, modo = 'plan', vista = 'todos', nav = 'raiz', cola = [], x2 = false, razon = 1, revisado = 0; const medidas = {listo: 0, primero: null, espera: false, turnos: []};
    const ALREVES = {Dominante: 'Perdido', Favorable: 'Difícil', Parejo: 'Parejo', 'Difícil': 'Favorable', Perdido: 'Dominante'}, mios = () => mesa ? mesa.suyas() : [], alDia = () => mesa && !cola.length && modo === 'plan', libres = () => mios().filter(id => B.puede(B.de(E, id)));
    function pinta() {
      const vigente = alDia(), cuenta = vigente ? mesa.cuenta() : [], otros = vigente ? mesa.elegidos() : {}, visto = vigente ? {...otros, ...mio} : {}, quienes = {};
      if (vigente) for (const u of E.unidades) if (u.lado === 'heroe' && !mios().includes(u.id) && B.puede(u)) { const c = cuenta.find(q => q.rol === u.id); quienes[u.id] = {listo: c ? c.listo : true}; }
      // Lo que harán los personajes en automático ya se sabe: se enseña igual que si alguien lo hubiera elegido.
      const todos = vigente ? mesa.completa() : {}, planes = {...visto}; for (const id of Object.keys(quienes)) if (!planes[id] && !cuenta.some(q => q.rol === id) && todos[id]) planes[id] = todos[id];
      const yo = activo && B.viva(B.de(E, activo)) ? activo : null; escena.mira({yo, lista: mios(), todos: vista === 'todos' || !yo});
      L.pon({estado: E, planes, activo: yo, mios: mios(), modo, nav, vista: yo ? vista : 'todos', quienes, espera: cuenta.map(q => ({...q, nombre: NOMBRE[q.rol]})), resta: vigente ? mesa.resta : null, listoYo: !!(vigente && mesa.listo), ladoMio: mesa?.rol === 'dm' ? 'rival' : 'heroe', pron: modo === 'plan' ? B.pronostico(E, planes).map(p => mesa?.rol === 'dm' && p.nota ? {...p, nota: ALREVES[p.nota], v: 1 - p.v} : p) : []}); cambio();
    }
    function turnoNuevo() { modo = 'plan'; mio = {}; nav = 'raiz'; const L_ = libres(); activo = L_[0] || mios().find(id => B.viva(B.de(E, id))) || null; vista = activo && L_.length ? 'yo' : 'todos'; escena.pon(E.unidades); if (mesa?.rol === 'dm') for (const id of L_) if (E.planes[id]) mio[id] = E.planes[id]; if (Object.keys(mio).length && alDia()) mesa.elige(mio); pinta(); }
    function mejor(u, accion) { if (accion === 'defensa') return u.id; const p = B.sugiere({...E, unidades: E.unidades.map(q => q.id === u.id ? {...q, mano: [q.mano[accion], q.mano[accion]]} : q)}, {}, [u]); if (u.lado === 'heroe' && p[u.id]) return p[u.id].meta; return E.planes[u.id]?.meta || E.unidades.find(q => q.lado !== u.lado && B.viva(q)).id; }
    const puedo = () => alDia() && !mesa.listo && !E.fin;
    function elige(id, accion) { const u = B.de(E, id); if (!puedo() || !mios().includes(id) || !B.puede(u)) return; activo = id; const p = mio[id]; if (accion === 'defensa' && p?.accion === 'defensa') delete mio[id]; else mio[id] = {accion, meta: accion === 'defensa' ? id : p && p.accion !== 'defensa' ? p.meta : mejor(u, accion)}; nav = 'raiz'; suena('toca'); mesa.elige(mio); pinta(); }
    function apunta(id) { if (!puedo() || !activo || !B.puede(B.de(E, activo))) return; const p = mio[activo]; mio[activo] = {accion: p && p.accion !== 'defensa' ? p.accion : 0, meta: id}; suena('toca'); mesa.elige(mio); pinta(); }
    function listo() { if (!puedo() || !libres().length || !libres().every(id => mio[id])) return false; suena('listo'); medidas.listo = win.performance.now(); mesa.listo_(); pinta(); return true; }
    // Llega un turno resuelto: se ve ya, o en cuanto acabe el que se está viendo.
    function llega(o) { cola.push(o); if (modo === 'plan') sigue(); }
    function sigue() {
      const o = cola[0]; if (!o) return; modo = 'accion'; medidas.arranque = win.performance.now(); medidas.espera = true; medidas.antes = [...escena.actores.values()].map(a => a.x); E = {...o.antes}; escena.pon(E.unidades); L.titulo(''); pinta();
      medidas.turnos.push(escena.juega(o.eventos, {hud: L.hud, alFin() { cola.shift(); E = o.estado; if (E.fin) return acaba(); if (cola.length) { modo = 'plan'; sigue(); return; } turnoNuevo(); L.titulo('Turno ' + E.turno, undefined, 750); }}).dura);
    }
    function acaba() { modo = 'fin'; const h = E.unidades.filter(u => u.lado === 'heroe'), vive = h.filter(u => !u.cae).length, gana = E.fin === (mesa?.rol === 'dm' ? 'pierde' : 'gana'); escena.pon(E.unidades); escena.celebra(E.fin === 'gana' ? 'heroe' : 'rival'); suena(gana ? 'victoria' : 'derrota'); pinta(); L.pon({fin: {tipo: gana ? 'gana' : 'pierde', txt: E.fin === 'gana' ? `${mesa?.turnos || 0} turnos y ${vive} de ${h.length} héroes en pie` : 'Los bandidos se quedan con la carreta'}}); cambio(); }
    // La pelea cambió de golpe: empezó otra, o este aparato se quedó atrás y se pone al día.
    function salta({estado, nueva, eventos = []}) { cola = []; escena.corta(); E = estado; L.pon({fin: null}); escena.pon(E.unidades); escena.lugar(eventos); if (E.fin) { escena.pon(E.unidades); acaba(); return; } turnoNuevo(); L.titulo(nueva ? 'Emboscada' : 'Turno ' + E.turno, undefined, 1100); }
    function entra(rol, room = null, clave) { mesa?.cierra(); mesa = null; cola = []; mesa = M.create({room, rol, semilla, clave, corre: llega, salta, cambia: () => { if (mesa && modo === 'plan' && !cola.length) pinta(); }, libre: () => modo === 'plan' && !escena.ocupado}); salta({estado: mesa.estado, nueva: !mesa.turnos, eventos: mesa.historia}); return mesa; }
    function toca(id) {
      const [q, a, b] = id.split(':'); if (q === 'skill') elige(a, b === 'defensa' ? b : +b); else if (q === 'meta') apunta(a); else if (q === 'soy') { if (mios().includes(a)) { activo = a; vista = 'yo'; nav = 'raiz'; suena('toca'); pinta(); } } else if (q === 'nav') { nav = a; suena('toca'); pinta(); } else if (q === 'vista') { vista = vista === 'todos' ? 'yo' : 'todos'; nav = 'raiz'; suena('toca'); pinta(); }
      else if (q === 'listo') listo(); else if (q === 'otra') mesa?.otra(); else if (q === 'x2') { x2 = !x2; escena.velocidad = x2 ? 2 : 1; L.pon({ajustes: {x2}}); cambio(); } else if (q === 'sonido') { const v = sonido?.cambia?.() ?? false; L.pon({ajustes: {sonido: v}}); cambio(); }
    }
    function tam(w, h, dpr = 1, o = {}) { razon = dpr; lienzo.width = Math.round(w * dpr); lienzo.height = Math.round(h * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0); L.tam(w, h, o, dpr); escena.tam(w, h, L.alto(), L.bajo()); cambio(); }
    function cuadro(now, dt) { if (mesa && now - revisado > 240) { revisado = now; mesa.revisa(); } escena.frame(now, dt); if (medidas.espera && [...escena.actores.values()].some((a, i) => Math.abs(a.x - medidas.antes[i]) > .01)) { medidas.espera = false; medidas.primero = now - medidas.arranque; medidas.movio = now; } g.setTransform(razon, 0, 0, razon, 0, 0); L.dibuja(now); }
    async function empieza(avisa) { const perfiles = [...G.HEROES.map(h => ({...h, lado: 'heroe'})), ...G.RIVALES.map(h => ({...h, lado: 'rival'}))]; await Promise.all([escena.carga(perfiles, avisa), root.FHMoonIconos.carga(root.FHMoonBase || 'iconos/', win.Image)]); root.FHMoonIconos.cargaSuyos(root.FHMoonBase || 'iconos/', root.FHMoonSuyos, win.Image); escena.pon(E.unidades); L.pon({estado: null}); }
    return {empieza, entra, cuadro, tam, toca, elige, apunta, listo, regiones: () => L.regiones(), escena, L, medidas, get mesa() { return mesa; }, get estado() { return E; }, get planes() { return mio; }, get modo() { return modo; }, get activo() { return activo; }, get nav() { return nav; }};
  }
  return {create};
});
