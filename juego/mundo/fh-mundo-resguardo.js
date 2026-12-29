/* Cierres de viviendas y locales: puerta y ventanas siguen horarios distintos. */
(function(root){
  'use strict';
  function create(place, people, view, {sunrise = 360, sunset = 1080} = {}) {
    const homes = [];
    const locks = place.space.shutterLocks = new WeakMap();
    for (const house of place.houses) {
      const residents = people.filter(p => p.home === house.id && !p.watch && !p.target);
      const shop = house.commercial;
      const inn = shop && house.rooms?.some(room => room.tier);
      const cold = (place.spec?.chill || 0) >= 9;
      if (!house.id || house.rooms?.length && !shop || !shop && (!house.privateWindows || !residents.length)) continue;
      const doors = place.doors.filter(d => d.house === house && !d.room && (shop || !d.lock));
      for (const d of doors) { d.lock ||= shop ? 18 : 15; d.privateHome = house.id; }
      homes.push({opened: new Set(), house, residents, shop, inn, cold, doors, doorsOpen: null, pendingOpen: new Set(), closed: null, node: null, solids: []});
    }
    function change(o, closed) {
      if (closed === o.closed) return;
      o.closed = closed;
      o.opened.clear();
      render(o);
    }
    function render(o) {
      if (o.node) view.unmodel(o.node);
      place.space.drop(o.solids);
      const list = o.house.shutters.flatMap(w => {
        if (!o.closed && (o.shop || !o.cold) || o.opened.has(w)) return w.open;
        locks.set(w.closed[0], Object.assign(() => {
          o.opened.add(w);
          render(o);
        }, {house:o.house}));
        return w.closed;
      });
      o.solids = list.filter(s => !s.ghost);
      place.space.add(o.solids);
      o.node = list.length ? view.model(list) : null;
      if (o.node?.userData && typeof o.node.userData === 'object') o.node.userData.shutterHouse = o.house.id;
      if (place.spec?.staticShutterCull === true && o.node) {
        // view.model crea geometrías propias por material y contorno. Omitir las repetidas.
        const owners = new Map();
        o.node.traverse(m => {
          const g = m.geometry;
          if (g) owners.set(g, owners.has(g) ? null : m);
        });
        for (const [g, m] of owners) {
          if (!m || !(m.isMesh || m.isLineSegments) || m.isInstancedMesh || m.isSkinnedMesh) continue;
          if (!g.isBufferGeometry || !(g.attributes?.position?.count > 0) || typeof g.computeBoundingSphere !== 'function') continue;
          g.computeBoundingSphere();
          const sphere = g.boundingSphere;
          if (!sphere?.center || sphere.radius < 0) continue;
          const {x, y, z} = sphere.center;
          if (![x, y, z, sphere.radius].every(Number.isFinite)) continue;
          // Margen de 0.25 m para la tinta y los bordes del encuadre al girar la cámara.
          sphere.radius += .25;
          m.frustumCulled = true;
        }
      }
    }
    function publicDoors(o, open) {
      if (o.doorsOpen !== open) {
        o.doorsOpen = open;
        o.pendingOpen.clear();
        for (const d of o.doors) {
          if (open) {
            d.cancelDeferred();
            d.locked = false;
            if (!d.open) o.pendingOpen.add(d);
          } else if (!d.angle && !d.busy && !d.spin && !d.traffic()) {
            d.cancelDeferred();
            d.locked = true;
          } else {
            d.deferredClose = d.relock = true;
          }
        }
      }
      for (const d of o.pendingOpen) {
        const [x,z] = o.house.center;
        const inward = d.only || d.side([x,d.y,z]);
        if (d.open || !d.busy && !d.spin && !d.traffic() && d.turn(inward * Math.PI / 2)) {
          o.pendingOpen.delete(d);
        }
      }
    }
    function step(minute) {
      const time = ((minute % 1440) + 1440) % 1440;
      const night = time >= sunset || time < sunrise;
      for (const o of homes) {
        if (o.shop) {
          // El acceso público sigue el horario del local, aunque el tendero almuerce
          // o el cuerpo de un NPC todavía no haya cargado.
          publicDoors(o, o.inn ? time >= 420 && time < 1320 : time >= 480 && time < 1140);
          change(o, night);
          continue;
        }
        const empty = !o.residents.some(p => {
          const q = p.w?.pos;
          return q && place.within(q[0], q[2], q[1] + .5) === o.house;
        });
        const secure = empty || time >= 1200 || time < 360;
        if (secure === o.closed) continue;
        for (const d of o.doors) {
          if (secure) d.deferredClose = d.relock = true;
          else { d.cancelDeferred(); d.locked = false; }
        }
        change(o, secure);
      }
    }
    function dispose() {
      for (const o of homes) { if (o.node) view.unmodel(o.node); place.space.drop(o.solids); }
    }
    return {step, dispose, homes};
  }
  root.FHMundoResguardo = {create};
})(globalThis);
