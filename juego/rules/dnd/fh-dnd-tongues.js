/* Blakpine Wood — idiomas en la charla (5e 2014). Exclusivo del modo D&D. Puro, sin DOM salvo `draw`.
 * Quién habla qué, si el personaje lo entiende, y cómo se ve lo que no entiende: runas dibujadas por
 * nosotros, una escritura por familia de idiomas. Lo escrito en runas NO es el texto cifrado: cada
 * palabra se cambia por letras inventadas antes de llegar a la pantalla, así nada delata lo que dijo.
 *
 * Una persona lleva sus idiomas en actor.npc.languages; si no, valen los de su especie (SRD 5.1). */
(function (root, factory) { const api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; root.FHDndTongues = api; })(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  // [nombre, escritura] — las escrituras del Manual del Jugador; las que no tienen, una propia.
  const LIST = {
    common: ['común', 'common'], dwarvish: ['enano', 'dwarvish'], elvish: ['élfico', 'elvish'], giant: ['gigante', 'dwarvish'], gnomish: ['gnomo', 'dwarvish'], goblin: ['goblin', 'dwarvish'], halfling: ['mediano', 'common'], orc: ['orco', 'dwarvish'],
    abyssal: ['abisal', 'infernal'], celestial: ['celestial', 'celestial'], draconic: ['dracónico', 'draconic'], 'deep-speech': ['habla de las profundidades', 'deep'], infernal: ['infernal', 'infernal'], primordial: ['primordial', 'dwarvish'], sylvan: ['silvano', 'elvish'], undercommon: ['infracomún', 'elvish'],
    aquan: ['acuano', 'dwarvish'], gith: ['gith', 'draconic'], gnoll: ['gnoll', 'infernal'], sahuagin: ['sahuagin', 'deep'], druidic: ['druídico', 'elvish']
  };
  const ids = Object.freeze(Object.keys(LIST)), name = id => LIST[id]?.[0] || 'un idioma extraño', script = id => LIST[id]?.[1] || 'deep';
  const join = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' y ' + l.at(-1);

  /* ---------- quién habla qué ---------- */
  const SPECIES = {}, put = (langs, list) => list.split(' ').forEach(id => { SPECIES[id] = langs.split(' '); });
  put('common goblin', 'goblin hobgoblin bugbear'); put('common orc', 'orc'); put('common draconic', 'kobold half-red-dragon-veteran lich'); put('draconic', 'lizardfolk'); put('gnoll', 'gnoll'); put('sahuagin', 'sahuagin'); put('aquan common', 'merfolk'); put('elvish undercommon', 'drow drider'); put('dwarvish undercommon', 'duergar'); put('gnomish undercommon', 'deep-gnome-svirfneblin'); put('undercommon', 'grimlock'); put('common druidic', 'druid');
  put('common giant', 'ogre cloud-giant storm-giant oni winter-wolf'); put('giant', 'hill-giant stone-giant frost-giant fire-giant troll'); put('giant orc', 'ettin'); put('goblin', 'worg');
  put('elvish sylvan', 'centaur dryad'); put('common elvish sylvan', 'satyr sprite treant'); put('common draconic sylvan', 'green-hag'); put('aquan common giant', 'sea-hag'); put('abyssal common infernal primordial', 'night-hag');
  put('common', 'harpy medusa doppelganger ghost ghast ghoul mummy mummy-lord wight wraith vampire-vampire vampire-spawn androsphinx gynosphinx guardian-naga will-o-wisp manticore'); put('abyssal common', 'spirit-naga lamia quasit'); put('abyssal', 'balor dretch glabrezu hezrou marilith nalfeshnee vrock minotaur'); put('abyssal aquan', 'merrow'); put('infernal', 'barbed-devil bearded-devil bone-devil chain-devil erinyes horned-devil ice-devil pit-fiend'); put('common infernal', 'imp rakshasa'); put('abyssal common infernal', 'succubus-incubus');
  put('primordial', 'air-elemental earth-elemental fire-elemental water-elemental azer djinni efreeti dust-mephit ice-mephit magma-mephit steam-mephit magmin salamander xorn gargoyle'); put('celestial common', 'couatl'); put('celestial common infernal', 'deva planetar solar'); put('celestial elvish sylvan', 'unicorn'); put('deep-speech', 'aboleth'); put('deep-speech undercommon', 'cloaker'); put('draconic', 'behir'); put('draconic', 'chimera'); put('aquan draconic', 'dragon-turtle');
  function ofSpecies(id, type = '') {
    if (SPECIES[id]) return SPECIES[id].slice(); if (/dragon-wyrmling$/.test(id)) return ['draconic']; if (/^(young|adult|ancient)-.*-dragon$/.test(id)) return ['common', 'draconic'];
    if (/^were/.test(id)) return /-(human|hybrid)$/.test(id) ? ['common'] : []; return type === 'humanoid' ? ['common'] : [];
  }
  const clean = list => [...new Set((Array.isArray(list) ? list : []).filter(id => Object.hasOwn(LIST, id)))].slice(0, 8);
  // Lo que habla alguien del mapa. Un personaje jugador lleva player.languages.
  function speaks(actor) { if (!actor) return []; const own = clean(actor.npc?.languages); return own.length ? own : ofSpecies(actor.bestiaryId || '', actor.creatureType || actor.type || ''); }
  const knows = player => { const l = clean(player?.languages); return l.length ? l : ['common']; };

  /* hear: entiende lo que dice; speak: puede contestarle. `via` dice qué conjuro lo hizo posible. */
  function link(player, actor) {
    const theirs = speaks(actor), mine = knows(player), shared = theirs.filter(id => mine.includes(id)), language = shared.includes('common') ? 'common' : shared[0] || theirs[0] || null, buffs = player?.buffs || {}, gift = 'tongues' in buffs || 'tongues' in (actor?.buffs || {});
    if (shared.length) return {hear: true, speak: true, language, via: null, mute: false}; if (!theirs.length) return {hear: false, speak: false, language: null, via: null, mute: true};
    if (gift) return {hear: true, speak: true, language, via: 'tongues', mute: false}; return {hear: 'comprehend-languages' in buffs, speak: false, language, via: 'comprehend-languages' in buffs ? 'comprehend-languages' : null, mute: false};
  }
  const share = (a, b) => !a || !b || a.some(id => b.includes(id));

  /* ---------- lo que no se entiende ---------- */
  const hash = (s, seed = 2166136261) => { let h = seed; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const LETTERS = 'abcdefghijklmnopqrstuvwx';
  // Cambia cada palabra por letras inventadas (la misma palabra siempre sale igual en ese idioma). Se pierde el original.
  function veil(text, language) {
    return String(text || '').replace(/\p{L}+|\d+/gu, w => { let h = hash(w.toLowerCase() + '|' + language), n = Math.max(1, [...w].length + (h % 3) - 1), out = ''; for (let i = 0; i < n; i++) { h = Math.imul(h ^ (h >>> 13), 1540483477) + i >>> 0; out += LETTERS[(h >>> 7) % LETTERS.length]; } return out; });
  }
  /* Lo que percibe el personaje: {text, tongue}. Con tongue, text son letras inventadas para dibujar en runas. */
  function hear(player, actor, text) { const l = link(player, actor); return l.hear || !l.language ? {text, tongue: null} : {text: veil(text, l.language), tongue: l.language}; }

  // Lo que se saca con señas: las palabras de más peso, sueltas y en orden.
  function gist(text, max = 4) { const l = String(text || '').match(/\p{L}{5,}/gu) || [], seen = new Set(), dull = /^(quien|donde|cuando|alguien|nadie|porque|tengo|puede|sobre|estás?|están|aquí|allá|entre|desde|hasta|algún|alguna|todos?|todas?)$/i, own = l.filter(w => !dull.test(w) && !seen.has(w.toLowerCase()) && seen.add(w.toLowerCase())), top = new Set(own.slice().sort((a, b) => b.length - a.length).slice(0, max)); return own.filter(w => top.has(w)).map(w => w.toLowerCase()); }

  /* ---------- runas ---------- */
  // Trazos propios en una celda de 10×16. Cada escritura combina un esqueleto con remates suyos.
  const P = {
    // Enana: palos rectos y cortes en ángulo, como hechos a cincel.
    dwarvish: {width: 1.7, cap: 'butt', join: 'miter', spine: ['M2 1V15', 'M8 1V15', 'M5 1V15', 'M2 15L5 1L8 15', 'M2 1L8 8L2 15', 'M8 1L2 8L8 15'], mark: ['M2 5L8 1', 'M2 11L8 7', 'M2 8H8', 'M2 3L8 9', 'M5 6L8 9L5 12']},
    // Élfica: líneas largas que se curvan, con puntos sueltos.
    elvish: {width: 1.2, cap: 'round', join: 'round', spine: ['M2 13C2 5 8 9 8 2', 'M8 13C9 5 1 7 3 2', 'M1 6C4 2 9 5 8 9S2 14 2 10', 'M5 1C1 6 9 9 5 15', 'M8 4C3 1 1 7 5 8S8 14 2 13', 'M2 3C2 14 8 14 8 6'], mark: ['M4 15.2H4.1', 'M7.5 .9H7.6', 'M1 9C4 7 6 11 9 9', 'M6 5C8 4 9 6 8 7', 'M2 1.5C4 0 6 3 8 1.5']},
    // Dracónica: garras y cuñas.
    draconic: {width: 1.5, cap: 'round', join: 'miter', spine: ['M1 2L9 5L3 14', 'M9 2L2 7L8 15', 'M2 1L5 15L8 1', 'M1 13L5 2L9 13', 'M9 1C3 3 2 9 6 15', 'M1 1C7 3 8 9 4 15'], mark: ['M6 8L9 10', 'M1 9L4 10', 'M4 5L7 4', 'M2 15L5 12', 'M8 7L9.5 11']},
    // Infernal: púas, ganchos y triángulos.
    infernal: {width: 1.3, cap: 'butt', join: 'miter', spine: ['M5 1V15M2 4L5 1L8 4', 'M2 2V13L8 15M8 2L2 7', 'M1 3H9L5 14Z', 'M2 15V5L5 1L8 5V15', 'M8 2H2L7 8L2 15H8', 'M5 15L1 8L5 1L9 8Z'], mark: ['M3 11H7', 'M5 6V9', 'M8 12L9.5 15', 'M1 1L3 3', 'M4 8L6 8']},
    // Celestial: esferas unidas por líneas.
    celestial: {width: 1.1, cap: 'round', join: 'round', spine: ['M5 5V15M5 1A2 2 0 1 0 5 5A2 2 0 1 0 5 1', 'M2 14L8 4M8 1A1.5 1.5 0 1 0 8 4A1.5 1.5 0 1 0 8 1', 'M5 4A4 4 0 1 0 5 12A4 4 0 1 0 5 4', 'M1 8H9M5 2V14', 'M2 2C2 12 8 12 8 2M5 9.5V15', 'M2 13A1.5 1.5 0 1 0 2 10A1.5 1.5 0 1 0 2 13M3 10.5L9 2'], mark: ['M5 8H5.1', 'M2 1.5H2.1M8 14H8.1', 'M3 15H7', 'M1 5H1.1', 'M8.8 9H8.9']},
    // Profunda: espirales y tentáculos.
    deep: {width: 1.4, cap: 'round', join: 'round', spine: ['M5 8C5 6 8 6 8 9S2 12 2 7S9 2 9 5', 'M1 15C1 8 9 12 5 6S9 1 9 1', 'M1 3C4 0 6 6 9 3M1 9C4 6 6 12 9 9', 'M5 1C0 4 10 7 5 10S5 15 5 15', 'M8 14C1 14 1 3 6 3S8 9 5 9'], mark: ['M1 14C3 12 4 16 6 14', 'M8 12H8.1', 'M2 1C3 3 1 4 3 5', 'M6 15.2H6.1']},
    // Común visto por quien no lo habla: letras de imprenta que no dicen nada.
    common: {width: 1.4, cap: 'round', join: 'round', spine: ['M2 15V2H7M2 8H6', 'M2 15L5 2L8 15M3 10H7', 'M8 4C6 1 2 2 2 8S6 15 8 12', 'M2 2V15H8', 'M2 15V2L8 15V2', 'M5 2V15M2 2H8'], mark: ['M8 7H8.1', 'M2 11H5', 'M6 5V9', 'M1 1H3']}
  };
  function glyph(letter, language) { const s = P[script(language)] || P.deep, h = hash(letter + script(language)), i = LETTERS.indexOf(letter); return s.spine[(i < 0 ? h : i) % s.spine.length] + s.mark[(i < 0 ? h >>> 4 : Math.floor(i / s.spine.length) + i * 2) % s.mark.length] + (h % 5 === 0 ? s.mark[(h >>> 3) % s.mark.length] : ''); }
  const SVG = 'http://www.w3.org/2000/svg';
  // Una palabra es un dibujo; entre palabras queda un espacio normal para que el globo parta líneas.
  function draw(doc, text, language) {
    const box = doc.createElement('span'), s = P[script(language)] || P.deep; box.className = 'tb-runes'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Habla en ' + name(language) + '. No lo entiendes.');
    for (const part of String(text || '').split(/(\s+)/)) {
      if (!part) continue; if (/^\s+$/.test(part)) { box.append(doc.createTextNode(' ')); continue; }
      const letters = [...part].filter(c => LETTERS.includes(c)), stop = /[.!?…]$/.test(part.replace(/[»)]+$/, '')), n = letters.length; if (!n) continue;
      const svg = doc.createElementNS(SVG, 'svg'), w = n * 11 + (stop ? 6 : 0); svg.setAttribute('viewBox', '-1 -1 ' + (w + 1) + ' 18'); svg.setAttribute('width', (w / 18 * 1.15).toFixed(2) + 'em'); svg.setAttribute('height', '1.15em'); svg.setAttribute('aria-hidden', 'true');
      letters.forEach((c, i) => { const p = doc.createElementNS(SVG, 'path'); p.setAttribute('d', glyph(c, language)); p.setAttribute('transform', 'translate(' + i * 11 + ' 0)'); svg.append(p); }); if (stop) { const p = doc.createElementNS(SVG, 'path'); p.setAttribute('d', 'M2 5H2.1M2 11H2.1'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-width', '2'); p.setAttribute('transform', 'translate(' + n * 11 + ' 0)'); svg.append(p); }
      svg.setAttribute('fill', 'none'); svg.setAttribute('stroke', 'currentColor'); svg.setAttribute('stroke-width', s.width); svg.setAttribute('stroke-linecap', s.cap); svg.setAttribute('stroke-linejoin', s.join); box.append(svg);
    }
    return box;
  }

  /* ---------- quien llega de fuera ---------- */
  const NAMES = {dwarvish: ['Brunhild', 'Dwalin', 'Thora', 'Orsik'], elvish: ['Ilanis', 'Caelith', 'Sylwen', 'Aramil'], giant: ['Hrolda', 'Skarn'], gnomish: ['Fibbel', 'Nyx', 'Orla'], goblin: ['Nix', 'Grik', 'Zazu'], halfling: ['Perrin', 'Lidda', 'Merric'], orc: ['Grasha', 'Urok', 'Shautha'], draconic: ['Vrask', 'Akra', 'Rhogar'], infernal: ['Zarai', 'Morthos'], abyssal: ['Xul', 'Ragna'], celestial: ['Aniel', 'Seraphe'], sylvan: ['Liriel', 'Fen'], undercommon: ['Vhara', 'Drisk'], primordial: ['Ember', 'Calder'], 'deep-speech': ['Ulth']};
  const nameFor = (language, taken = [], random = Math.random) => { const l = (NAMES[language] || ['Ari', 'Noor', 'Sael']).filter(n => !taken.includes(n)); return l[Math.min(l.length - 1, Math.floor(random() * l.length))] || 'Alguien de fuera'; };
  // Para los formularios del DM: los que tiene sentido que hable una persona.
  const CHOICES = Object.freeze(['dwarvish', 'elvish', 'orc', 'goblin', 'gnomish', 'halfling', 'giant', 'draconic', 'infernal', 'celestial', 'sylvan', 'undercommon', 'abyssal', 'primordial', 'deep-speech']);
  return Object.freeze({ids, CHOICES, name, script, join, clean, ofSpecies, speaks, knows, link, share, veil, gist, hear, glyph, draw, nameFor, scripts: Object.freeze(Object.keys(P))});
});
