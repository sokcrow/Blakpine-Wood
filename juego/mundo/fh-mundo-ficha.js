/* Lumen · mundo sin cuadrícula — la ficha del reglamento de quien se crea.
 * Aquí no hay reglas: se le pregunta a rules/dnd qué toca escoger en ese nivel, se llena solo lo que no se escogió y el
 * propio motor de progresión revisa la ficha completa. Lo escogido vive en una lista plana (pick), que se guarda con el héroe. */
(function (root, factory) {
  'use strict';
  const node = typeof module === 'object' && module.exports, get = (file, name) => node ? require('../rules/dnd/' + file + '.js') : root[name];
  const api = Object.freeze(factory({
    R: get('fh-dnd-rules', 'FHDndRules'), RT: get('fh-dnd-rules-strings', 'FH_DND_RULES_TEXT'), A: get('fh-dnd-races', 'FHDndRaces'), AT: get('fh-dnd-race-strings', 'FH_DND_RACE_TEXT'), ST: get('fh-dnd-supplement-strings', 'FH_DND_SUPPLEMENT_TEXT'),
    B: get('fh-dnd-backgrounds', 'FHDndBackgrounds'), BT: get('fh-dnd-background-strings', 'FH_DND_BACKGROUND_TEXT'), S: get('fh-dnd-supplements', 'FHDndSupplements'),
    D: get('fh-dnd-content-2014', 'FHDndContent2014'), X: node ? require('../rules/dnd/fh-dnd-extra-spell-data.js') : null, CT: get('fh-dnd-content-strings', 'FH_DND_CONTENT_TEXT'), H: get('fh-dnd-spell-help', 'FHDndSpellHelp'),
    F: get('fh-dnd-feats', 'FHDndFeats'), FT: get('fh-dnd-feat-strings', 'FH_DND_FEAT_TEXT'), XF: get('fh-dnd-expanded-feats', 'FHDndExpandedFeats'), XT: get('fh-dnd-expanded-feat-strings', 'FH_DND_EXPANDED_FEAT_TEXT'),
    Sub: get('fh-dnd-subclasses', 'FHDndSubclasses'), SubT: get('fh-dnd-subclass-strings', 'FH_DND_SUBCLASS_TEXT'), P: get('fh-dnd-progression', 'FHDndProgression'), M: get('fh-dnd-creator-model', 'FHDndCreatorModel')
  }));
  if (node) module.exports = api;
  root.FHMundoFicha = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (deps) {
  'use strict';
  const {R, RT, A, AT, ST, B, BT, S, D, CT, H, F, FT, XF, XT, Sub, SubT, P, M} = deps;
  const {min, max} = Math, own = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null, copy = v => JSON.parse(JSON.stringify(v));
  const ABILITY = {str: 'Fuerza', dex: 'Destreza', con: 'Constitución', int: 'Inteligencia', wis: 'Sabiduría', cha: 'Carisma'}, SIZE = {small: 'Pequeño', medium: 'Mediano'}, ELEMENT = {acid: 'Ácido', cold: 'Frío', fire: 'Fuego', lightning: 'Relámpago', thunder: 'Trueno'};
  const SCHOOL = {abjuration: 'Abjuración', conjuration: 'Conjuración', divination: 'Adivinación', enchantment: 'Encantamiento', evocation: 'Evocación', illusion: 'Ilusión', necromancy: 'Nigromancia', transmutation: 'Transmutación'};
  // Lo que se pone solo cuando nadie escoge: lo que más se usa jugando. Después, el resto de la lista.
  const LIKE = ['fire-bolt', 'eldritch-blast', 'sacred-flame', 'produce-flame', 'vicious-mockery', 'guidance', 'mage-hand', 'light', 'prestidigitation', 'minor-illusion',
    'magic-missile', 'healing-word', 'cure-wounds', 'shield', 'bless', 'mage-armor', 'thunderwave', 'faerie-fire', 'guiding-bolt', 'hex', 'hunters-mark', 'sleep', 'entangle',
    'misty-step', 'spiritual-weapon', 'scorching-ray', 'hold-person', 'invisibility', 'moonbeam', 'pass-without-trace', 'lesser-restoration', 'aid',
    'fireball', 'counterspell', 'spirit-guardians', 'revivify', 'haste', 'lightning-bolt', 'dispel-magic', 'fly', 'conjure-animals', 'hypnotic-pattern',
    'polymorph', 'greater-invisibility', 'dimension-door', 'banishment', 'wall-of-fire', 'greater-restoration', 'cone-of-cold', 'wall-of-force', 'mass-cure-wounds', 'chain-lightning', 'disintegrate', 'heal', 'teleport', 'fire-storm', 'sunburst', 'meteor-swarm', 'wish'];
  const rank = id => { const i = LIKE.indexOf(id); return i < 0 ? LIKE.length : i; };
  const PREFER = {style: ['defense', 'dueling', 'archery', 'great-weapon-fighting'], pact: ['blade', 'tome', 'chain', 'talisman'], invocations: ['agonizing-blast', 'devils-sight', 'armor-of-shadows', 'repelling-blast', 'mask-of-many-faces'], metamagic: ['quickened', 'twinned', 'subtle', 'careful']};

  const SWAP = 'Puedes cambiar uno de los que ya sabías: tócalo para quitarlo y escoge otro.';
  const feature = id => D.features[id]?.name;
  const spellName = id => CT.spellNames[id] || FT.spells?.[id] || D.spells[id]?.name || id.replace(/-/g, ' ');
  function spellInfo(id) { const s = D.spells[id]; if (!s) return ''; const head = `${s.level ? 'Nivel ' + s.level : 'Truco'} · ${SCHOOL[s.school] || s.school}${s.concentration ? ' · concentración' : ''}`; let text = ''; try { text = H?.brief(id) || ''; } catch { /* sin resumen */ } return {head, text}; }
  const spellOption = id => { const i = spellInfo(id); return {id, name: spellName(id), head: i.head, info: i.text, level: D.spells[id].level}; };
  const featName = id => XT?.names?.[id] || FT.names?.[id] || id.replace(/-/g, ' ');
  const featInfo = id => FT.copy?.[id] || XT?.copy?.[id] || '';
  const skillName = id => RT.terms?.[id] || SKILLS[id] || id;
  const SKILLS = {acrobatics: 'Acrobacias', animalHandling: 'Trato con animales', arcana: 'Conocimiento arcano', athletics: 'Atletismo', deception: 'Engaño', history: 'Historia', insight: 'Perspicacia', intimidation: 'Intimidación', investigation: 'Investigación', medicine: 'Medicina', nature: 'Naturaleza', perception: 'Percepción', performance: 'Interpretación', persuasion: 'Persuasión', religion: 'Religión', sleightOfHand: 'Juego de manos', stealth: 'Sigilo', survival: 'Supervivencia'};
  const toolName = id => BT.toolNames?.[id] || AT.toolNames?.[id] || id.replace(/-/g, ' ');
  const langName = id => AT.languageNames?.[id] || id;
  const subName = id => SubT[id] || id;
  const named = (ids, name, info) => ids.map(id => ({id, name: name(id), ...(info && {info: info(id)})}));

  /* d: borrador del creador (clase, raza, trasfondo, números, level, pick). peoples: el pueblo propio de este mundo, si lo es.
   * Devuelve las elecciones que tocan (groups), lo que quedó puesto (pick) y la ficha revisada por el reglamento (character). */
  function build(d, {order, peoples = null, classSkills = [], locked = null} = {}) {
    const groups = [], pick = {}, chosen = d.pick || {}, level = max(1, min(20, Math.floor(d.level) || 1)), classId = d.classId;
    /* Una elección. Lo que la persona puso manda (si sigue siendo legal); los huecos se llenan solos. */
    function choose(key, tab, title, count, options, {prefer = [], repeat = false, note = ''} = {}) {
      if (count <= 0) return [];
      /* Al subir de nivel, lo de antes queda como estaba: solo se pregunta lo nuevo. Quien lleva una lista de conjuros
       * sabidos puede cambiar uno; los preparados se cambian libremente. */
      const prior = locked && locked[key] !== undefined ? [].concat(locked[key]) : null, free = key === 'prepared' || key === 'runesNow', swap = key === 'spells' ? 1 : 0;
      if (prior && !free && prior.length >= count) {
        const asked = [].concat(chosen[key] ?? []).filter((v, i, a) => options.some(o => o.id === v) && a.indexOf(v) === i), gone = prior.filter(v => !asked.includes(v));
        const mine = swap && chosen[key] !== undefined && asked.length >= count - swap && asked.length <= count && gone.length <= swap ? asked : prior, kept = mine.length < count ? [...mine, ...gone] : mine;
        if (swap) groups.push({key, tab, title, count, options, picked: mine, value: kept, repeat, note: SWAP, kept: prior, swap});
        pick[key] = kept; return kept;
      }
      const ids = options.map(o => o.id), asked = [].concat(chosen[key] ?? []), mine = asked.filter((v, i) => ids.includes(v) && (repeat || asked.indexOf(v) === i)).slice(0, count), full = [...mine];
      if (prior && !free) { const gone = prior.filter(v => !full.includes(v)); if (gone.length > swap) full.splice(0, full.length, ...prior, ...mine.filter(v => !prior.includes(v)).slice(0, count - prior.length)); }
      // Lo preparado parte de lo que ya traía; lo que se cambió al subir no vuelve a entrar solo.
      const fill = [...(free && prior || []), ...prefer, ...ids].filter(v => ids.includes(v) && (free || !prior?.includes(v)));
      // Dos puntos a la misma característica es lo normal; lo demás no se repite.
      for (let i = 0; full.length < count && i < fill.length; i++) { if (repeat) while (full.length < count) full.push(fill[i]); else if (!full.includes(fill[i])) full.push(fill[i]); }
      groups.push({key, tab, title, count, options, picked: chosen[key] === undefined ? full : prior && !free ? full.slice(0, max(mine.length, prior.length)) : mine, value: full, repeat, note: prior && swap ? SWAP : note, ...(prior && !free && {kept: prior, swap})});
      pick[key] = full; return full;
    }
    const one = (key, tab, title, options, o) => choose(key, tab, title, 1, options, o)[0];
    const out = {level, groups, pick, character: null, error: ''};

    // ---- especialización
    const subs = Sub.options(classId, level); let subclassId = '';
    if (subs.length) subclassId = one('subclass', 'nivel', 'Especialización', named(subs.map(s => s.id), subName));
    out.subclassId = subclassId; out.subclassAt = Sub.tiers[classId]?.[0] || 0;

    // ---- raza
    const speciesId = peoples ? 'human' : d.speciesId, subraceId = peoples ? '' : d.subraceId || '', rc = {ancestry: d.ancestry};
    let race = A.options(speciesId, subraceId, rc);
    const taking = [];   // idiomas ya sabidos
    if (race.sizeChoices) rc.size = one('size', 'origen', 'Tamaño', named(race.sizeChoices, v => SIZE[v] || v), {prefer: ['medium']});
    if (race.seasonChoice) rc.season = one('season', 'origen', 'Estación', named(S.seasons, v => ST.seasons[v]));
    if (race.spellAbilityChoice) rc.spellAbility = one('spellAbility', 'origen', 'Característica de su magia', named(['int', 'wis', 'cha'], v => ABILITY[v]), {prefer: order.filter(k => ['int', 'wis', 'cha'].includes(k))});
    if (race.trainingChoice) rc.trainingKind = one('trainingKind', 'origen', 'Entrenamiento', [{id: 'skill', name: 'Una habilidad'}, {id: 'tool', name: 'Una herramienta'}]);
    race = A.options(speciesId, subraceId, rc);
    if (race.tranceTraining) { rc.trainingKind = one('trainingKind', 'origen', 'Lo aprendido en trance', [{id: 'weapon', name: 'Un arma'}, {id: 'tool', name: 'Una herramienta'}]); rc.trainingId = one('training-' + rc.trainingKind, 'origen', rc.trainingKind === 'weapon' ? 'Arma' : 'Herramienta', named(rc.trainingKind === 'weapon' ? S.trainingWeapons : S.tools, rc.trainingKind === 'weapon' ? v => RT.weaponNames?.[v] || v : toolName)); race = A.options(speciesId, subraceId, rc); }
    if (race.cantripChoice) rc.cantrip = one('raceCantrip', 'origen', 'Truco de su linaje', A.cantrips.filter(id => D.spells[id]).map(spellOption), {prefer: LIKE});
    if (race.cantripChoices) rc.cantrip = one('raceCantrip', 'origen', 'Truco de su linaje', race.cantripChoices.map(spellOption));

    // ---- trasfondo y sus habilidades fijas
    const bg = B.options(d.backgroundId), classTools = [];
    const fixedRaceSkills = peoples ? [] : race.skills.slice(), peopleSkills = peoples?.skills || [];
    const pools = P.toolSlots(classId);
    pools.forEach((ids, i) => classTools.push(one('tool' + i, 'clase', pools.length > 1 ? 'Instrumento o herramienta ' + (i + 1) : 'Herramienta de su oficio', named(ids.filter(id => !classTools.includes(id) && id !== 'tinkers'), toolName))));
    const fixedTools = classId === 'artificer' ? ['thieves', 'tinkers'] : classId === 'rogue' ? ['thieves'] : classId === 'druid' ? ['herbalism'] : [];

    const known = [...race.languages];
    const extraLanguages = choose('raceLanguages', 'origen', 'Idiomas de su raza', race.extraLanguages, named(A.languages.filter(id => !known.includes(id)), langName), {prefer: ['elvish', 'dwarvish', 'goblin', 'sylvan']});
    rc.languages = extraLanguages; known.push(...extraLanguages);

    const skillsBg = bg.skillChoices ? choose('bgSkills', 'origen', 'Habilidades de su trasfondo', bg.skillChoices, named(bg.skillAllowed.filter(id => !fixedRaceSkills.includes(id)), skillName)) : bg.skills;
    const fixed = [...new Set([...skillsBg, ...fixedRaceSkills])];
    const klass = R.classes[classId], classPool = klass.skills.filter(id => !fixed.includes(id) && !peopleSkills.includes(id)), skills = classSkills.filter(id => classPool.includes(id)).slice(0, klass.skillCount);
    for (const id of classPool) if (skills.length < klass.skillCount && !skills.includes(id)) skills.push(id);
    const raceSkills = choose('raceSkills', 'origen', 'Habilidades de su raza', race.skillChoices, named(R.skillIds.filter(id => !fixed.includes(id) && !skills.includes(id)), skillName), {prefer: ['perception', 'stealth', 'persuasion']});
    rc.skills = raceSkills;
    const duplicates = bg.skillChoices ? skillsBg.filter(id => fixedRaceSkills.includes(id)).length : bg.skills.filter(id => fixedRaceSkills.includes(id)).length;
    const replaced = choose('replaceSkills', 'origen', 'Habilidad de reemplazo (la tenía dos veces)', duplicates, named(R.skillIds.filter(id => !fixed.includes(id) && !skills.includes(id) && !raceSkills.includes(id)), skillName));

    const toolsTaken = () => [...fixedTools, ...classTools, ...(rc.tools || []), ...race.tools];
    rc.tools = choose('raceTools', 'origen', 'Herramienta de su raza', race.toolChoices, named(race.toolAllowed.filter(id => !toolsTaken().includes(id)), id => id.startsWith('weapon:') ? RT.weaponNames?.[id.slice(7)] || id.slice(7) : toolName(id)));

    // ---- aumentos de su raza
    let abilityBonus;
    if (!peoples) {
      if (race.flexibleAbilities) {
        rc.plusTwo = one('plusTwo', 'origen', '+2 de su raza', named(R.abilities, k => ABILITY[k]), {prefer: order});
        rc.plusOne = one('plusOne', 'origen', '+1 de su raza', named(R.abilities.filter(k => k !== rc.plusTwo), k => ABILITY[k]), {prefer: order});
      } else if (race.abilityChoices) {
        const allowed = (race.abilityAllowed || R.abilities.filter(k => k !== 'cha'));
        rc.abilities = choose('raceAbilities', 'origen', 'Aumentos de +1 de su raza', race.abilityChoices, named(allowed, k => ABILITY[k]), {prefer: order.filter(k => !race.bonuses?.[k])});
      }
      abilityBonus = A.abilityBonuses(race, rc, false);
    } else abilityBonus = peoples.bonuses || {};
    const scores = {...d.points}; for (const [k, n] of Object.entries(abilityBonus)) scores[k] += n;

    // ---- elecciones del trasfondo
    const bc = {languages: [], tools: []};
    bg.toolSlots.forEach((kind, i) => bc.tools.push(one('bgTool' + i, 'origen', 'Herramienta de su trasfondo', named(B.toolGroups[kind].filter(id => !toolsTaken().includes(id) && !bc.tools.includes(id)), toolName))));
    const exotic = ['abyssal', 'celestial', 'draconic', 'deep-speech', 'infernal', 'undercommon', 'primordial', 'sylvan'];
    bc.languages = choose('bgLanguages', 'origen', 'Idiomas de su trasfondo', bg.languageCount, named(A.languages.filter(id => !known.includes(id)), langName), {prefer: bg.requiresExoticLanguage ? exotic : ['dwarvish', 'elvish', 'giant', 'goblin']});
    if (bg.requiresExoticLanguage && !bc.languages.some(id => exotic.includes(id))) { bc.languages = [exotic.find(id => !known.includes(id)), ...bc.languages.slice(1)]; pick.bgLanguages = bc.languages; }
    if (bg.skillChoices) bc.skills = skillsBg;
    if (bg.spellChoice) bc.spells = {cantrips: choose('bgCantrips', 'origen', 'Trucos de su trasfondo', 2, S.clericCantrips.filter(id => D.spells[id]).map(spellOption), {prefer: LIKE}), spell: one('bgSpell', 'origen', 'Conjuro de su trasfondo', S.clericSpells.filter(id => D.spells[id]).map(spellOption), {prefer: LIKE})};
    const doubled = bg.tools.filter(id => toolsTaken().includes(id));
    if (doubled.length) bc.toolReplacements = choose('bgReplace', 'origen', 'Herramienta de reemplazo', doubled.length, named(S.tools.filter(id => !toolsTaken().includes(id) && !bg.tools.includes(id) && !bc.tools.includes(id)), toolName));

    // ---- lo que ya sabe, para las mejoras
    const have = {skills: [...new Set([...fixed, ...skills, ...raceSkills, ...replaced])], expertise: [], tools: [...new Set([...toolsTaken(), ...bg.tools, ...bc.tools])], languages: [...known, ...bc.languages]};
    const expertise1 = classId === 'rogue' ? choose('expertise', 'clase', 'Pericias de pícaro', 2, named(have.skills, skillName), {prefer: ['stealth', 'perception']}) : [];
    have.expertise.push(...expertise1);

    // ---- mejoras y dotes, nivel por nivel
    const input = {
      ...M.initial({ancestryRules: '2014', backgroundRules: '2014'}), name: d.name || 'Sin nombre', classId, speciesId, subraceId, backgroundId: d.backgroundId, raceChoices: rc, backgroundChoices: bc,
      method: 'custom', customNote: 'Creador del mundo', abilities: {}, skills, expertise: expertise1, raceSkillReplacements: replaced, featSelections: [],
      armorId: 'none', shield: false, weaponId: 'dagger', defenseMode: 'armor', progression: P.initial()
    };
    input.progression.level = level; input.progression.subclassId = subclassId; input.progression.choices.tools = classTools;
    // La ficha suma sola los aumentos de su raza; a los pueblos de este mundo (que usan la hoja humana) se les compensa.
    for (const k of R.abilities) input.abilities[k] = peoples ? scores[k] - 1 : d.points[k];
    const sheetRace = A.options(speciesId, subraceId, rc);
    const feats = [], bgSpells = bg.spells || (bc.spells ? [...bc.spells.cantrips, bc.spells.spell].map(id => ({id})) : []);
    let final = {...scores};
    const classMeta = [];
    function featChoices(key, n, tier) {
      const def = F.catalog[key.id], c = {}, at = (k, title, options, o) => one(`${tier}.${k}`, 'nivel', title, options, o), some = (k, title, count, options, o) => choose(`${tier}.${k}`, 'nivel', title, count, options, o);
      const priorFeats = feats.map(f => f.out), context = () => P.previewFeatContext(input, sheetRace, n, {scoresAt: () => final, backgroundSpells: bgSpells});
      const languagePool = ['common', 'dwarvish', 'elvish', 'giant', 'gnomish', 'goblin', 'halfling', 'orc', 'abyssal', 'celestial', 'draconic', 'deep-speech', 'infernal', 'primordial', 'sylvan', 'undercommon'].filter(id => !have.languages.includes(id));
      if (def.abilities) c.ability = at('ability', '+1 de la dote', named(def.abilities.filter(k => final[k] < 20), k => ABILITY[k]), {prefer: order});
      if (def.skill) { const both = key.id === 'squat-nimbleness' && (def.skillAllowed || []).every(id => have.skills.includes(id)); c.skill = at('skill', 'Habilidad de la dote', named((def.skillAllowed || R.skillIds).filter(id => both || !have.skills.includes(id)), skillName), {prefer: ['perception', 'stealth', 'athletics']}); }
      if (def.expertise) c.expertise = at('expertise', 'Pericia de la dote', named([...new Set([...have.skills, c.skill].filter(Boolean))].filter(id => !have.expertise.includes(id)), skillName), {prefer: ['perception', 'stealth', 'athletics']});
      if (def.tool) { const artisan = ['alchemists', 'brewers', 'calligraphers', 'carpenters', 'cartographers', 'cobblers', 'cooks', 'glassblowers', 'jewelers', 'leatherworkers', 'masons', 'painters', 'potters', 'smiths', 'tinkers', 'weavers', 'woodcarvers']; c.tool = at('tool', 'Herramienta de la dote', named((key.id === 'artificer-initiate' ? artisan : S.tools).filter(id => !have.tools.includes(id)), toolName)); }
      if (def.language) c.language = at('language', 'Idioma de la dote', named(languagePool, langName));
      if (def.languageCount) c.languages = some('languages', 'Idiomas de la dote', def.languageCount, named(languagePool, langName));
      if (def.element) c.element = at('element', 'Tipo de daño', named(Object.keys(ELEMENT).filter(e => !priorFeats.some(f => f.element === e)), e => ELEMENT[e]), {prefer: ['fire']});
      if (def.proficiencyCount) c.proficiencies = some('proficiencies', 'Competencias de la dote', def.proficiencyCount, [...named(R.skillIds.filter(id => !have.skills.includes(id)), skillName).map(o => ({id: 'skill:' + o.id, name: o.name})), ...named(S.tools.filter(id => !have.tools.includes(id)), toolName).map(o => ({id: 'tool:' + o.id, name: o.name}))], {prefer: ['skill:perception', 'skill:stealth', 'skill:athletics']});
      if (def.weaponCount) c.weapons = some('weapons', 'Armas de la dote', def.weaponCount, Object.keys(M.weapons).filter(id => RT.weaponNames?.[id]).map(id => ({id, name: RT.weaponNames[id]})));
      if (def.magicInitiate || def.ritualCaster || def.attackCantrip) {
        c.magicClass = at('magicClass', 'Lista de conjuros', named(['wizard', 'cleric', 'druid', 'bard', 'sorcerer', 'warlock'], id => RT.classes[id]));
        const list = Object.values(D.spells).filter(s => s.classes.includes(c.magicClass)), ids = fn => list.filter(fn).map(s => spellOption(s.id));
        if (def.magicInitiate) { c.cantrips = some('cantrips-' + c.magicClass, 'Dos trucos', 2, ids(s => !s.level), {prefer: LIKE}); c.spell = at('spell-' + c.magicClass, 'Un conjuro de nivel 1', ids(s => s.level === 1), {prefer: LIKE}); }
        if (def.ritualCaster) c.rituals = some('rituals-' + c.magicClass, 'Dos rituales', 2, ids(s => s.level === 1 && s.ritual), {prefer: LIKE});
        if (def.attackCantrip) c.cantrip = at('cantrip-' + c.magicClass, 'Truco de ataque', ids(s => !s.level && s.attack_type), {prefer: LIKE});
      }
      if (def.maneuvers) c.maneuvers = some('maneuvers', 'Dos maniobras', 2, named(F.maneuvers, id => FT.maneuvers[id] || id));
      if (def.style) { c.style = at('style', 'Estilo de combate', named(F.styles, id => FT.styles[id] || id), {prefer: PREFER.style}); if (c.style === 'superior-technique') c.maneuver = at('maneuver', 'Maniobra', named(F.maneuvers, id => FT.maneuvers[id] || id)); }
      if (def.invocation) { c.invocation = at('invocation', 'Invocación', named(F.invocationOptions(classId, n, context().invocationChoices), invocationName), {prefer: PREFER.invocations}); if (c.invocation === 'book-of-ancient-secrets') c.rituals = some('rituals', 'Dos rituales', 2, Object.values(D.spells).filter(s => s.ritual && s.level === 1).map(s => spellOption(s.id)), {prefer: LIKE}); }
      if (def.metamagic) c.metamagic = some('metamagic', 'Dos metamagias', 2, named(F.metamagic.filter(id => !(locked?.metamagic || []).includes(id)), id => FT.metamagics[id] || id), {prefer: PREFER.metamagic});
      if (def.cantripList) c.cantrip = at('cantrip', 'Truco de la dote', F.cantripLists[def.cantripList].filter(id => D.spells[id]).map(spellOption), {prefer: LIKE});
      if (def.spellList) c.spell = at('spell', 'Conjuro de la dote', F.spellLists[def.spellList].filter(id => D.spells[id]).map(spellOption), {prefer: LIKE});
      if (def.expanded) expandedChoices(key.id, def, c, at, some, n);
      return c;
    }
    // Las dotes de suplementos piden cosas suyas (colegio, luna, plano…): se ofrecen las que el reglamento acepta.
    function expandedChoices(id, def, c, at, some, n) {
      const label = v => XT?.options?.[v] || AT.damageTypes?.[v] || ABILITY[v] || v;
      const words = (k, title, list) => { c[k] = at(k, title, named(list, label)); };
      if (def.castingAbility) words('castingAbility', 'Característica de su magia', ['int', 'wis', 'cha']);
      if (id === 'strixhaven-initiate') words('college', 'Colegio', ['lorehold', 'prismari', 'quandrix', 'silverquill', 'witherbloom']);
      if (id === 'initiate-of-high-sorcery') words('moon', 'Luna', ['nuitari', 'lunitari', 'solinari']);
      if (id === 'divinely-favored') words('alignment', 'Senda', ['good', 'neutral', 'evil']);
      if (id === 'scion-of-the-outer-planes') words('plane', 'Plano', ['chaotic', 'evil', 'good', 'lawful', 'outlands']);
      if (id === 'strike-of-the-giants') { words('strike', 'Golpe', ['cloud', 'fire', 'frost', 'hill', 'stone', 'storm']); words('saveAbility', 'Característica', ['str', 'con']); }
      if (id === 'rune-shaper') c.runes = some('runes', 'Runas', Math.floor((Math.ceil((n || 1) / 4) + 1) / 2), named(Object.keys(XF.runes), v => spellName(XF.runes[v])));
      const opts = XF.spellOptions?.(id, c, D.spells); if (!opts) return;
      if (opts.cantrips.length) { if (id === 'strixhaven-initiate') c.cantrips = some('cantrips-' + c.college, 'Dos trucos', 2, opts.cantrips.map(spellOption), {prefer: LIKE}); else c.cantrip = at('cantrip', 'Truco', opts.cantrips.map(spellOption), {prefer: LIKE}); }
      if (opts.spells.length) { if (id === 'initiate-of-high-sorcery') c.spells = some('spells-' + c.moon, 'Dos conjuros', 2, opts.spells.map(spellOption)); else c.spell = at('spell', 'Conjuro', opts.spells.map(spellOption), {prefer: LIKE}); }
    }
    // Una dote: primero cuál, luego lo que ella pida. Solo se ofrecen las que su ficha puede tomar en ese nivel.
    function featAt(key, tier, title, n) {
      const context = P.previewFeatContext(input, sheetRace, n, {scoresAt: () => final, backgroundSpells: bgSpells});
      const list = Object.keys(F.catalog).filter(id => {
        if (feats.some(f => f.id === id && !F.catalog[id].repeatable) || bg.feat === id) return false;
        const def = F.catalog[id]; if (def.abilities && def.abilities.every(k => final[k] >= 20)) return false;
        try { return F.eligible(id, {...context, priorFeats: feats.map(f => f.out)}); } catch { return false; }
      }).sort((a, b) => featName(a).localeCompare(featName(b), 'es'));
      const id = one(key, 'nivel', title, list.map(v => ({id: v, name: featName(v), info: featInfo(v)})), {prefer: ['tough', 'alert', 'lucky', 'mobile', 'sentinel']});
      if (!id) return null;
      const selection = {id, choices: {}}; selection.choices = featChoices(selection, n, `${tier}:${id}`);
      let resolved = {id, spells: []};
      try { resolved = F.resolve(selection, {...context, priorFeats: feats.map(f => f.out), skills: have.skills, expertise: have.expertise, tools: have.tools, languages: have.languages}); } catch { /* lo revisa la ficha completa */ }
      feats.push({id, out: resolved, at: n});
      for (const [k, v] of Object.entries(resolved.bonuses || {})) final[k] = min(20, final[k] + v);
      have.skills.push(...(resolved.skills || [])); have.expertise.push(...(resolved.expertise || [])); have.tools.push(...(resolved.tools || [])); have.languages.push(...(resolved.languages || [])); classMeta.push(...(resolved.metamagic || []));
      return selection;
    }
    if (sheetRace.featSlots) { const s = featAt('originFeat', 'origin', 'Dote de su origen', 1); if (s) input.featSelections = [s]; }
    const tiers = P.asiLevels(classId, level); out.tiers = tiers;
    for (const n of tiers) {
      const kind = one(`mejora${n}`, 'nivel', `Mejora del nivel ${n}`, [{id: 'asi', name: 'Subir características'}, {id: 'feat', name: 'Una dote'}]);
      if (kind === 'feat') { const feat = featAt(`dote${n}`, `d${n}`, `Dote del nivel ${n}`, n); if (feat) { input.progression.advancements[n] = {kind: 'feat', feat}; continue; } }
      const open = R.abilities.filter(k => final[k] < 20), prefer = [...order].sort((a, b) => (final[a] >= 20) - (final[b] >= 20));
      const two = choose(`asi${n}`, 'nivel', `Nivel ${n}: dos puntos`, 2, open.map(k => ({id: k, name: ABILITY[k], head: `ahora ${final[k]}`})), {prefer: [prefer[0]], repeat: true});
      const ids = []; for (let i = 0; i < 2; i++) { const k = two[i] && final[two[i]] < 20 ? two[i] : prefer.find(v => final[v] < 20); if (k) { final[k]++; ids.push(k); } }
      input.progression.advancements[n] = {kind: 'asi', abilities: ids};
    }

    // ---- lo que su clase pide
    const c = input.progression.choices, styleLevel = classId === 'fighter' ? 1 : ['paladin', 'ranger'].includes(classId) ? 2 : 99;
    if (level >= styleLevel) c.style = one('style', 'clase', 'Estilo de combate', named((classId === 'ranger' ? ['archery', 'defense', 'dueling', 'two-weapon-fighting'] : classId === 'paladin' ? ['defense', 'dueling', 'great-weapon-fighting', 'protection'] : F.styles).filter(s => !feats.some(f => f.out.style === s)), id => FT.styles[id] || id), {prefer: PREFER.style});
    const extra = classId === 'rogue' && level >= 6 ? 2 : classId === 'bard' ? level >= 10 ? 4 : level >= 3 ? 2 : 0 : 0;
    c.expertise = choose('expertiseMore', 'clase', 'Más pericias', extra, named(have.skills.filter(id => !have.expertise.includes(id)), skillName), {prefer: ['perception', 'stealth', 'athletics', 'persuasion']});
    const rune = feats.find(f => f.id === 'rune-shaper');
    if (rune) { const count = Math.floor(R.proficiency(level) / 2); if (count !== (rune.out.runes || []).length) c.runeChoices = choose('runesNow', 'nivel', 'Runas que tiene a este nivel', count, named(Object.keys(XF.runes), v => spellName(XF.runes[v])), {prefer: rune.out.runes || []}); }
    const sub = subclassId ? Sub.catalog[subclassId] : null, magicScores = {...final}; if (classId === 'barbarian' && level === 20) magicScores.con = min(24, magicScores.con + 4);
    const magic = P.magic(classId, level, magicScores, sub); out.magic = magic;
    if (classId === 'sorcerer') c.metamagic = choose('metamagic', 'clase', 'Metamagias', level < 3 ? 0 : 2 + (level >= 10 ? 1 : 0) + (level >= 17 ? 1 : 0), named(F.metamagic.filter(id => !classMeta.includes(id)), id => FT.metamagics[id] || id), {prefer: PREFER.metamagic});
    if (magic) {
      const list = P.spells(classId, magic.maxLevel, sub), cantripPool = list.filter(s => !s.level), spellPool = list.filter(s => s.level).sort((a, b) => a.level - b.level || spellName(a.id).localeCompare(spellName(b.id), 'es')), opt = arr => arr.map(s => spellOption(s.id));
      // Al llenar solo, se reparte entre los niveles que alcanza, empezando por el más alto.
      const spread = pool => { const by = []; for (let l = magic.maxLevel; l >= 1; l--) by.push(pool.filter(s => s.level === l).sort((a, b) => rank(a.id) - rank(b.id))); const all = []; for (let i = 0; all.length < pool.length; i++) for (const row of by) if (row[i]) all.push(row[i].id); return all; };
      c.cantrips = choose('cantrips', 'conjuros', 'Trucos', magic.cantrips, opt(cantripPool), {prefer: classId === 'rogue' && magic.third ? ['mage-hand', ...LIKE] : LIKE});
      if (magic.third && classId === 'rogue' && !c.cantrips.includes('mage-hand')) c.cantrips = pick.cantrips = ['mage-hand', ...c.cantrips.slice(0, -1)];
      const secretTiers = classId === 'bard' ? [...(subclassId === 'lore' && level >= 6 ? [6, 6] : []), ...[10, 14, 18].filter(n => level >= n).flatMap(n => [n, n])] : [];
      if (classId === 'warlock') {
        if (level >= 3) c.pact = one('pact', 'clase', 'Don del pacto', named(['blade', 'chain', 'tome', 'talisman'], id => CT.pacts[id]), {prefer: PREFER.pact});
        const count = P.row(classId, level).specific.invocations_known || 0;
        c.invocations = choose('invocations', 'clase', 'Invocaciones', count, named(P.invocations(level, c).filter(id => !feats.some(f => f.out.invocation === id)), invocationName), {prefer: PREFER.invocations});
        if (c.pact === 'tome') c.tome = choose('tome', 'conjuros', 'Trucos del Libro de las Sombras', 3, Object.values(D.spells).filter(s => !s.level && !c.cantrips.includes(s.id)).map(s => spellOption(s.id)), {prefer: LIKE});
        c.arcanum = {}; for (const n of [6, 7, 8, 9]) if (level >= 2 * n - 1) c.arcanum[n] = one('arcanum' + n, 'conjuros', `Arcano místico de nivel ${n}`, opt(P.spells('warlock', n, sub).filter(s => s.level === n && s.classes.includes('warlock'))), {prefer: LIKE});
      }
      if (secretTiers.length) {
        const tops = secretTiers.map(n => P.magic(classId, n, magicScores, sub).maxLevel);
        const all = Object.values(D.spells).filter(s => s.level <= magic.maxLevel);
        const secrets = choose('secrets', 'conjuros', 'Secretos mágicos (de cualquier clase)', secretTiers.length, opt(all.sort((a, b) => a.level - b.level)), {prefer: LIKE});
        // Cada secreto respeta el nivel que alcanzaba al ganarlo: los más bajos van primero.
        const sorted = [...secrets].sort((a, b) => D.spells[a].level - D.spells[b].level), used = new Set(); c.secrets = tops.map(top => { let id = sorted.find(v => !used.has(v) && D.spells[v].level <= top) || all.find(s => s.level <= top && !used.has(s.id) && !secrets.includes(s.id)).id; used.add(id); return id; });
      }
      const known = magic.known ? magic.known - secretTiers.filter(n => n !== 6).length : 0, mine = c.secrets || [];
      if (known) {
        const pool = spellPool.filter(s => !mine.includes(s.id));
        let chosenSpells = choose('spells', 'conjuros', 'Conjuros que sabe', known, opt(pool), {prefer: magic.third ? spread(pool.filter(s => (classId === 'fighter' ? ['abjuration', 'evocation'] : ['enchantment', 'illusion']).includes(s.school))) : spread(pool), note: magic.third ? `Casi todos deben ser de ${classId === 'fighter' ? 'abjuración o evocación' : 'encantamiento o ilusión'}.` : ''});
        if (magic.third) {
          const schools = classId === 'fighter' ? ['abjuration', 'evocation'] : ['enchantment', 'illusion']; let free = 1 + [8, 14, 20].filter(n => level >= n).length;
          chosenSpells = chosenSpells.filter(id => schools.includes(D.spells[id].school) || free-- > 0);
          for (const id of spread(pool.filter(s => schools.includes(s.school)))) if (chosenSpells.length < known && !chosenSpells.includes(id)) chosenSpells.push(id);
          pick.spells = chosenSpells;
        }
        c.spells = chosenSpells;
      }
      if (magic.book) {
        // El libro se llena conforme se sube: 6 de nivel 1 y 2 por nivel, cada uno de un nivel que ya alcanzara.
        const tops = []; for (let i = 0; i < magic.book; i++) tops.push(P.magic(classId, i < 6 ? 1 : 2 + Math.floor((i - 6) / 2), magicScores, sub).maxLevel);
        const wanted = choose('spellbook', 'conjuros', 'Libro de conjuros', magic.book, opt(spellPool), {prefer: spread(spellPool), note: 'Los seis primeros son de nivel 1.'});
        const used = new Set(), ascending = [...wanted].sort((a, b) => D.spells[a].level - D.spells[b].level);
        c.spellbook = tops.map((top, i) => { const fits = v => !used.has(v) && D.spells[v].level <= top; const later = tops.length - i - 1; let id = null; for (const v of ascending) if (fits(v)) { id = v; break; } if (!id) id = spellPool.map(s => s.id).filter(v => fits(v) && !wanted.includes(v)).sort((a, b) => D.spells[b].level - D.spells[a].level || rank(a) - rank(b))[0] || (later >= 0 ? spellPool.find(s => fits(s.id))?.id : null); used.add(id); return id; });
        pick.spellbook = c.spellbook;
      }
      if (magic.prepared) {
        const pool = magic.book ? spellPool.filter(s => c.spellbook.includes(s.id)) : spellPool;
        c.prepared = choose('prepared', 'conjuros', 'Conjuros preparados', min(magic.prepared, pool.length), opt(pool), {prefer: spread(pool), note: 'Se pueden cambiar al descansar.'});
      }
      out.bonusSpells = magic.bonusSpells.map(s => P.canonical(s.id));
    }

    // ---- la ficha completa, revisada por el reglamento
    try { out.character = M.create(input, RT).character; } catch (error) { out.error = error.message; }
    out.input = input; out.feats = feats.map(f => f.id); out.skills = out.character ? out.character.skillProficiencies : have.skills; out.expertise = out.character ? out.character.expertise : have.expertise;
    out.scores = out.character ? out.character.abilities : final; out.race = abilityBonus;
    return out;
  }
  const invocationName = id => FT.invocations?.[id] || CT.invocationNames?.[id] || feature('eldritch-invocation-' + id) || id.replace(/-/g, ' ');
  const errorText = code => CT.errors?.[code] || FT.errors?.[code] || ST.errors?.[code] || 'Falta o sobra algo en sus elecciones (' + code + ').';
  return {build, featName, featInfo, spellName, spellInfo, subName, skillName, errorText};
});
