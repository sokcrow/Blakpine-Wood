// race.js — peoples of fantasy. A race is a layer over the build: it changes proportions, ears and stature and adds horns,
// tail, snout, tusks, beard or scales. Clothes read the finished body, so every garment fits every race.
// Names and statures from the SRD 5.2.1 (CC-BY-4.0, see references/razas.md); the looks are our own.
import {clamp,lerp,add,mul,norm,smooth} from './mesh.js';
import {Shape} from './kit.js';
import {tailRig,MOOD_LIST} from './tail.js';
import {hareEars,plumeEars,hareFeet,hareFace,pompon,HARE,FINS,finEars,webbing} from './folk.js';
import {BIRDS,kindOf,eyeOf,COLORS,birdHead,birdBody,birdKin,birdTail,plumage,chest,armPlumes} from './bird.js';
import {WING_LIST} from './wing.js';
import {FAE,FAEWING_LIST,faeWings} from './fae.js';
import {COATS,MANES,SCALES,neckScales,beastOf,beastEye,beastHead,covered} from './fiera.js';
import * as D from './paint.js';
import {isBeast,beastBody,beastArms,beastTail,tailGirth} from './pelaje.js';
const{poly,line,mir,fillAll,shadow,tone,INK}=D;
// body: multipliers over the measures of the build · head, legs: size against the body · height: metres of a grown-up, usual one last
export const RACES={
 humano:{n:'humano',height:[1.4,2.4,1.7],ear:'humana',skins:['#fbe3d6','#f3cdb4','#d9a47c','#a97650','#8a5a4a','#5b382c'],kit:{}},
 elfo:{n:'elfo',height:[1.5,2,1.75],ear:'elfo',head:1.07,legs:.96,body:{shoulders:.96,arms:.94,legs:.95},skins:['#fdeade','#f1d3b8','#c99a78','#8f6a58','#cfd6e6','#7d7f9e'],kit:{}},
 enano:{n:'enano',rough:1,height:[1.2,1.5,1.35],ear:'humana',ears:1.12,head:1.17,legs:.62,body:{},jaw:.25,man:{shoulders:1.34,waist:1.34,hips:1.20,arms:1.30,legs:1.08,thighs:.98,calves:.92,hands:1.32,faceWidth:1.08,neck:1.42},stout:{fore:.74,ankle:1.42,foot:1.22,apart:20},woman:{shoulders:1.44,waist:1.36,hips:1.20,arms:1.36,legs:1.08,thighs:.96,calves:.94,hands:1.24,faceWidth:1.06,neck:1.40},skins:['#f3cdb4','#e0a986','#c98a66','#a97650','#7a4d3a','#b9a79b'],kit:{beard:'trenzada',nose:'ancha'}},
 mediano:{n:'mediano',height:[.85,1.05,.95],ear:'mediano',head:1.32,legs:.90,body:{hands:1.04},skins:['#f8d9c0','#ecbb94','#d39b72','#a97650','#7d5140','#5b382c'],kit:{feet:'velludos'}},
 gnomo:{n:'gnomo',height:[.95,1.2,1.05],ear:'elfo',head:1.32,legs:.90,body:{hands:1.04},skins:['#a9b4c2','#8fa6bd','#7089a8','#b8babd','#8d9096','#5f6b7c'],kit:{}},
 // power: how much muscle the people carries over any build (sculpt.js, 'fuerza'); big but shapely, narrow at the waist
 orco:{n:'orco',rough:.9,height:[1.75,2.2,1.95],ear:'orco',head:.98,legs:1,mouth:2.45,push:8,body:{shoulders:1.08,arms:1.10,hands:1.14,faceWidth:1.05},jaw:.42,neck:1.08,power:.62,man:{shoulders:1.13,waist:1.05,hips:1.03,arms:1.20,legs:1.15,calves:1.08,hands:1.36,faceWidth:1.03,neck:1.16},woman:{shoulders:1.20,waist:1.07,hips:1.06,arms:1.34,legs:1.16,thighs:1.03,calves:1.10,hands:1.20,faceWidth:.98,neck:1.14,jaw:-.24,mouth:.76,push:5},skins:['#6f9a4f','#8fa66a','#4c7446','#8a8a4e','#96693f','#b5583f','#a03a34','#6e2f30'],kit:{tusks:'medianos',nose:'ancha'}},
 semiorco:{n:'semiorco',rough:.45,height:[1.6,2.05,1.82],ear:'semiorco',mouth:1.55,push:3,body:{hands:1.05},jaw:.18,power:.34,man:{shoulders:1.10,arms:1.15,legs:1.06,calves:1.03,hands:1.16,faceWidth:1.02,neck:1.12},woman:{shoulders:1.08,waist:1.01,hips:1.03,arms:1.14,legs:1.06,hands:1.12,neck:1.04,jaw:-.14,mouth:.86,push:2},skins:['#a9b07e','#93a274','#75865a','#b3a36f','#bd8f66','#c57a5e','#b35a4c','#8a4640'],kit:{tusks:'cortos'}},
 tiefling:{n:'tiefling',height:[1.5,2,1.75],ear:'elfo',body:{},skins:['#a83c50','#c9524a','#e07a6a','#7a2433','#d98a6a','#e59ab0','#b565a7','#8a5aa0','#54407f','#6b6fb5','#4a78b0','#4f9a9a','#6f9a6a','#4f4a6a','#3a3440','#d9d3e2','#f3cdb4','#a97650'],kit:{horns:'curvos',tail:'demonio'}},
 // chosen by a god: a graceful human whose eyes and skin give a hint of it. Haloes, wings and lights are left to the game
 celestial:{n:'celestial',height:[1.5,2,1.78],ear:'humana',head:.98,legs:1.025,body:{},man:{shoulders:1.04,waist:.97},woman:{waist:.98,neck:.96},skins:['#fbe3d6','#f3cdb4','#d9a47c','#a97650','#8a5a4a','#5b382c','#f3ebe6','#e6c48e','#c08f5c','#c9cdd8','#d2deea','#8f97b0'],kit:{gaze:'clara'}},
 // kin of giants: the tallest, carved rather than bulky: small head, broad back, long legs, skin of stone with marks of their lineage
 goliat:{n:'goliat',rough:.75,height:[2.1,2.4,2.25],ear:'humana',ears:.94,head:.885,legs:1.045,mouth:1.12,push:2,body:{},jaw:.30,power:.52,man:{shoulders:1.17,waist:1.03,arms:1.17,legs:1.09,calves:1.05,hands:1.24,faceWidth:1.03,neck:1.20},woman:{shoulders:1.15,waist:1.02,hips:1.02,arms:1.20,legs:1.08,calves:1.04,hands:1.14,neck:1.10,jaw:-.20,mouth:.92,push:0},skins:['#a39f98','#bdb4a9','#83868c','#9c8576','#6d7280','#cfc4b5','#6a605a','#b0947e'],kit:{lineage:'piedra',nose:'ancha'}},
 // mountain folk of wool and horns: short, sturdy and soft of face, under a cloud of waves
 lanae:{n:'lanae',height:[1.2,1.5,1.4],ear:'oveja',head:1.16,legs:.90,body:{},man:{shoulders:1.06,waist:1.04,arms:1.06},woman:{shoulders:1.0,hips:1.03,thighs:1.03},skins:['#f8e0cf','#ecc3a2','#cf9a74','#a06f50','#6f4a3a','#4a332c','#d8cfd2','#8a7f86'],kit:{horns:'carnero'}},
 // people of the moon: a human body on the feet of a hare, with its ears and the hint of its face
 moonfae:{n:'moonfae',height:[1.5,1.75,1.62],ear:'conejo',head:1.05,legs:1,mouth:.72,body:{},man:{shoulders:.98},woman:{},skins:['#fbe9e2','#f3cdb4','#d9a47c','#a97650','#6b4636','#e6e2ee','#c3bfd6','#8f8aa8','#565069'],kit:{nose:'conejo',tail:'pompon'}},
 // half way between a human and the bird folk, nearer to the human: wings, legs of a bird and feathers for ears
 elnae:{n:'elnae',talon:0,height:[1.5,1.8,1.68],ear:'plumas',head:1.0,legs:1.0,body:{},man:{shoulders:1.03,waist:.96,arms:.97,thighs:1.05,calves:.95},woman:{waist:.97,arms:.95,thighs:1.04,calves:.95},skins:['#fbe3d6','#f3cdb4','#d9a47c','#a97650','#8a5a4a','#5b382c','#e9dfe2'],kit:{tail:'plumas'}},
 // fairies: slender humans with wings of light; the element gives them their colours (fae.js)
 hada:{n:'hada',height:[1.2,1.8,1.5],ear:'elfo',head:1.10,legs:.98,body:{shoulders:.95,arms:.92,hands:.94},man:{shoulders:.97,waist:.96,legs:.95},woman:{waist:.96,legs:.95,neck:.95},skins:['#fdeade','#f3cdb4','#d9a47c','#a97650','#6b4636','#f6d5e2','#d6e8f6','#e3dcf6','#dcefd2','#f7e6b8'],kit:{fae:'flores',faeWing:'clasica'}},
 // river folk: humans with fins for ears and a skin between their fingers
 undae:{n:'undae',fan:.9,height:[1.5,1.8,1.66],ear:'aleta_abanico',head:1.0,legs:1.01,body:{hands:1.05},man:{shoulders:1.04,waist:.96},woman:{shoulders:1.01,waist:.98},skins:['#8fc4c0','#5f9fae','#7fb58c','#a9c7e0','#6f86b8','#b9a6d6','#e8a894','#f0cdb4','#b9835c','#6b4636'],kit:{}},
 // lynx folk: slender and quick, the whole head a cat's; the coat, the stripes and the pale fur have a colour each (fiera.js)
 felinae:{n:'felinae',height:[1.5,1.95,1.74],ear:'humana',head:1.06,legs:1.02,body:{},neck:1.12,man:{waist:.96,shoulders:1.02},woman:{waist:.97},skins:['#b87343','#c9975a','#8e8a86','#d8c3a0','#5a4a46','#e6ddd0','#8a5238','#3f3d45'],kit:{snout:'felino',tail:'lisa'}},
 goblin:{n:'goblin',rough:.4,height:[1,1.2,1.1],ear:'goblin',head:1.30,legs:.86,mouth:1.7,push:2,body:{hands:1.16},man:{shoulders:.98,arms:.94,legs:.94},woman:{shoulders:.96,arms:.90,mouth:1.35},skins:['#7fae4a','#9ab84e','#5f8f4a','#b0b04a','#4f7f63','#c08a3e','#b5603c','#6f8a86'],kit:{nose:'larga',tusks:'cortos'}},
 draconido:{n:'dracónido',rough:.55,height:[1.6,2.1,1.9],ear:'aleta',legs:.98,body:{hands:1.10},neck:1.26,man:{shoulders:1.17,waist:1.12,arms:1.24,hands:1.06,legs:1.10,neck:1.14},woman:{shoulders:.95,waist:.95,arms:.92,hands:.96,legs:.95,neck:.88},skins:['#54446e','#b8402f','#c9a24a','#3f7fb0','#4f8f5a','#3f424c','#b87a4a','#d5dbe2','#8f9aa8'],kit:{horns:'dragon',crest:'puas',tail:'dragon',snout:'dragon',scales:'cuerpo'}},
 // swamp folk: heavy, stooped, the head carried far ahead of the chest; a long broad muzzle with the teeth outside. The women are lean
 lizalin:{n:'lizalin',rough:.75,height:[1.7,2,1.9],ear:'humana',head:1.0,legs:.95,body:{hands:1.12},neck:1.42,man:{power:.42,shoulders:1.27,waist:1.24,hips:1.08,arms:1.30,legs:1.16,hands:1.14,neck:1.24},woman:{shoulders:.98,waist:.97,arms:.95,legs:.98,hands:.96,neck:1.10},skins:['#5f7a45','#7d8a4c','#4a6a5c','#6e6142','#4f5a5e','#8a7a4a','#3f4a3a','#d8d3bd'],kit:{crest:'puas',tail:'dragon',snout:'dragon',scales:'cuerpo'}},
 // small kin of the dragonborn: same skull, claws and stance, but thin, light, with a narrow muzzle, big eyes and a nervous tail
 kobold:{n:'kobold',rough:.15,height:[.7,1,.9],ear:'aleta',head:1.55,legs:.76,body:{shoulders:.90,waist:.92,hips:.95,arms:.84,legs:.90,hands:1.16},neck:1.02,man:{shoulders:.97,waist:.95,arms:.95,neck:.94},woman:{shoulders:.98,neck:.92},skins:['#b5583a','#c98a3f','#8a6a3f','#6f8f4a','#3f7f6a','#4a78a8','#5a5560','#d5cfc2'],kit:{horns:'chicos',crest:'puas',tail:'dragon',snout:'dragon',scales:'cuerpo'}},
 // bird folk: which bird it is decides the head, the neck, the plumage and the colours (bird.js)
 aviano:{n:'aviano',talon:1,height:[1.45,1.95,1.7],ear:'humana',head:1.12,legs:.98,body:{hands:1.08},man:{shoulders:1.12,waist:.96,arms:.98,legs:.94},woman:{shoulders:.98,waist:.95,arms:.90,legs:.92,neck:.94},skins:['#7a4a30','#5b6a7e','#33343f','#97a5b8','#f3efe7','#8a9bb0','#3f9f55','#b0562b','#c9b28a','#a8483c'],kit:{snout:'pico',tail:'plumas',scales:'plumas'}},
 // crows without wings: short, slight, big headed
 kenku:{n:'kenku',talon:1,height:[1,1.5,1.25],ear:'humana',head:1.46,legs:.77,body:{shoulders:.95,waist:.95,hips:.97,arms:.92,legs:.94,hands:1.10},man:{shoulders:1.06,waist:.98,neck:1},woman:{shoulders:.98,arms:.95,neck:.94},skins:['#3b3a52'],kit:{snout:'pico',tail:'plumas',scales:'plumas'}}};
export const TRAITS={horns:['ninguno','curvos','carnero','rectos','cortos','dragon','lira','chicos','triples','cabra','toro','antilope','pegados','espiral','cuatro','partido','uno','ramas'],crest:['ninguna','puas','melena','vela','placas','plumas','nuca','penacho','abanico','peine'],tail:['ninguna','demonio','punta_corazon','bifida','puas','mechon','latigo','rizo','lisa','dragon','plumas','pompon'],tusks:['ninguno','cortos','medianos','grandes'],beard:['ninguna','bigote','perilla','corta','completa','larga','trenzada'],nose:['normal','ancha','redonda','larga','conejo'],snout:['ninguno','dragon','pico','felino'],scales:['ninguna','cara','cuerpo','plumas'],feet:['normales','velludos'],gaze:['normal','clara','luminosa'],sign:['ninguna','pecas_luz','bajo_ojos','pomulo','entrecejo','clavicula','luna_llena','luna_creciente','luna_nueva'],spots:['ninguna','motas'],lineage:['ninguno','piedra','nube','fuego','escarcha','colina','tormenta'],fae:Object.keys(FAE),faeWing:['ninguna',...FAEWING_LIST]};
// the peoples shaped like a human wear the same bodies, heads and builds; the rest have a skull of their own and wait for their own base
export const isKin=r=>!r||/^(humano|elfo|mediano|gnomo|tiefling|celestial|lanae|moonfae|elnae|hada|undae|felinae)$/.test(r);
// the big peoples wear them too, grown men and women: the drawn bodies and heads, with their own measures and features carved on them
export const isHulk=(r,build)=>/^(orco|semiorco|goliat)$/.test(r)&&!/^(nino|nina|adolescente)/.test(build);
// what they add to the build. The muscle is already in it: these are widths only, so nothing is counted twice
const HULK={orco:{shoulders:1.18,waist:1.05,hips:1.04,arms:1.14,legs:1.10,calves:1.06,hands:1.36,neck:1.15,fore:1.27,palm:1.22},goliat:{shoulders:1.15,waist:1.01,arms:1.08,legs:1.05,hands:1.20,neck:1.06,fore:1.10,palm:1.12,len:1.075},
 semiorco:{shoulders:1.10,waist:1.03,hips:1.02,arms:1.09,legs:1.06,calves:1.04,hands:1.17,neck:1.10,fore:1.14,palm:1.11},
 /* the women: broad shoulders and back, arms and thighs with strength, over the waist and the hips of a woman */orca:{shoulders:1.24,waist:1.12,hips:1.03,arms:1.27,legs:1.09,thighs:1.16,calves:1.14,back:1.14,girth:[1,1.17,1.10,1,1.10,1],hands:1.18,neck:1.20,fore:1.14,palm:1.12},
 semiorca:{shoulders:1.14,waist:1.06,hips:1.01,arms:1.15,legs:1.05,thighs:1.09,calves:1.07,back:1.07,girth:[1,1.10,1.06,1,1.06,1],hands:1.09,neck:1.11,fore:1.08,palm:1.06},
 goliata:{shoulders:1.21,waist:1.08,hips:1.0,arms:1.19,legs:1.07,thighs:1.10,calves:1.09,back:1.10,girth:[1,1.14,1.08,1,1.07,1],hands:1.11,neck:1.14,fore:1.08,palm:1.06,len:1.06}};
export const hulkKey=(r,fem)=>fem?r.slice(0,-1)+(r=='goliat'?'ta':'a'):r;
// the features on the finished head, in the measures of the drawing [x, y, z]: jaw, ledge of the brow, cheekbones and the hollow under them
const tuskFace=(J,C,F,B)=>([x,y,z])=>{const a=Math.abs(x),f=smooth(-10,40,z),j=smooth(212,262,y),b=smooth(150,176,y)*(1-smooth(180,196,y)),c=smooth(196,212,y)*(1-smooth(218,240,y));return[x*(1+J*j+C*c),y,z+f*(F*j*(1-smooth(26,64,a))+B*b*(1-.35*smooth(40,74,a)))]},
 rockFace=(k,B=8.5)=>([x,y,z])=>{const a=Math.abs(x),f=smooth(-10,40,z),j=smooth(224,268,y),b=smooth(150,174,y)*(1-smooth(178,192,y)),c=smooth(194,208,y)*(1-smooth(214,226,y)),h=smooth(220,232,y)*(1-smooth(244,262,y));return[x*(1+k*(.07*j+.045*c-.035*h)),y,z+k*f*(5*j*(1-smooth(22,56,a))+B*b*(1-.3*smooth(40,74,a))+5*c*smooth(26,48,a)-4.5*h*smooth(26,46,a))]};
export const CARVE={orco:tuskFace(.21,.04,11,9.5),semiorco:tuskFace(.10,.02,5.5,5),orca:tuskFace(.21,.035,8,1.4),semiorca:tuskFace(.10,.02,4,.7),goliat:rockFace(1),goliata:rockFace(.6,2)};
export const RACE_LIST=Object.keys(RACES),NONE={horns:'ninguno',crest:'ninguna',tail:'ninguna',tusks:'ninguno',beard:'ninguna',nose:'normal',snout:'ninguno',scales:'ninguna',feet:'normales',gaze:'normal',sign:'ninguna',spots:'ninguna',lineage:'ninguno',fae:'flores',faeWing:'ninguna'};
// grown-up peoples of small stature: they always go dressed, like the engine asks of every body under 1.40 m
export const isSmall=r=>/^(enano|mediano|gnomo|lanae|goblin|hada|kobold|kenku)$/.test(r);
// dragonborn never wear human footwear, socks or helmets: their claws, horns and muzzle always show
// nor do bird folk: talons and beak
export const bareRace=r=>/^(draconido|aviano|kobold|kenku|lizalin)$/.test(r);
// a hare's paws and the talons of the elnae take no shoes either, but their heads are human enough for any helmet
export const bareFeet=r=>bareRace(r)||r=='moonfae'||r=='elnae';
/* the dragonborn of the new head does wear helmets: its horns stay out of them */const noHelm=r=>bareRace(r)&&r!='draconido';
export const bareNo=(slot,key,v,r)=>/^(shoes|legwear)$/.test(slot)&&key=='type'?v!=(slot=='shoes'?'descalzo':'ninguno'):noHelm(r)&&slot=='armor'&&key=='helmet'&&v!='ninguno';
export function bareKit(o){if(bareFeet(o.race.type)){o.shoes.type='descalzo';o.legwear.type='ninguno'}if(noHelm(o.race.type))o.armor.helmet='ninguno';return o}
export const kitOf=(r,man=true,young)=>{const k={...NONE,...RACES[r].kit};if(!man)k.beard='ninguna';if(r=='lizalin'&&!man)Object.assign(k,{crest:'melena',spots:'motas'});if(r=='goliat'&&(!man||young)||r=='orco'&&!man)k.nose='normal';if(r=='semiorco'&&man&&!young)k.nose='ancha';if(r=='draconido'&&!man)Object.assign(k,young?{horns:'chicos'}:{horns:'lira',crest:'melena'});return k};
export const FEMB=/delgada|curvy|reloj|esbelta|atleta$|voluptuosa/;
// the fins that go with each skin of the undae
const FINC={'#8fc4c0':'#e58a6a','#5f9fae':'#2f5f86','#7fb58c':'#d9a441','#a9c7e0':'#6d6fc0','#6f86b8':'#3f4a86','#b9a6d6':'#7a4f9e','#e8a894':'#c2475a','#f0cdb4':'#5fa8b0','#b9835c':'#2f8f86','#6b4636':'#3f7fa0'};
const STRIPE={'#b87343':'#4a2b1f','#c9975a':'#5a3a24','#8e8a86':'#35333a','#d8c3a0':'#7a5a40','#5a4a46':'#241d20','#e6ddd0':'#6a6570','#8a5238':'#33201c','#3f3d45':'#1c1b22'};
// what the sheet leaves out comes from the race; what it says stays
export function raceOf(s,o,young){const R=s.race&&typeof s.race=='object'?s.race:{type:s.race},type=RACES[R.type]?R.type:'humano',k=kitOf(type,!young&&!FEMB.test(o.body.build),young),r={type};
 r.bird=kindOf(type,R.bird);if(/^(aviano|kenku)$/.test(type))k.crest=BIRDS[r.bird].crest;
 for(const t in TRAITS)r[t]=TRAITS[t].includes(R[t])?R[t]:k[t];if(type=='felinae')r.snout='felino';else if(r.snout=='felino')r.snout=k.snout;/* a whole cat's head belongs to its people */if(young||r.snout=='pico'||r.snout=='felino')r.beard='ninguna';if(r.snout=='pico')r.tusks=NONE.tusks;/* a beak leaves no room for either */
 const hex=v=>/^#[0-9a-f]{6}$/i.test(v||'');['faeColor','faeColor2','faeColor3'].forEach((n,i)=>r[n]=hex(R[n])?R[n].toLowerCase():FAE[r.fae].c[i]);r.finColor=hex(R.finColor)?R.finColor.toLowerCase():(c=>FINC[c]||D.tone(c,.72))(s.skin?o.skin.toLowerCase():RACES[type].skins[0]);r.furColor=hex(R.furColor)?R.furColor.toLowerCase():undefined;r.coatColor=hex(R.coatColor)?R.coatColor.toLowerCase():BIRDS[r.bird].c[0];r.hornColor=hex(R.hornColor)?R.hornColor.toLowerCase():type=='draconido'?'#e9d3ae':type=='lanae'?'#8a7460':type=='kobold'?'#d9c8a2':type=='lizalin'?'#cfc6a4':'#6b5548';r.bellyColor=hex(R.bellyColor)?R.bellyColor.toLowerCase():r.snout=='pico'||/^(aviano|elnae)$/.test(type)?BIRDS[r.bird].c[2]:type=='felinae'?'#dcb98f':'#ead2a0';if(type=='felinae'){r.coat=COATS[R.coat]?R.coat:'rayas';r.mane=MANES[R.mane]?R.mane:'normal'}if(type=='draconido')r.scaleStyle=SCALES[R.scaleStyle]?R.scaleStyle:'mosaico';if(type=='felinae')r.stripeColor=hex(R.stripeColor)?R.stripeColor.toLowerCase():STRIPE[(s.skin?o.skin:RACES[type].skins[0]).toLowerCase()]||D.tone(s.skin?o.skin:RACES[type].skins[0],.40);if(type=='draconido'){const c=(s.skin?o.skin:RACES[type].skins[0]).toLowerCase();r.plateColor=hex(R.plateColor)?R.plateColor.toLowerCase():c=='#54446e'?'#3a8a88':D.tone(c,.62);r.scaleColor=hex(R.scaleColor)?R.scaleColor.toLowerCase():c=='#54446e'?'#6f6aa6':D.tone(c,1.35);r.gemColor=hex(R.gemColor)?R.gemColor.toLowerCase():'#eba136'}COLORS.forEach((n,i)=>{if(i&&i<7&&i!=2)r[n]=hex(R[n])?R[n].toLowerCase():BIRDS[r.bird].c[i]});r.wings=WING_LIST.includes(R.wings)?R.wings:'auto';r.wingSize=o.race.wingSize;r.lineageColor=hex(R.lineageColor)?R.lineageColor.toLowerCase():type=='goliat'?'#4a4852':'#5a4a52';r.signColor=hex(R.signColor)?R.signColor.toLowerCase():type=='moonfae'?'#f3e6b0':'#e0b45a';r.tailMood=MOOD_LIST.includes(R.tailMood)?R.tailMood:'auto';for(const t of['tailSide','tailLift','tailBack','tailEnergy'])r[t]=o.race[t];return r}
const isBaby=s=>/^(nino|nina|adolescente)/.test(s.body.build),hooded=s=>s.outer.type=='capa'&&s.outer.cape=='capucha';
export const mouthOf=(r,build)=>{const R=RACES[r];return(R.mouth||1)*(FEMB.test(build)&&R.woman?.mouth||1)},pushOf=(r,build)=>{const R=RACES[r];return FEMB.test(build)&&R.woman?.push||R.push||0};
// stature by age and race
export function statures(race,young){const h=RACES[race]?.height||RACES.humano.height;if(!young)return h;const k=h[2]/1.7;return young.map(v=>+(v*k).toFixed(2))}
// the race on the measures, before the body is built
export function onBody(b,race){const R=RACES[race];if(!R)return{head:1,legs:1};if(isHulk(race,b.build)&&!b.before){const G=HULK[hulkKey(race,FEMB.test(b.build))];for(const k in G)if(!/^(neck|fore|len|palm|back|girth)$/.test(k))b[k]*=G[k];if(R.ears)b.ears*=R.ears;return{power:0,rough:R.rough||0,head:R.head||1,legs:G.len||1,neck:G.neck,fore:G.fore,palm:G.palm,back:G.back,girth:G.girth,hulk:1}}for(const k in R.body||{})b[k]*=R.body[k];const G=/^(nino|nina|adolescente)/.test(b.build)?null:FEMB.test(b.build)?R.woman:R.man;for(const k in G||{})if(!/^(neck|jaw|mouth|push|power)$/.test(k))b[k]*=G[k];if(R.ears)b.ears*=R.ears;if(R.jaw)b.jaw=clamp(b.jaw+R.jaw+(G?.jaw||0));return{talon:R.talon||0,fan:R.fan||0,power:G&&(G.power||R.power)||0,rough:R.rough||0,stout:G&&R.stout,head:R.head||1,legs:R.legs||1,neck:(R.neck||1)*(G?.neck||1)}}
// ear outlines [out, down, depth]: back ring and front ring of six corners each
export const EARS={
 humana:[[[0,182,-16],[14,174,-24],[27,186,-36],[25,212,-36],[9,233,-26],[-2,232,-14]],[[1,182,-5],[15,175,-10],[28,187,-24],[26,212,-24],[10,232,-15],[-2,232,-5]]],
 elfo:[[[0,184,-16],[27,166,-28],[62,139,-46],[33,192,-38],[10,231,-26],[-2,231,-14]],[[1,184,-5],[27,167,-18],[61,141,-41],[33,191,-28],[10,230,-15],[-2,231,-5]]],
 // straight out to the side and level, where an elf's rise
 mediano:[[[0,180,-16],[28,186,-26],[80,204,-42],[32,217,-36],[9,232,-26],[-2,230,-14]],[[1,180,-5],[28,187,-15],[78,205,-37],[32,216,-25],[9,231,-15],[-2,230,-5]]],
 gnomo:[[[0,178,-14],[44,160,-26],[98,134,-52],[60,206,-42],[16,240,-26],[-2,236,-14]],[[1,178,-3],[44,161,-14],[96,136,-46],[59,205,-29],[15,239,-14],[-2,235,-4]]],
 orco:[[[0,188,-16],[30,178,-28],[72,184,-50],[36,210,-40],[10,234,-26],[-2,232,-14]],[[1,188,-5],[30,179,-17],[70,186,-45],[36,209,-29],[10,233,-15],[-2,232,-5]]],
 semiorco:[[[0,184,-16],[27,172,-27],[52,166,-42],[31,202,-37],[9,232,-26],[-2,231,-14]],[[1,184,-5],[27,173,-15],[51,168,-36],[31,201,-26],[9,231,-15],[-2,231,-5]]],
 // a sheep's: broad leaves out to the side that droop at the tip
 oveja:[[[0,178,-16],[42,170,-28],[100,212,-46],[60,222,-38],[12,224,-26],[-2,222,-14]],[[1,178,-5],[42,171,-15],[98,212,-40],[59,221,-25],[11,223,-14],[-2,222,-4]]],
 // a goblin's: the level ear of the halflings, twice as long
 goblin:[[[0,174,-14],[52,176,-32],[162,202,-86],[70,224,-46],[14,238,-26],[-2,236,-14]],[[1,174,-3],[52,177,-19],[159,203,-79],[69,223,-31],[13,237,-13],[-2,235,-3]]],
 aleta:null,conejo:null,conejo_caido:null,conejo_mixto:null,plumas:null,aleta_abanico:null,aleta_larga:null,aleta_corta:null};
for(const k in EARS)EARS[k]??=EARS.humana.map(r=>r.map(([x,y,z])=>[x*.35-26,y,z])); // folded inside the head: the fins of the race take their place
// a dragon has a head of its own: the human one shrinks to a core inside it and never shows
export const CLOSED=/^(yelmo|visera|integral|astronauta)$/;
const skull=([x,y,z])=>[x*.5,186+(y-186)*.42,z*.45-14];
// where its eyes lie: on the flat side of the head, behind the snout. E centre, U toward the nose, V down, N out of the socket
const DY=-14,DRAGON_EYE=(()=>{const E=[62,165+DY,62],U=norm([-19,8,40]),v=[7,34,0],k=v[0]*U[0]+v[1]*U[1]+v[2]*U[2],V=norm(v.map((q,i)=>q-U[i]*k)),N=[U[2]*V[1]-U[1]*V[2],U[0]*V[2]-U[2]*V[0],U[1]*V[0]-U[0]*V[1]].map(q=>q);return{E,U,V,N:N[0]<0?N.map(q=>-q):N}})();
// from a spot of a human face (x across, y down, lift over the skin) to the same spot around a dragon's eye
export const onEye=(x,y,up,ex=45,ey=200,k=1,EYE=DRAGON_EYE)=>{const m=x<0?-1:1,a=(ex-Math.abs(x))*k,b=(y-ey)*k,p=[0,1,2].map(i=>EYE.E[i]+EYE.U[i]*a+EYE.V[i]*b+EYE.N[i]*up);return[m*p[0],p[1],p[2]]};
// an orc's: heavy jaw, wider than the cheeks and pushed forward; softer on women and half-orcs
const tusked=(k,z0)=>([x,y,z])=>{const d=clamp((y-206)/52);return[x*(1+k*d),y+z0*.6*d,z>0?z+z0*d:z]};
// a dwarf's: broad cheekbones and a square, heavy jaw; softer on women
const broad=(k,z0)=>([x,y,z])=>{const d=clamp((y-196)/40);return[x*(1+k*d),y,z>0&&y>240?z+z0*d:z]};
// a giant's kin: a square jaw under a brow like a ledge, with flat hollow cheeks
const carved=(k,z0,b)=>([x,y,z])=>{const d=clamp((y-204)/46),h=smooth(132,168,y)*(1-smooth(176,196,y)),c=smooth(206,226,y)*(1-smooth(236,256,y))*smooth(40,70,Math.abs(x));return[x*(1+k*d+.02*h-.03*c*(b/7)),y,z>0?z+z0*d*(y>236?1:.4)+b*h:z]};
// a hare's hint: a soft short muzzle over a small chin · a goblin's: broad cheekbones over a pointed jaw
const hare=([x,y,z])=>{const m=smooth(204,232,y)*(1-smooth(252,276,y))*(1-smooth(14,44,Math.abs(x)));return[x*(1-.05*smooth(236,280,y)),y,z>0?z+6*m:z]},gob=([x,y,z])=>{const b=smooth(160,200,y)*(1-smooth(210,238,y)),c=smooth(226,284,y);return[x*(1+.05*b-.13*c),y+5*c,z>0?z+5*c:z]};
export const SKULLS={moonfae:hare,goblin:gob,enano:broad(.17,5),enana:broad(.10,2),dragon:skull,orco:tusked(.15,8),orca:tusked(.06,5),semiorco:tusked(.05,3),semiorca:tusked(.01,2),goliat:carved(.13,6,7),goliata:carved(.04,2,2.5)};
const both=f=>{f(1);f(-1)};
// a path of [x,y,z,width] with n steps in every stretch: it passes through its corners and bends between them
const bend=(P,n)=>{const o=[];for(let i=0;i<P.length-1;i++){const a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(P.length-1,i+2)];for(let k=0;k<n;k++){const t=k/n;o.push(b.map((v,e)=>e==3?lerp(v,c[3],t):.5*(2*v+(c[e]-a[e])*t+(2*a[e]-5*v+4*c[e]-d[e])*t*t+(3*v-a[e]-3*c[e]+d[e])*t*t*t)))}}o.push(P.at(-1));return o};
// the point of the profile that stands out furthest under the eyes, in the measures of an unscaled head
export const noseTip=B=>{const o=B.hp([0,0,0]),k=(B.hp([0,100,0])[1]-o[1])/100;let r=[240,100],m=-1e9;B.part.px.forEach((p,i)=>{if(!B.part.W[i].Head||Math.abs(p[0])>2)return;const y=(p[1]-o[1])/k,z=(p[2]-o[2])/k;if(y>212&&y<262&&z>m){m=z;r=[y,z]}});return r};
// ---- horns, tusks, snout, nose, beard and tail
// glasses, patches and masks move from a human face to the sides of this one
export function gear(X,E,k,[by,bz]){const{B,parts}=X,HP=B.hp,fw=B.fw;for(const p of parts)if(/^(lentes|parche|venda_ojo|curita|antifaz|mascara|visor|implante|Lentes)/.test(p.name)){const K=B.spec.head;p.px.forEach((q,i)=>{const x=q[0]/K,y=291-(291-q[1])/K,z=(q[2]-(1-K)*10)/K,w=smooth(18,60,z)*(1-smooth(232,262,y));if(w<=0)return;const a=Math.abs(x)/fw,face=101-.0042*a*a-Math.max(0,a-60)*.7,b=smooth(17,2,a);let P=onEye(x/fw,y,Math.max(3,z-face+3),45,200,k,E);P=[lerp(P[0],x,b),lerp(P[1],by+(y-200)*.3,b),lerp(P[2],bz,b)];const o=HP([lerp(x,P[0]*fw,w),lerp(y,P[1],w),lerp(z,P[2],w)]);p.px[i]=o;p.P[i]=[o[0]/1354,(1397-o[1])/1354,o[2]/1354]})}}
const mix3=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
export function raceParts(X){const{s,B,paint,flat,strip,put,parts,Y,L}=X,R=s.race,HP=B.hp,fw=B.fw,V=clamp(s.hair.volume||1,.9,1.2),hat=s.armor.helmet!='ninguno'?14:0,K=R.hornColor,skin=s.skin;
 const beast=beastOf(s);if(beast&&!CLOSED.test(s.armor.helmet)){const E=beastEye(s,B.fem,isBaby(s));gear(X,E,E.k,R.snout=='felino'?[176,118]:[178,132]);beastHead(X,covered(s,hooded(s)))}
 if(R.snout=='pico'&&!CLOSED.test(s.armor.helmet)){gear(X,eyeOf(R.bird),.80,[150,72]);birdHead(X)}
 if(/^(aviano|kenku)$/.test(R.type))birdBody(X);if(R.type=='elnae')birdKin(X);if(R.type=='moonfae')hareFeet(X);if(R.type=='hada')faeWings(X);
 if(!CLOSED.test(s.armor.helmet)){if(HARE.test(s.body.ear))hareEars(X);if(s.body.ear=='plumas')plumeEars(X);if(FINS[s.body.ear])finEars(X)}if(R.type=='undae')webbing(X);
 /* wool stands out further than other hair: the horns ride on it */const wool=/^(vellon|oleada)/.test(s.hair.back)?1.10:1,horn=(P,o={})=>{if(beast&&R.type=='draconido')return;const g=new Shape(o.name||'Cuernos',{layer:12,mat:'tela'});both(m=>o.only&&m!=o.only||g.blade(bend(P,o.n||3).map(([x,y,z,w])=>({p:HP([m*x*V*wool,y-hat*.7,z]),w,t:w})),'Head','cuerno',{sides:6,side:[0,.4,1]}));put(g)};
 if(R.horns!='ninguno'||R.tail=='dragon')paint('cuerno',x=>{fillAll(x,K);for(let y=-220;y<400;y+=17)line(x,[[-400,y],[400,y+10]],shadow(K),3.6)},1);
 // slimmer horns; on a human head they start higher and further forward
 const hh=P=>s.race.snout!='ninguno'?P:P.map(([x,y,z,w])=>[x,y-34,z+20,w]);
 if(R.horns=='lira'&&!beast)horn(hh([[40,96,2,15],[62,68,-38,14],[84,54,-82,11],[88,32,-122,8],[76,8,-146,5],[70,-12,-148,1]]));
 if(R.horns=='chicos')horn(hh([[40,94,8,12],[52,70,-10,10],[58,52,-34,6],[58,40,-56,1]]));
 if(R.horns=='triples'){horn(hh([[22,92,22,9],[26,62,12,6],[28,40,-6,1]]));horn(hh([[46,100,-4,11],[62,72,-22,8],[68,46,-48,1]]),{name:'Cuernos segundos'});horn(hh([[64,120,-28,10],[90,100,-56,7],[104,82,-90,1]]),{name:'Cuernos terceros'})}
 if(R.horns=='curvos')horn([[50,70,48,16],[74,26,46,15],[104,-2,14,12],[118,-24,-32,9],[106,-60,-62,5],[92,-84,-62,1]]);
 if(R.horns=='rectos')horn([[46,72,46,14],[58,28,44,13],[68,-24,28,10],[72,-76,4,6],[72,-118,-20,1]]);
 if(R.horns=='cortos')horn([[44,74,58,13],[56,42,68,11],[62,14,70,7],[62,-8,64,1]]);
 if(R.horns=='carnero')horn([[56,66,36,18],[92,34,10,20],[124,50,-36,20],[138,112,-58,18],[138,168,-34,16],[140,196,14,13],[146,172,50,9],[152,142,52,1]]);
 if(R.horns=='cabra')horn([[40,72,44,17],[52,26,34,16],[66,-14,-2,14.5],[78,-26,-54,12],[88,-4,-104,9],[94,44,-136,5.5],[96,84,-142,1]]);
 if(R.horns=='toro')horn([[58,82,24,17],[98,62,26,16],[136,46,30,13],[160,16,36,9.5],[164,-22,42,5.5],[156,-54,44,1]]);
 if(R.horns=='antilope')horn([[40,72,44,13],[58,26,48,12.5],[60,-22,24,11.5],[80,-66,8,10],[82,-112,-22,7.5],[100,-152,-36,4.5],[102,-190,-60,1]]);
 if(R.horns=='pegados')horn([[40,84,74,13],[74,56,66,16],[106,52,26,16],[122,68,-24,14.5],[120,84,-78,11.5],[108,72,-126,7.5],[98,34,-156,1]]);
 if(R.horns=='espiral'){const n=22;const Q=Array.from({length:n+1},(_,i)=>{const u=i/n,a=u*Math.PI*5.2,q=13*(1-u*.75);return[52+66*u+Math.cos(a)*q,74-176*u,44-58*u+Math.sin(a)*q,12.5*(1-u)**.8+.9]});horn(Q,{n:1})}
 if(R.horns=='cuatro'){horn([[42,74,46,14],[62,26,40,13],[84,-24,10,10],[88,-74,-26,6],[78,-116,-50,1]]);horn([[62,98,14,11],[96,90,-4,10],[124,62,-20,7],[130,26,-26,1]],{name:'Cuernos menores'})}
 if(R.horns=='partido'){horn([[50,70,48,16],[74,26,46,15],[104,-2,14,12],[118,-24,-32,9],[106,-60,-62,5],[92,-84,-62,1]],{only:1});horn([[50,70,48,16],[70,32,47,15],[86,12,36,13.5],[90,5,31,8],[92,-6,27,1]],{only:-1,name:'Cuerno roto'})}
 if(R.horns=='uno')horn([[0,96,84,13],[0,62,98,12],[0,18,104,9.5],[0,-30,100,6],[0,-74,86,1]],{only:1});
 if(R.horns=='ramas'){horn([[44,74,40,12],[70,28,26,11],[98,-10,4,9.5],[108,-56,-14,7.5],[98,-104,-24,5],[90,-140,-22,1]]);horn([[82,14,18,7],[90,-14,40,6],[86,-46,54,1]],{name:'Ramas'});horn([[104,-28,-4,6.5],[134,-52,-6,5.5],[146,-88,-6,1]],{name:'Ramas altas'})}
 const dragon=R.snout=='dragon'&&!beast,sk=dragon?skull:p=>p,dk=shadow(skin);
 if(R.horns=='dragon'||dragon||R.tail=='dragon'||R.scales=='cuerpo'||s.body.ear=='aleta'||R.crest!='ninguna')paint('placa',x=>{fillAll(x,tone(skin,.74));for(let y=-300;y<400;y+=13)line(x,[[-400,y],[400,y+8]],tone(skin,.58),2)},1);
 const plate=(g,P,o={})=>g.blade(P.map(([x,y,z,w,t])=>({p:HP([x,y,z]),w,t:t??w})),'Head','placa',{sides:6,side:[1,0,0],...o});
 if(R.horns=='dragon'&&!beast){horn([[42,96,-10,23],[72,76,-62,21],[90,52,-112,17],[90,14,-150,11],[76,-34,-172,1]]);
  if(!dragon)horn([[70,142,-34,11],[90,130,-82,9],[98,130,-134,1]],{name:'Cuernos menores'});
  }
 if(s.hair.back=='calvo'&&R.crest!='ninguna'&&!hat&&!beast){const up=dragon?0:-30,flat2=()=>flat('placa2',tone(skin,.86),.3);
  // scales that grow like hair: rows of long leaves, each lying over the next, loose at the ends
  if(R.crest=='melena'){flat2();const g=new Shape('Melena de escamas',{layer:12,mat:'tela'}),soft=p=>{const k=smooth(200,360,p[1])*.8;return{Head:1-k,HairBack:k}};
   [[46,98,44,.10,3],[14,86,60,.22,4],[-24,82,74,.42,5],[-60,94,88,.75,5],[-88,120,104,1.25,5],[-98,156,122,2.2,4]].forEach(([z,y,h,dn,n],r)=>{for(let i=0;i<n;i++){const a=i-(n-1)/2,x=a*21,yy=y+DY+up+a*a*7,d=norm([a*.16,dn+Math.abs(a)*.12,-1]),l=h*(R.type=='lizalin'?1.38:1)*(1-Math.abs(a)*.07)*(i%2?1:.9),lift=[0,-(9-r),-r*1.6],p=[x,yy,z];
    g.blade([{p:HP(add(p,mul(d,-10))),w:9,t:4},{p:HP(add(add(p,mul(d,l*.35)),lift)),w:15,t:5},{p:HP(add(add(p,mul(d,l*.72)),lift)),w:10,t:4},{p:HP(add(add(p,mul(d,l)),mul(lift,1.6))),w:.9,t:.9}],soft,(i+r)%2?'placa':'placa2',{side:[1,a*.12,0]})}});put(g)}
  // a sail on ribs, from the brow to the nape
  if(R.crest=='vela'){flat2();const g=new Shape('Cresta de vela',{layer:12,mat:'tela'}),T=[[104,50,34],[88,18,62],[82,-22,78],[90,-62,80],[118,-94,70],[158,-104,52],[196,-100,34]].map(([y,z,h])=>{const p=[0,y+DY+up,z],u=norm([0,p[1]-172,z*1.05-26]);return[add(p,mul(u,-8)),add(p,mul(u,h)),u]});
   T.forEach(([a,b],i)=>{g.blade([{p:HP(a),w:5,t:5},{p:HP(mix3(a,b,.6)),w:3.6,t:3.6},{p:HP(b),w:.9,t:.9}],'Head','placa',{side:[1,0,0]});if(i<T.length-1){const[c,d]=T[i+1],m0=mix3(a,c,.5),m1=mix3(b,d,.5),e=norm([0,c[1]-a[1],c[2]-a[2]]),L=(p,q)=>Math.hypot(p[1]-q[1],p[2]-q[2])/2;g.blade([{p:HP(m0),w:L(a,c),t:1.8},{p:HP(mix3(m0,m1,.45)),w:L(mix3(a,b,.45),mix3(c,d,.45)),t:1.6},{p:HP(mix3(m0,m1,.78)),w:L(mix3(a,b,.78),mix3(c,d,.78))*.94,t:1.2}],'Head','placa2',{side:e})}});put(g)}
  // low broad plates, one over the next
  if(R.crest=='placas'){const g=new Shape('Placas de la cabeza',{layer:12,mat:'tela'});[[108,60,20],[90,28,26],[82,-12,30],[88,-52,30],[112,-86,28],[152,-98,24]].forEach(([y,z,w])=>{const p=[0,y+DY+up,z],u=norm([0,p[1]-172,z*1.05-26]),b=norm([0,-u[2],u[1]]),bk=b[2]>0||b[1]<-.9?mul(b,-1):b;g.blade([{p:HP(add(p,mul(u,-3))),w:w*.8,t:5},{p:HP(add(p,add(mul(u,9),mul(bk,18)))),w,t:5},{p:HP(add(p,add(mul(u,17),mul(bk,42)))),w:2,t:1.5}],'Head','placa',{side:[1,0,0]})});put(g)}
  if(R.crest=='puas'){const g=new Shape('Cresta',{layer:12,mat:'tela'});for(const[y,z,h]of(dragon?[[118,58,26],[98,24,38],[88,-14,46],[94,-54,44],[118,-88,38],[154,-100,32],[192,-98,26]]:[[104,82,20],[58,58,32],[46,14,42],[50,-34,46],[88,-74,40],[134,-96,32],[184,-98,24]])){const a=dragon?y+DY:y,cr=R.type=='kobold'?.55:B.fem?.72:R.type=='lizalin'?1.45:1,u=norm([0,a-160,z*1.05-20]);plate(g,[[0,a-u[1]*9,z-u[2]*9,6,20*cr],[0,a+u[1]*h*.5,z+u[2]*h*.5-8,4.5,13*cr],[0,a+u[1]*h*cr,z+u[2]*h*cr-24,1,1.4]])}put(g)}}
 // hers are fins: a thin sail on three ribs
 if(s.body.ear=='aleta'&&!beast&&(B.fem||R.type=='kobold')){const g=new Shape('Aletas',{layer:11,mat:'tela'}),k=dragon?1:.8;flat('aleta',tone(skin,.86),.3);both(m=>{const at=([x,y,z])=>HP([m*x*fw,y,z]),o=[78,164,-18],T=[[122,112,-84],[138,142,-104],[130,172,-98],[112,196,-74]].map(p=>p.map((v,i)=>lerp(o[i],v,k)));
   for(let i=0;i<3;i++){const a=T[i],b=T[i+1],mid=a.map((v,j)=>lerp(o[j],(v+b[j])/2,.80));g.blade([{p:at(o),w:7,t:2.4},{p:at(mid),w:Math.hypot(a[1]-b[1],a[2]-b[2])*.52,t:2},{p:at(a.map((v,j)=>lerp(o[j],(v+b[j])/2,.9))),w:Math.hypot(a[1]-b[1],a[2]-b[2])*.36,t:1.6}],'Head','aleta',{side:[0,1,-.35]})}
   T.forEach((a,i)=>g.blade([{p:at(o),w:6,t:6},{p:at(a.map((v,j)=>lerp(o[j],v,.55))),w:4,t:4},{p:at(a),w:.9,t:.9}],'Head','placa',{side:[0,1,-.35]}))});put(g)}
 else if(s.body.ear=='aleta'&&!beast){const g=new Shape('Aletas',{layer:11,mat:'tela'});both(m=>{for(const P of[[[74,142,-26,13],[108,128,-76,10],[132,96,-124,1]],[[78,172,-28,12],[108,170,-76,9],[126,156,-122,1]]])g.blade(P.map(([x,y,z,w])=>({p:HP([m*x*fw,y,z]),w,t:w*.7})),'Head','placa',{sides:6,side:[0,1,-.3]})});put(g)}
 // a closed helmet keeps the muzzle inside; a mask for the mouth becomes a cover for the whole muzzle
 if(dragon&&!CLOSED.test(s.armor.helmet)){const MK=/^(cubrebocas|mascara_gas|mascara_ninja|respirador)$/,mk=s.accessories.find(a=>MK.test(a.type)),mc=mk&&(mk.color||'#3a3a44');if(mk)for(let i=parts.length-1;i>=0;i--)if(MK.test(parts[i].name.replace(/(\d+| correa)$/,'')))parts.splice(i,1);
  const c=skin,bl=R.bellyColor,g=new Shape('Hocico',{layer:9,mat:'escama',sides:true}),l=new Shape('Mandíbula',{layer:9,mat:'escama',sides:true});
  B.joints.Jaw=HP([0,212+DY,0]);const kob=R.type=='kobold',she=B.fem||kob,liz=R.type=='lizalin',D=liz?([x,y,z])=>{/* a monitor's: short, deep and blunt, with a heavy jaw; hers is rounder */const w=B.fem,f=smooth(66,130,z),e=smooth(140,198,z),u=y<222?222+(y-222)*lerp(1,w?.88:.95,f)-(w?3:5)*e*smooth(222,206,y):222+(y-222)*lerp(1,w?1.0:1.20,smooth(-10,60,z))*(1-(w?.26:.22)*e),q=lerp(1,w?.95:1.12,Math.max(f,smooth(196,216,y)))*lerp(1,w?1.10:1.08,e);return HP([x*fw*q,u+DY,z>70?70+(z-70)*(w?.86:.90):z])}:kob?([x,y,z])=>{const q=smooth(188,236,y),f=smooth(70,150,z),t=smooth(96,185,z);return HP([x*fw*(1-.16*q)*(1-.30*t),(y>206?206+(y-206)*lerp(.80,.56,f):y)+DY+5*f+3*t,z>70?70+(z-70)*.84:z])}:she?([x,y,z])=>{const q=smooth(188,236,y),f=smooth(70,150,z);return HP([x*fw*(1-.16*q)*(1-.10*f),(y>206?206+(y-206)*lerp(.80,.62,f):y)+DY+6*f,z>70?70+(z-70)*.72:z])}:p=>HP([p[0]*fw,p[1]+DY,p[2]]),hk=B.spec.head;
  gear(X,DRAGON_EYE,R.type=='kobold'?1.06:.85,[150+DY,100]);
  const war=s.accessories.find(a=>a.type=='pintura_guerra'),plates=(x,z0,z1,y0,y1,st=17)=>{for(let y=y0;y<y1;y+=13)for(let z=z0;z<z1;z+=st)line(x,[[z+((y-y0)/13%2|0)*st/2,y],[z+6+((y-y0)/13%2|0)*st/2,y+5],[z+12+((y-y0)/13%2|0)*st/2,y]],dk,2.3)};
  paint('hocico',(x,k)=>{fillAll(x,c);x.save();if(k=='s'){x.scale(-1,1);x.translate((1-hk)*10,0)}x.translate(0,291*(1-hk));x.scale(hk,hk);x.translate(0,DY);
   if(k=='f')for(let y=120;y<190;y+=14)line(x,[[-15,y],[0,y+8],[15,y]],dk,2.6);
   if(k=='b')for(let y=100;y<240;y+=18)for(let a=-80;a<90;a+=22)line(x,[[a,y],[a+6,y+6],[a+12,y]],dk,2.4);
   if(k=='s'){plates(x,-84,30,120,206);plates(x,92,168,192,222);plates(x,20,86,196,212);
    // the socket is darker, the nostril a slit
    poly(x,[[32,150],[60,146],[92,166],[96,184],[70,190],[38,182]],shadow(c));poly(x,liz?(B.fem?[[150,202],[158,200],[161,204],[153,206]]:[[152,200],[162,197],[166,202],[156,205]]):kob?[[158,205],[165,204],[168,208],[161,210]]:she?[[146,203],[154,202],[157,206],[150,208]]:[[178,203],[190,200],[195,207],[187,214],[180,212]],INK);
    if(spotted(X)){const d=tone(c,.52);for(const[a,b,r]of[[-70,128,11],[-44,112,13],[-14,120,10],[8,104,12],[34,118,10],[-60,158,9],[-28,146,9],[104,166,8],[124,178,6],[88,152,7],[-50,190,8],[-72,212,7]])blot(x,a,b,r,d)}
    if(war)for(const q of[0,16])poly(x,[[46+q,190],[54+q,190],[50+q,212],[44+q,212]],war.color);if(s.face.mark=='cicatriz')line(x,[[72,130],[62,200]],'#e8b0a4',4);if(s.face.mark=='lunar')poly(x,[[92,196],[97,199],[95,204],[90,202]],INK);
    if(B.mode?.flat){poly(x,[[84,176],[66,158],[46,160],[40,168],[60,178]],'#f4efe4');poly(x,[[70,161],[56,160],[56,176],[70,177]],s.face.eyeColor);poly(x,[[64,160],[61,168],[64,177],[66,168]],INK);line(x,[[86,176],[66,157],[42,162]],INK,3.4)}}
   if(mk){poly(x,k=='s'?[[104,120],[260,120],[260,300],[98,300]]:k=='f'?[[-60,176],[60,176],[60,300],[-60,300]]:[[0,0]],mc);if(k=='s')for(const y of[206,224])line(x,[[104,y],[210,y+3]],shadow(mc),2.4)}x.restore()},1.2);
  // the lower jaw: skin on the sides, pale underneath
  paint('mandibula',(x,k)=>{fillAll(x,mk?mc:k=='s'?c:bl);x.save();if(k=='s'){x.scale(-1,1);x.translate((1-hk)*10,0)}x.translate(0,291*(1-hk));x.scale(hk,hk);x.translate(0,DY);if(k=='s'){if(!mk){poly(x,[[-40,262],[30,268],[100,270],[210,272],...(liz?[[300,272],[300,330]]:[]),[210,330],[-40,330]],bl);line(x,[[-40,262],[30,268],[100,270],[liz?300:210,272]],dk,2.6);plates(x,-12,170,232,262)}}else if(!mk)for(let y=246;y<310;y+=10)line(x,[[-70,y],[0,y+5],[70,y]],shadow(bl),2.2);x.restore()},1.2);flat('boca','#7d2f35',.3);flat('lengua','#d9807c',.3);flat('colmillo','#f1e8d2',.3);
  const inner=(g,F)=>{F.chart='boca';F.uv=[[0,0],[1,0],[1,1],[0,1]]},
   // half outlines from the top of the head to the palate, seven points each, from the nape to the nose
   UP=[[-98,[0,124],[26,130],[46,152],[52,184],[46,214],[28,234],[0,240]],[-52,[0,96],[36,102],[68,130],[80,172],[76,206],[54,226],[0,234]],[0,[0,92],[38,98],[76,130],[88,172],[84,198],[66,213],[0,215]],[42,[0,110],[30,114],[67,140],[76,178],[78,200],[66,214],[0,216]],[82,[0,136],[20,139],[50,157],[55,184],[62,204],[55,222],[0,224]],[118,[0,160],[17,162],[36,177],[44,197],[49,216],[45,234],[0,236]],[152,[0,180],[16,181],[31,189],[37,205],[39,224],[35,242],[0,244]],[180,[0,187],[18,186],[34,193],[37,209],[33,228],[27,246],[0,248]],[199,[0,199],[11,199],[22,205],[25,216],[22,230],[15,244],[0,247]]],
   rg=UP.map(([z,...h])=>g.ring([...h,...h.slice(1,6).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>D([x,y,z])),z<-60?{Head:1}:{Head:1}));
  const flip=(g,n)=>{for(const F of g.F.slice(-n)){F.chart=F.chart.replace(/_[fb]$/,k=>k=='_f'?'_b':'_f');F.f.reverse();F.uv.reverse()}},lid=(g,ring,ch,o,back)=>{const P=ring.map(i=>g.px[i]),C=[0,1,2].map(a=>P.reduce((s,p)=>s+p[a],0)/P.length);g.cap12(ring,[0,3,6,9].map(i=>P[i].map((v,a)=>lerp(C[a],v,.5)+(a==2?o:0))),'Head',ch);if(back)flip(g,9)};
  g.solid(()=>{g.loft(rg,'hocico');lid(g,rg[0],'hocico',-6,false);lid(g,rg.at(-1),'hocico',4,true)});
  const at=new Map(rg.flatMap((r,i)=>r.map((v,k)=>[v,[i,k]])));for(const F of g.F){const q=F.f.map(v=>at.get(v));if(q.every(v=>v&&v[0]>=2&&v[1]>=5&&v[1]<=7))inner(g,F)}
  const q=(z,t,yt,w,ym,b,yb)=>[[0,yt,z],[t,yt,z],[w,ym,z-3],[b,yb,z],[0,yb+3,z],[-b,yb,z],[-w,ym,z-3],[-t,yt,z]].map(D),
   rl=[[-18,56,208,72,232,46,256],[30,62,216,72,240,46,272],[74,56,224,63,248,38,281],[112,46,236,50,257,31,283],[148,36,244,39,263,27,285],[176,27,248,30,265,21,287],[193,14,248,17,261,11,279]].map(a=>l.ring(q(...a),'Jaw'));
  l.solid(()=>{l.loft(rl,'mandibula');l.cap(rl[0],'mandibula');l.cap(rl.at(-1),'mandibula',true)});const al=new Map(rl.flatMap((r,i)=>r.map((v,k)=>[v,k])));for(const F of l.F){const q=F.f.map(v=>al.get(v));if(new Set(F.f.map(v=>rl.findIndex(r=>r.includes(v)))).size>1&&q.every(v=>v==0||v==1||v==7))inner(l,F)}
  // fangs outside the lip, the rest inside until the mouth opens
  const T=(g,b,x,z,y0,h,w)=>both(m=>g.blade([[x,y0,z,w],[x+(h>0?1:0),y0+h*.6,z+1,w*.72],[x,y0+h,z,.8]].map(([x,y,z,w])=>({p:D([m*x,y,z]),w,t:w})),b,'colmillo',{side:[1,0,0]}));
  if(liz){for(const[x,z,y,h]of B.fem?[[38,160,237,7]]:[[49,114,226,9],[43,138,231,8],[38,160,237,11]])T(g,'Head',x,z,y,h,B.fem?3:4);if(!B.fem)for(const[x,z,y,h]of[[44,126,251,-9],[31,172,258,-12]])T(l,'Jaw',x,z,y,h,4)}
  else if(!she){T(g,'Head',31,176,242,19,5);T(g,'Head',39,138,236,13,4.2);T(l,'Jaw',38,157,250,-16,4.4)}for(const[x,z,y]of[[24,160,244],[34,120,236],[42,100,229],[50,80,223]])T(g,'Head',x,z,y,10,4);for(const[x,z,y]of[[18,178,250],[32,132,243],[38,112,238],[46,90,231]])T(l,'Jaw',x,z,y,-9,3.6);
  l.blade([{p:D([0,226,56]),w:20,t:3},{p:D([0,238,118]),w:16,t:3},{p:D([0,247,164]),w:4,t:2}],'Jaw','lengua',{side:[1,0,0]});put(g);put(l);
  // spikes: brows, cheeks, nose and a beard of them under the chin
  const h=new Shape('Púas de la cabeza',{layer:10,mat:'tela'}),sp=(P,b='Head',side=[1,0,0])=>h.blade(P.map(([x,y,z,w,t],i)=>{const o=P[0],k=she?.72:1;return{p:D([o[0]+(x-o[0])*k,o[1]+(y-o[1])*k,o[2]+(z-o[2])*k]),w:w*(she?.82:1),t:(t??w)*(she?.82:1)}}),b,'placa',{sides:6,side});
  if(liz)both(m=>{if(!B.fem)sp([[m*30,152,92,5,4],[m*50,142,76,10,8],[m*66,138,46,11,9],[m*74,142,14,7,6],[m*76,150,-10,1.4]],'Head',[0,1,.2]);if(!B.fem)for(const P of[[[78,176,-6,13],[100,172,-38,10],[116,160,-74,1.2]],[[78,204,-4,14],[102,208,-38,10],[118,206,-76,1.2]],[[70,234,-2,12],[90,246,-28,8],[100,252,-56,1.2]]])sp(P.map(([x,...o])=>[m*x,...o]),'Head',[0,1,-.3])});
  else both(m=>{if(!she){sp([[m*20,150,104,5,4],[m*50,144,82,10,8],[m*76,140,38,12,9],[m*98,122,-14,1.4]],'Head',[0,1,.2]);sp([[m*58,140,66,7],[m*66,122,54,5],[m*70,108,38,1]]);sp([[m*66,134,30,8],[m*78,112,14,6],[m*84,94,-8,1]])}
   for(const P of[[[78,196,-8,13],[102,200,-46,9],[118,196,-86,1.2]],[[74,218,-12,11],[96,228,-42,8],[108,232,-74,1.2]]])sp(P.map(([x,...o])=>[m*x,...o]),'Head',[0,1,-.3]);
   for(const P of[[[66,240,-2,11],[86,256,-26,8],[96,268,-52,1.2]],[[56,260,24,10],[70,280,8,7],[76,296,-12,1.2]],...(she?[]:[[[42,272,74,9],[50,292,64,6],[52,306,52,1.2]],[[26,280,128,9],[31,300,122,6],[32,316,112,1.2]]])])sp(P.map(([x,...o])=>[m*x,...o]),'Jaw',[0,.4,1])});
  if(!she&&!liz){sp([[0,280,172,12,11],[0,304,172,8,8],[0,330,164,1.2]],'Jaw');sp([[0,192,186,8,10],[0,178,184,5,7],[0,164,176,1.2]]);}put(h)}
 // a nose sits on the tip of the profile of this very head, wherever its face shape puts it: N(height from the tip, distance out of it)
 if(R.nose!='normal'&&R.snout=='ninguno'&&!B.own?.wide){const w=R.nose=='redonda',hr=R.nose=='conejo',g=new Shape('Nariz',{layer:9,mat:'piel'}),c=hr?D.lum(skin)<.3?'#8a5a62':'#dd8f8c':w?tone(skin,.95,[1,.86,.82]):skin,[ty,tz]=noseTip(B),N=(y,z,w,t)=>({p:HP([0,ty+y,tz+z]),w,t}),nose=P=>g.blade(P,'Head','nariz',{sides:6,side:[1,0,0]}),q=B.fem?.84:1;paint('nariz',(x,k)=>{fillAll(x,c);if(k=='f'&&!w&&!hr&&R.nose!='larga')mir(x,()=>poly(x,[[4,ty+4],[11,ty+1],[12,ty+6]],shadow(c)))},.8);
  if(hr){const b=B.spec.before?0:-4;nose([N(-9,-6+b,6.5,3),N(-5,-1.5+b,7.5,4),N(1,b,5.5,4),N(7,-6+b,1,3)])}
  else if(R.nose=='larga')nose([N(-50,-20,4.5,5),N(-30,-14,8*q,8),N(-10,-1,13*q,12*q),N(3,17*q,10*q,9*q),N(12,31*q,5*q,5*q),N(18,37*q,1,1)]);
  else if(w)nose([N(-21,-12,4,4),N(-11,-5,10,9),N(-1,-2,12.5,11),N(8,-6,5,4)]);
  else if(R.type=='enano'){const f=B.fem?.72:1;nose([N(-42,-17,6*f,5),N(-22,-11,10*f,9*f),N(-4,-1,20*f,13*f),N(9,-6,15*f,5)])}
  else nose([N(-36,-16,4,4),N(-17,-10,7,7),N(-1,-1,14*fw,8),N(8,-6,10,3)]);g.inkW=g.P.map(()=>.5);put(g)}
 if(R.tusks!='ninguno'){const k={cortos:.36,medianos:.52,grandes:.85}[R.tusks]*(R.type=='semiorco'?1.2:1),mw=(s.face.mouthWidth??1)*mouthOf(R.type,s.body.build),tx=dragon?25:Math.max(12,9.4*mw),g=new Shape('Colmillos',{layer:10,mat:'tela'}),z0=dragon?160:B.spec.hulk?/* on the lip of this very head */B.part.px.reduce((m,p,i)=>{if(!B.part.W[i].Head)return m;const k=B.spec.head,x=Math.abs(p[0])/k/fw,y=291-(291-p[1])/k,z=(p[2]-(1-k)*10)/k,d=Math.hypot(x-tx,(y-256)*.8);return z>40&&d<m[0]?[d,z]:m},[1e9,108])[1]+3.5:108+pushOf(R.type,s.body.build);flat('colmillo','#f1e8d2',.3);both(m=>g.blade([[tx,262,z0-14,4.4],[tx+1,257-3*k,z0-3,4.8],[tx+2,257-14*k,z0-2,3.4],[tx+1,257-27*k,z0-5,.8]].map(([x,y,z,w])=>({p:HP([m*x*fw,y,z]),w:w*Math.sqrt(k),t:w*Math.sqrt(k)})),'Head','colmillo',{sides:6,side:[1,0,0]}));g.inkW=g.P.map(()=>.6);put(g)}
 if(R.beard!='ninguna'&&R.snout=='ninguno')beard(X);
 // the tail comes out under the back of the belt and follows skirts and coat tails
 if(R.tail=='plumas'){if(!s.accessories.some(a=>/^cola_/.test(a.type)))tail(X)}else if(R.tail!='ninguna'&&!s.accessories.some(a=>/^cola_/.test(a.type)))tail(X)}
function beard(X){const{s,B,paint,flat,put}=X,b=s.race.beard,HP=B.hp,fw=B.fw,c=s.hair.beardColor||s.hair.color,g=new Shape('Barba',{layer:9,mat:'pelo'}),dy=B.chinY-291,ch='barba';
 flat('barba_t',b=='trenzada'?'#8d8578':'#c9a24a',.2);paint(ch,x=>{fillAll(x,c);for(let i=-16;i<17;i++){line(x,[[i*8,200],[i*8+3,262],[i*6.6,330],[i*5+3,470]],shadow(c),2.2);if(i%4==1)line(x,[[i*8+3,262],[i*7,306]],tone(c,1.32),3)}},1.2);
 const lock=(P,w,t=.45,side=[1,0,0],to=ch)=>g.blade(P.map(([x,y,z],i)=>({p:HP([x*fw,y,z]),w:w[i],t:Math.max(.8,w[i]*t)})),(p,i)=>({Head:1}),to,{side});
 if(b!='perilla')both(m=>lock([[m*3,240,112],[m*17,241,113],[m*31,248,99],[m*(b=='bigote'||b=='larga'||b=='trenzada'?46:36),b=='bigote'?244:262,88]],b=='larga'||b=='trenzada'?[5,9,8,1]:[4,6,5,1],.7));
 if(b=='bigote')return finishB();
 const len={perilla:[34,0],corta:[16,6],completa:[44,20],larga:[122,46],trenzada:[62,40]}[b],[d,e]=len;
 // chin: a fan of locks from under the lip; sides: along the jaw up to the ear
 const y0=266,yb=291+dy;
 for(const[x,k,w]of b=='perilla'?[[0,1,13],[-9,.8,8],[9,.8,8]]:[[0,1,17],[-17,.9,15],[17,.9,15],[-33,.68,b=='trenzada'||b=='larga'?18:14],[33,.68,b=='trenzada'||b=='larga'?18:14]])lock([[x*.8,y0+Math.abs(x)*.12,99-Math.abs(x)*.42],[x*1.05,lerp(y0,yb,.7)+4,103-Math.abs(x)*.5],[x*1.0,yb+d*k*.45,100-Math.abs(x)*.55],[x*.72,yb+d*k,86-Math.abs(x)*.3+(b=='larga'||b=='trenzada'?14:0)]],[w*.55,w,w*.9,1.4]);
 if(b!='perilla')both(m=>{for(const[x,y,z,x2,y2,z2,w]of[[74,208,8,70,254,14,13],[72,226,30,58,272,40,15],[60,246,56,44,286,66,15]])lock([[m*x,y,z],[m*lerp(x,x2,.5)*1.04,lerp(y,y2,.55),lerp(z,z2,.5)+3],[m*x2,y2+dy*.6,z2+4],[m*x2*.86,y2+dy+e*(x2<60?1:.5),z2+6]],[8,w*1.25,w*1.1,1.4],.45,[-m*.55,0,1])});
 if(b=='trenzada'){// a thick braid in the middle and a thinner one at each side, closed with metal rings; they lie on the chest
  // two columns of lobes that lean into the middle, like the plaits of the hair
  flat('barba_n',tone(c,1.1),.5);flat('barba_o',tone(c,.9),.5);
  const braid=(x0,y0,z0,len,q,n,dx,dz)=>{const h=len/(n*2),at=a=>{const u=a/(n*2);return[x0+dx*u,y0+a*h,z0+dz*u]};
    for(let i=0;i<n*2-1;i++){const m=i%2?1:-1,k=q*(1-.36*i/(n*2)),L=[[-.8,.40,-.05,.36],[0,.66,.2,.78],[.9,.46,.24,.74],[1.8,-.05,-.05,.22]].map(([a,u,v,w])=>{const p=at(i+a);return[[p[0]+m*k*u,p[1],p[2]+k*v],k*w]});lock(L.map(l=>l[0]),L.map(l=>l[1]),.85,[1,0,0],i%2?'barba_o':'barba_n')}
    const[x,y,z]=at(n*2),e=q*.62;g.box(HP([x*fw,y+e*.1,z]),[e*2,e*1.1,e*1.9].map(v=>v*B.spec.head),'Head','barba_t');lock([[x,y+e*.4,z],[x,y+e*1.6,z+1],[x,y+e*3.4,z-2]],[e*.7,e*1.15,1],.75,[1,0,0],'barba_n')};
  braid(0,yb+d*.42,97,128,23,4,0,4);both(m=>braid(m*50,yb-4,76,84,13,4,m*-2,16))}
 finishB();
 function finishB(){g.inkW=g.P.map(()=>.7);put(g)}}
// what closes a tail: blades laid along its last stretch. [how far out, how far aside, half width]
const TIPS={demonio:[[[0,0,5],[5,0,27],[30,0,18],[68,0,1.4]]],
 punta_corazon:[1,-1].map(m=>[[0,m*2,4],[4,m*17,13],[26,m*17,15],[48,m*8,9],[72,0,1.2]]),
 bifida:[1,-1].map(m=>[[-6,0,5],[20,m*11,5.5],[46,m*27,4.5],[74,m*30,1]]),
 puas:[[[-10,0,8],[8,0,14],[26,0,12],[40,0,3]],...[[0,16,24,46],[1,20,8,44],[-1,20,8,44],[.75,16,26,48],[-.75,16,26,48]].map(([m,a,b,c])=>m?[[a-6,m*6,6],[b+4,m*26,4],[b-2+(Math.abs(m)<1?22:0),m*c,.8]]:[[a+12,0,7],[b+34,0,4],[c+42,0,.8]])],
 mechon:[[0,1,14],[-.6,.86,11],[.6,.86,11],[-1.2,.62,9],[1.2,.62,9]].map(([m,k,w])=>[[-8,m*2,4],[18*k,m*14,w],[52*k,m*17,w*.8],[92*k,m*9,1]])};
// px: from the hips down and to one side, so it shows from behind too · r: half width
// Modelled almost straight: the mood bends it. Only a curl has turns of its own
const THIN=z=>[[0,0,z],[4,76,z-46],[10,164,z-86],[18,254,z-120],[29,344,z-153],[43,432,z-190],[60,516,z-238],[80,592,z-300]],
 PATHS={dragon:z=>[[0,-14,z+18],[0,50,z-46],[4,140,z-116],[12,242,z-180],[24,348,z-240],[40,450,z-304],[60,540,z-380],[84,606,z-470]],
  lisa:z=>[[0,-10,z+12],[2,60,z-44],[8,148,z-96],[17,244,z-142],[29,340,z-188],[44,432,z-240],[62,514,z-304],[84,580,z-384]],
  latigo:z=>[[0,0,z],[4,84,z-56],[10,176,z-108],[18,270,z-158],[28,362,z-212],[40,448,z-276],[54,524,z-352],[70,586,z-440],[88,630,z-538],[108,654,z-642]],
  rizo:z=>[[0,0,z],[6,80,z-44],[16,170,z-84],[34,262,z-118],[66,350,z-150],[120,412,z-176],[182,404,z-196],[206,348,z-206],[176,306,z-208],[140,322,z-206],[142,354,z-204],[166,360,z-204]]},
 GIRTH={dragon:[54,51,45,37,29,21,12,2],lisa:[37,34,29,24,19,14,8,1.5],latigo:[11,9.5,8,7,6,5,4,3,2,.8],rizo:[12,10.8,9.6,8.6,7.8,7,6.2,5.4,4.6,3.8,3,1]};
function tail(X){const{s,B,paint,flat,strip,put,parts,L,Y}=X,k=s.race.tail,big=k=='dragon',c=s.skin,bst=isBeast(s),g=new Shape('Cola',{layer:12,mat:'tela',...(bst&&{sides:true})}),d=new Shape('Cola detalle',{layer:12,mat:'tela'}),y0=Y[5]+(s.race.type=='lizalin'?54:34);
 let z=L.at(L.sect(clamp(y0,Y[0],Y[6]),4),Math.PI)[2];for(const p of parts)if(!/Capa|Cabello|Arma|Escudo/.test(p.name))for(const q of p.px)if(Math.abs(q[1]-y0)<40&&Math.abs(q[0])<60)z=Math.min(z,q[2]);z+=6;
 if(k=='plumas')return birdTail(X,y0,z);if(k=='pompon')return pompon(X,y0,z);
 paint('cola_r',(x,k)=>{if(bst)return beastTail(X,x,k,y0,y0+(big?606:580));fillAll(x,c);if(big)for(let y=560;y<1400;y+=22)for(let a=-400;a<400;a+=26)line(x,[[a+(y/22%2|0)*13,y],[a+9+(y/22%2|0)*13,y+7],[a+18+(y/22%2|0)*13,y]],shadow(c),2.6)},.9);
 const slim=s.race.type=='kobold'?.60:s.race.type=='lizalin'&&!B.fem?1.16:1,r=(s.race.type=='felinae'?tailGirth(s):GIRTH[k]||[12,10.5,9,8,7,6,5.2,4.6]).map(v=>v*slim),P=(PATHS[k]||THIN)(z).map(([x,y,q])=>[x,y0+y*(slim<1?.94:1),q]),n=big?2:3,C=bend(P.map((p,i)=>[...p,r[i]]),n),
  // its own bones, moved from the tip; a curl keeps its turns
  T=tailRig(B,C,{who:s.race.type,keep:k=='rizo'?3:0,girth:u=>lerp(r[0],r.at(-2),u)*.8/1354}),W=i=>T.hold(T.s(i*n));
 g.blade(C.map(([x,y,q,w])=>({p:[x,y,q],w,t:w})),(p,i)=>W(i/n),'cola_r',{sides:big||k=='lisa'?8:6,side:[1,0,0]});put(g);
 if(TIPS[k]){const q=C.at(-1).slice(0,3),t=norm(q.map((v,i)=>v-C.at(-3)[i])),u=norm([t[1],-t[0],0]),f=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]],hair=k=='mechon';flat('cola_p',hair?s.hair.color:tone(c,.62),hair?.5:.2);
  TIPS[k].forEach((l,i)=>d.blade(l.map(([a,b,w])=>({p:q.map((v,e)=>v+(t[e]*a+u[e]*b)*1.22+f[e]*(hair?(i%2?4:-3):0)),w:w*1.22,t:Math.max(.9,Math.min(w*.6,hair||k=='puas'?w:6))})),{Tail7:1},'cola_p',{side:u}))}
 if(big)for(let i=1;i<P.length-1;i++)for(const u of[0,.5]){if(i==P.length-2&&u)continue;const p=P[i].map((v,k)=>lerp(v,P[i+1][k],u)),t=norm(P[i+1].map((v,k)=>v-P[i][k])),n=norm([0,t[2],-t[1]].map((v,k)=>k==1?-Math.abs(v)-.2:-Math.abs(v))),R=lerp(r[i],r[i+1],u),h=R*.9+6;d.blade([{p:add(p,mul(n,R*.7)),w:5,t:R*.5+3},{p:add(add(p,mul(n,R*.8+h)),mul(t,h*.7)),w:1,t:1.2}],W(i+u),'placa',{side:[1,0,0]})}
 if(d.F.length)put(d)}
// ---- painted on the skin
const scale=(x,a,b,w,c)=>line(x,[[a-w,b],[a,b+w*.8],[a+w,b]],c,2.6);
// dark blotches with uneven edges, like the back of a frog or a monitor. [across, down, size]
const blot=(x,a,b,r,c)=>poly(x,Array.from({length:7},(_,i)=>{const t=i/7*2*Math.PI+a*.37,k=r*(.72+.5*Math.abs(Math.sin(a*3.1+b*1.7+i*2.3)));return[a+Math.cos(t)*k,b+Math.sin(t)*k*.82]}),c),spotted=X=>X.s.race.spots=='motas';
export function bodySpots(X,x,k){if(!spotted(X))return;const{s,B}=X,c=tone(s.skin,.52),T=B.D.torso,L=B.D.leg,sh=T[1][1];mir(x,()=>{for(const[u,v,r]of[[.80,-30,9],[.66,-24,11],[.52,-36,7],[.74,-4,10],[.58,2,7],[.70,22,8]])blot(x,sh*u,T[1][0]+v,r,c);
  for(const[i,u,v,r]of[[1,.66,20,11],[1,.40,52,8],[1,.62,78,12],[2,.44,30,9],[2,.68,58,9],[3,.48,-8,8],[4,.66,16,9],[4,.40,44,7],[4,.62,66,8]]){const q=L[i];blot(x,lerp(q[2],q[0],u),q[1]+v,r,c)}
  if(k=='b')for(const[a,y,r]of[[14,380,11],[40,420,13],[18,470,9],[46,510,10],[16,560,12]])blot(x,a,y,r,c)})}
// a mark on the skin, small and flat: freckles that shine, a line under each eye, strokes on the cheekbone, a sign on the brow or along the collarbones
const rhomb=(x,a,b,w,h,c)=>poly(x,[[a,b-h],[a+w,b],[a,b+h],[a-w,b]],c);
export function faceSign(X,x,k){const R=X.s.race,c=R.signColor;if(k!='f'||R.sign=='ninguna')return;
 if(R.sign=='entrecejo'){rhomb(x,0,140,4.6,10,c);mir(x,()=>rhomb(x,13,146,2.6,4.6,c))}
 else if(/^luna/.test(R.sign)){const C=[0,134],r=11,A=(a0,a1,q,dx=0)=>Array.from({length:13},(_,i)=>{const a=a0+(a1-a0)*i/12;return[C[0]+dx+Math.cos(a)*q,C[1]+Math.sin(a)*q]}),P=Math.PI;if(R.sign=='luna_llena')poly(x,A(0,2*P,r),c);else if(R.sign=='luna_nueva'){const o=A(0,2*P,r);line(x,o,c,2.8)}else poly(x,[...A(-P*.42,P*.42+P*.0,-r),...A(P*.36,-P*.36,-r*.92,7.5)],c);for(const m of[1,-1])rhomb(x,m*20,C[1]+2,2.2,3.6,c)}
 else if(R.sign=='pecas_luz')mir(x,()=>{for(const[a,b,w]of[[30,227,2],[41,232,2.6],[53,229,2],[64,233,2.5],[48,239,1.8],[74,226,1.8]])rhomb(x,a,b,w,w*1.25,c)});
 else if(R.sign=='bajo_ojos')mir(x,()=>{poly(x,[[44,221],[47,221],[46.4,246],[45.5,252],[44.6,246]],c);rhomb(x,45.5,258,2,2.8,c)});
 else if(R.sign=='pomulo')mir(x,()=>{for(let i=0;i<3;i++)poly(x,[[50+i*2,226+i*7],[74-i*3,219+i*7],[75-i*3,221.5+i*7],[51+i*2,228.5+i*7]],c)})}
export function bodySign(X,x,k){const{s,B,Y}=X,c=s.race.signColor;if(k!='f'||s.race.sign!='clavicula')return;const b=B.D.torso[1][1],y=Y[0];rhomb(x,0,322,4,9,c);mir(x,()=>{line(x,[[7,338],[b*.24,y-4],[b*.58,y-12]],c,2.6);rhomb(x,b*.66,y-14,3.4,5,c);rhomb(x,b*.30,y+10,2.6,4,c)})}
// ---- marks of a giant lineage, flat on the skin. One motif each, in a box of its own (across -1..1, down 0..1), set along the big shapes of the body
const MARKS={
 piedra:[[[-.10,0],[.16,0],[.34,.22],[.02,.40],[.26,.62],[.04,1],[-.02,.66],[-.24,.42],[.08,.22]],[[.24,.60],[.72,.72],[.30,.70]],[[-.16,.38],[-.66,.24],[-.22,.46]]],
 nube:[[[-.9,.30],[-.5,.04],[.3,0],[.86,.22],[.86,.56],[.36,.78],[-.14,.68],[-.24,.46],[.10,.34],[.36,.46],[.14,.50],[.06,.56],[.34,.62],[.62,.48],[.60,.28],[.22,.14],[-.42,.18]],[[-.7,.86],[.5,.92],[.9,.80],[.5,1.02],[-.3,1]]],
 fuego:[[[0,0],[.24,.34],[.14,.52],[.36,.74],[0,1],[-.36,.74],[-.14,.52],[-.24,.34]],[[.70,.36],[.80,.62],[.56,.90],[.50,.64]],[[-.70,.36],[-.80,.62],[-.56,.90],[-.50,.64]]],
 escarcha:[[[0,0],[.13,.16],[.07,.30],[.07,.72],[.13,.86],[0,1],[-.13,.86],[-.07,.72],[-.07,.30],[-.13,.16]],[[.07,.42],[.62,.20],[.70,.27],[.07,.53]],[[-.07,.42],[-.62,.20],[-.70,.27],[-.07,.53]],[[.07,.62],[.50,.48],[.56,.55],[.07,.73]],[[-.07,.62],[-.50,.48],[-.56,.55],[-.07,.73]]],
 colina:[[[-.34,0],[.34,0],[.46,.20],[-.46,.20]],[[-.56,.34],[.56,.34],[.68,.56],[-.68,.56]],[[-.78,.70],[.78,.70],[.90,1],[-.90,1]]],
 tormenta:[[[.20,0],[.56,.02],[.18,.36],[.52,.36],[-.04,.74],[.20,.74],[-.40,1],[-.18,.80],[-.46,.80],[-.04,.46],[-.34,.46]]]};
// a,b: where it starts; ang: 0 hangs straight down, positive turns outward; l long, w half as wide
const motif=(X,x,a,b,ang,l,w)=>{const R=X.s.race,c=Math.cos(ang),d=Math.sin(ang);for(const p of MARKS[R.lineage])poly(x,p.map(([u,v])=>[a+u*w*c+v*l*d,b-u*w*d+v*l*c]),R.lineageColor)};
const has=X=>X.s.race.lineage!='ninguno';
export function faceMarks(X,x,k){if(X.B.spec.hulk&&k=='f'){const o=X.s.race.type!='goliat',soft=X.s.race.type=='semiorco'?.6:1,c=D.rgb(X.s.skin),t=v=>D.hex(c.map((q,i)=>q*D.hulkTint(c,[v,v*.93,v*.91])[i]));
  /* the shade that the ledge of the brow leaves at the root of the nose */if(!X.B.fem)mir(x,()=>poly(x,o?[[0,163],[13,168],[30,176],[19,186],[8,190],[0,176]]:[[4,168],[14,171],[24,177],[15,185],[7,188]],t(1-.14*soft)));}
 if(X.B.spec.hulk&&X.s.race.type=='goliat'&&k=='f'){/* cut in planes: the hollow under the cheekbone and the ledge of the brow */const c=D.rgb(X.s.skin),t=v=>D.hex(c.map((q,i)=>q*D.hulkTint(c,[v,v*.97,v*.96])[i]));mir(x,()=>{poly(x,[[88,206],[66,222],[44,227],[37,236],[46,252],[52,268],[60,262],[72,244],[88,230]],t(X.B.fem?.95:.90));if(!X.B.fem)poly(x,[[30,150],[62,144],[84,150],[84,158],[60,153],[33,160]],t(.90))})}if(!has(X)||k=='s')return;const t=X.s.race.lineage;
 if(k=='f'){const big=X.s.hair.back=='calvo';motif(X,x,0,big?84:112,0,big?68:40,big?20:13);mir(x,()=>{/* on the finished head it stays on the front of the cheek */X.B.own?motif(X,x,52,206,.06,44,12):motif(X,x,70,214,-.30,50,14);if(big)motif(X,x,58,88,.10,58,15)})}
 else{motif(X,x,0,120,0,70,22);mir(x,()=>motif(X,x,52,112,.14,58,15))}}
// under the painted underwear and whatever is worn; they keep to shoulders, back, flanks and thighs
export function bodyMarks(X,x,k){if(!has(X))return;const{B}=X,T=B.D.torso,L=B.D.leg,at=(i,q)=>lerp(L[i][0],L[i][2],q),fem=B.fem;
 mir(x,()=>{motif(X,x,T[1][1]*(k=='f'?.72:.60),T[1][0]-(k=='f'?34:26),k=='f'?-.5:-.25,k=='f'?(fem?54:78):118,k=='f'?20:30);
  motif(X,x,T[4][1]*.80,T[3][0]+6,-.10,92,15);motif(X,x,at(1,.40),L[1][1]-34,-.03,118,23);motif(X,x,at(4,.44),L[4][1]-(k=='f'?14:-6),0,92,15)});
 if(k=='b')motif(X,x,0,T[1][0]-34,0,150,26)}
const armMarks=(X,x)=>{if(!has(X))return;const A=X.B.D.arm;mir(x,()=>{for(const[i,j,q,l,w]of[[0,2,.42,.92,.36],[3,5,.40,.78,.34]]){const p=[lerp(A[i][0],A[i][2],q),lerp(A[i][1],A[i][3],q)],e=[lerp(A[j][0],A[j][2],q),lerp(A[j][1],A[j][3],q)],v=[e[0]-p[0],e[1]-p[1]],n=Math.hypot(...v),W=Math.hypot(A[i+1][2]-A[i+1][0],A[i+1][3]-A[i+1][1]);motif(X,x,p[0]+v[0]*.08,p[1]+v[1]*.08,Math.atan2(v[0],v[1]),n*l,W*w)}})};
export function faceScales(X,x,k){faceMarks(X,x,k);hareFace(X,x,k);faceSign(X,x,k);const{s}=X,R=s.race,c=shadow(s.skin);if(!/cara|cuerpo/.test(R.scales))return;const put=(a,b)=>scale(x,a,b,7,c);
 if(k=='f')mir(x,()=>{for(const[a,b]of[[70,226],[62,238],[74,242],[40,128],[52,138],[40,146],[54,122],[62,148],[28,150]])put(a,b)});else for(let y=110;y<270;y+=20)for(let a=-110;a<120;a+=24)put(a+(y/20%2|0)*12,y)}
export function bodyScales(X,x,k){if(isBeast(X.s))return bodySign(X,x,k);bodySign(X,x,k);bodySpots(X,x,k);const{s,B,Y}=X,R=s.race;if(R.scales=='plumas')return plumage(X,x,k);if(R.scales!='cuerpo')return;const c=shadow(s.skin),T=B.D.torso;
 // only outside the painted underwear, so nothing is drawn over cloth
 const G=B.D.leg,top=Y[0]-20;mir(x,()=>{for(const[y0,y1,a0,a1]of[[Y[0]-10,Y[1]-6,T[1][1]*.76,T[1][1]],[G[1][1]-30,G[5][1],G[4][2]+4,G[1][0]]])for(let y=y0;y<y1;y+=24)for(let a=a0;a<a1;a+=26)scale(x,a+((y-y0)/24%2|0)*13,y,8,c)});
}
// pale plates from the throat to the hips, under whatever is worn
export function belly(X,x,k){if(isBeast(X.s))beastBody(X,x,k);bodyMarks(X,x,k);const{s,B}=X,R=s.race;if(R.scales=='plumas')return chest(X,x,k);if(k!='f'||R.scales!='cuerpo')return;const T=B.D.torso,c=R.bellyColor,d=shadow(c),P=[[284,B.D.neck[0]*.8],[330,B.D.neck[0]*.9],[T[1][0]-26,T[1][1]*.66],[T[2][0],T[2][1]*.70],[T[4][0],T[4][1]*.58],[T[5][0],T[5][1]*.52],[T[6][0]+20,T[6][1]*.2]],
 w=y=>{let i=0;while(i<P.length-2&&y>P[i+1][0])i++;return lerp(P[i][1],P[i+1][1],clamp((y-P[i][0])/(P[i+1][0]-P[i][0])))},end=P.at(-1)[0];
 for(let y=284;y<end;y+=y<340?14:23){const h=y<340?14:23,a=w(y),b=w(y+h);poly(x,[[-a,y],[a,y],[a+3,y+h*.5],[b,y+h],[0,y+h+6],[-b,y+h],[-a-3,y+h*.5]],c)}
 for(let y=284;y<end;y+=y<340?14:23){const h=y<340?14:23,b=w(y+h);line(x,[[-b,y+h-2],[0,y+h+5],[b,y+h-2]],d,2.6)}
 if(!B.fem){const y=T[2][0];mir(x,()=>line(x,[[3,y-2],[T[2][1]*.5,y+7],[T[2][1]*.7,y-8]],d,5));line(x,[[0,T[0][0]+18],[0,T[5][0]-10]],d,3.4)}}
export function armScales(X,x,k){if(isBeast(X.s))beastArms(X,x,k);armMarks(X,x);if(isBeast(X.s))return;const{s,B}=X;if(s.race.scales=='plumas')return armPlumes(X,x);if(s.race.scales!='cuerpo')return;const c=shadow(s.skin),A=B.D.arm,big=s.race.type=='lizalin'&&!B.fem;
 if(spotted(X)){const d=tone(s.skin,.52);mir(x,()=>{for(const[t,q,r]of[[.12,.38,9],[.32,.64,8],[.75,.50,10],[1.2,.36,7],[1.5,.62,8],[2.3,.42,7],[3.1,.60,7],[3.8,.42,6]]){const i=Math.floor(t),u=t-i,p=A[i].map((v,k)=>v==null?v:lerp(v,A[i+1][k],u));blot(x,lerp(p[0],p[2],q),lerp(p[1],p[3],q),r,d)}})}
 mir(x,()=>{for(let t=.15;t<4.9;t+=big?.34:.24){const i=Math.floor(t),u=t-i,r=A[i].map((v,k)=>v==null?v:lerp(v,A[i+1][k],u));for(const q of[.18,.42,.66])scale(x,lerp(r[0],r[2],q+(t*4.17%2|0)*.12),lerp(r[1],r[3],q),big?11:7,c)}})}
export function hairyFeet(X){const{s,B,paint,put}=X;if(s.race.feet!='velludos'||s.shoes.type!='descalzo')return;const c=s.hair.color,g=new Shape('Vello de los pies',{layer:4,mat:'pelo'}),f=B.D.leg[6];paint('vello',x=>{fillAll(x,c);for(let i=-30;i<31;i++)line(x,[[i*8,1200],[i*8+3,1400]],shadow(c),2.4)},.5);
 const cx=(f[0]+f[2])/2;for(const S of'LR'){const m=S=='L'?1:-1;for(const[a,l]of[[0,1],[-20,.8],[20,.8]])g.blade([{p:[m*(cx+a*.7),f[1]-8,f[4]-14],w:7,t:4},{p:[m*(cx+a),f[1]+14,f[4]+10],w:12,t:5},{p:[m*(cx+a*1.3),f[1]+30*l,f[4]+40*l],w:1.4,t:1.4}],'Foot'+S,'vello',{side:[1,0,0]})}put(g)}

// ---- a reptile's body: thick neck, claws, three-toed feet and spines wherever the clothes leave the skin in sight
export function reptile(X){const{s,B,paint,flat,put,parts}=X;if(s.race.scales!='cuerpo')return;const c=s.skin,bl=s.race.bellyColor,D=B.D,A=D.arm,J=B.joints,both=f=>{f('L',1);f('R',-1)},is=n=>parts.some(p=>n.test(p.name)),acc=n=>s.accessories.some(a=>n.test(a.type)),no=v=>v=='ninguno',
 coat=!no(s.outer.type)&&!/^capa$/.test(s.outer.type),dress=!no(s.dress.type),slim=B.fem||s.race.type=='kobold',nude=no(s.top.type)&&!coat&&!dress&&no(s.vest.type)&&no(s.armor.chest)&&no(s.swim.type),sl=dress?'x':no(s.top.type)||/sin_mangas|chaleco|tirantes|strapless|vendado/.test(s.top.type)?'ninguna':s.top.sleeve,open=!coat&&!is(/^Mangas/);
 flat('garra','#4a413d',.4);
 const sp=new Shape('Púas',{layer:10,mat:'tela'}),spike=(p,u,h,w,W,side,back=[0,0,0])=>{if(slim){h*=.68;w*=.8}const q=add(p,mul(u,h));sp.blade([{p:add(p,mul(u,-5)),w,t:w*.5},{p:add(add(p,mul(u,h*.5)),mul(back,.3)),w:w*.62,t:w*.32},{p:add(q,back),w:1.2,t:1}],W,'placa',{side})};
 const lizM=s.race.type=='lizalin'&&!B.fem;
 // neck: from the back of the skull to the shoulders, as wide as the jaw
 if(s.race.snout=='dragon'){const[w,f,b]=D.neck,bst=beastOf(s),g=new Shape('Cuello reptil',{layer:nude?6:1.5,mat:'escama',...(bst&&{sides:true})}),scale=(x,k)=>{fillAll(x,c);if(k=='f'){for(let y=236;y<370;y+=14){const a=w*(y<330?.72:.9);poly(x,[[-a,y],[a,y],[a*.96,y+12],[0,y+17],[-a*.96,y+12]],bl);line(x,[[-a*.96,y+12],[0,y+17],[a*.96,y+12]],shadow(bl),2.4)}}else for(let y=230;y<370;y+=16)for(let a=-120;a<120;a+=20)line(x,[[a+(y/16%2|0)*10-6,y],[a+(y/16%2|0)*10,y+5],[a+(y/16%2|0)*10+6,y]],shadow(c),2.4)};const NK=[[196,4,b*1.12],[228,14,b*1.16],[262,f*.62,b*1.10],[294,f*.92,b*1.06],[318,f+2,b-2],[350,f*1.12,b*1.15]];paint('cuello_r',bst?neckScales(s.race,c,bl,w,y=>{let i=1;while(i<5&&NK[i][0]<y)i++;const t=clamp((y-NK[i-1][0])/(NK[i][0]-NK[i-1][0])),zf=lerp(NK[i-1][1],NK[i][1],t),zb=lerp(NK[i-1][2],NK[i][2],t);return[(zf+zb)/2,(zf-zb)/2]}):scale,1.1);
  const el=(y,k,zf,zb,up=0)=>(bst&&(k*=1.07,zf+=5,zb-=4),Array.from({length:12},(_,i)=>{const t=i/12*2*Math.PI,cz=(zf+zb)/2,q=Math.cos(t);return[Math.sin(t)*w*k,y+up*Math.max(0,q),cz+q*(zf-zb)/2]})),R=[[el(196,.80,4,b*1.12),{Head:1}],[el(228,.94,14,b*1.16),{Head:1}],[el(262,1.0,f*.62,b*1.10),{Head:.7,Neck:.3}],[el(294,1.03,f*.92,b*1.06),{Neck:.7,Head:.3}],[el(318,1.02,f+2,b-2,14),{Neck:.5,Chest:.5}],...(nude?[[el(350,1.62,f*1.12,b*1.15,18),{Chest:1}]]:[])].map(([p,W])=>g.ring(p,W));
  g.solid(()=>{g.loft(R,'cuello_r');for(const[r,u]of[[R[0],1],[R.at(-1),0]]){const P=r.map(i=>g.px[i]),W=g.W[r[0]],y=P[0][1],z=(P[0][2]+P[6][2])/2,mid=[[0,0,(P[0][2]-z)*.5],[P[3][0]*.5,0,0],[0,0,(P[6][2]-z)*.5],[P[9][0]*.5,0,0]].map(([x,,q])=>[x,y+(u?-4:4),z+q]);g.cap12(r,mid,W,'cuello_r');if(!u)for(const F of g.F.slice(-9)){F.f.reverse();F.uv.reverse()}}});put(g);
  for(const[y,h]of[[222,28],[250,30],[280,32],[312,30]])if(y<300||nude)spike([0,y,b*1.06],[0,-.25,-1],h*(lizM?1.7:1),lizM?13:9,y<270?{Head:.8,Neck:.2}:{Neck:.6,Chest:.4},[0,1,0],[0,-8,0])}
 if(nude)for(let i=0;i<7;i++){const y=356+i*54,t=D.torso.findIndex(r=>r[0]>=y),a=D.torso[Math.max(1,t<0?6:t)-1],b=D.torso[Math.max(1,t<0?6:t)],z=lerp(a[3],b[3],clamp((y-a[0])/(b[0]-a[0])));spike([0,y,z],[0,-.2,-1],30-i*2,10,y<470?{Chest:1}:y<600?{Spine:1}:{Hips:1},[0,1,0],[0,12,0])}
 // shoulders and forearms, only on bare skin
 const sleek=s.race.type=='lizalin'&&B.fem;
 if(open&&!sleek&&s.race.type!='kobold'&&sl=='ninguna'&&no(s.armor.shoulders)&&!acc(/hombreras/))both((S,m)=>{for(const[t,h]of[[-.45,26],[.05,32],[.75,26]]){const a=t<0?[D.cap[0]+16,D.cap[1]+4]:[lerp(A[0][0],A[1][0],t),lerp(A[0][1],A[1][1],t)],u=norm([m*(.55+t*.35),-.8+t*.45,0]);spike([m*a[0],a[1],-34],u,h,17,t<0?{Chest:.4,['UpperArm'+S]:.6}:{['UpperArm'+S]:1},[0,0,1],[0,0,-16])}if(!slim)for(const[t,z,h]of[[-.1,-62,24],[-.1,-6,24],[.45,-66,24],[.45,-2,24]]){const a=[lerp(A[0][0],A[1][0],Math.max(0,t)),lerp(A[0][1],A[1][1],t)];spike([m*(a[0]-5),a[1],z],norm([m*.8,-.35,(z+34)/40]),h,13,{['UpperArm'+S]:1},[0,1,0],[0,-6,0])}});
 if(open&&!sleek&&/ninguna|corta|codo|remangada/.test(sl)&&no(s.armor.arms)&&!acc(/brazales|guantelete|brazo_mec|vendas/))both((S,m)=>{const a=A[3],b=A[5],ax=norm([m*(b[0]-a[0]),b[1]-a[1],0]),n=[-ax[1]*m*m,ax[0],0],u=m>0?[ax[1],-ax[0],0]:[-ax[1],ax[0],0];for(const[t,h]of/ninguna|corta/.test(sl)?[[.02,34],[.30,28],[.58,22]]:[[.62,22]]){const p=[m*lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp((a[4]+a[5])/2,(b[4]+b[5])/2,t)-6];spike(p,u,h,12,{['Forearm'+S]:1},ax,mul(ax,-16))}});
 if(sp.F.length)put(sp);
 // claws of the hands
 if(!acc(/^(guantes|manoplas|guantelete|brazo_mec)/)&&!is(/Guantelete/)){const g=new Shape('Garras',{layer:11,mat:'tela'});both((S,m)=>{for(const f of['Index','Middle','Ring','Pinky','Thumb']){const a=J['~'+f+'0'+S],b=J['~'+f+'1'+S];if(!a||!b)continue;const d=[0,1,2].map(i=>b[i]-a[i]),L=Math.hypot(...d),u=mul(d,1/L),q=B.D.handStyle||{f:1,tip:1},e=q.f*(1+q.tip)/2,at=k=>add(b,mul(u,L*(k+.12)));g.blade([{p:at(.42),w:5.6*e,t:5*e},{p:at(.86),w:4.6*e,t:4.2*e},{p:add(at(1.34),[-m*5,0,0]),w:.9,t:.9}],f=='Thumb'?f+'Tip'+S:f+'End'+S,'garra',{side:[0,0,1]})}});g.inkW=g.P.map(()=>.6);if(g.F.length)put(g)}
 // a broad paw that stands on its toes: a thick wedge fanning out from the ankle, three tendons in relief that run down it
 // into short heavy toes, big claws, a small toe on the inner side and a spike on the hock.
 // It is drawn where it ends up, so stance() leaves it alone
 if(bareClaw(s)){const g=new Shape('Pies de garra',{layer:3,mat:'escama'}),k=new Shape('Uñas',{layer:4,mat:'tela'}),q=slim?.9:1,hk=hock(J);paint('pie_r',isBeast(s)?(x,k)=>{fillAll(x,c);beastBody(X,x,k)}:x=>fillAll(x,c),1);
  paint('dedo_r',x=>{fillAll(x,tone(c,1.06));for(let y=hk+30;y<1372;y+=12)line(x,[[-200,y],[200,y]],shadow(c),2.8)},1.1);
  both((S,m)=>{const x=J.FootL[0]+3,put2=(sh,P,W,ch,o={})=>{const n0=sh.px.length;sh.blade(P.map(([a,y,z,w,t])=>({p:[m*(x+a*q),y,z],w:w*q,t:t*(1+q)/2})),W,ch,{side:[1,0,0],...o});
    // the sole is flat
    for(let i=n0;i<sh.px.length;i++)if(sh.px[i][1]>1396){sh.px[i][1]=1396;sh.P[i][1]=(1397-1396)/1354}},foot=p=>p[1]<hk-10?{['Shin'+S]:1}:p[2]>50?{['Toes'+S]:.7,['Foot'+S]:.3}:{['Foot'+S]:1},toe=p=>{const u=smooth(40,72,p[2]);return u>0?{['Toes'+S]:u,['Foot'+S]:1-u}:{['Foot'+S]:1}};
   put2(g,[[0,hk-62,-40,17,17],[0,hk-40,-50,26,27],[0,hk-12,-62,30,33],[0,hk+18,-62,32,34],[2,hk+62,-42,36,32],[5,1330,-14,41,31],[7,1358,8,45,28],[8,1374,34,38,15]],foot,'pie_r',{sides:8});
   for(const[o,l]of[[-37,.90],[1,1.10],[39,.92]]){const X=f=>8*Math.min(1,f)+o*f;
    put2(g,[[X(.36),hk+22,-34,7,8],[X(.56),hk+62,-8,10,11],[X(.78),1326,22,13,14],[X(.94),1352,52*l,13,13],[X(1.06),1359,78*l,19,20],[X(1.12),1377,104*l,14,14]],toe,'dedo_r',{sides:6});
    put2(k,[[X(1.14),1366,92*l,12,13],[X(1.17),1366,114*l,11,11],[X(1.2),1378,136*l,7,7],[X(1.22),1395,150*l,.9,.9]],{['Toes'+S]:1},'garra')}
   put2(g,[[-20,hk+50,-40,9,10],[-38,1304,-26,11,11],[-46,1328,-12,10,10]],{['Foot'+S]:1},'pie_r',{sides:6});
   put2(k,[[-46,1324,-10,7.5,8],[-50,1346,0,5.5,6],[-51,1366,2,.9,.9]],{['Foot'+S]:1},'garra');
   put2(k,[[0,hk+6,-88,10,10],[0,hk-10,-108,7,7],[0,hk-34,-124,.9,.9]],{['Foot'+S]:1},'garra')});put(g);put(k)}}
const bareClaw=s=>crouched(s),hock=J=>lerp(J.ShinL[1],J.FootL[1],.86);

// ---- a reptile's skeleton: an upright back with the neck reaching a little forward, knee ahead, hock high behind and the weight on the toes.
// It bends the finished figure, so whatever is worn bends with it. Returns how far the head travelled, in sheet pixels
const track=(P,y)=>{if(y<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(y<P[i][0])return lerp(P[i-1][1],P[i][1],smooth(P[i-1][0],P[i][0],y));return P.at(-1)[1]};
export const crouched=s=>bareRace(s.race.type)||s.race.type=='elnae';
export function stance(parts,J,s,B){if(!crouched(s))return null;/* how far the feet moved when the legs were made shorter or longer */const sh=495*(1-B.spec.legLength),H=1354,FL=1397,bd=s.race.type=='elnae'?[0,0,0]:/^(aviano|kenku)$/.test(s.race.type)&&BIRDS[s.race.bird].neck,lz=s.race.type=='lizalin'&&(B.fem?.55:/^(nino|adolescente)/.test(s.body.build)?.6:1),k=B.fem||s.race.type=='kobold'?.5:1,kn=J.ShinL[1],an=J.FootL[1],hk=hock(J),claw=bareClaw(s),top=J.ThighL[1]+60,
  /* the stoop: the whole trunk leans ahead from the hips in one clean line, without a hump, and the neck carries it on */Z=lz?[[256,176*lz],[322,126*lz],[385,94*lz],[470,56*lz],[560,22*lz],[650,0]]:bd?[[262,bd[2]],[330,bd[2]*.3],[385,2],[470,0]]:[[262,42*k],[330,16*k],[385,4*k],[470,0]],Yd=lz?[[256,74*lz],[330,30*lz],[420,8*lz],[520,0]]:bd?[[256,-bd[0]],[330,-bd[0]*.05],[350,0]]:[[262,12*k],[345,3*k],[420,0]],hz=track(Z,0),hy=track(Yd,0),az=track(Z,350),ay=track(Yd,350),
  LZ=[[top,0],[kn,lz?42+22*lz:42],[lerp(kn,hk,.5),4],[hk,-56],[an+30,-30],[an+90,0]],HEAD=/^(Head|Jaw|Hair)/,ARM=/^(Shoulder|UpperArm|Forearm|Hand|Fingers|Thumb|Index|Middle|Ring|Pinky|Weapon|Gear|Grip)/,LEG=/^(Thigh|Knee|Shin|Foot|Toes)/,
  move=(b,y,z)=>{if(HEAD.test(b))return[hy,hz];if(ARM.test(b))return[ay,az];const q=y>top?track(LZ,y):0;
   if(LEG.test(b))return[-78*smooth(34,-62,z)*smooth(hk+10,an+44,y),q];
   if(y>top)return[0,lerp(Math.min(q,0),Math.max(q,0),smooth(-30,30,z))];
   /* the upper back is flattened into that line */const flat=lz?lz*smooth(-20,-80,z)*smooth(300,370,y)*(1-smooth(420,540,y)):0;return[track(Yd,y)+6*flat,track(Z,y)+16*flat]};
 for(const p of parts){const tail=/^(Cola|Ala )/.test(p.name),arm=/^(Arma|Escudo)$/.test(p.name);if(tail||/^(Pies de garra|Uñas)$/.test(p.name))continue;const skin=p.name=='Cuerpo';
  // bare feet: trousers end above the hock instead of bunching over it
  let hem=0;if(claw&&!skin)p.P.forEach((v,i)=>{if(Object.keys(p.W[i]||{}).some(b=>/^(Shin|Foot)/.test(b)))hem=Math.max(hem,FL-v[1]*H)});const cut=hem>hk-58?(hk-58-kn)/(hem-kn):1;
  p.P.forEach((v,i)=>{let y=FL-v[1]*H;if(cut<1&&y>kn){y=kn+(y-kn)*cut;v[1]=(FL-y)/H}const z=v[2]*H,W=p.W[i]||{};let dy=0,dz=0,t=0;for(const b in W){const[a,c]=arm?[ay,az]:move(b,y,z);dy+=a*W[b];dz+=c*W[b];t+=W[b]}if(!t)return;v[1]-=dy/t/H;v[2]+=dz/t/H;
   // the human foot folds away inside the instep
   if(claw&&skin&&y>hk-6&&(W.FootL||W.FootR||W.ToesL||W.ToesR||W.ShinL||W.ShinR)){const u=smooth(hk-6,hk+(bd?24:50),y),c0=Math.sign(v[0])*(J.FootL[0]+4)/H,Y1=Math.min(y,1366-sh),zc=track([[hk,-64],[hk+62,-42],[1330-sh,-14],[1366-sh,14]],Y1);v[0]=lerp(v[0],c0+(v[0]-c0)*(bd?.05:.12),u);v[1]=lerp(v[1],(FL-Y1)/H,u);v[2]=lerp(v[2],zc/H,u)}
   // below the hock everything belongs to the long foot
   for(const m of'LR'){const a='Shin'+m;if(W[a]){const u=smooth(hk-30,hk+26,y);if(u>0){const w={...p.W[i]},g=w[a]*u;w[a]-=g;if(w[a]<1e-4)delete w[a];w['Foot'+m]=(w['Foot'+m]||0)+g;p.W[i]=w}}}})}
 for(const j in J){const b=j.replace(/^~/,''),[x,y,z]=J[j];if(/^(Tail|Wing(?!s))/.test(b))continue;if(/^Foot/.test(b)){J[j]=[x,hk,z-52];continue}const[dy,dz]=move(b,y,z);J[j]=[x,y+dy,z+dz]}
 return[hy,hz]}
