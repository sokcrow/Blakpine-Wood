/* Plan semántico. Las zonas y los rangos son propuestas, no altas de personal ni de mobiliario. */
(function(root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FHMundoCuartel = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function() {
  'use strict';

  const kinds = new Map([
    ['villa', 'militia'], ['pueblo', 'guardhouse'],
    ['ciudad', 'barracks'], ['metropoli', 'barracks'], ['metrópoli', 'barracks']
  ]);
  const posts = new Set(['cuartel', 'guardhouse', 'barracks', 'puesto']);
  const fields = ['id', 'home', 'bed', 'watch', 'beingId', 'rango', 'soul', 'day'];
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const validId = value => typeof value === 'string' && value.trim() !== '' && value === value.trim();
  const count = value => Number.isSafeInteger(value) && value >= 0;
  const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

  function failure(reason) {
    return {ok:false, facilityKind:null, capacity:null, zones:[], rankSlots:[],
      rosterAssignments:[], placementHints:[], reason};
  }

  function uniqueRows(rows, key = 'id') {
    if (!Array.isArray(rows)) return false;
    const ids = new Set();
    for (const row of rows) {
      if (!record(row) || !validId(row[key]) || ids.has(row[key])) return false;
      ids.add(row[key]);
    }
    return true;
  }

  function validGuard(guard) {
    return (guard.home == null || validId(guard.home)) &&
      (guard.bed == null || count(guard.bed) || validId(guard.bed)) &&
      (guard.watch === undefined || typeof guard.watch === 'boolean') &&
      (guard.beingId == null || validId(guard.beingId)) &&
      (guard.rango == null || count(guard.rango) || validId(guard.rango));
  }

  function assignment(guard) {
    const result = {};
    for (const key of fields) {
      if (!owns(guard, key)) continue;
      result[key] = key === 'soul' || key === 'day' ? structuredClone(guard[key]) : guard[key];
    }
    return result;
  }

  // beds y furnish pueden describir las mismas camas. Nunca se suman entre sí.
  function bedCount(building) {
    const {beds, furnish} = building;
    if (beds !== undefined) {
      if (count(beds)) return beds;
      if (!Array.isArray(beds)) return null;
      const ids = new Set();
      for (const bed of beds) {
        const id = record(bed) ? bed.id : bed;
        if ((!validId(id) && !count(id)) || ids.has(id)) return null;
        ids.add(id);
      }
      return ids.size;
    }
    if (furnish === undefined) return 0;
    if (!Array.isArray(furnish)) return null;
    let total = 0;
    for (const item of furnish) {
      if (!record(item)) return null;
      if (item.kind === 'cama' || item.kind === 'bed') total++;
    }
    return total;
  }

  function zonesFor(districtId, city, cells) {
    const zones = [
      {kind:'patio', districtId}, {kind:'dormitorio', districtId}, {kind:'oficiales', districtId},
      {kind:'almacen', districtId, items:[]},
      {kind:'comedor', districtId}, {kind:'celdas', districtId, count:cells}
    ];
    if (city) zones.push({kind:'establo', districtId}, {kind:'reparacion', districtId});
    return zones;
  }

  function planBarracks(input) {
    if (!record(input)) return failure('invalid-input');
    const {worldId, nodeId, type, population, buildings, guardRoster, defenses = {}} = input;
    const facilityKind = kinds.get(type);
    if (!validId(worldId) || !validId(nodeId) || !facilityKind || !count(population)) {
      return failure('invalid-settlement');
    }
    if (!uniqueRows(buildings)) return failure('invalid-buildings');
    if (!uniqueRows(guardRoster) || !guardRoster.every(validGuard)) return failure('invalid-roster');
    if (!record(defenses)) return failure('invalid-defenses');
    const {gates = []} = defenses;
    // Algunos planos identifican todas las puertas por nombre.
    const namedGates = Array.isArray(gates) && gates.every(gate => record(gate) && !owns(gate, 'id'));
    if (!uniqueRows(gates, namedGates ? 'name' : 'id')) return failure('invalid-gates');

    const rural = facilityKind === 'militia';
    const town = facilityKind === 'guardhouse';
    const districts = new Map();
    let actualBeds = 0;
    for (const building of buildings) {
      const district = building.districtId ?? building.district ?? null;
      const beds = bedCount(building);
      if (beds === null || (district !== null && !validId(district))) return failure('invalid-building');
      if (rural || !(posts.has(building.kind) || posts.has(building.type) ||
          /^(cuartel|barracks|guardhouse)([-_]|$)/.test(building.id))) continue;
      const districtId = town || type === 'ciudad' ? null : district;
      if (!districts.has(districtId)) districts.set(districtId, {districtId, buildingIds:[], beds:0});
      const group = districts.get(districtId);
      group.buildingIds.push(building.id);
      group.beds += beds;
      actualBeds += beds;
      if (!count(actualBeds)) return failure('invalid-capacity');
    }

    const facilities = Array.from(districts.values());
    const capacity = {
      actualBeds, rosterCount:guardRoster.length,
      watchCount:guardRoster.filter(guard => guard.watch === true).length,
      targetMin:town ? 10 : null, targetMax:town ? 30 : null,
      needsExpansion:!rural && actualBeds < Math.max(town ? 10 : 0, guardRoster.length),
      facilities
    };
    const zones = [];
    const placementHints = [];
    const rankSlots = rural ? ['miliciano'] : ['guardia', 'hombre de armas', 'cabo', 'capitán', 'alcaide'];
    if (!rural) {
      if (!town) rankSlots.push('comandante');
      // Sin edificio registrado, solo se propone el programa de zonas.
      const groups = facilities.length ? facilities : [{districtId:null, buildingIds:[]}];
      for (const {districtId, buildingIds} of groups) {
        zones.push(...zonesFor(districtId, !town, town ? 2 : 6));
        placementHints.push({districtId, buildingIds, visuals:['piedra', 'simetría', 'pendón', 'ventana', 'muñeco']});
      }
      for (const gate of gates) placementHints.push(namedGates ? {gateName:gate.name} : {gateId:gate.id});
    }
    return {ok:true, facilityKind, capacity, zones, rankSlots,
      rosterAssignments:guardRoster.map(assignment), placementHints, reason:null};
  }

  function planFromSite(input) {
    if (!record(input)) return failure('invalid-input');
    const {worldId, map, place} = input;
    if (!record(map) || !record(place)) return failure('invalid-input');
    if (!uniqueRows(place.houses)) return failure('invalid-buildings');
    if (!uniqueRows(map.people)) return failure('invalid-roster');

    const buildings = [];
    for (const house of place.houses) {
      if (house.id !== 'cuartel') continue;
      // Lugar comparte estos asientos con place.seats. La altura distingue las plantas.
      if (!Array.isArray(house.seats) || !Array.isArray(house.rooms ?? [])) return failure('invalid-building');
      const rented = new Set((house.rooms ?? []).filter(room => room?.tier).map(room => room.id));
      const beds = new Set();
      for (const seat of house.seats) {
        if (!record(seat)) return failure('invalid-building');
        if (seat.kind !== 'acuesta' || seat.floor || seat.tier || rented.has(seat.room)) continue;
        if (seat.house != null && seat.house !== house) return failure('invalid-building');
        const {at, y} = seat;
        if (!Array.isArray(at) || at.length !== 2 || ![at[0], at[1], y].every(Number.isFinite)) {
          return failure('invalid-building');
        }
        beds.add(JSON.stringify([at[0], at[1], y]));
      }
      buildings.push({id:house.id, beds:beds.size});
    }

    const guardRoster = map.people.filter(person => person.watch === true && person.home === 'cuartel');
    for (const guard of guardRoster) {
      if ((guard.soul != null && !record(guard.soul)) ||
          (guard.day != null && !Array.isArray(guard.day))) return failure('invalid-roster');
    }

    // worldSite conserva las puertas del plano por nombre o ID, incluso sin muralla visible.
    const gates = map.localPlan?.geometry?.gates;
    try {
      return planBarracks({worldId, nodeId:map.worldNodeId, type:map.worldType,
        population:map.settlement?.people, buildings, guardRoster, defenses:{gates}});
    } catch (error) {
      if (error.name === 'DataCloneError') return failure('invalid-roster');
      throw error;
    }
  }

  // Lugar.roomAt usa límites locales abiertos [xmin, xmax, zmin, zmax].
  // Solo se etiqueta la planta baja. El emplazamiento exterior sigue pendiente.
  function zoneRect(kind, building) {
    const furniture = (building.furnish ?? []).filter(item => (item.floor ?? 0) === 0);
    let anchors, margin;
    switch (kind) {
      case 'dormitorio':
        anchors = furniture.filter(item => item.kind === 'cama');
        margin = .5;
        break;
      case 'comedor':
        if (!furniture.some(item => item.kind === 'table')) return null;
        anchors = furniture.filter(item => ['table', 'banca', 'stool'].includes(item.kind));
        margin = .6;
        break;
      case 'almacen':
        anchors = furniture.filter(item => item.kind === 'baul' || item.kind === 'estante');
        margin = .4;
        break;
      default:
        return null;
    }
    const w = building.w / 2, d = building.d / 2;
    if (!anchors.length || !anchors.every(({x, z}) => Math.abs(x) < w && Math.abs(z) < d)) return null;
    const xs = anchors.map(item => item.x), zs = anchors.map(item => item.z);
    return [Math.max(-w, Math.min(...xs) - margin), Math.min(w, Math.max(...xs) + margin),
      Math.max(-d, Math.min(...zs) - margin), Math.min(d, Math.max(...zs) + margin)];
  }

  function composeBarracksBlueprint({building, facility, plan = facility}) {
    const house = structuredClone(building);
    house.kind = 'casa';
    house.rooms ??= [];
    const placedZones = [], unplacedZones = [];
    const district = facility?.districtId ?? house.districtId ?? house.district ?? null;
    const city = plan?.facilityKind === 'barracks';
    const zones = plan?.zones ?? zonesFor(district, city, city ? 6 : 2);
    for (const zone of structuredClone(zones)) {
      if (zone.districtId != null && zone.districtId !== district) continue;
      const id = house.id + '.' + zone.kind;
      const rect = zoneRect(zone.kind, house);
      const existing = house.rooms.find(room => room.id === id);
      const matches = existing?.floor === 0 && rect && rect.every((v, i) => v === existing.rect[i]);
      if (!rect || (existing && !matches) || house.rooms.some(room => room !== existing &&
          room.floor === 0 && rect[0] < room.rect[1] && rect[1] > room.rect[0] &&
          rect[2] < room.rect[3] && rect[3] > room.rect[2])) {
        unplacedZones.push(zone);
        continue;
      }
      if (!existing) house.rooms.push({id, floor:0, rect});
      placedZones.push({...zone, roomId:id, floor:0, rect:rect.slice()});
    }
    return {building:house, placedZones, unplacedZones, capacity:structuredClone(plan?.capacity ?? null)};
  }

  // Cobertura planificada por turno, sin comprobar presencia en vivo.
  // El llamador aporta el evento de Rutina y el tiempo transcurrido con su adelanto.
  function planWatchCoverage({roster, place, minutes, watchRotation, agendaFor}) {
    const finite2D = point => Array.isArray(point) && point.length === 2 &&
      Number.isFinite(point[0]) && Number.isFinite(point[1]);
    const posts = new Map();
    const guards = new Map();
    for (const guard of roster) {
      if (!guard?.watch || guard.home !== 'cuartel' || !guard.id || !Array.isArray(guard.day)) continue;
      if (guard.day.length && !guard.gone && !guard.busy && !guard.mind?.day?.away && !guard.mind?.asleep &&
          place.houses?.some(h => h?.id === guard.home) && !guards.has(guard.id)) guards.set(guard.id, guard);
      for (const event of guard.day) {
        const {duty, act, where, at} = event ?? {};
        if (duty !== true || !Number.isFinite(at) || typeof where !== 'string' || !where) continue;
        if (act === 'guardia') {
          if (!finite2D(place.spots?.[where]?.at)) continue;
        } else if (act === 'ronda') {
          const path = place.spec?.rounds?.[where];
          if (!Array.isArray(path) || !path.length || !Array.from(path).every(finite2D)) continue;
        } else continue;
        const key = act + '/' + where;
        if (!posts.has(key)) posts.set(key, {act, where, holder:null});
      }
    }
    function candidates() {
      if (!guards.size || !posts.size || !Number.isFinite(minutes) ||
          typeof agendaFor !== 'function' || typeof watchRotation !== 'function') return [];
      try {
        const rotation = watchRotation(roster, minutes, place);
        return Array.isArray(rotation) ? rotation : [];
      } catch {
        return [];
      }
    }
    for (const candidate of candidates()) {
      const {id, act, where, at} = candidate ?? {};
      if ((act !== 'guardia' && act !== 'ronda') || typeof where !== 'string' || !finite2D(at)) continue;
      const key = act + '/' + where;
      const guard = guards.get(id);
      const post = posts.get(key);
      if (!guard || !post) continue;
      let schedule;
      try {
        schedule = agendaFor(guard, minutes);
      } catch {
        continue;
      }
      const {event, since} = schedule ?? {};
      if (!record(schedule) || !record(event) || !guard.day.includes(event) || event.duty !== true ||
          event.act !== act || event.where !== where || !Number.isFinite(event.at) ||
          !Number.isFinite(since) || since < 0 || candidate.since !== since) continue;
      const path = place.spec?.rounds?.[where];
      const expected = act === 'guardia' ? place.spots[where].at : path[Math.floor(since / 30) % path.length];
      if (at[0] !== expected[0] || at[1] !== expected[1]) continue;
      post.holder = id;
      post.at = [...at];
    }
    return {planned:true, status:posts.size ? 'planned' : 'no-shift',
      posts:[...posts.values()].map(post => ({
        ...post, status:post.holder == null ? 'vacant' : 'assigned'
      }))};
  }
  return {planBarracks, planFromSite, planWatchCoverage, composeBarracksBlueprint};
});
