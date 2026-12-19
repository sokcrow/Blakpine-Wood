/* Deriva Negra — tablero: salas, pasillos y numeración de pasillos. */
(function (g) {
  'use strict';
  const DN = g.DN = g.DN || {};

  // Tipos de sala y su función
  const ROOM_TYPES = {
    hibernacion:    { name: 'Hibernación',    desc: 'Cápsulas de sueño. Punto de inicio; permite hibernar en la zona azul.', fixed: true },
    cabina:         { name: 'Cabina',         desc: 'Consultar o fijar las coordenadas de navegación.', fixed: true },
    motor1:         { name: 'Motor 1',        desc: 'Inspeccionar, reparar o sabotear el motor 1.', fixed: true },
    motor2:         { name: 'Motor 2',        desc: 'Inspeccionar, reparar o sabotear el motor 2.', fixed: true },
    motor3:         { name: 'Motor 3',        desc: 'Inspeccionar, reparar o sabotear el motor 3.', fixed: true },
    evacA:          { name: 'Evacuación A',   desc: 'Cápsula de escape A.', fixed: true },
    evacB:          { name: 'Evacuación B',   desc: 'Cápsula de escape B.', fixed: true },
    generador:      { name: 'Generador',      desc: 'Activar o detener la autodestrucción.' },
    comunicaciones: { name: 'Comunicaciones', desc: 'Enviar una señal de emergencia.' },
    almacen:        { name: 'Almacén',        desc: 'Rebuscar entre los suministros (2 objetos).' },
    armeria:        { name: 'Armería',        desc: 'Recargar el arma al máximo.' },
    urgencias:      { name: 'Urgencias',      desc: 'Curar heridas leves y tratar una grave.' },
    cirugia:        { name: 'Cirugía',        desc: 'Extraer larvas y limpiar toda contaminación (duele).' },
    laboratorio:    { name: 'Laboratorio',    desc: 'Analizar las cartas de contaminación.' },
    nido:           { name: 'Nido',           desc: 'Destruir huevos de intruso.' },
    duchas:         { name: 'Duchas',         desc: 'Eliminar la baba.' }
  };

  // Posiciones (coordenadas lógicas del lienzo 1400×900)
  const SLOTS = {
    m1:  { x: 130,  y: 190, fixed: 'motor1' },
    m2:  { x: 130,  y: 450, fixed: 'motor2' },
    m3:  { x: 130,  y: 710, fixed: 'motor3' },
    s1:  { x: 405,  y: 110 },
    s2:  { x: 405,  y: 330 },
    s3:  { x: 405,  y: 570 },
    s4:  { x: 405,  y: 790 },
    evA: { x: 700,  y: 110, fixed: 'evacA' },
    hib: { x: 700,  y: 450, fixed: 'hibernacion' },
    evB: { x: 700,  y: 790, fixed: 'evacB' },
    s5:  { x: 995,  y: 110 },
    s6:  { x: 995,  y: 330 },
    s7:  { x: 995,  y: 570 },
    s8:  { x: 995,  y: 790 },
    s9:  { x: 1270, y: 170 },
    cab: { x: 1270, y: 520, fixed: 'cabina' }
  };
  const ROOM_W = 196, ROOM_H = 124;
  const RANDOM_TYPES = ['generador', 'comunicaciones', 'almacen', 'armeria', 'urgencias', 'cirugia', 'laboratorio', 'nido', 'duchas'];

  const EDGES = [
    ['m1', 's1'], ['m1', 's2'], ['m2', 's2'], ['m2', 's3'], ['m3', 's3'], ['m3', 's4'],
    ['s1', 'evA'], ['s1', 's2'], ['s2', 'hib'], ['s3', 'hib'], ['s3', 's4'], ['s4', 'evB'],
    ['evA', 's5'], ['evB', 's8'], ['hib', 's6'], ['hib', 's7'], ['s5', 's6'], ['s5', 's9'],
    ['s6', 's7'], ['s6', 'cab'], ['s7', 's8'], ['s7', 'cab'], ['s8', 'cab'], ['s9', 'cab']
  ];

  // Numeración de pasillos 1..4 de modo que en cada sala los números no se repitan
  function numberCorridors() {
    const nums = new Array(EDGES.length).fill(0);
    function ok(i, n) {
      const [a, b] = EDGES[i];
      for (let j = 0; j < EDGES.length; j++) {
        if (j === i || nums[j] !== n) continue;
        const e = EDGES[j];
        if (e[0] === a || e[1] === a || e[0] === b || e[1] === b) return false;
      }
      return true;
    }
    function solve(i) {
      if (i === EDGES.length) return true;
      for (let n = 1; n <= 4; n++) {
        if (ok(i, n)) { nums[i] = n; if (solve(i + 1)) return true; nums[i] = 0; }
      }
      return false;
    }
    if (!solve(0)) throw new Error('No se pudo numerar los pasillos');
    return nums;
  }
  const NUMS = numberCorridors();
  const CORRIDORS = EDGES.map(function (e, i) { return { id: 'c' + i, a: e[0], b: e[1], num: NUMS[i] }; });

  function corridorsOf(slot) { return CORRIDORS.filter(function (c) { return c.a === slot || c.b === slot; }); }
  function other(c, slot) { return c.a === slot ? c.b : c.a; }
  function corridorBetween(a, b) {
    return CORRIDORS.find(function (c) { return (c.a === a && c.b === b) || (c.a === b && c.b === a); }) || null;
  }
  function corridorById(id) { return CORRIDORS.find(function (c) { return c.id === id; }) || null; }
  function corridorByNum(slot, num) {
    return corridorsOf(slot).find(function (c) { return c.num === num; }) || null;
  }
  function neighbors(slot) { return corridorsOf(slot).map(function (c) { return other(c, slot); }); }

  // Distancias por BFS respetando puertas cerradas opcionalmente
  function bfs(from, passable) {
    const dist = {}; const prev = {};
    dist[from] = 0; const q = [from];
    while (q.length) {
      const cur = q.shift();
      corridorsOf(cur).forEach(function (c) {
        const nx = other(c, cur);
        if (dist[nx] !== undefined) return;
        if (passable && !passable(c)) return;
        dist[nx] = dist[cur] + 1; prev[nx] = cur; q.push(nx);
      });
    }
    return { dist: dist, prev: prev };
  }

  DN.Board = {
    ROOM_TYPES: ROOM_TYPES, SLOTS: SLOTS, ROOM_W: ROOM_W, ROOM_H: ROOM_H,
    RANDOM_TYPES: RANDOM_TYPES, CORRIDORS: CORRIDORS,
    WIDTH: 1400, HEIGHT: 900,
    corridorsOf: corridorsOf, other: other, corridorBetween: corridorBetween,
    corridorById: corridorById, corridorByNum: corridorByNum, neighbors: neighbors, bfs: bfs,
    slotIds: Object.keys(SLOTS)
  };
})(typeof window !== 'undefined' ? window : globalThis);
