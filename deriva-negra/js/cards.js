/* Deriva Negra — cartas de acción, cartas especiales, objetos y contaminación. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  const BASIC_NAMES = ['Reflejos', 'Temple', 'Instinto', 'Resistencia', 'Concentración', 'Coraje', 'Determinación'];

  // Cartas especiales: se juegan como acción (la carta misma + coste extra).
  // También pueden usarse como pago normal.
  const SPECIALS = {
    sigilo:      { name: 'Sigilo',            extra: 0, text: 'Muévete a una sala adyacente sin tirar ruido.', target: 'room' },
    esquivar:    { name: 'Esquivar',          extra: 1, text: 'Sal de una sala con intrusos sin sufrir su ataque.', target: 'room' },
    recarga:     { name: 'Recarga',           extra: 0, text: 'Recupera 3 balas (hasta el máximo).', target: null },
    auxilios:    { name: 'Primeros auxilios', extra: 0, text: 'Cura 1 herida leve, o trata 1 grave si no tienes leves.', target: null },
    escaner:     { name: 'Escáner portátil',  extra: 1, text: 'Analiza las cartas de contaminación de tu mano.', target: null },
    reparacion:  { name: 'Reparación rápida', extra: 0, text: 'Repara la avería o apaga el fuego de tu sala.', target: null },
    certero:     { name: 'Disparo certero',   extra: 0, text: 'Gasta 1 bala: impacta seguro y causa 1 herida.', target: 'intruder' },
    remoto:      { name: 'Cierre remoto',     extra: 0, text: 'Abre o cierra cualquier puerta no destruida de la nave.', target: 'corridor' },
    inspiracion: { name: 'Inspiración',       extra: 0, text: 'Roba 2 cartas.', target: null },
    navegacion:  { name: 'Lectura de rumbo',  extra: 0, text: 'Consulta en secreto las coordenadas desde cualquier sala.', target: null },
    diagnostico: { name: 'Diagnóstico',       extra: 0, text: 'Consulta en secreto el estado de un motor desde cualquier sala.', target: 'engine' }
  };

  // Objetos que se encuentran al buscar
  const ITEMS = {
    botiquin:   { name: 'Botiquín',        text: 'Cura hasta 2 heridas leves.', weight: 3 },
    municion:   { name: 'Cargador',        text: 'Recupera 4 balas (hasta el máximo).', weight: 3 },
    extintor:   { name: 'Extintor',        text: 'Apaga el fuego de tu sala sin gastar cartas.', weight: 2 },
    herramientas: { name: 'Kit de herramientas', text: 'Repara la avería de tu sala por 1 carta.', weight: 2 },
    escaner:    { name: 'Escáner de mano', text: 'Analiza tu contaminación de la mano (un uso).', weight: 2 },
    cuchillo:   { name: 'Cuchillo táctico', text: 'Pasivo: el cuerpo a cuerpo solo falla con 1 de 6 caras.', weight: 2, passive: true },
    estimulante:{ name: 'Estimulante',     text: 'Roba 2 cartas.', weight: 2 },
    bengala:    { name: 'Bengala',         text: 'Un intruso de tu sala huye a una sala adyacente.', weight: 1 }
  };

  function makeDeck(character, cfg, newId) {
    const deck = [];
    const specials = character.specials || [];
    specials.forEach(function (k) { deck.push({ id: newId('k'), kind: 'special', special: k, name: SPECIALS[k].name }); });
    let i = 0;
    while (deck.length < cfg.deckSize) {
      deck.push({ id: newId('k'), kind: 'basic', name: BASIC_NAMES[i % BASIC_NAMES.length] });
      i++;
    }
    return deck;
  }

  function makeContaminationDeck(cfg, rng) {
    const d = [];
    for (let i = 0; i < cfg.contamination.clean; i++) d.push({ infected: false });
    for (let j = 0; j < cfg.contamination.infected; j++) d.push({ infected: true });
    return shuffle(d, rng);
  }

  function makeItemDeck(rng) {
    const d = [];
    Object.keys(ITEMS).forEach(function (k) { for (let i = 0; i < ITEMS[k].weight * 2; i++) d.push(k); });
    return shuffle(d, rng);
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  DN.Cards = {
    SPECIALS: SPECIALS, ITEMS: ITEMS, BASIC_NAMES: BASIC_NAMES,
    makeDeck: makeDeck, makeContaminationDeck: makeContaminationDeck, makeItemDeck: makeItemDeck,
    shuffle: shuffle
  };
})(typeof window !== 'undefined' ? window : globalThis);
