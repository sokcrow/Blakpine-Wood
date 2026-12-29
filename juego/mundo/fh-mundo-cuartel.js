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

  return {planBarracks};
});
