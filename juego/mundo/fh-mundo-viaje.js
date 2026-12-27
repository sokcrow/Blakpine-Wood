/* Rutas dirigidas y jornadas. Compatibles con mapas crudos o índices de FHMundoMapa. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-mapa.js'));
  else root.FHMundoViaje = factory(root.FHMundoMapa);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Mapa) {
  'use strict';
  const EPS = 1e-9;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function search(start, adjacent, done = () => false) {
    const heap = [], days = new Map([[start, 0]]), prior = new Map();
    function push(item) {
      let i = heap.length;
      heap.push(item);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent].cost <= item.cost) break;
        heap[i] = heap[parent];
        i = parent;
      }
      heap[i] = item;
    }
    function pop() {
      const top = heap[0], last = heap.pop();
      if (!heap.length) return top;
      let i = 0;
      while (2 * i + 1 < heap.length) {
        let child = 2 * i + 1;
        if (child + 1 < heap.length && heap[child + 1].cost < heap[child].cost) child++;
        if (last.cost <= heap[child].cost) break;
        heap[i] = heap[child];
        i = child;
      }
      heap[i] = last;
      return top;
    }
    push({id: start, cost: 0});
    while (heap.length) {
      const {id, cost} = pop();
      if (cost !== days.get(id)) continue;
      if (done(id)) return {days, prior, reached: id};
      for (const step of adjacent(id)) {
        const next = cost + step.days;
        if (next >= (days.get(step.to) ?? Infinity)) continue;
        prior.set(step.to, step);
        days.set(step.to, next);
        push({id: step.to, cost: next});
      }
    }
    return {days, prior, reached: null};
  }

  function createRouter(worldMap, {canTraverse = () => true} = {}) {
    const map = worldMap.nodeById instanceof Map ? worldMap : Mapa.build(worldMap);
    const forward = new Map(), reverse = new Map();
    for (const id of map.nodeById.keys()) {
      forward.set(id, []);
      reverse.set(id, []);
    }
    for (const [from, neighbors] of map.edgesByNode) for (const {nodeId: to, edge, travelDays} of neighbors) {
      if (!canTraverse(map.nodeById.get(from), map.nodeById.get(to), edge)) continue;
      const step = {from, to, days: travelDays, edge};
      forward.get(from).push(step);
      reverse.get(to).push({...step, to: from, from: to, original: step});
    }

    // Un único recorrido inverso desde todas las ciudades respeta carriles y cierres.
    const cities = Array.from(map.nodeById.values()).filter(node => node.type === 'ciudad');
    const source = Symbol();
    const closest = search(source, id => id === source
      ? cities.map(city => ({to: city.id, days: 0})) : reverse.get(id)).days;
    const closestCityDays = id => closest.get(id) ?? null;

    function describe(from, to, steps) {
      const stops = [];
      const legs = steps.map(({from: origin, to: destination, days, edge}) => {
        const pins = origin === edge.from ? edge.waypoints || [] : (edge.waypoints || []).slice().reverse();
        const waypoints = [...new Set(pins)].filter(id => id !== origin && id !== destination && map.nodeById.get(id).type === 'posta');
        const posts = [...waypoints, ...(map.nodeById.get(destination).type === 'posta' ? [destination] : [])];
        stops.push(...posts);
        return {edgeId: edge.id, from: origin, to: destination, travelDays: days,
          distanceKm: edge.distanceKm ?? null, risk: edge.risk ?? 0, posts, intermediatePosts: waypoints,
          canReturn: forward.get(destination).some(step => step.to === origin && step.edge.id === edge.id)};
      });
      const distanceKm = legs.some(leg => leg.distanceKm === null)
        ? null : legs.reduce((sum, leg) => sum + leg.distanceKm, 0);
      return {from, to, legs, stops, distanceKm, travelDays: legs.reduce((sum, leg) => sum + leg.travelDays, 0)};
    }
    function findDestination(from, accepts, canPass) {
      if (!forward.has(from)) return null;
      const adjacent = id => canPass ? forward.get(id).filter(step => canPass(step.to)) : forward.get(id);
      const {prior, reached} = search(from, adjacent, accepts);
      if (reached === null) return null;
      const steps = [];
      for (let id = reached; id !== from;) {
        const step = prior.get(id);
        steps.push(step);
        id = step.from;
      }
      return describe(from, reached, steps.reverse());
    }
    function findRoute(from, to) {
      return forward.has(to) ? findDestination(from, id => id === to) : null;
    }
    function findOrigin(to, isOrigin) {
      if (!reverse.has(to)) return null;
      const {prior, reached} = search(to, id => reverse.get(id), id => id !== to && isOrigin(id));
      if (reached === null) return null;
      const steps = [];
      for (let id = reached; id !== to;) {
        const step = prior.get(id);
        steps.push(step.original);
        id = step.from;
      }
      return describe(reached, to, steps);
    }

    return {map, findRoute, findDestination, findOrigin, closestCityDays};
  }

  function incidentChance(risk, cityDays, danger = 0, duration = 1) {
    const remoteness = cityDays === null ? 1 : clamp(cityDays / 8, 0, 1);
    const daily = clamp(risk * 0.35 + remoteness * 0.14 + danger * 0.025, 0, 0.75);
    return 1 - (1 - daily) ** duration;
  }

  function startTravel(route) {
    return {legIndex: 0, legDays: 0, at: route.from, status: route.legs.length ? 'en_transito' : 'llegada'};
  }

  // Cada jornada concede 1 día de marcha. Llegar a una posta cierra la jornada.
  // Los waypoints de una arista sin subdividir se reparten uniformemente por el tramo.
  function advanceTravelDay(route, progress, {random = Math.random, cityDays = () => null, danger = () => 0} = {}) {
    const next = {...progress}, events = [];
    if (next.status === 'llegada' || next.status === 'perdida') return {progress: next, events};
    if (next.status === 'retrasada') {
      next.status = 'en_transito';
      return {progress: next, events};
    }

    let remaining = 1;
    while (remaining > EPS && next.legIndex < route.legs.length) {
      if (next.legDays <= EPS) next.at = route.legs[next.legIndex].from;
      const leg = route.legs[next.legIndex], stopCount = leg.intermediatePosts.length;
      const stepDays = leg.travelDays / (stopCount + 1);
      const reached = Math.min(stopCount, Math.floor((next.legDays + EPS) / stepDays));
      const checkpoint = reached === stopCount ? leg.travelDays : stepDays * (reached + 1);
      const duration = Math.min(remaining, checkpoint - next.legDays);
      const midpoint = next.legDays + duration / 2;
      const onward = (cityDays(leg.to) ?? Infinity) + leg.travelDays - midpoint;
      const back = leg.canReturn ? (cityDays(leg.from) ?? Infinity) + midpoint : Infinity;
      const distance = Math.min(onward, back);
      const chance = incidentChance(leg.risk, Number.isFinite(distance) ? distance : null, danger(leg), duration);
      if (random() < chance) {
        next.status = random() < 0.14 + 0.28 * leg.risk ? 'perdida' : 'retrasada';
        events.push({type: next.status, edgeId: leg.edgeId});
        return {progress: next, events};
      }
      next.legDays += duration;
      next.at = null;
      remaining -= duration;
      if (next.legDays >= leg.travelDays - EPS) {
        next.at = leg.to;
        next.legIndex++;
        next.legDays = 0;
        if (next.legIndex === route.legs.length) next.status = 'llegada';
        if (leg.posts.includes(leg.to)) {
          events.push({type: 'posta', nodeId: leg.to});
          break;
        }
      } else if (next.legDays >= checkpoint - EPS) {
        next.at = leg.intermediatePosts[reached];
        events.push({type: 'posta', nodeId: next.at});
        break;
      }
    }
    return {progress: next, events};
  }

  return Object.freeze({createRouter, incidentChance, startTravel, advanceTravelDay});
});
