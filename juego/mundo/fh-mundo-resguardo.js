/* Postigos y cortinas de las viviendas particulares. Los locales mantienen el acceso público. */
(function(root){
  'use strict';
  function create(place, people, view) {
    const homes = [];
    const locks = place.space.shutterLocks = new WeakMap();
    for (const house of place.houses) {
      const residents = people.filter(p => p.home === house.id && !p.watch && !p.target);
      if (!house.privateWindows || !house.id || !residents.length || house.rooms?.length || people.some(p => p.shop === house.id || p.watch && p.home === house.id)) continue;
      const doors = place.doors.filter(d => d.house === house && !d.room && !d.lock);
      for (const d of doors) { d.lock = 15; d.privateHome = house.id; }
      homes.push({opened: new Set(), house, residents, doors, closed: null, node: null, solids: []});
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
        if (!o.closed || o.opened.has(w)) return w.open;
        locks.set(w.closed[0], Object.assign(() => {
          o.opened.add(w);
          render(o);
        }, {house:o.house}));
        return w.closed;
      });
      o.solids = list.filter(s => !s.ghost);
      place.space.add(o.solids);
      o.node = list.length ? view.model(list) : null;
    }
    function step(minute) {
      const hour = minute % 1440 / 60;
      for (const o of homes) {
        const empty = !o.residents.some(p => {
          const q = p.w?.pos;
          return q && place.within(q[0], q[2], q[1]+.5) === o.house;
        });
        const secure = empty || hour >= 20 || hour < 6;
        if (secure !== o.closed) {
          for (const d of o.doors) {
            if (secure) d.deferredClose = d.relock = true;
            else { d.cancelDeferred(); d.locked = false; }
          }
          change(o, secure);
        }
      }
    }
    function dispose() {
      for (const o of homes) { if (o.node) view.unmodel(o.node); place.space.drop(o.solids); }
    }
    return {step, dispose, homes};
  }
  root.FHMundoResguardo = {create};
})(globalThis);
