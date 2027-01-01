// paletas.js — a palette recolours a whole outfit at once. Every garment takes the role it plays (main cloth, second cloth, dark, light, leather, trim),
// so any palette works on any outfit. Metal stays metal; cuts and prints are kept.
const p=(main,second,dark,light,leather,trim)=>({main,second,dark,light,leather,trim});
export const PALETAS={
 'Vino y oro':p('#7d2430','#2f2a38','#2f2a30','#efe6d2','#4a3024','#e0b04a'),'Bosque':p('#3f6b52','#8a5a34','#3f3a30','#e9dcc0','#5a3d2c','#d8b25a'),'Mar profundo':p('#2a4a6e','#4a9aa0','#26304a','#eef0ea','#4a3a34','#d8c07a'),
 'Cuervo':p('#26242a','#4a4550','#1f1d22','#b9b4b8','#33292c','#b9bcba'),'Nieve y plata':p('#e6ebf2','#8fa8c4','#5a6880','#f7f8fa','#6a6470','#c5ccd6'),'Otoño':p('#b0552f','#c9973a','#4f3a2c','#f0e2c4','#6a4328','#e8c86a'),
 'Violeta real':p('#4a2f6b','#8c4a7a','#2c2438','#ece4ee','#3a2a34','#e0b04a'),'Rosa antiguo':p('#c97a8c','#8c5a78','#5a4450','#f8efe8','#7a4f48','#e8cf9a'),'Desierto':p('#d2a45c','#a8482f','#6a4a34','#f3e6c8','#7a4f30','#3f8f8a'),
 'Jade':p('#2f7a68','#c9a24a','#263a38','#eef0e2','#4a3628','#f0d890'),'Sol y cielo':p('#3f84b8','#f0b83a','#33476a','#fbf4e2','#7a5030','#f3d070'),'Brasa':p('#26222a','#b8362c','#1f1b20','#d8ccc4','#3a2622','#f08a2f'),
 'Lavanda':p('#a493cc','#6f8f9a','#5a5474','#f5f1f8','#6a5a64','#e6dff0'),'Tierra cruda':p('#8a6f50','#5f6a4c','#4a4034','#e6dac0','#5a4030','#b98a4a')};
const CLOTH=/capucha|sombrero|chambergo|tricornio|boina|^gorro/,SOFT=/^(borlas|brazalete_tela|bufanda|flor_pelo|corbata|corbatin|vendas|guantes|manoplas)$/;
export function repaint(spec,name){
 const q=PALETAS[name];if(!q)return spec;const s=structuredClone(spec),on=g=>s[g]&&!/^(ninguno|nada)$/.test(s[g].type),set=(g,o)=>on(g)&&Object.assign(s[g],o),coat=on('outer'),mid=on('vest')||on('over');
 set('dress',{color:q.main,color2:q.second,color3:q.trim});
 set('top',/corto|strapless|tirantes/.test(s.top.type)?{color:q.second,color2:q.trim}:{color:q.light,color2:s.top.pattern!='liso'?q.main:/lazo|doble|globo_lazo/.test(s.top.neck+s.top.sleeve)?q.second:q.trim});
 set('vest',{color:coat?q.second:q.main,color2:q.trim});set('over',{color:coat||on('vest')?q.second:q.main,color2:coat||on('vest')?q.dark:q.second,color3:q.trim,belt:q.leather});
 set('bottom',/^falda/.test(s.bottom.type)?{color:coat||mid?q.dark:q.main,color2:q.trim}:{color:q.dark,color2:q.trim});
 set('waist',/fajin|obi|corbatin/.test(s.waist.type)?{color:q.second,color2:q.trim}:{color:q.leather,color2:q.trim});
 set('outer',{color:q.main,color2:q.trim,band:q.trim,lining:q.second});set('legwear',{color:s.legwear.type=='polainas'?q.leather:q.light,color2:q.trim});set('shoes',{color:q.leather,color2:q.trim});
 if(s.armor)Object.assign(s.armor,CLOTH.test(s.armor.helmet)&&!['chest','shoulders','arms','legs','hips'].some(k=>!/^(ninguno|undefined)$/.test(s.armor[k]))?{color:s.armor.helmet=='sombrero_paja'?s.armor.color:q.main,color2:q.second,color3:q.trim}:{color2:q.leather,color3:q.trim});
 s.accessories=(s.accessories||[]).map(a=>SOFT.test(a.type)?{...a,color:q.second,color2:q.trim}:a);return s}
