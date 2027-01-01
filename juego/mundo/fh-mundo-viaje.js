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

  // Viaje métrico v1. La firma vincula el progreso a los datos de la ruta.
  // polyline: [{x, z}, ...] en metros. checkpoints: [{id, legIndex, metersInLeg}].
  // Un vértice se guarda al inicio del tramo siguiente, incluida la llegada.
  function requireHex(condition, field) {
    if (!condition) throw new RangeError('Viaje hex inválido: ' + field);
  }

  function hexGeometry(route) {
    requireHex(route?.version === 1 && typeof route.id === 'string' && route.id.trim(), 'route');
    const points = route.polyline;
    requireHex(Array.isArray(points) && points.length >= 2, 'polyline');
    const lengths = [];
    for (const [i, point] of points.entries()) {
      requireHex(Number.isFinite(point?.x) && Number.isFinite(point.z), 'x/z');
      if (i === 0) continue;
      const previous = points[i - 1];
      const length = Math.hypot(point.x - previous.x, point.z - previous.z);
      requireHex(Number.isFinite(length) && length > 0, 'longitud');
      lengths.push(length);
    }

    const {checkpoints = []} = route;
    requireHex(Array.isArray(checkpoints), 'checkpoints');
    const ids = new Set();
    const stops = [];
    for (const checkpoint of checkpoints) {
      const {id, legIndex, metersInLeg} = checkpoint || {};
      requireHex(typeof id === 'string' && id.trim() && !ids.has(id), 'checkpoint.id');
      ids.add(id);
      requireHex(Number.isInteger(legIndex) && legIndex >= 0 && legIndex < lengths.length &&
        Number.isFinite(metersInLeg) && metersInLeg >= 0 && metersInLeg <= lengths[legIndex],
        'checkpoint');
      const stop = metersInLeg === lengths[legIndex]
        ? {id, legIndex: legIndex + 1, metersInLeg: 0} : {id, legIndex, metersInLeg};
      const previous = stops.at(-1) || {legIndex: 0, metersInLeg: 0};
      requireHex(isAhead(stop, previous), 'orden de checkpoints');
      stops.push(stop);
    }
    // Tuplas en orden fijo, sin redondear ni depender del orden de las claves del DTO.
    const routeBinding = JSON.stringify([route.version, route.id,
      points.map(({x, z}) => [x, z]),
      checkpoints.map(({id, legIndex, metersInLeg}) => [id, legIndex, metersInLeg])]);
    return {lengths, stops, routeBinding};
  }

  function isAhead(a, b) {
    return a.legIndex > b.legIndex || (a.legIndex === b.legIndex && a.metersInLeg > b.metersInLeg);
  }

  function startHexTravel(route) {
    const {routeBinding} = hexGeometry(route);
    return {version: 1, routeId: route.id, routeBinding, resolvedCount: 0, legIndex: 0, metersInLeg: 0,
      elapsedMinutes: 0, status: 'moving', pendingEventId: null};
  }

  function terrainSpans(cost, lengths) {
    requireHex(cost?.policyId === 'eirden-terrain-cost-v1' && lengths.length === 1, 'terrainCost');
    const {segments, lengthMeters, effectiveMeters} = cost;
    requireHex(Array.isArray(segments) && segments.length > 0 && segments.length <= 4096, 'segments');
    const positive = value => Number.isFinite(value) && value > 0;
    const matches = (value, expected) => positive(value) && Math.abs(value - expected) <= 1e-7;
    requireHex(matches(lengthMeters, lengths[0]), 'lengthMeters');

    const spans = [];
    let end = 0, effort = 0, normalizedEffort = 0;
    for (const segment of segments) {
      const {lengthMeters: length, coefficient, effectiveMeters: effective} = segment || {};
      requireHex(positive(length) && (coefficient === 1 || coefficient === 2), 'segment');
      requireHex(matches(effective, length * coefficient), 'segment.effectiveMeters');
      const sum = end + length;
      requireHex(sum > end, 'precisión de segmento');
      // La geometría fija la llegada incluso si la suma difiere por unos ulps.
      const boundary = spans.length + 1 === segments.length ? lengths[0] : sum;
      requireHex(boundary > end, 'orden de segmentos');
      const normalized = (boundary - end) * coefficient;
      requireHex(matches(effective, normalized), 'segment.effectiveMeters');
      normalizedEffort += normalized;
      effort += length * coefficient;
      spans.push({end: boundary, coefficient});
      end = sum;
    }
    requireHex(matches(end, lengths[0]) && matches(end, lengthMeters), 'segments.lengthMeters');
    requireHex(matches(effectiveMeters, effort) && matches(effectiveMeters, normalizedEffort), 'effectiveMeters');
    return spans;
  }

  // move requiere minutes, pace, terrainFactor (1 con terrainCost) y mountFactor (1 sin montura).
  // camp/rest reciben minutes. resolve recibe checkpointId y no consume tiempo.
  function advanceHexTravel(route, progress, action, terrainCost = undefined) {
    const {lengths, stops, routeBinding} = hexGeometry(route);
    const spans = terrainCost === undefined ? null : terrainSpans(terrainCost, lengths);
    requireHex(progress?.version === 1 && progress.routeId === route.id, 'version/routeId');
    requireHex(progress.routeBinding === routeBinding, 'routeBinding');
    let {legIndex, metersInLeg, elapsedMinutes, pendingEventId, resolvedCount} = progress;
    requireHex(Number.isInteger(resolvedCount) && resolvedCount >= 0 && resolvedCount <= stops.length,
      'resolvedCount');
    requireHex(Number.isInteger(legIndex) && legIndex >= 0 && legIndex <= lengths.length &&
      Number.isFinite(metersInLeg) && metersInLeg >= 0 &&
      (legIndex === lengths.length ? metersInLeg === 0 : metersInLeg < lengths[legIndex]) &&
      Number.isFinite(elapsedMinutes) && elapsedMinutes >= 0, 'progress');

    function status() {
      if (pendingEventId !== null) return 'pending';
      return legIndex === lengths.length ? 'arrived' : 'moving';
    }
    const previous = stops[resolvedCount - 1];
    const stop = stops[resolvedCount];
    requireHex(!previous || !isAhead(previous, progress), 'checkpoint resuelto');
    if (pendingEventId === null) {
      requireHex(!stop || isAhead(stop, progress), 'checkpoint sin resolver');
    } else {
      requireHex(stop && stop.id === pendingEventId && stop.legIndex === legIndex &&
        stop.metersInLeg === metersInLeg, 'pendingEventId');
    }
    requireHex(progress.status === status(), 'status');

    function validateTime() {
      let meters = metersInLeg;
      for (let i = 0; i < legIndex; i++) meters += lengths[i];
      if (spans) {
        const traveled = meters;
        meters = 0;
        let start = 0;
        for (const {end, coefficient} of spans) {
          meters += (Math.min(end, traveled) - start) * coefficient;
          if (traveled <= end) break;
          start = end;
        }
      }
      const minimum = meters / (4 * 1609.344 / 60 * 10);
      // Margen relativo para la suma de tramos y los avances fraccionarios.
      requireHex(Number.isFinite(meters) && (meters === 0 ||
        (elapsedMinutes > 0 && minimum - elapsedMinutes <= minimum * 1e-10)), 'elapsedMinutes');
    }
    validateTime();

    const {type, minutes, pace, terrainFactor, mountFactor} = action || {};
    const events = [];
    let consumedMinutes = 0, remainingMinutes = 0, distanceMeters = 0;
    if (type === 'resolve') {
      requireHex(pendingEventId !== null && action.checkpointId === pendingEventId, 'checkpointId');
      pendingEventId = null;
      resolvedCount++;
    } else {
      requireHex(Number.isFinite(minutes) && minutes >= 0, 'minutes');
      if (type === 'camp' || type === 'rest') {
        consumedMinutes = minutes;
      } else {
        requireHex(type === 'move', 'action');
        const mph = pace === 'slow' ? 2 : pace === 'normal' ? 3 : pace === 'fast' ? 4 : 0;
        requireHex(mph > 0, 'pace');
        requireHex(spans ? terrainFactor === 1 :
          Number.isFinite(terrainFactor) && terrainFactor > 0 && terrainFactor <= 1, 'terrainFactor');
        requireHex(Number.isFinite(mountFactor) && mountFactor > 0 && mountFactor <= 10, 'mountFactor');
        const baseSpeed = mph * 1609.344 / 60 * terrainFactor * mountFactor;
        requireHex(baseSpeed > 0, 'velocidad');
        remainingMinutes = minutes;
        let spanIndex = 0;
        while (remainingMinutes > 0 && pendingEventId === null && legIndex < lengths.length) {
          let target = stop?.legIndex === legIndex ? stop.metersInLeg : lengths[legIndex];
          let speed = baseSpeed;
          if (spans) {
            while (spans[spanIndex].end <= metersInLeg) spanIndex++;
            const span = spans[spanIndex];
            target = Math.min(target, span.end);
            speed /= span.coefficient;
            requireHex(speed > 0, 'velocidad');
          }
          const distance = target - metersInLeg;
          const duration = distance / speed;
          const tolerance = 8 * Number.EPSILON * remainingMinutes;
          if (duration - remainingMinutes > tolerance) {
            const budget = remainingMinutes * speed;
            requireHex(metersInLeg + budget > metersInLeg, 'precisión de avance');
            metersInLeg += budget;
            distanceMeters += budget;
            consumedMinutes = minutes;
            remainingMinutes = 0;
            break;
          }
          if (Math.abs(duration - remainingMinutes) <= tolerance) {
            consumedMinutes = minutes;
            remainingMinutes = 0;
          } else {
            consumedMinutes += duration;
            remainingMinutes -= duration;
          }
          distanceMeters += distance;
          metersInLeg = target;
          if (metersInLeg === lengths[legIndex]) {
            legIndex++;
            metersInLeg = 0;
          }
          if (stop && stop.legIndex === legIndex && stop.metersInLeg === metersInLeg) {
            pendingEventId = stop.id;
            events.push({type: 'checkpoint', id: stop.id});
          }
        }
      }
    }
    elapsedMinutes += consumedMinutes;
    requireHex(Number.isFinite(elapsedMinutes) && Number.isFinite(distanceMeters), 'avance');
    validateTime();
    const {x, z} = route.polyline[legIndex];
    const position = {x, z};
    if (metersInLeg > 0) {
      const end = route.polyline[legIndex + 1];
      const fraction = metersInLeg / lengths[legIndex];
      position.x += (end.x - x) * fraction;
      position.z += (end.z - z) * fraction;
    }
    return {
      progress: {version: 1, routeId: route.id, routeBinding, resolvedCount,
        legIndex, metersInLeg, elapsedMinutes, status: status(), pendingEventId},
      position, distanceMeters, consumedMinutes, remainingMinutes, events
    };
  }

  return Object.freeze({createRouter, incidentChance, startTravel, advanceTravelDay, startHexTravel, advanceHexTravel});
});
