/* Blakpine Wood — Recipiente mágico (5e 2014): tu alma en una joya y, de ahí, en otro cuerpo.
 *
 * Fuera de combate se prepara la joya. Después, con una acción, intentas ocupar a un humanoide a 100 pies:
 *   player.jar = {dc}                                  joya lista
 *   player.jar = {dc, host, body:{floor,x,z}, was}     dentro de `host`; tu cuerpo quedó en `body`
 * El personaje toma las características del cuerpo con FHDndForms (kind 'jar') y conserva mente y clase; el alma del
 * dueño espera dentro: held = {by:'player', ghost:true, jar:true}. Si ese cuerpo muere, salvas Carisma para volver. */
(function (root, factory) { const api = factory(typeof module === 'object' && module.exports ? {FHDndForms: require('./fh-dnd-forms.js')} : root); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndJar = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';
  const RANGE = 100, DAY = 1440, copy = v => JSON.parse(JSON.stringify(v));
  const inside = p => p?.jar?.host ? p.jar : null;
  const WARDS = ['protection-from-evil-and-good', 'dispel-evil-and-good', 'magic-circle'];
  function create({read, commit, combat, random = Math.random, now = () => 0, player, who, label = id => id, notice = () => {}, move, distance, ward = () => '', choices = {}, loosen = () => {}}) {
    const Forms = () => deps.FHDndForms, change = f => { const n = copy(read()), r = f(n); n.revision++; commit(n); return r; }, at = id => who(id)?.mapParticipant?.position;
    const save = (a, dc) => combat.savingThrow(a, 'cha', dc, {random, magical: true, stakes: {spellId: 'magic-jar'}, ...(a === read().player ? choices : {})}), sum = v => v.automatic ? 'falla' : ((v.roll || 0) + (v.bonus || 0));
    const feet = b => { const p = player(); return !p || !b || p.floor !== b.floor ? Infinity : distance(p, b); };
    /* Deja la joya lista: el conjuro ya está pagado. */
    const prepare = dc => { change(n => { n.player.jar = {dc}; }); };
    // Por qué no puede ocupar a alguien, o ''.
    function refuses(id) {
      const s = read(), a = s.actors[id]; if (!(a?.hp > 0)) return 'ya cayó'; if (a.creatureType !== 'humanoid') return 'no es humanoide'; if (a.held?.ghost || a.held?.inside) return 'está fuera de alcance'; if (a.possessed) return 'ya tiene un espíritu dentro';
      if (a.jarProof > now()) return 'ya te rechazó hoy'; if (WARDS.some(k => a.buffs?.[k])) return 'está bajo protección'; if (distance(player(), at(id)) > RANGE + 1e-6) return 'está a más de ' + RANGE + ' pies'; return ward('player', id, 'magic-jar');
    }
    const ready = () => { const p = read().player; return !!p.jar && !p.jar.host && p.hp > 0 && !Forms().now(p) && !p.held; };
    function enter(id) {
      if (!ready()) throw Error('Ahora no puedes dejar tu cuerpo.'); const no = refuses(id); if (no) throw Error(label(id) + ' ' + no + '.');
      const dc = read().player.jar.dc, v = save(who(id), dc), text = ' (' + sum(v) + ' contra CD ' + dc + ')'; if (v.success) { change(n => { n.actors[id].jarProof = now() + DAY; }); return {ok: false, text: label(id) + ' te rechaza' + text}; }
      const name = label(id), body = {...player()}, to = {...at(id)}; loosen(id); let n = Forms().take(read(), 'player', {form: who(id).bestiaryId, kind: 'jar', expires: Forms().FOREVER}); const h = n.actors[id], p = n.player;
      p.hp = h.hp; p.maxHp = h.maxHp; p.temporaryHp = 0; for (const k of ['armorClass', 'speedFt']) if (Number.isFinite(h[k])) p[k] = h[k];
      p.jar = {dc, host: id, body: {floor: body.floor, x: body.x, z: body.z}, was: h.mapParticipant.relation}; h.held = {by: 'player', ghost: true, inside: true, jar: true, gap: 0, conditions: []}; h.mapParticipant.relation = 'neutral';
      n.revision = read().revision + 1; commit(n); move('player', {floor: to.floor, x: to.x, z: to.z}); return {ok: true, text: 'Ocupas el cuerpo de ' + name + text};
    }
    // El dueño recupera su cuerpo donde esté; `hp` es lo que le queda.
    const giveBack = (n, j, hp, spot) => { const h = n.actors[j.host]; if (!h) return; delete h.held; h.hp = Math.max(0, Math.min(h.maxHp, hp)); h.mapParticipant.relation = j.was || 'neutral'; if (spot) h.mapParticipant.position = {...h.mapParticipant.position, floor: spot.floor, x: spot.x, z: spot.z}; };
    const far = () => { const j = inside(read().player); return j ? feet(j.body) : 0; };
    /* Vuelve a su cuerpo por voluntad propia. */
    function leave({force = false} = {}) {
      const p = read().player, j = inside(p); if (!j) return null; const d = far(); if (!force && d > RANGE) throw Error('Tu cuerpo está a ' + (Number.isFinite(d) ? Math.round(d) + ' pies' : 'otro nivel') + ': acércate a menos de ' + RANGE + '.');
      const hp = p.hp, spot = {...player()}, name = label(j.host); let n = Forms().now(p) ? Forms().drop(read(), 'player') : copy(read()); giveBack(n, j, hp, spot); n.player.jar = {dc: j.dc}; n.revision = read().revision + 1; commit(n); move('player', j.body); return 'Vuelves a tu cuerpo. ' + name + ' recupera el suyo.';
    }
    /* El cuerpo ocupado murió: su alma muere con él y la tuya intenta volver. */
    function sweep() {
      const p = read().player, j = inside(p); if (!j || Forms().now(p) && p.hp > 0 && read().actors[j.host]) return '';
      const d = far(), spot = {...player()}, name = read().actors[j.host] ? label(j.host) : 'ese cuerpo'; let n = Forms().now(p) ? Forms().drop(read(), 'player') : copy(read()); giveBack(n, j, 0, spot); delete n.player.jar; n.player.jar = {dc: j.dc}; n.revision = read().revision + 1; commit(n); move('player', j.body);
      const v = d <= RANGE ? save(read().player, j.dc) : {success: false, automatic: true}; if (!v.success) change(n => { n.player.hp = 0; delete n.player.jar; if (!n.player.conditions.includes('unconscious')) n.player.conditions = [...n.player.conditions, 'unconscious']; });
      const text = 'Muere el cuerpo de ' + name + '. ' + (v.success ? 'Tu alma vuelve al tuyo (' + sum(v) + ' contra CD ' + j.dc + ').' : d <= RANGE ? 'Tu alma no encuentra el camino (' + sum(v) + ' contra CD ' + j.dc + ') y caes a 0 PG.' : 'Tu cuerpo estaba demasiado lejos y caes a 0 PG.'); notice(text, 4600); return text;
    }
    return Object.freeze({prepare, ready, refuses, enter, leave, sweep, far, busy: () => !!inside(read().player), inside: () => inside(read().player), has: () => !!read().player.jar, RANGE});
  }
  return Object.freeze({create, inside, RANGE});
});
