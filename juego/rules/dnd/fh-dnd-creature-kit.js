/* Blakpine Wood — el kit completo de una criatura D&D: alientos, miradas, auras, conjuros,
 * curaciones e invisibilidad, además de sus golpes. Exclusivo del modo D&D.
 *
 * Es puro: lee el texto del SRD y los datos de conjuros, dice qué se puede hacer y cuánto
 * conviene. No tira dados ni toca el estado; el motor (FHDndEngine) lo ejecuta.
 *
 * rows(actor, texts)        -> capacidades propias (con recarga, usos por día o inmunidad tras salvar)
 * spellRows(options)        -> conjuros disponibles, en el mismo formato
 * ready(actor, row)         -> ¿la tiene lista?
 * plays(rows, scene)        -> jugadas posibles ordenadas por utilidad
 * covered(row, from, aim, points) -> a quién alcanza un área
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHDndCreatureKit = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const FT = .3048, feet = t => Math.round(Number(String(t).replace(',', '.')) / .3);
  const ABILITY = {fuerza: 'str', destreza: 'dex', 'constitución': 'con', inteligencia: 'int', 'sabiduría': 'wis', carisma: 'cha'};
  const DAMAGE = {'ácido': 'acid', contundente: 'bludgeoning', 'frío': 'cold', fuego: 'fire', fuerza: 'force', 'relámpago': 'lightning', rayo: 'lightning', 'necrótico': 'necrotic', perforante: 'piercing', veneno: 'poison', 'psíquico': 'psychic', radiante: 'radiant', cortante: 'slashing', trueno: 'thunder'};
  const LOST = ['paralyzed', 'stunned', 'unconscious', 'incapacitated', 'petrified'];
  // Cuánto vale dejar así a un rival, frente a quitarle PG.
  const WORTH = {paralyzed: 1, stunned: 1, unconscious: 1, incapacitated: .9, restrained: .55, blinded: .55, frightened: .45, poisoned: .4, prone: .2};
  const average = dice => { const m = /^(\d+)d(\d+)\s*([+-]\s*\d+)?$/.exec(String(dice || '').trim()); return m ? m[1] * (Number(m[2]) + 1) / 2 + (m[3] ? Number(m[3].replace(/\s/g, '')) : 0) : 0; };

  function conditionOf(text) {
    const t = text.toLowerCase();
    if (/paralizad[oa]s?/.test(t) && !/por 5 o más/.test(t)) return 'paralyzed';
    if (/inconscientes?/.test(t)) return 'unconscious';
    if (/aturdid[oa]s?/.test(t)) return 'stunned';
    if (/cegad[oa]s?/.test(t)) return 'blinded';
    if (/asustad[oa]s?/.test(t)) return 'frightened';
    if (/apresad[oa]s?/.test(t)) return 'restrained';
    if (/envenenad[oa]s?/.test(t)) return 'poisoned';
    if (/derribad[oa]s?/.test(t)) return 'prone';
    return null;
  }
  function usageOf(action, label) {
    const u = action.usage, m = /recarga (\d)/i.exec(label || '');
    if (u?.type === 'recharge on roll' || m) return {kind: 'recharge', min: Number(u?.min_value || m?.[1]) || 5};
    if (u?.type === 'per day') return {kind: 'day', max: u.times || 1};
    if (u?.type === 'recharge after rest') return {kind: 'day', max: 1};
    return null;
  }
  // Una frase del SRD («cono de 9 m… Destreza con CD 17… 56 (16d6) de daño de fuego…») a datos.
  function parse(text) {
    const row = {}, save = /salvaci[oó]n de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma)[^.]*?con CD (\d+)/i.exec(text);
    if (!save) return null;
    row.ability = ABILITY[save[1].toLowerCase()]; row.dc = Number(save[2]);
    const cone = /cono de (\d+(?:,\d+)?) m/i.exec(text), line = /línea de (\d+(?:,\d+)?) m de largo y (\d+(?:,\d+)?) m/i.exec(text),
      all = /Todas las criaturas[^.]*? (?:a (\d+(?:,\d+)?) m o menos|en un radio de (\d+(?:,\d+)?) m)/i.exec(text), one = /(?:criatura|objetivo|humanoide)[^.]*? a (\d+(?:,\d+)?) m o menos/i.exec(text);
    if (cone) { row.shape = 'cone'; row.size = feet(cone[1]); row.range = row.size; }
    else if (line) { row.shape = 'line'; row.size = feet(line[1]); row.width = feet(line[2]); row.range = row.size; }
    else if (/punto (?:que pueda ver|a \d)/i.test(text) && (all || /Todas las criaturas a (\d+)/i.test(text))) { row.shape = 'burst'; { const m = all || /Todas las criaturas(?: situadas)? a (\d+(?:,\d+)?)/i.exec(text); row.size = feet(m[1] || m[2]); } row.range = feet(/punto (?:que pueda ver )?a (\d+(?:,\d+)?) m/i.exec(text)?.[1] || '4,5'); }
    else if (all) { row.shape = 'aura'; row.size = feet(all[1] || all[2]); row.range = row.size; }
    else if (one) { row.shape = 'one'; row.range = feet(one[1]); }
    else return null;
    const after = text.slice(save.index), hurt = /(?:sufrir|recibir)á[n]? \d+ \((\d+d\d+(?: ?[+-] ?\d+)?)\) de daño (?:de |por )?([a-záéíóúñ]+)/i.exec(after);
    if (hurt && DAMAGE[hurt[2].toLowerCase()]) { row.damage = [{dice: hurt[1].replace(/\s/g, ''), type: DAMAGE[hurt[2].toLowerCase()]}]; row.half = /mitad/i.test(after); const more = /^[^.;]*? y \d+ \((\d+d\d+(?: ?[+-] ?\d+)?)\) de daño (?:de |por )?([a-záéíóúñ]+)/i.exec(after.slice(hurt.index + hurt[0].length)); if (more && DAMAGE[more[2].toLowerCase()]) row.damage.push({dice: more[1].replace(/\s/g, ''), type: DAMAGE[more[2].toLowerCase()]}); }
    const condition = conditionOf(after);
    if (condition) {
      row.condition = condition; row.repeat = /repetir la tirada/i.test(after);
      row.rounds = /durante 1 minuto|durante 10 minutos|empezarán a convertirse/i.test(after) ? 10 : condition === 'prone' ? 0 : 1; if (row.rounds > 1) row.repeat = true; if (condition === 'unconscious') row.wakes = true;
    }
    if (/ser[áa] inmune/i.test(after)) row.once = true;
    if (/excepto muertos vivientes|que no sean muertos vivientes/i.test(text)) row.except = ['undead'];
    if (/que no sean aberraciones/i.test(text)) row.except = ['aberration'];
    if (/Un humanoide/i.test(text)) row.only = ['humanoid'];
    return row.damage || row.condition ? row : null;
  }
  const NEVER = ['Enslave', 'Fey Charm', 'Charm', 'Slow', 'Swallow', 'Engulf', 'Possession', 'Deadly Leap', 'Create Whirlwind', 'Death Glare', 'Tentacles', 'Tentacle Slam', 'Nightmare Haunting', 'Fling', 'Antennae', 'Wall of Ice', 'Luring Song', 'Roar', 'Whirlwind', 'Lightning Storm', 'Etherealness', 'Fetid Cloud'];
  const cache = new Map();
  function rows(actor, texts) {
    const species = actor?.bestiaryId; if (!species) return [];
    if (!cache.has(species)) {
      const out = [], book = texts?.[species]?.actions || {};
      for (const a of actor.actions || []) {
        const [label = a.originalName, text = ''] = book[a.id] || []; const name = label.replace(/\s*\([^)]*\)/g, ''), usage = usageOf(a, label);
        if (Number.isFinite(a.attack_bonus) || a.originalName === 'Multiattack') continue;
        if (/^(Invisibility|Invisible Passage)$/.test(a.originalName)) { out.push({id: a.id, label: name, kind: 'veil', usage}); continue; }
        if (a.originalName === 'Healing Touch') { const m = /\((\d+d\d+(?: ?[+-] ?\d+)?)\) puntos de golpe/i.exec(text); if (m) out.push({id: a.id, label: name, kind: 'heal', dice: m[1].replace(/\s/g, ''), range: 5, usage}); continue; }
        if (a.originalName === 'Teleport') { out.push({id: a.id, label: name, kind: 'blink', range: feet(/hasta (\d+(?:,\d+)?) m/i.exec(text)?.[1] || 18), usage}); continue; }
        if (a.originalName === 'Lightning Storm') { const r = parse(text.replace('un objetivo', 'criatura')); if (r) out.push({id: a.id, label: name, kind: 'save', ...r, usage}); continue; }
        if (NEVER.includes(a.originalName)) continue;
        // Dragones metálicos: dos alientos que comparten la misma recarga.
        const parts = a.originalName === 'Breath Weapons' ? text.split(/\n/).slice(1).map(t => { const m = /^([^.]+)\.\s*(.*)$/s.exec(t); return m && [m[1], m[2]]; }).filter(Boolean) : [[name, text]];
        parts.forEach(([title, body], i) => { const r = parse(body); if (r) out.push({id: parts.length > 1 ? a.id + ':' + i : a.id, use: a.id, label: title, kind: 'save', ...r, usage}); });
      }
      cache.set(species, Object.freeze(out.map(r => Object.freeze({use: r.id, ...r}))));
    }
    return cache.get(species);
  }

  /* ---------- conjuros ---------- */
  // Efecto en combate de los conjuros sin daño que la IA sabe aprovechar.
  const CONTROL = {
    'hold-person': {condition: 'paralyzed', rounds: 10, repeat: true, only: ['humanoid']}, 'hold-monster': {condition: 'paralyzed', rounds: 10, repeat: true, except: ['undead']},
    'blindness-deafness': {condition: 'blinded', rounds: 10, repeat: true}, fear: {condition: 'frightened', rounds: 10, repeat: true}, web: {condition: 'restrained', rounds: 10, repeat: true},
    entangle: {condition: 'restrained', rounds: 10, repeat: true}, command: {condition: 'prone', rounds: 0},
    'hypnotic-pattern': {condition: 'incapacitated', rounds: 10, wakes: true}, 'hideous-laughter': {condition: 'incapacitated', rounds: 10, repeat: true}
  };
  const SKIP = ['dimension-door', 'fire-shield', 'dream', 'heat-metal', 'guardian-of-faith', 'plane-shift', 'contagion', 'ray-of-enfeeblement', 'spiritual-weapon', 'sleep', 'confusion', 'banishment', 'slow', 'bestow-curse', 'dominate-person', 'dominate-beast', 'dominate-monster', 'suggestion', 'mass-suggestion', 'compulsion', 'irresistible-dance', 'eyebite'];
  const pickLevel = (table, max) => { const k = Object.keys(table || {}).map(Number).filter(n => n <= max); return k.length ? table[Math.max(...k)] : null; };
  const diceList = text => String(text || '').split(/(?<=\d)\s*\+\s*(?=\d+d)/).map(x => x.replace(/\s/g, '')).filter(x => /^\d+d\d+([+-]\d+)?$/.test(x));
  function spellRows(options, {attackBonus = null, modifier = 0, names} = {}) {
    const out = [];
    for (const o of options || []) {
      const s = o.spell; if (!s || o.bonus || SKIP.includes(o.id)) continue;
      const area = s.area_of_effect, self = s.range === 'Self', reach = self ? area?.size || 0 : s.range === 'Touch' ? 5 : Number(/^(\d+)/.exec(s.range)?.[1]) || 0;
      const row = {id: 'spell:' + o.source + ':' + o.id, use: o.key, spellId: o.id, source: o.source, label: names?.[o.id] || o.id, range: reach, level: s.level, cost: o.max === null ? 0 : o.level || s.level, concentration: !!s.concentration, max: o.max};
      const damage = (s.damage || []).flatMap(d => { const text = pickLevel(d.damage_at_slot_level, o.level || s.level) || pickLevel(d.damage_at_character_level, o.casterLevel || 1); return d.type ? diceList(text).map(dice => ({dice, type: d.type})) : []; });
      if (s.heal_at_slot_level) { const dice = String(pickLevel(s.heal_at_slot_level, o.level || s.level) || '').replace(/\s*\+\s*MOD/, modifier ? (modifier > 0 ? '+' : '') + modifier : '').replace(/\s/g, ''); if (/^\d+d\d+/.test(dice)) out.push({...row, kind: 'heal', dice}); continue; }
      if (o.id === 'invisibility' || o.id === 'greater-invisibility') { out.push({...row, kind: 'veil'}); continue; }
      if (o.id === 'magic-missile') { const m = /^(\d+)d4/.exec(damage[0]?.dice || '3d4+3'); out.push({...row, kind: 'sure', damage: [{dice: m[1] + 'd4+' + m[1], type: 'force'}]}); continue; }
      if (s.attack_type && damage.length && Number.isFinite(attackBonus)) { out.push({...row, kind: 'bolt', ranged: s.attack_type === 'ranged', attackBonus, damage, range: o.id === 'produce-flame' ? 30 : reach || 5, rays: o.id === 'scorching-ray' ? 3 : 1}); continue; }
      const control = CONTROL[o.id]; if (!s.dc && !control || !Number.isFinite(o.dc) || !damage.length && !control) continue;
      const shape = !area ? 'one' : self ? area.type === 'cube' ? 'near' : area.type === 'sphere' ? 'aura' : area.type : 'burst';
      out.push({...row, kind: 'save', ability: s.dc?.dc_type?.index || 'dex', dc: o.dc, shape, size: area ? area.type === 'cube' && !self ? area.size / 2 : area.type === 'cylinder' ? Math.min(20, area.size) : area.type === 'line' && !self ? 5 : area.size : 0, width: 5, ...(damage.length ? {damage, half: s.dc?.dc_success === 'half'} : {}), ...(control || {}), magic: true});
    }
    return out;
  }

  /* ---------- usos ---------- */
  function ready(actor, row) {
    if (row.usage?.kind === 'recharge') return !actor.kitSpent?.[row.use];
    if (row.usage?.kind === 'day') return (actor.kitUses?.[row.use] || 0) < row.usage.max;
    return true;
  }

  /* ---------- áreas (metros; tamaño en pies) ---------- */
  function covered(row, from, aim, points) {
    const size = (row.size || 0) * FT + .3, dx = aim.x - from.x, dz = aim.z - from.z, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
    return points.filter(p => {
      if (p.floor !== undefined && from.floor !== undefined && p.floor !== from.floor) return false;
      if (row.shape === 'one') return p.id === aim.id;
      const x = p.x - from.x, z = p.z - from.z, d = Math.hypot(x, z), along = x * ux + z * uz, side = Math.abs(x * uz - z * ux);
      if (row.shape === 'cone') return d <= size && along > 0 && side <= along / 2 + .4;
      if (row.shape === 'line') return along > 0 && along <= size && side <= (row.width || 5) * FT / 2 + .3;
      if (row.shape === 'near') return along > 0 && along <= size && side <= size / 2;
      if (row.shape === 'burst') return Math.hypot(p.x - aim.x, p.z - aim.z) <= size;
      return d <= size;
    });
  }

  /* ---------- utilidad ---------- */
  const failChance = (row, t) => Math.max(.05, Math.min(.95, (row.dc - 1 - (t.saves?.[row.ability] || 0)) / 20));
  const suits = (row, t) => !(row.only && !row.only.includes(t.type)) && !row.except?.includes(t.type) && !(row.once && t.steeled?.includes(row.use));
  const soak = (t, type) => t.immunities?.includes(type) ? 0 : t.resistances?.includes(type) ? .5 : t.vulnerabilities?.includes(type) ? 2 : 1;
  /* Valor esperado de usar la capacidad contra un blanco (en «PG» de provecho). */
  function gain(row, t, insight = {}) {
    if (!suits(row, t)) return 0;
    // Solo quien sabe qué resiste el rival lo tiene en cuenta.
    const k = type => insight.knowsDefenses ? soak(t, type) : 1, sum = (row.damage || []).reduce((n, d) => n + average(d.dice) * k(d.type), 0);
    if (row.kind === 'sure') return Math.min(t.hp, sum) + (sum >= t.hp ? 6 : 0);
    if (row.kind === 'bolt') { const hit = Math.max(.05, Math.min(.95, (21 + row.attackBonus - (t.ac || 13)) / 20)), all = sum * (row.rays || 1); return Math.min(t.hp, all) * hit + (all * .8 >= t.hp ? 4 : 0); }
    const fail = failChance(row, t); let value = sum ? Math.min(t.hp, sum) * fail + (row.half ? Math.min(t.hp, sum / 2) * (1 - fail) : 0) + (sum * (row.half ? .5 : 1) >= t.hp ? 5 : 0) : 0;
    if (row.condition && !t.conditions?.includes(row.condition) && !t.conditionImmunities?.includes(row.condition) && !(LOST.includes(row.condition) && t.conditions?.some(c => LOST.includes(c)))) value += fail * (WORTH[row.condition] || .2) * Math.max(8, Math.min(60, t.hp) * .55) * (row.rounds === 1 ? .6 : 1);
    return value;
  }
  /*
   * scene = {self:{id,hp,maxHp,int,x,z,floor,mindless}, foes:[{id,hp,maxHp,x,z,floor,ac,saves,conditions…,visible}],
   *   friends:[…], speedFt, memory:{últimaVez por capacidad: hace cuántos turnos}, concentrating, invisible, hints, reach(a,b)}
   */
  function plays(list, scene) {
    const {self, foes = [], friends = [], speedFt = 0, memory = {}} = scene, int = self.int ?? 10, out = [], insight = scene.insight || {};
    const at = p => Math.hypot(p.x - self.x, p.z - self.z) / FT, seen = foes.filter(f => f.hp > 0 && f.visible !== false);
    const push = (row, value, extra) => {
      // Nada de repetir siempre lo mismo: lo recién usado vale menos.
      const ago = memory[row.use]; if (Number.isFinite(ago)) value *= ago <= 1 ? .5 : ago === 2 ? .72 : ago === 3 ? .88 : 1;
      // Un espacio de conjuro alto no se gasta en alguien que ya cae.
      if (row.cost && int >= 8) value -= row.cost * 1.1;
      if (value > .5) out.push({...extra, id: row.id, use: row.use, label: row.label, kind: row.kind, value, row});
    };
    for (const row of list) {
      if (row.concentration && scene.concentrating) continue;
      if (row.kind === 'heal') {
        for (const f of [{...self, own: true}, ...friends]) { const missing = f.maxHp - f.hp; if (f.hp <= 0 || f.hp > f.maxHp * .5) continue; const d = f.own ? 0 : at(f); if (d > row.range + speedFt) continue; push(row, Math.min(missing, average(row.dice)) * (f.hp <= f.maxHp * .25 ? 1.35 : .95), {targetId: f.id, approach: d > row.range ? row.range : null}); }
        continue;
      }
      if (row.kind === 'veil') { if (scene.invisible || self.mindless) continue; const ratio = self.hp / Math.max(1, self.maxHp), gap = Math.min(...seen.map(at), 999); if (seen.length) push(row, (ratio < .5 ? 12 : gap > 20 ? 9 : 4) * (int >= 8 ? 1 : .6), {targetId: self.id}); continue; }
      if (row.kind === 'blink') { const far = seen.map(f => ({f, d: at(f)})).sort((a, b) => a.d - b.d)[0]; if (far && far.d > speedFt + 5 && far.d <= row.range + 5) push(row, 6, {targetId: far.f.id}); continue; }
      const damageOnly = !row.condition;
      const consider = [];
      for (const aim of row.shape === 'aura' ? seen.slice(0, 1) : seen) {
        const d = at(aim), reach = row.shape === 'aura' ? row.size : row.range, gap = d - reach;
        if (gap > Math.max(0, speedFt) + 1e-6) continue;
        const from = gap > 0 ? (() => { const k = (gap + 1) * FT / (d * FT || 1); return {floor: self.floor, x: self.x + (aim.x - self.x) * k, z: self.z + (aim.z - self.z) * k}; })() : self;
        const hit = row.kind === 'save' && row.shape !== 'one' ? covered(row, from, aim, seen) : [aim]; if (!hit.length) continue;
        let value = hit.reduce((n, t) => n + gain(row, t, insight), 0);
        if (value > 0 && row.kind === 'save' && !['one', 'aura'].includes(row.shape)) {
          // Los listos cuidan a los suyos; una bestia no se fija.
          const own = covered(row, from, aim, friends); if (own.length) value -= own.reduce((n, t) => n + gain(row, t, insight), 0) * (int >= 8 ? 1.4 : int >= 5 ? .7 : .2);
        }
        if (damageOnly && hit.length === 1 && row.cost >= 3 && int >= 8 && aim.hp < (row.damage || []).reduce((n, x) => n + average(x.dice), 0) * .35) value *= .6;
        consider.push({value: value + (scene.focus?.includes(aim.id) ? value * .2 : 0), targetId: aim.id, hits: hit.map(h => h.id), approach: gap > 0 ? Math.max(3, reach - 1) : null});
      }
      const best = consider.sort((a, b) => b.value - a.value)[0]; if (best) push(row, best.value, best);
    }
    return out.sort((a, b) => b.value - a.value || a.id.localeCompare(b.id));
  }
  return Object.freeze({rows, spellRows, ready, plays, covered, gain, parse, average, conditionOf});
});
