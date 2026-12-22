/* Blakpine Wood — acciones legendarias (5e 2014). Exclusivo del modo D&D. Puro: lee el texto del SRD y decide;
 * no tira dados ni toca el estado, eso lo hace el motor.
 *
 * Una criatura legendaria tiene 3 puntos. Al terminar el turno de OTRA criatura puede gastar 1, 2 o 3 en una
 * opción (una sola cada vez) y los recupera al empezar su turno. No puede si está incapacitada o sorprendida.
 *
 * rows(actor, texts, Kit) -> opciones [{id, label, cost, kind, …}]
 *   kind: strike (un ataque suyo) · use (salvación, área o mirada) · move · blink · heal · spell · detect · dm (la lleva el DM)
 * left(actor) -> puntos que le quedan
 * pick(options, {points, turns, last}) -> la opción que conviene ahora, o null si es mejor guardar los puntos */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndLegendary = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const POINTS = 3, plain = t => String(t).replace(/\s*\([^)]*\)/g, '').trim(), feet = t => Math.round(Number(String(t).replace(',', '.')) / .3), cache = new Map();

  // El texto del SRD junta a veces dos opciones en una («…o usa lanzar.\nTormenta de relámpagos (cuesta 2 acciones).El kraken…»).
  function split(list) {
    return (list || []).flatMap(([title, text]) => { const [first, ...rest] = String(text).split('\n'); return [[title, first], ...rest.map(t => /^([^.(]+(?:\([^)]*\))?)\.\s*(.*)$/s.exec(t)).filter(Boolean).map(m => [m[1], m[2]])]; });
  }
  function read(title, text, actor, book, Kit) {
    const row = {label: plain(title), text, cost: Number(/cuesta (\d) acciones/i.exec(title)?.[1]) || 1}, t = text.toLowerCase(), actions = actor.actions || [];
    const named = actions.map(a => ({a, name: plain(book?.actions?.[a.id]?.[0] || a.originalName).toLowerCase()})).filter(x => !/^ataque múltiple|^multiattack/.test(x.name) && t.includes(x.name));
    if (/realiza una prueba de sabiduría \(percepción\)/.test(t)) return {...row, kind: 'detect'};
    if (/lanza un truco/.test(t)) return {...row, kind: 'spell', cantrip: true}; if (/lanza un conjuro/.test(t)) return {...row, kind: 'spell'};
    if (/se teletransporta/.test(t)) return {...row, kind: 'blink', range: feet(/hasta (\d+(?:,\d+)?) m/.exec(t)?.[1] || 36)};
    if (/torbellino de arena, se desplaza hasta (\d+)/.test(t)) return {...row, kind: 'move', feet: feet(/se desplaza hasta (\d+)/.exec(t)[1]), sly: true};
    if (/se mueve hasta/.test(t)) return {...row, kind: 'move', share: /la mitad de su velocidad/.test(t) ? .5 : 1, sly: /sin provocar/.test(t)};
    const heal = /recupera mágicamente \d+ \((\d+d\d+(?: ?[+-] ?\d+)?)\) puntos de golpe/.exec(t); if (heal) return {...row, kind: 'heal', dice: heal[1].replace(/\s/g, '')};
    const strikes = named.filter(x => Number.isFinite(x.a.attack_bonus)).map(x => x.a.id), uses = named.filter(x => !Number.isFinite(x.a.attack_bonus)).map(x => x.a.id);
    if (/^(?!todas).*?(?:realiza un ataque|utiliza|usa) /.test(t) && (strikes.length || uses.length)) return {...row, kind: 'strike', strikes, uses, ...(/^vampire/.test(actor.bestiaryId) && /mordisco/.test(t) ? {held: true} : {})};
    const save = /finalicen? su turno|terminen su turno/.test(t) ? null : Kit?.parse(text); if (save) return {...row, kind: 'use', save: {...save, half: /mitad del daño/.test(t), magic: /mágic/.test(t), ...(/restablecimiento/.test(t) ? {rounds: 100, repeat: false} : {})}, ...(/volar hasta la mitad de su velocidad/.test(t) ? {then: .5} : {})};
    return {...row, kind: 'dm'};
  }
  function rows(actor, texts, Kit) {
    const id = actor?.bestiaryId, book = texts?.[id]; if (!book?.legendary?.length) return [];
    if (!cache.has(id)) cache.set(id, Object.freeze(split(book.legendary).map(([title, text], i) => Object.freeze({id: 'legend-' + i, ...read(title, text, actor, book, Kit)})))); return cache.get(id);
  }
  const left = actor => Math.max(0, POINTS - (actor?.legendSpent || 0));

  /* ¿Qué conviene? options: [{id, cost, value}] con el provecho de usarla AHORA; turns: cuántos turnos ajenos quedan
   * antes del suyo, contando este. Reparte los puntos para sacarles el mayor provecho y no repite siempre lo mismo. */
  function pick(options, {points = POINTS, turns = 1, last = null} = {}) {
    const list = options.filter(o => o.cost <= points && o.value > .5).map(o => ({...o, value: o.id === last ? o.value * .7 : o.value})); if (!list.length) return null;
    const memo = new Map(), best = (t, p) => { if (t <= 0 || p <= 0) return 0; const k = t * 10 + p; if (memo.has(k)) return memo.get(k); const v = Math.max(best(t - 1, p), ...list.filter(o => o.cost <= p).map(o => o.value + best(t - 1, p - o.cost))); memo.set(k, v); return v; };
    const now = list.map(o => ({o, v: o.value + best(turns - 1, points - o.cost)})).sort((a, b) => b.v - a.v || b.o.value - a.o.value)[0];
    return now.v + 1e-9 >= best(turns - 1, points) ? now.o : null;
  }

  /* Resistencia legendaria: ¿gasta una en esta salvación fallada?
   * stakes: {spellId, level, damage (PG medios), minor}; hp y maxHp de la criatura; left: usos que le quedan. */
  const MINOR = ['bane', 'faerie-fire', 'vicious-mockery', 'dissonant-whispers', 'thunderwave', 'ray-of-sickness'];
  function resist({ability, stakes = null, hp = 1, maxHp = 1, int = 10, left: uses = 0}) {
    if (uses <= 0 || stakes?.level === 0) return false; const damage = stakes?.damage || 0;
    // Quien es listo no gasta una en un conjuro menor; una bestia no distingue.
    if (int >= 8 && stakes && MINOR.includes(stakes.spellId) && damage < hp) return false;
    if (damage > 0) return damage >= hp || damage >= maxHp * (uses > 1 ? .14 : .22);
    return stakes ? true : ['wis', 'con', 'int', 'cha'].includes(ability);
  }
  return Object.freeze({POINTS, rows, left, pick, resist});
});
