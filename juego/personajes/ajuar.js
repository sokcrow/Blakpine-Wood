/* Ajuar: conjuntos medievales por capas. Cada uno dice qué va debajo de la armadura y qué va encima; la armadura en sí la pone el kit.
 * Capas, de dentro hacia fuera: camisa · jubón, coleto o sobretúnica · [armadura del kit] · sobrevesta, banda, faldón o esclavina · capa.
 * p es la paleta del oficio (tela, clara, acento, cuero), así todo combina. Sin armadura, un conjunto puede traer hombreras o brazales de adorno: no dan CA. */
const NONE = {type: 'ninguno'}, GOLD = '#d8b25a';
const cloth = (type, color, color2, o = {}) => ({type, color, color2, pattern: 'liso', ...o}), shirt = (p, o = {}) => cloth('camisa', p[1], p[0], {sleeve: 'recta', neck: 'v', ...o}), hose = (c = '#4a4038') => cloth('ajustado', c, '#555555');
const belt = (p, type = 'cinturon') => ({type, color: p[3], color2: GOLD}), boots = (p, type = 'bota_medieval') => ({type, color: p[3], color2: '#8a6a4a'}), cape = (kind, p, c = p[2]) => ({type: 'capa', cape: kind, color: c, color2: GOLD, lining: '#2a2420'});
const over = (type, color, color2, o = {}) => ({type, color, color2, color3: color2, belt: '#4a3020', pattern: 'liso', emblem: 'ninguno', hem: 'liso', side: 'izquierdo', ...o});
const trim = (p, o) => ({color: p[3], color2: '#3a2519', color3: '#c9a05a', ...o}), SIGNS = ['rombo', 'estrella', 'torre', 'sol', 'hoja', 'banda'];
export const STYLES = Object.freeze({
  viaje: {name: 'Jubón de viaje', make: (r, p) => ({top: shirt(p, {neck: 'camisa'}), vest: cloth('jubon', p[0], GOLD), waist: belt(p), bottom: hose(), outer: cape('corta', p), shoes: boots(p, 'bota_alta')})},
  coleto: {name: 'Coleto de cuero', make: (r, p) => ({top: shirt(p, {sleeve: 'remangada', neck: 'camisa_abierta'}), vest: cloth('coleto', p[3], p[1]), waist: belt(p, 'cinturon_ancho'), bottom: hose(p[0]), shoes: boots(p, 'bota_alta')})},
  sobretunica: {name: 'Sobretúnica', make: (r, p) => ({top: shirt(p), vest: cloth('sobretunica', p[0], p[2], {pattern: r.one(['liso', 'bordado'])}), waist: belt(p), bottom: hose(), shoes: boots(p)})},
  partida: {name: 'Colores partidos', make: (r, p) => ({top: shirt(p, {type: 'blusa'}), vest: cloth('jubon', p[0], p[2], {pattern: r.one(['partido', 'cuartelado'])}), waist: belt(p), bottom: cloth('ajustado', p[0], p[2], {pattern: 'partido'}), shoes: boots(p, 'mocasin')})},
  oficio_vendas: {name: 'Taller y vendas', make: (r, p) => ({top: shirt(p, {sleeve: 'remangada'}), vest: cloth('coleto', p[3], p[1]), waist: belt(p), bottom: cloth('recto', p[0], '#444444'), legwear: {type: 'vendas_pierna', color: '#cbb99c'}, shoes: boots(p, 'mocasin'), accessories: [{type: 'bolsa', color: GOLD, color2: '#7a4a2c'}]})},
  sobrevesta: {name: 'Sobrevesta larga', make: (r, p) => ({top: shirt(p), waist: belt(p), bottom: hose('#3b3530'), over: over('sobrevesta', p[0], p[1], {emblem: r.one(SIGNS), hem: r.one(['liso', 'picos'])}), shoes: boots(p)})},
  guardia: {name: 'Sobrevesta de guardia', make: (r, p) => ({top: shirt(p), waist: belt(p), bottom: hose(), over: over('sobrevesta_corta', p[0], p[2], {color3: p[1], pattern: r.one(['partido', 'cuartelado', 'liso']), emblem: r.one(['ninguno', ...SIGNS])}), shoes: boots(p)})},
  banda: {name: 'Banda de mando', make: (r, p) => ({top: shirt(p, {neck: 'alto'}), waist: belt(p), bottom: hose('#2f2a28'), over: over('banda', p[2], GOLD), shoes: boots(p, 'bota_alta')})},
  faldon: {name: 'Faldón con emblema', make: (r, p) => ({top: shirt(p), bottom: hose(), over: over('faldon', p[0], p[2], {emblem: r.one(SIGNS)}), shoes: boots(p)})},
  esclavina: {name: 'Esclavina', make: (r, p) => ({top: shirt(p), vest: cloth('coleto', p[3], p[1]), waist: belt(p), bottom: hose(), over: over('esclavina', p[0], p[2], {hem: r.one(['liso', 'picos'])}), shoes: boots(p, 'bota_alta')})},
  medio_manto: {name: 'Medio manto', make: (r, p) => ({top: shirt(p, {neck: 'camisa'}), vest: cloth('jubon', '#2b2930', GOLD), waist: belt(p), bottom: hose('#2b2930'), over: over('medio_manto', p[0], GOLD, {side: r.one(['izquierdo', 'derecho'])}), shoes: boots(p, 'bota_alta')})},
  pieles: {name: 'Tierras frías', make: (r, p) => ({top: shirt(p, {type: 'camiseta', neck: 'redondo', color: '#6a5a4a'}), vest: cloth('coleto', p[3], '#c9b48c'), waist: belt(p, 'cinturones'), bottom: hose(), over: over('cuello_piel', '#8a6a4a', '#4a3020', {color3: '#d8dadd'}), armor: trim(p, {arms: 'pieles', legs: 'pieles', color: '#8a6a4a'}), shoes: {type: 'bota_piel', color: '#6a5038', color2: '#3a2a1e'}})},
  hombrera: {name: 'Una hombrera', make: (r, p) => ({top: shirt(p, {sleeve: 'remangada'}), waist: belt(p, 'cinturones'), bottom: hose(p[0]), armor: trim(p, {shoulders: r.one(['laminas', 'cuero']), arms: 'cuero', side: r.one(['izquierdo', 'derecho'])}), shoes: boots(p, 'bota_alta')})},
  arena: {name: 'Correas y hombreras', make: (r, p, fem) => ({top: fem ? cloth('sin_mangas', p[2], p[0], {neck: 'cuadrado', sleeve: 'ninguna'}) : NONE, waist: belt(p, fem ? 'corse' : 'cinturon_ancho'), bottom: cloth(fem ? 'ajustado' : 'short', p[3], '#333333'), armor: trim(p, {shoulders: 'laminas', arms: 'cuero', legs: 'cuero', hips: 'cuero'}), shoes: boots(p, fem ? 'bota_alta' : 'sandalias')})}
});
// Qué conjuntos le quedan a la gente de cada oficio; se sortean, y con ellos dos guardias ya no salen iguales.
export const HABIT = Object.freeze({worker: ['coleto', 'sobretunica', 'oficio_vendas'], guard: ['guardia', 'guardia', 'sobrevesta', 'esclavina'], soldier: ['guardia', 'faldon', 'pieles', 'viaje'], knight: ['sobrevesta', 'banda', 'medio_manto'], crusader: ['sobrevesta', 'faldon'], rogue: ['coleto', 'esclavina', 'hombrera'], scout: ['esclavina', 'coleto', 'viaje'], bard: ['partida', 'medio_manto', 'viaje'], smith: ['oficio_vendas', 'coleto'], jarl: ['pieles'], raider: ['hombrera', 'pieles'], noble: ['medio_manto', 'sobretunica']});
export const wearing = (id, r, p, fem) => ({dress: NONE, ...STYLES[id].make(r, p, fem)});

/* Ropa que viene de fuera (una ficha hecha a partir de una imagen). El reglamento manda: la armadura es la del kit.
 * Si la del dibujo pesa lo mismo que la del kit, se respeta su aspecto; si no, se conservan sus colores y nada más. */
const WEIGHT = {cuero: 1, gambeson: 1, brigantina: 1, correas: 0, huesos: 0, malla: 2, escamas: 2, peto: 2, placas: 3}, SLOTS = ['top', 'vest', 'waist', 'bottom', 'dress', 'over', 'outer', 'legwear', 'shoes'], obj = v => v && typeof v === 'object' && !Array.isArray(v), chestOf = a => a?.chest && a.chest !== 'ninguno' ? a.chest : null;
export function pictured(gear, outfit) {
  if (!obj(outfit)) return gear; const out = {...gear, dress: NONE, vest: NONE, over: NONE, outer: NONE, legwear: NONE}, a = obj(outfit.armor) ? outfit.armor : {}, kit = gear.armor || {}, mine = chestOf(kit), drawn = chestOf(a);
  for (const k of SLOTS) if (obj(outfit[k])) out[k] = outfit[k]; if (Array.isArray(outfit.accessories)) out.accessories = outfit.accessories;
  const tint = Object.fromEntries(['color', 'color2', 'color3'].filter(k => a[k]).map(k => [k, a[k]]));
  if (!mine) out.armor = {...a, chest: WEIGHT[drawn] === 0 ? drawn : 'ninguno', ...Object.fromEntries(['shoulders', 'arms', 'legs', 'hips'].map(k => [k, /^(cuero|pieles|laminas|gambeson|huesos|taparrabo)$/.test(a[k]) ? a[k] : a[k] && a[k] !== 'ninguno' ? 'cuero' : 'ninguno']))};
  else out.armor = drawn && Math.abs((WEIGHT[drawn] ?? 9) - (WEIGHT[mine] ?? 9)) <= (WEIGHT[mine] >= 2 && WEIGHT[drawn] >= 2 ? 1 : 0) ? {...a} : {...kit, ...tint, ...(a.side && {side: a.side}), ...(a.helmet && {helmet: a.helmet})};
  return out;
}
