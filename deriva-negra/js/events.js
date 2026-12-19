/* Deriva Negra — cartas de evento de la fase de la nave.
 * Cada carta indica un número de pasillo (movimiento de intrusos) y un efecto negativo. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  function randomOf(G, arr) { return arr[Math.floor(G.rand() * arr.length)]; }
  function exploredSlots(G) { return Object.keys(G.s.rooms).filter(function (k) { return G.s.rooms[k].explored; }); }

  const EVENTS = [
    { id: 'cortocircuito', name: 'Cortocircuito', text: 'Avería en una sala descubierta al azar.',
      run: function (G) { const r = randomOf(G, exploredSlots(G)); G.addMalfunction(r); } },
    { id: 'plasma', name: 'Fuga de plasma', text: 'Fuego en una sala descubierta al azar.',
      run: function (G) { const r = randomOf(G, exploredSlots(G)); G.addFire(r); } },
    { id: 'propagacion', name: 'El fuego se propaga', text: 'Cada incendio se extiende a una sala adyacente.',
      run: function (G) {
        const burning = Object.keys(G.s.rooms).filter(function (k) { return G.s.rooms[k].fire; });
        if (!burning.length) { G.log('No hay incendios que propagar.'); return; }
        burning.forEach(function (k) {
          if (G.s.ended) return;
          const n = DN.Board.neighbors(k).filter(function (x) { return !G.s.rooms[x].fire; });
          if (n.length) G.addFire(randomOf(G, n));
        });
      } },
    { id: 'conductos', name: 'Ruido en los conductos', text: 'Cada tripulante activo tira ruido.',
      run: function (G) { G.activePlayers().forEach(function (p) { if (!G.s.ended && p.status === 'active') G.noiseRoll(p); }); } },
    { id: 'caza', name: 'Cacería', text: 'Los intrusos sin presa avanzan hacia el tripulante más cercano.',
      run: function (G) { G.huntStep(); } },
    { id: 'puesta', name: 'Puesta de huevos', text: 'Se añade una larva a la bolsa de intrusos.',
      run: function (G) { DN.Intruders.addToBag(G, 'larva'); G.log('Algo se agita en la bolsa: +1 larva.'); } },
    { id: 'soporte', name: 'Fallo de soporte vital', text: 'Quien tenga baba recibe una carta de contaminación.',
      run: function (G) {
        const pl = G.activePlayers().filter(function (p) { return p.slime; });
        if (!pl.length) G.log('Nadie está cubierto de baba.');
        pl.forEach(function (p) { G.giveContamination(p); });
      } },
    { id: 'sobrecarga', name: 'Sobrecarga de motor', text: 'Un motor al azar se avería (en secreto).',
      run: function (G) { const i = Math.floor(G.rand() * 3); G.s.ship.engines[i] = false; G.log('Un estruendo recorre la sala de máquinas.'); } },
    { id: 'deriva', name: 'Deriva de navegación', text: 'Las coordenadas cambian al azar (en secreto).',
      run: function (G) { G.s.ship.coords = randomOf(G, G.COORDS); G.log('El casco cruje: la nave corrige su rumbo sola.'); } },
    { id: 'puertas', name: 'Fallo de cierres', text: 'Todas las puertas cerradas se abren.',
      run: function (G) {
        let n = 0; Object.keys(G.s.doors).forEach(function (k) { if (G.s.doors[k] === 'closed') { G.s.doors[k] = 'open'; n++; } });
        G.log(n ? n + ' puertas se abren solas.' : 'Los cierres chisporrotean sin consecuencias.');
      } },
    { id: 'regeneracion', name: 'Regeneración', text: 'Los intrusos heridos sanan por completo.',
      run: function (G) {
        let n = 0; G.s.intruders.forEach(function (i) { if (i.wounds) { i.wounds = 0; n++; } });
        G.log(n ? n + ' intrusos se regeneran.' : 'No hay intrusos heridos.');
      } },
    { id: 'calma', name: 'Calma tensa', text: 'Sin efecto adicional.',
      run: function (G) { G.log('Silencio. Demasiado silencio.'); } }
  ];

  function makeEventDeck(G) {
    const d = [];
    EVENTS.forEach(function (e) {
      for (let k = 0; k < 2; k++) d.push({ id: e.id, num: 1 + Math.floor(G.rand() * 4) });
    });
    return DN.Cards.shuffle(d, G.rand);
  }

  DN.Events = {
    EVENTS: EVENTS, makeEventDeck: makeEventDeck,
    get: function (id) { return EVENTS.find(function (e) { return e.id === id; }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
