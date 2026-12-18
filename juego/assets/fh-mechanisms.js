/* Forest Horror — pressure plates and buttons.
 * item.mechanism = {kind:'plate'|'button', targets:[doorId...], flag?:string}
 * door.mechanismMode = 'all' (every plate pressed, default) | 'any' (one plate is enough)
 * Plates: the door is open while its plates are pressed and closes when they are released.
 *         A plate's flag is true while it is pressed (e.g. spikes retracted).
 * Buttons: turned into a 'use' interaction that toggles each target door and the flag.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.FHMechanisms = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const MODEL_KIND = Object.freeze({placa_presion_medieval: 'plate', boton_pared_medieval: 'button'});
  const SINK = 0.05; // metres a pressed plate goes down
  const ID = /^[A-Za-z0-9_.:-]{1,80}$/;

  function kindOf(it) {
    const k = it?.mechanism?.kind;
    if (k === 'plate' || k === 'button') return k;
    return MODEL_KIND[it?.modelId] || null;
  }
  function spec(it) {
    const kind = kindOf(it);
    if (!kind) return null;
    const m = it.mechanism || {};
    const targets = [...new Set((Array.isArray(m.targets) ? m.targets : []).filter(id => typeof id === 'string' && ID.test(id)))];
    const flag = typeof m.flag === 'string' && ID.test(m.flag) ? m.flag : '';
    return {kind, targets, flag};
  }

  /* A body (grid coordinates) is on a plate when inside its footprint. */
  function onPlate(it, body) {
    const w = Math.max(.6, Number(it.w) || 1), h = Math.max(.6, Number(it.h) || 1);
    const a = (Number(it.rotation) || 0) * Math.PI / 180, dx = body.x - Number(it.x), dy = body.y - Number(it.y);
    const lx = dx * Math.cos(a) + dy * Math.sin(a), ly = -dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2;
  }

  function pressed(items, bodies) {
    const out = new Set();
    for (const it of items || []) {
      if (kindOf(it) !== 'plate') continue;
      if (it.stuck === true || (bodies || []).some(b => onPlate(it, b))) out.add(it.id);
    }
    return out;
  }

  /* What plates want: door open state and flag values. */
  function desired(items, down) {
    const plates = new Map(), flags = new Map();
    for (const it of items || []) {
      const s = spec(it);
      if (!s || s.kind !== 'plate') continue;
      for (const t of s.targets) (plates.get(t) || plates.set(t, []).get(t)).push(it.id);
      if (s.flag) flags.set(s.flag, (flags.get(s.flag) || false) || down.has(it.id));
    }
    const doors = new Map(), byId = new Map((items || []).map(i => [i.id, i]));
    for (const [door, list] of plates) {
      const mode = byId.get(door)?.mechanismMode === 'any' ? 'any' : 'all';
      doors.set(door, mode === 'any' ? list.some(id => down.has(id)) : list.every(id => down.has(id)));
    }
    return {doors, flags};
  }

  /* Buttons become a 'use' interaction (kept if the DM already wrote one). */
  function upgradeMap(data) {
    let changed = 0;
    for (const floor of data?.floors || []) for (const it of floor.items || []) {
      const s = spec(it);
      if (!s) continue;
      if (s.kind === 'plate') { it.blocksMovement = false; continue; }
      if (it.interact) continue;
      const effects = s.targets.map(id => ({type: 'toggleDoor', id}));
      if (s.flag) effects.push({type: 'toggleFlag', id: s.flag});
      effects.push({type: 'playSound', id: 'drawer_open'});
      it.interact = {id: 'mech_' + it.id, verb: 'use', label: it.mechanism?.label || 'Pulsar', conditions: [], effects};
      changed++;
    }
    return changed;
  }

  /* Runtime: ctx = {items(), bodies(), setDoor(id,open), setFlag(id,value), notice?, sound?} */
  function createRuntime(ctx) {
    let down = new Set(), last = 0, lastWant = {doors: new Map(), flags: new Map()};
    const visuals = new Map();
    function pose(id, isDown) {
      const node = visuals.get(id);
      if (node) node.position.y = node.userData.fhBaseY - (isDown ? SINK : 0);
    }
    function tick(now = 0, force = false) {
      if (!force && now - last < 120) return false;
      last = now;
      const items = ctx.items() || [], next = pressed(items, ctx.bodies() || []);
      let changed = next.size !== down.size || [...next].some(id => !down.has(id));
      if (!changed && !force) return false;
      for (const id of new Set([...down, ...next])) if (down.has(id) !== next.has(id)) { pose(id, next.has(id)); ctx.sound?.(id, next.has(id)); }
      down = next;
      const want = desired(items, down);
      for (const [id, open] of want.doors) if (force || lastWant.doors.get(id) !== open) ctx.setDoor(id, open);
      for (const [id, value] of want.flags) if (force || lastWant.flags.get(id) !== value) ctx.setFlag(id, value);
      lastWant = want;
      return true;
    }
    function register(id, group) {
      let node = null;
      group?.traverse?.(o => { if (!node && (o.name === 'PLACA' || o.name === 'BOTON')) node = o; });
      if (!node) return;
      node.userData.fhBaseY = node.position.y;
      visuals.set(id, node);
      pose(id, down.has(id));
    }
    function press(id) {
      const node = visuals.get(id);
      if (!node || node.name !== 'BOTON') return;
      node.userData.fhBaseZ ??= node.position.z;
      node.position.z = node.userData.fhBaseZ - .06;
      setTimeout(() => { node.position.z = node.userData.fhBaseZ; }, 260);
    }
    return {tick, register, press, isDown: id => down.has(id), pressedIds: () => [...down]};
  }

  let active = null;
  return Object.freeze({MODEL_KIND, kindOf, spec, onPlate, pressed, desired, upgradeMap, createRuntime,
    attach(rt) { active = rt; }, register(id, group) { active?.register(id, group); }, press(id) { active?.press(id); }});
});
