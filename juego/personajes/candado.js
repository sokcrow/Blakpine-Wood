/* El candado: lo que el Motor de personajes puede hacer dentro del juego.
 * El motor completo trae ropa moderna, de playa y de fantasía suelta; aquí solo pasa gente creíble de una mesa medieval.
 * Se aplica a TODA ficha antes de construir el cuerpo —la sorteada, la del creador y la pegada a mano—, no solo en el menú.
 * Lo que ya cuida el motor (menores y pueblos pequeños siempre vestidos, razas sin calzado) sigue valiendo encima de esto. */
import {OPTIONS, RANGES} from './motor/character.js';
import {isYoung} from './motor/ages.js';
import {FEMB, RACES} from './motor/race.js';
import {ENEMY_LIST} from './motor/enemigos.js';

const W = text => text.split(' ');
export const ALLOWED = Object.freeze({
  top: W('ninguno camiseta sin_mangas camisa blusa sueter cruzada chaleco'), neck: W('redondo v alto camisa cuadrado camisa_abierta encaje'),
  sleeve: W('ninguna corta codo recta ajustada holgada farol campana remangada'), vest: W('ninguno sastre cruzado jubon coleto sobretunica'),
  waist: W('ninguno cinturon corse fajin cinturones cinturon_ancho faja_hebillas'), bottom: W('ninguno ajustado recto vestir holgado short falda_larga falda_media'),
  dress: W('ninguno tunica tabardo campesina corte habito hechicero sacerdotisa pieles'), dressSleeve: W('auto ninguna corta codo recta ajustada farol campana'), outer: W('ninguno capa poncho pelliza zamarra chaqueta_pieles'), cape: OPTIONS.cape, over: OPTIONS.over, legwear: W('ninguno calcetas vendas_pierna'),
  shoes: W('descalzo zapatos mocasin bota_alta bota_medieval escarpe sandalias bota_piel'), pattern: W('liso rayas verticales cuadros puntos rombos zigzag ondas hojas flores estrellas partido cuartelado bordado'),
  helmet: W('ninguno yelmo visera barbuta nasal capellina cofia_malla capucha craneo sombrero_mago gorro_piel capucha_piel gorro_lana'), chest: W('ninguno placas malla escamas cuero gambeson huesos peto brigantina correas'),
  shoulders: W('ninguno placas cuero pieles huesos puas escamas laminas gambeson'), arms: W('ninguno placas malla cuero pieles huesos'), legs: W('ninguno placas malla cuero pieles'), hips: W('ninguno placas malla cuero pieles taparrabo'),
  weapon: W('ninguna garrote clava daga hacha_mano jabalina martillo_ligero maza baston hoz lanza_inf ballesta_ligera dardo arco_corto honda hacha mangual guja hacha_doble espadon alabarda lanza espada mazo lucero pica estoque cimitarra espada_corta tridente pico_guerra martillo latigo cerbatana ballesta_mano ballesta_pesada arco red arpon baculo'),
  shield: W('medieval redondo tribal broquel puas roto torre'), idle: W('natural baja atras hombro cruzada diagonal plantada'), ready: OPTIONS.ready, walk: W('auto normal ligera firme pesada suelta'),
  lens: W('ovalados redondos media_luna'), expression: W('neutral feliz enojo triste'),
  accessory: W('medallon llave aretes hombreras correas brazales bolsa broche bufanda lentes guantes manoplas vendas guantelete diadema parche venda_ojo cinta_pelo cofia corona tiara gorguera plumas_pelo penacho collar_colmillos collar_cuentas pintura_guerra carcaj'),
  // solo para monstruos y seres de otros planos: la gente trae sus alas, cuernos y cola por su raza
  creature: W('alas_angel alas_demonio cuernos halo orejas_gato cola_gato cola_demonio mascara_hueso pintura_cuerpo')
});
// Medidas de gente de verdad. El motor deja ir más lejos; el juego no.
const MEASURE = {bust: [.6, 1.3], waist: [.88, 1.3], hips: [.86, 1.16], glutes: [.6, 1.3], thighs: [.85, 1.2], calves: [.85, 1.2], shoulders: [.88, 1.15], head: [.95, 1.08], arms: [.85, 1.25], legs: [.9, 1.15], hands: [.9, 1.12], legLength: [.9, 1.1], chinSharp: [0, .8]};
const FACE = {eyeSize: [.85, 1.15], irisSize: [.8, 1.2], mouthWidth: [.8, 1.3], browSize: [.8, 1.25]}, HAIR = {ahoge: [0, 0], volume: [.95, 1.12]}, RACE = {wingSize: [.8, 1.15]};
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, only = (list, v, other) => list.includes(v) ? v : other;
const clamp = (group, limits) => { for (const k in limits) if (group[k] !== undefined) { const v = Number(group[k]), [a, b] = limits[k]; if (Number.isFinite(v)) group[k] = Math.max(a, Math.min(b, v)); else delete group[k]; } };
const NONE = 'ninguno', SHIRT = {type: 'camiseta', sleeve: 'corta', neck: 'redondo', color: '#d8cbb0', color2: '#8a6f4a', pattern: 'liso', fit: 'normal'}, HOSE = {type: 'recto', color: '#5a4a3a', color2: '#4a3a2c', pattern: 'liso'};

/* ficha → ficha permitida. No toca la original.
 * creature: monstruo o ser de otro plano (puede llevar alas, halo…). hero: quien juega; siempre una persona adulta. */
export function lock(spec, {creature = false, hero = false} = {}) {
  const s = structuredClone(obj(spec)), get = k => s[k] = {...obj(s[k])}, body = get('body'), A = ALLOWED;
  if (typeof s.race === 'string') s.race = {type: s.race}; const race = get('race'); if (!RACES[race.type]) race.type = 'humano';
  // muertos andantes: solo las criaturas. A los huesos y a las vendas no hay nada que taparles.
  if (!creature || !ENEMY_LIST.includes(s.enemy?.type)) delete s.enemy; const shroud = /^(esqueleto|momia)$/.test(s.enemy?.type);
  if (!OPTIONS.build.includes(body.build)) body.build = 'esbelto'; if (hero && isYoung(body.build)) body.build = 'esbelto'; if (hero && isYoung(body.mix)) { body.mix = body.build; body.mixAmount = 0; }
  // una persona adulta no se mezcla con el cuerpo de un menor, ni al revés
  if (isYoung(body.mix) !== isYoung(body.build)) { body.mix = body.build; body.mixAmount = 0; }
  clamp(body, MEASURE); clamp(get('face'), FACE); clamp(get('hair'), HAIR); clamp(race, RACE); const young = isYoung(body.build), fem = FEMB.test(body.build);
  if (s.face.expression !== undefined) s.face.expression = only(A.expression, s.face.expression, 'neutral');
  const top = get('top'), vest = get('vest'), waist = get('waist'), bottom = get('bottom'), dress = get('dress'), over = get('over'), outer = get('outer'), leg = get('legwear'), shoes = get('shoes'), armor = get('armor');
  top.type = only(A.top, top.type ?? 'camiseta', top.type === undefined ? 'camiseta' : 'sin_mangas'); if (top.neck !== undefined) top.neck = only(A.neck, top.neck, 'redondo'); if (top.sleeve !== undefined) top.sleeve = only(A.sleeve, top.sleeve, 'recta');
  if (fem && top.fit) top.fit = 'normal';
  vest.type = only(A.vest, vest.type ?? NONE, NONE); waist.type = only(A.waist, waist.type ?? NONE, 'cinturon'); bottom.type = only(A.bottom, bottom.type ?? 'recto', /^falda/.test(bottom.type) ? 'falda_media' : 'recto');
  if (bottom.rise === 'baja') bottom.rise = 'auto';
  dress.type = only(A.dress, dress.type ?? NONE, 'tunica'); if (dress.sleeve !== undefined) dress.sleeve = only(A.dressSleeve, dress.sleeve, 'auto');
  over.type = only(A.over, over.type ?? NONE, NONE); if (armor.side !== undefined) armor.side = only(OPTIONS.armorSide, armor.side, 'ambos');
  outer.type = only(A.outer, outer.type ?? NONE, NONE); if (outer.cape !== undefined) outer.cape = only(A.cape, outer.cape, 'clasica'); leg.type = only(A.legwear, leg.type ?? NONE, NONE); shoes.type = only(A.shoes, shoes.type ?? 'bota_medieval', 'bota_medieval');
  for (const p of ['helmet', 'chest', 'shoulders', 'arms', 'legs', 'hips']) armor[p] = only(A[p], armor[p] ?? NONE, NONE);
  for (const g of [top, vest, bottom, dress, over, outer, leg]) if (g.pattern !== undefined) g.pattern = only(A.pattern, g.pattern, 'liso');
  // Nada de lencería ni trajes de baño: debajo de la ropa va siempre lo mismo, liso y sencillo.
  s.under = {top: 'auto', bottom: 'short', color: '#4a4038', color2: '#8a7a62', pattern: 'liso', detail: 'liso'}; s.swim = {type: NONE, over: 'nada'};
  const clad = dress.type !== NONE, tall = Number(s.tall) || Number(body.height) || 1.7, plate = !/^(ninguno|huesos|correas)$/.test(armor.chest);
  // De la cintura para arriba solo un hombre adulto puede ir sin camisa; de la cintura para abajo, nadie va sin ropa.
  if (!clad && !shroud && top.type === NONE && !plate && (fem || young || tall < 1.4 && race.type !== 'enano')) Object.assign(top, SHIRT, {type: 'sin_mangas', sleeve: 'ninguna'});
  if (!clad && !shroud && bottom.type === NONE) Object.assign(bottom, HOSE); if (young || tall < 1.4) { if (armor.hips === 'taparrabo') armor.hips = NONE; if (/^(huesos|correas)$/.test(armor.chest) && (young || fem)) armor.chest = 'cuero'; }
  const w = get('weapon'); w.type = only(A.weapon, w.type ?? 'ninguna', 'ninguna'); if (w.shield) w.shieldType = only(A.shield, w.shieldType, 'medieval'); if (young) Object.assign(w, {type: 'ninguna', shield: false});
  if (s.stance) { get('stance'); for (const k of ['idle', 'ready', 'walk']) if (s.stance[k] !== undefined) s.stance[k] = only(A[k], s.stance[k], k === 'walk' ? 'auto' : 'natural'); }
  if (s.glasses?.shape !== undefined) s.glasses = {...s.glasses, shape: only(A.lens, s.glasses.shape, 'redondos')};
  const seen = new Set(); s.accessories = (Array.isArray(s.accessories) ? s.accessories : []).filter(a => a && !seen.has(a.type) && (A.accessory.includes(a.type) || creature && A.creature.includes(a.type)) && seen.add(a.type)).slice(0, creature ? 6 : 5);
  return s;
}
// ¿Esta ficha pasa tal cual? Sirve para avisar que algo se cambió.
export const passes = (spec, who) => { const a = lock(spec, who), same = (x, y) => x && typeof x === 'object' ? Object.keys(x).every(k => same(x[k], y?.[k])) : x === y; return same(obj(spec), a); };
