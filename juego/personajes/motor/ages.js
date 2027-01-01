// ages.js — children and teenagers for crowds and stories. Their bodies are plain and straight, and they are always dressed:
// this list is applied inside complete(), so no sheet, look, image or menu can put anything else on them.
import {statures,isSmall,FEMB,bareFeet,bareNo} from './race.js';
export const YOUNG={nino:{height:[1,1.45]},adolescente:{height:[1.45,1.78]}};
export const isYoung=b=>Object.hasOwn(YOUNG,b);
// the human child has a wardrobe of its own, and nothing else in the engine can be put on it; nobody else can wear it either
export const KIDWEAR={top:['camiseta','sudadera','camisa'],bottom:['bermuda','pantalon','falda_rodilla'],dress:['ninguno','overol','uniforme','aventurero'],outer:['ninguno','abrigo'],waist:['ninguno'],vest:['ninguno'],over:['ninguno'],swim:['ninguno'],legwear:['ninguno','calcetas','largas','medias'],shoes:['tenis','tenis_tiras','zapatos','mocasin','oxford','bota_trabajo','bota_medieval']};
const ONLYKID={top:['sudadera'],bottom:['bermuda','pantalon','falda_rodilla'],dress:['overol','uniforme','aventurero'],shoes:['tenis_tiras']};
export const isKid=(build,race='humano')=>build=='nino'&&(race||'humano')=='humano';
// what a child of an older file wore, and what it opens with now
const NOW={top:v=>/sueter|trenzas/.test(v)?'sudadera':/camisa|blusa|cruzada|chaleco/.test(v)?'camisa':'camiseta',bottom:v=>/^falda/.test(v)?'falda_rodilla':/short|pescador|bermuda/.test(v)?'bermuda':'pantalon',dress:v=>v=='ninguno'?v:'aventurero',outer:v=>v=='ninguno'?v:'abrigo',legwear:v=>/larga|venda|polaina/.test(v)?'largas':v=='medias'?v:'calcetas',shoes:v=>/medieval|piel|alta|vuelta|hebillas|escarpe/.test(v)?'bota_medieval':/bota|botin|plataforma/.test(v)?'bota_trabajo':'tenis'},
 KIDACC=/^(lentes|bufanda|medallon|llave|flor_pelo|curita|cinta_pelo|bonete|auriculares|guantes|diadema|orejas_gato|corona|petate|broche)$/,KIDEYES=/^(estrella|sereno|redondo|cansado|sorprendido|tierno|somnoliento|heroico|sonriente)$/,/* the lines of age belong to grown-ups */OLD=/^(maduro|anciano)$/;
const W=s=>s.split(' '),
 WEAR={top:[W('camiseta sin_mangas camisa blusa sueter trenzas chaleco'),'camiseta'],bottom:[W('recto vestir holgado short falda_media falda_larga falda_plisada falda_volantes falda_picos bombacho pescador'),'recto'],dress:[W('ninguno tunica tabardo habito hechicero sacerdotisa toga'),'ninguno'],waist:[W('ninguno cinturon fajin cinturones cinturon_ancho faja_hebillas'),'ninguno'],legwear:[W('ninguno calcetas vendas_pierna polainas'),'calcetas'],shoes:[W('descalzo tenis zapatos bota_cordones oxford mocasin bota_trabajo bota_medieval escarpe sandalias bota_piel bota_neon bota_vuelta bota_hebillas geta'),'tenis']},
 NO_ACC=/^(correa_muslo|arnes|gargantilla|mono_cintura|pintura_cuerpo|cordon_cintura|correas|arnes_cuero|ligas_cuero|cadena_cadera|tatuaje|costuras|velo_joyas)$/,NECK=W('redondo alto camisa corbatin chorrera lazo');
// may this value be worn at this age? slot and key as in the sheet
const kidMay=(slot,key,v)=>key=='type'&&KIDWEAR[slot]?KIDWEAR[slot].includes(v):slot=='armor'?v=='ninguno':slot=='accessories'?KIDACC.test(v):slot=='stance'&&key=='walk'?v!='pasarela':slot=='face'?key=='eyes'?KIDEYES.test(v):key=='brows'?/^(estrella|suave|neutral|alta|sorprendido|tierno|somnoliento|heroico|sonriente)$/.test(v):key=='lips'?v=='ninguno':key=='lashes'?v!='largas':true:slot!='under';
export const allowed=(build,slot,key,v,race)=>isKid(build,race)?kidMay(slot,key,v):key=='type'&&ONLYKID[slot]?.includes(v)?false:bareFeet(race)&&bareNo(slot,key,v,race)?false:!isYoung(build)?!isSmall(race)||!smallNo(race,build,slot,key,v):(key=='type'&&WEAR[slot]?WEAR[slot][0].includes(v):slot=='top'&&key=='neck'?NECK.includes(v):slot=='top'&&key=='fit'?v=='normal':slot=='armor'&&key=='chest'?!/huesos|correas/.test(v):slot=='armor'&&key=='hips'?!/taparrabo|hojas/.test(v):slot=='accessories'?!NO_ACC.test(v):slot=='bottom'&&key=='rise'?v!='baja':slot=='stance'&&key=='walk'?v!='pasarela':/* make-up is for grown-ups: no lined eye, no painted lips */slot=='face'?!(/^(eyes|brows)$/.test(key)&&(v=='delineado'||OLD.test(v))||key=='lips'&&v!='ninguno'):slot=='swim'||slot=='under'?false:true);
export const heights=(b,race='humano')=>statures(race,YOUNG[b]?.height);
// grown-up bodies start at 1.40 m: shorter than that is a child's body, with its rules
export function young(o){const b=o.body;if(!isKid(b.build,o.race?.type))for(const g in ONLYKID)if(ONLYKID[g].includes(o[g].type))o[g].type={top:'sueter',bottom:'recto',dress:'ninguno',shoes:'tenis'}[g];const[hl,hh]=heights(b.build,o.race?.type);b.height=Math.min(hh,Math.max(hl,b.height));if(isYoung(b.mix)&&b.mix!=b.build){b.mix=b.build;b.mixAmount=0}
 if(!isYoung(b.build))return isSmall(o.race?.type)?small(o):o;
 b.mix=b.build;b.mixAmount=0;for(const k of['bust','waist','hips','glutes','thighs','calves'])b[k]=1;
if(isKid(b.build,o.race?.type)){for(const g in KIDWEAR)if(!KIDWEAR[g].includes(o[g].type))o[g].type=NOW[g]?.(o[g].type)||'ninguno';for(const k in o.armor)if(!/color|side/.test(k))o.armor[k]='ninguno';o.accessories=o.accessories.filter(a=>KIDACC.test(a.type));const f=o.face;if(!KIDEYES.test(f.eyes))f.eyes='estrella';if(!kidMay('face','brows',f.brows))f.brows='estrella';if(f.lashes=='largas')f.lashes='auto'}
 else for(const g in WEAR)if(!WEAR[g][0].includes(o[g].type))o[g].type=WEAR[g][1];if(!NECK.includes(o.top.neck))o.top.neck='redondo';o.top.fit='normal';if(o.bottom.rise=='baja')o.bottom.rise='auto';
 if(/huesos|correas/.test(o.armor.chest))o.armor.chest='cuero';if(/taparrabo|hojas/.test(o.armor.hips))o.armor.hips='ninguno';
 Object.assign(o.under,{top:'camiseta',bottom:'ciclista',color:'#7d8594',color2:'#6a7180',pattern:'liso',detail:'liso'});Object.assign(o.swim,{type:'ninguno',over:'nada'});
 if(o.stance.walk=='pasarela')o.stance.walk='auto';
 o.face.lips='ninguno';for(const k of['eyes','brows'])if(o.face[k]=='delineado'||OLD.test(o.face[k]))o.face[k]=o.body.youth=='varon'?b.build=='nino'?'infantil':'juvenil':o.body.youth=='chica'?'luminoso':k=='eyes'?'sereno':'suave';
 o.accessories=o.accessories.filter(a=>!NO_ACC.test(a.type));return o}

// grown-ups of the small peoples (dwarf, halfling, gnome) wear the whole wardrobe, but always go dressed: no lingerie, swimwear or low necklines.
// A dwarf man may go bare-chested, like any warrior.
const smallNo=(race,build,slot,key,v)=>{const man=race=='enano'&&!FEMB.test(build);
 if(slot=='swim'||slot=='under')return true;if(slot=='accessories')return /^(correa_muslo|arnes|arnes_cuero|ligas_cuero|cadena_cadera)$/.test(v);
 if(slot=='top'&&key=='type')return /^(tirantes|strapless|corto)$/.test(v)||/^(ninguno|vendado)$/.test(v)&&!man;if(slot=='top'&&key=='neck')return /^(escote|v_profundo|corazon)$/.test(v);if(slot=='top'&&key=='fit')return v=='cenida'&&!man;
 if(slot=='bottom'&&key=='type')return v=='ninguno';if(slot=='dress'&&key=='type')return v=='coctel';if(slot=='armor'&&key=='chest')return /huesos|correas/.test(v)&&!man;if(slot=='armor'&&key=='hips')return /taparrabo|hojas/.test(v)&&!man;return false};
function small(o){const b=o.body,no=(g,k)=>smallNo(o.race.type,b.build,g,k,o[g][k]);for(const k of['bust','glutes'])b[k]=Math.min(1,b[k]);
 if(no('dress','type'))o.dress.type='tunica';const d=o.dress.type!='ninguno';if(!d&&no('top','type'))o.top.type='camiseta';if(no('top','neck'))o.top.neck='redondo';if(no('top','fit'))o.top.fit='normal';if(!d&&no('bottom','type'))o.bottom.type='recto';
 if(no('armor','chest'))o.armor.chest='cuero';if(no('armor','hips'))o.armor.hips='ninguno';
 Object.assign(o.under,{top:!d&&o.top.type=='ninguno'?'auto':'camiseta',bottom:'ciclista',color:'#7d8594',color2:'#6a7180',pattern:'liso',detail:'liso'});Object.assign(o.swim,{type:'ninguno',over:'nada'});
 o.accessories=o.accessories.filter(a=>!smallNo(o.race.type,b.build,'accessories','type',a.type));return o}
