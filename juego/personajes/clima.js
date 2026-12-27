/* Ropa según el clima. Toma la ficha ya sorteada y cambia solo lo de encima: la cara, el cuerpo, los colores y la armadura del kit
 * no se tocan, así que el mismo nombre sigue siendo la misma persona, abrigada o ligera.
 * El azar es propio (dice con «frio» o «calor»), para no mover el sorteo de nadie. */
const NONE = {type: 'ninguno'}, on = v => !!v?.type && v.type !== 'ninguno', FUR = ['#8a6a4a', '#7a6250', '#9a8468', '#5f5248', '#a89880'];
const WARM_DRESS = /^(pieles|habito|hechicero|sacerdotisa|corte)$/, FLESHLESS = /esqueleto|espectro|no_muerto/;
// Un tono más hondo de la misma tela: el paño grueso se ve más oscuro.
const deep = (c, k = .82) => /^#[0-9a-f]{6}$/i.test(c || '') ? '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('') : c;
const add = (list, a) => list.some(v => v.type === a.type) ? list : [...list, a];
/* p: paleta del oficio (tela, clara, acento, cuero). r: azar propio. young: menor de edad. */
export function winter(sheet, {r, p, fem, trade, young}) {
  const s = {...sheet}, fur = r.one(FUR), clad = on(s.dress), kit = on({type: s.armor?.chest}), watch = /guard|soldier|knight|crusader/.test(trade), hood = on({type: s.armor?.helmet}); let extras = [...(s.accessories || [])];
  // La primera capa: manga larga y cuello cerrado. Sin coraza, un suéter de lana hace el trabajo.
  if (!clad || !WARM_DRESS.test(s.dress.type)) {
    if (!on(s.top)) s.top = {type: 'camisa', color: p[1], color2: p[0], pattern: 'liso', sleeve: 'recta', neck: 'alto'};
    s.top = {...s.top, sleeve: 'recta', neck: 'alto'}; if (!kit && !clad && !on(s.vest) && !on(s.over) && r.chance(.6)) s.top = {...s.top, type: 'sueter', color: deep(p[0], .95), color2: p[2]};
    if (s.top.type === 'sin_mangas') s.top.type = 'camiseta';
  }
  if (clad && s.dress.type === 'campesina') { s.top = NONE; s.dress = {...s.dress, sleeve: 'recta'}; }
  if (s.dress?.sleeve && /ninguna|corta|codo/.test(s.dress.sleeve)) s.dress = {...s.dress, sleeve: 'recta'};
  if (!clad && /^(short|falda_media)$/.test(s.bottom?.type || '')) s.bottom = {...s.bottom, type: s.bottom.type === 'short' ? 'recto' : 'falda_larga'};
  // Lo de encima: una capa que cubra. Quien vigila la lleva atrás, para que no le estorbe el brazo.
  const lined = {type: 'capa', color: deep(on(s.outer) ? s.outer.color : r.one([p[0], p[2], p[3]])), color2: fur, lining: deep(p[3], .6)}, cut = s.outer?.type === 'capa' ? s.outer.cape : null;
  if (watch) { if (on(s.over) && !/esclavina|cuello_piel|medio_manto/.test(s.over.type) || kit && r.chance(.45)) s.outer = {...lined, cape: cut === 'capucha' ? 'capucha' : 'piel'}; else { s.over = {type: 'cuello_piel', color: fur, color2: deep(p[3]), color3: '#d8dadd', belt: '#4a3020', pattern: 'liso', emblem: 'ninguno', hem: 'liso', side: 'izquierdo'}; s.outer = NONE; } }
  else if (young) s.outer = {...lined, cape: r.one(['capucha', 'corta'])};
  else if (trade === 'smith' || !clad && r.chance(.28)) { s.over = {type: 'cuello_piel', color: fur, color2: deep(p[3]), color3: '#d8dadd', belt: '#4a3020', pattern: 'liso', emblem: 'ninguno', hem: 'liso', side: 'izquierdo'}; s.outer = NONE; if (!on(s.vest)) s.vest = {type: 'coleto', color: p[3], color2: p[1], pattern: 'liso'}; }
  else { s.outer = {...lined, cape: cut === 'capucha' ? cut : r.one(hood ? ['piel', 'piel', 'clasica'] : ['capucha', 'capucha', 'piel', 'piel', 'clasica'])}; if (/esclavina|cuello_piel|medio_manto/.test(s.over?.type || '')) s.over = NONE; }
  // Manos, cuello y pies. Las botas de metal y los pies de quien no se calza se quedan.
  if (s.shoes?.type !== 'escarpe') s.shoes = {type: 'bota_piel', color: p[3], color2: fur};
  if (r.chance(watch ? .85 : trade === 'smith' ? 0 : .7)) extras = add(extras, {type: 'guantes', color: deep(p[3], .9), color2: '#2a1e16'});
  if (s.outer?.type === 'capa' && s.outer.cape !== 'capucha' && s.outer.cape !== 'piel' && !on(s.over) || r.chance(.3) && !on(s.over) && s.outer?.cape !== 'piel') extras = add(extras, {type: 'bufanda', color: r.one([p[2], deep(p[2]), p[1]]), color2: p[0]});
  // En brazos y piernas sin armadura, pieles amarradas.
  if (!young && !kit && !clad) { const a = {...s.armor}; if (!on({type: a.legs}) && r.chance(.45)) a.legs = 'pieles'; if (!on({type: a.arms}) && !extras.some(v => v.type === 'guantes') && r.chance(.6)) a.arms = 'pieles'; if (a.legs === 'pieles' || a.arms === 'pieles') Object.assign(a, {color: fur, color2: deep(p[3]), color3: a.color3 || '#c9a24a'}); s.armor = a; }
  s.accessories = extras; return s;
}
// Con calor sobra lo de encima: se quitan capa, chaleco y bufanda, y la manga sube. Un hombre no se queda sin camisa por esto.
export function summer(sheet, {r, trade, young}) {
  const s = {...sheet}, kit = on({type: s.armor?.chest}); if (!/knight|crusader|lord/.test(trade)) s.outer = NONE; if (/esclavina|cuello_piel|medio_manto/.test(s.over?.type || '')) s.over = NONE;
  if (!kit && on(s.vest) && on(s.top) && r.chance(.6)) s.vest = NONE; if (on(s.top) && /recta|holgada|farol|campana|ajustada/.test(s.top.sleeve || 'recta')) s.top = {...s.top, sleeve: r.one(['corta', 'remangada', 'codo']), neck: s.top.neck === 'alto' ? 'redondo' : s.top.neck};
  if (s.shoes?.type === 'bota_piel') s.shoes = {...s.shoes, type: 'sandalias'}; else if (!kit && !young && /bota_alta|bota_medieval/.test(s.shoes?.type || '') && r.chance(.4)) s.shoes = {...s.shoes, type: 'sandalias'};
  if (!kit) { const a = {...s.armor}; for (const k of ['arms', 'legs']) if (a[k] === 'pieles') a[k] = 'ninguno'; s.armor = a; } s.accessories = (s.accessories || []).filter(a => !/bufanda|guantes/.test(a.type)); return s;
}
export function suited(sheet, clima, o) { return clima === 'frio' && !FLESHLESS.test(sheet.race?.type || '') ? winter(sheet, o) : clima === 'calor' ? summer(sheet, o) : sheet; }
