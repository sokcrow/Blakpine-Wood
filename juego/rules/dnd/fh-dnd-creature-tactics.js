/* Lo que una criatura puede hacer con sus ataques: alcance, distancia, ataque múltiple y
 * efectos añadidos, leídos del texto del SRD 5.1 que ya trae el bestiario. Solo describe;
 * el motor sigue tirando y aplicando cada golpe. Exclusivo del modo D&D. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./fh-dnd-bestiary.js') : root.FHDndBestiary);
  if (node) module.exports = api; else root.FHDndCreatureTactics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (bestiary) {
  'use strict';
  const feet = text => Math.round(Number(String(text).replace(',', '.')) / .3);
  const ABILITY = {fuerza: 'str', destreza: 'dex', 'constitución': 'con', inteligencia: 'int', 'sabiduría': 'wis', carisma: 'cha'};
  const DAMAGE = {'ácido': 'acid', contundente: 'bludgeoning', 'frío': 'cold', fuego: 'fire', fuerza: 'force', 'relámpago': 'lightning', rayo: 'lightning', 'necrótico': 'necrotic', perforante: 'piercing', veneno: 'poison', 'psíquico': 'psychic', radiante: 'radiant', cortante: 'slashing', trueno: 'thunder'};
  const usable = a => Number.isFinite(a?.attack_bonus) && a.damage?.length > 0 && !a.usage;
  const rule = (actor, id, texts) => texts?.[actor.bestiaryId]?.actions?.[id] || ['', ''];

  function reachOf(text, name = '') {
    const melee = /alcance (\d+(?:,\d+)?) m(?!\/)/i.exec(text), far = /(\d+(?:,\d+)?)\/(\d+(?:,\d+)?) m/.exec(text);
    const distance = /a distancia/i.test(text), only = !far && distance && /^Ataque con (?:arma|conjuro) a distancia/i.test(text);
    const single = only ? /(\d+(?:,\d+)?) m/.exec(text) : null;
    const out = {};
    if (melee && !only) out.melee = feet(melee[1]);
    if (far) { out.range = feet(far[1]); out.long = feet(far[2]); }
    else if (single) out.range = out.long = feet(single[1]);
    if (!out.melee && !out.range) { if (/bow|sling|crossbow|dart/i.test(name)) { out.range = 80; out.long = 320; } else out.melee = 5; }
    return out;
  }
  // Lista para la IA: una fila cuerpo a cuerpo y otra a distancia por ataque, y el ataque múltiple completo.
  function strikes(actor, texts) {
    const rows = [];
    const add = (id, label, info, parts) => {
      let average = 0;
      try { const r = bestiary.actionRange(actor, id); average = ((r.min || 0) + (r.max || 0)) / 2; } catch { return; }
      if (info.melee) rows.push({id, label, reach: info.melee, ranged: false, average, parts});
      if (info.range) rows.push({id, label, reach: info.range, longFt: info.long, ranged: true, average, parts});
    };
    for (const a of actor.actions || []) {
      if (actor.martialDisarmed === a.id) continue;
      const [label, text] = rule(actor, a.id, texts);
      if (usable(a)) { add(a.id, label || a.originalName, reachOf(text, a.originalName), 1); continue; }
      if (a.originalName !== 'Multiattack') continue;
      let plan; try { plan = bestiary.attackPlan(actor, a.id); } catch { continue; }
      const infos = plan.map(p => reachOf(rule(actor, p.id, texts)[1], p.originalName));
      const every = key => infos.every(i => i[key]) ? Math.min(...infos.map(i => i[key])) : 0;
      add(a.id, label || 'Ataque múltiple', {melee: every('melee'), range: every('range'), long: every('long')}, plan.length);
    }
    return rows;
  }
  // Efecto añadido al impactar: daño extra con salvación o un estado. null si no hay o si lo adjudica el DM.
  function rider(actor, actionId, texts) {
    const text = rule(actor, actionId, texts)[1], hit = text.split(/Impacto:/i)[1] || '';
    const save = /salvaci[oó]n de (Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma) con CD (\d+)/i.exec(hit);
    const after = save ? hit.slice(save.index) : hit;
    const out = save ? {ability: ABILITY[save[1].toLowerCase()], dc: Number(save[2])} : {};
    const extra = save && /sufrirá \d+ \((\d+d\d+(?: ?[+-] ?\d+)?)\) de daño (?:de |por )?([a-záéíóúñ]+)/i.exec(after);
    if (extra && DAMAGE[extra[2].toLowerCase()]) { out.dice = extra[1].replace(/\s/g, ''); out.type = DAMAGE[extra[2].toLowerCase()]; out.half = /mitad/i.test(after); }
    if (save) {
      if (/derribad[oa]/i.test(after)) out.condition = 'prone';
      else if (/paralizad[oa]/i.test(after) && !extra) out.condition = 'paralyzed';
      else if (/aturdid[oa]/i.test(after) && !extra) out.condition = 'stunned';
      else if (/envenenad[oa]/i.test(after) && !extra) out.condition = 'poisoned';
      if (out.condition && out.condition !== 'prone') out.repeat = true;
      if (/que no sea un elfo o un muerto viviente/i.test(after)) out.except = ['elf', 'undead'];
    } else if (/(?:queda|quedará|estará) agarrad[oa] \((?:la )?CD (?:para escapar (?:es|de) )?(\d+)/i.test(hit)) out.note = 'agarra';
    return out.condition || out.dice ? out : null;
  }
  const COUNT = {un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5};
  // Datos que el catálogo trae incompletos (arma versátil o ataque múltiple a elegir). Copia de acciones o null si no hace falta.
  const VERSATILE = {'guard:action-0': ['1d6+1', 'piercing'], 'tribal-warrior:action-0': ['1d6+1', 'piercing'], 'druid:action-0': ['1d6', 'bludgeoning'], 'merfolk:action-0': ['1d6', 'piercing'], 'werewolf-human:action-1': ['1d6+2', 'piercing']};
  function complete(actor, texts) {
    let changed = false;
    const actions = (actor.actions || []).map(a => {
      const fix = VERSATILE[actor.bestiaryId + ':' + a.id];
      if (fix && !a.damage?.length) { changed = true; return {...a, damage: [{dice: fix[0], type: fix[1]}]}; }
      return a;
    });
    const next = actions.map(a => {
      if (a.originalName !== 'Multiattack') return a;
      if (a.multiattack_type === 'actions' && a.actions?.length) {
        // Presencias, miradas y engullir las decide el DM: el resto de los golpes sí se puede automatizar.
        const hits = a.actions.filter(p => actions.some(x => x.originalName === p.action_name && usable(x)) && Number.isSafeInteger(p.count));
        if (hits.length === a.actions.length) return a;
        if (hits.length) { changed = true; return {...a, actions: hits}; }
      }
      // Con alternativas («… o dos con su arco») se toma la primera, que es la de cuerpo a cuerpo.
      const full = rule(actor, a.id, texts)[1].toLowerCase(), text = full.replace(/ o (?:bien )?(?:dos|tres|uno|una|un) .*/, '');
      const options = actions.filter(usable).map(x => ({x, label: rule(actor, x.id, texts)[0].toLowerCase(), info: reachOf(rule(actor, x.id, texts)[1], x.originalName)}));
      const parts = [];
      for (const m of text.matchAll(/(uno|una|un|dos|tres|cuatro|cinco)(?: ataques?)? con (?:su|sus|el|la|los|las) ([a-záéíóúñ ]+?)(?=,| y |\.|;| o |$)/g)) {
        const word = m[2].trim().slice(0, 5), hit = options.find(o => o.label.startsWith(word));
        if (hit && hit.info.melee && !parts.some(p => p.action_name === hit.x.originalName)) parts.push({action_name: hit.x.originalName, count: COUNT[m[1]]});
      }
      if (!parts.length) {
        const total = COUNT[/(?:realiza|hace|efectúa) (dos|tres|cuatro|cinco) ataques/.exec(text)?.[1]];
        const power = o => { const r = bestiary.actionRange({...actor, actions}, o.x.id); return r.min + r.max; };
        const best = options.filter(o => o.info.melee).sort((p, q) => power(q) - power(p))[0] || options[0];
        if (!total || !best) return a;
        parts.push({action_name: best.x.originalName, count: total});
      }
      changed = true;
      return {...a, multiattack_type: 'actions', actions: parts};
    });
    return changed ? next : null;
  }
  return Object.freeze({strikes, rider, reachOf, complete});
});
