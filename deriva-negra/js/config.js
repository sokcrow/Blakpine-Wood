/* Deriva Negra — parámetros de partida.
 * Todos los valores marcados como «propuesta» completan reglas que el
 * material de referencia no especifica y pueden ajustarse libremente. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  DN.CONFIG = {
    version: 1,
    minPlayers: 1,
    maxPlayers: 5,

    clockRounds: 15,            // duración del reloj de la nave
    hibernationLastRounds: 8,   // zona azul: últimas N rondas
    selfDestructRounds: 5,      // cuenta atrás de autodestrucción
    deckSize: 10,               // cartas del mazo personal
    handSize: 5,                // tamaño de mano
    actionsPerTurn: 2,          // acciones por intervención
    ammoStart: 6,               // munición inicial
    podCount: 2,                // cápsulas de escape (una por sala de evacuación)
    podCapacity: 2,             // plazas por cápsula
    enginesRequired: 2,         // motores necesarios para el salto
    maxFire: 8,                 // marcadores de fuego disponibles
    maxMalfunction: 8,          // marcadores de avería disponibles
    inventoryMax: 4,            // objetos que puede llevar un tripulante
    woundPenalties: true,       // penalizaciones por parte del cuerpo (opcional)
    unlockPodsOnSelfDestruct: true, // propuesta: la autodestrucción también libera las cápsulas
    larvaDeathAtEnd: true,      // propuesta: una larva sin extraer mata al final
    nestEggs: 5,                // huevos del nido

    // Costes en cartas (moverse y usar sala vienen del vídeo; el resto son propuesta)
    costs: {
      move: 1, room: 2, inspect: 1, shoot: 1, melee: 1, search: 1,
      door: 1, repair: 2, extinguish: 1
    },

    // Bolsa de intrusos
    bag: { blank: 1, larva: 4, adult: 3, adultPerPlayer: 1, queen: 1 },
    // Números de sorpresa posibles por tipo de ficha
    surprise: { larva: [1, 2, 2], adult: [2, 3, 3, 4], queen: [4] },
    // Resultado al extraer cada ficha en la fase de la nave (configurable)
    //  addAdult  -> se devuelve y se añade un adulto a la bolsa
    //  evolve    -> la larva se sustituye por un adulto
    //  noiseAll  -> todos los jugadores activos tiran ruido
    //  nestSpawn -> aparece en el nido si está descubierto y vacío; si no, ruido general
    bagResults: { blank: 'addAdult', larva: 'evolve', adult: 'noiseAll', queen: 'nestSpawn' },

    // Dados
    noiseDie: ['1', '1', '2', '2', '3', '3', '4', '4', 'peligro', 'silencio'],
    combatDie: ['fallo', 'fallo', 'pequeña', 'pequeña', 'impacto', 'doble'],
    meleeDie: ['fallo', 'fallo', 'fallo', 'impacto', 'impacto', 'impacto'],
    // Cartas de resistencia (número = heridas necesarias; «retirada» = huye)
    resistance: [2, 3, 3, 4, 4, 4, 5, 5, 6, 'retirada', 'retirada'],
    queenResistBonus: 2,
    // Mazo de contaminación compartido
    contamination: { clean: 16, infected: 8 },

    // Red
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],

    // Presentación
    tokenSpeed: 520 // px lógicos por segundo en la interpolación
  };

  // Rutas de sprites. Reemplaza los PNG sin tocar la lógica; si alguno no
  // carga, el renderizador dibuja una versión provisional por código.
  DN.ASSETS = {
    characters: {
      comandante: 'assets/characters/comandante.png',
      ingeniero: 'assets/characters/ingeniero.png',
      medica: 'assets/characters/medica.png',
      guardia: 'assets/characters/guardia.png',
      navegante: 'assets/characters/navegante.png'
    },
    monsters: {
      larva: 'assets/monsters/larva.png',
      adult: 'assets/monsters/adulto.png',
      queen: 'assets/monsters/reina.png'
    },
    icons: {
      corpse: 'assets/icons/cadaver.png',
      fire: 'assets/icons/fuego.png',
      malf: 'assets/icons/averia.png',
      noise: 'assets/icons/ruido.png',
      slime: 'assets/icons/baba.png',
      doorOpen: 'assets/icons/puerta_abierta.png',
      doorClosed: 'assets/icons/puerta_cerrada.png',
      doorBroken: 'assets/icons/puerta_destruida.png',
      pod: 'assets/icons/capsula.png',
      egg: 'assets/icons/huevo.png',
      hidden: 'assets/rooms/desconocida.png'
    },
    rooms: {
      hibernacion: 'assets/rooms/hibernacion.png',
      cabina: 'assets/rooms/cabina.png',
      motor1: 'assets/rooms/motor1.png',
      motor2: 'assets/rooms/motor2.png',
      motor3: 'assets/rooms/motor3.png',
      generador: 'assets/rooms/generador.png',
      comunicaciones: 'assets/rooms/comunicaciones.png',
      almacen: 'assets/rooms/almacen.png',
      armeria: 'assets/rooms/armeria.png',
      urgencias: 'assets/rooms/urgencias.png',
      cirugia: 'assets/rooms/cirugia.png',
      laboratorio: 'assets/rooms/laboratorio.png',
      nido: 'assets/rooms/nido.png',
      duchas: 'assets/rooms/duchas.png',
      evacA: 'assets/rooms/evacuacion_a.png',
      evacB: 'assets/rooms/evacuacion_b.png'
    }
  };

  // Ajustes guardados por el usuario (pantalla Configuración)
  DN.loadUserConfig = function () {
    try {
      const raw = g.localStorage && g.localStorage.getItem('deriva-negra-config');
      if (!raw) return {};
      return JSON.parse(raw) || {};
    } catch (e) { return {}; }
  };
  DN.saveUserConfig = function (obj) {
    try { g.localStorage.setItem('deriva-negra-config', JSON.stringify(obj)); } catch (e) { /* sin almacenamiento */ }
  };
  // Mezcla CONFIG con los ajustes de partida elegidos
  DN.buildConfig = function (overrides) {
    const c = JSON.parse(JSON.stringify(DN.CONFIG));
    const o = overrides || {};
    ['clockRounds', 'hibernationLastRounds', 'selfDestructRounds', 'handSize', 'ammoStart', 'woundPenalties'].forEach(function (k) {
      if (o[k] !== undefined && o[k] !== null && o[k] !== '') c[k] = typeof c[k] === 'boolean' ? !!o[k] : Number(o[k]);
    });
    if (c.hibernationLastRounds > c.clockRounds) c.hibernationLastRounds = c.clockRounds;
    return c;
  };
})(typeof window !== 'undefined' ? window : globalThis);
