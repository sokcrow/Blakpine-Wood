/* Deriva Negra — tripulantes, heridas y penalizaciones. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  const CHARACTERS = {
    comandante: {
      name: 'Ilse Varga', role: 'Comandante', color: '#4fb3ff',
      weapon: 'Pistola de servicio', ammoMax: 8,
      specials: ['inspiracion', 'certero', 'remoto'],
      bio: 'Firmó el contrato de la expedición sin leer la letra pequeña.'
    },
    ingeniero: {
      name: 'Dario Mensah', role: 'Ingeniero', color: '#ffb347',
      weapon: 'Remachadora industrial', ammoMax: 6,
      specials: ['reparacion', 'diagnostico', 'esquivar'],
      bio: 'Conoce cada tornillo de la nave. Y cada atajo.'
    },
    medica: {
      name: 'Noor Halvorsen', role: 'Médica', color: '#7dffb0',
      weapon: 'Pistola de dardos', ammoMax: 6,
      specials: ['auxilios', 'escaner', 'sigilo'],
      bio: 'Ha visto lo que crece dentro de la gente. No quiere volver a verlo.'
    },
    guardia: {
      name: 'Teo Brandt', role: 'Guardia', color: '#ff5a5a',
      weapon: 'Escopeta de abordaje', ammoMax: 10,
      specials: ['certero', 'recarga', 'esquivar'],
      bio: 'Lo contrataron para proteger la carga, no a la tripulación.'
    },
    navegante: {
      name: 'Lía Moreau', role: 'Navegante', color: '#c48bff',
      weapon: 'Pistola de bengalas', ammoMax: 6,
      specials: ['navegacion', 'sigilo', 'remoto'],
      bio: 'Sabe adónde va la nave. Lo que no sabe es si quiere llegar.'
    }
  };
  const CHARACTER_ORDER = ['comandante', 'ingeniero', 'medica', 'guardia', 'navegante'];
  const BODY_PARTS = ['brazo', 'pierna', 'cabeza', 'torso'];
  const PART_NAMES = { brazo: 'Brazo', pierna: 'Pierna', cabeza: 'Cabeza', torso: 'Torso' };
  const PART_EFFECTS = {
    brazo: 'Disparar cuesta +1 carta',
    pierna: 'Moverse cuesta +1 carta',
    cabeza: 'Mano máxima −1',
    torso: 'Más vulnerable a ataques sorpresa (+1)'
  };

  function hasPart(p, part) { return p.serious.indexOf(part) !== -1; }

  function handSize(p, cfg) {
    let n = cfg.handSize;
    if (cfg.woundPenalties && hasPart(p, 'cabeza')) n -= 1;
    return Math.max(2, n);
  }
  function moveCost(p, cfg) { return cfg.costs.move + (cfg.woundPenalties && hasPart(p, 'pierna') ? 1 : 0); }
  function shootCost(p, cfg) { return cfg.costs.shoot + (cfg.woundPenalties && hasPart(p, 'brazo') ? 1 : 0); }
  // Valor efectivo de la mano frente a sorpresa (torso y baba restan)
  function surpriseHand(p, cfg) {
    let n = p.hand.length;
    if (cfg.woundPenalties && hasPart(p, 'torso')) n -= 1;
    if (p.slime) n -= 1;
    return n;
  }

  DN.Players = {
    CHARACTERS: CHARACTERS, CHARACTER_ORDER: CHARACTER_ORDER, BODY_PARTS: BODY_PARTS,
    PART_NAMES: PART_NAMES, PART_EFFECTS: PART_EFFECTS,
    handSize: handSize, moveCost: moveCost, shootCost: shootCost, surpriseHand: surpriseHand, hasPart: hasPart
  };
})(typeof window !== 'undefined' ? window : globalThis);
