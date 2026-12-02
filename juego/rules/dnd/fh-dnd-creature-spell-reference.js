/* Resúmenes propios del SRD 5.1 (Wizards of the Coast LLC), CC BY 4.0.
   https://dnd.wizards.com/resources/systems-reference-document
   https://creativecommons.org/licenses/by/4.0/
   Consulta de ficha; no interviene en la resolución de conjuros. */
(function(root,factory){
 const common=typeof module==='object'&&module.exports;
 const api=factory(common?require('./fh-dnd-content-2014.js'):root.FHDndContent2014,common?require('./fh-dnd-creature-trait-data.js'):root.FHDndCreatureTraitData);
 if(common)module.exports=api;else root.FHDndCreatureSpellReference=api;
})(globalThis,function(catalog,traitData){
 'use strict';
 const effects=Object.freeze(Object.fromEntries(`
acid-arrow|Ataque a distancia de conjuro. Inflige 4d4 de ácido al impactar y 2d4 al final del siguiente turno del objetivo. Si falla el ataque, inflige la mitad del daño inicial y nada después.
animal-messenger|Una bestia Diminuta lleva a un lugar conocido un mensaje hablado de hasta 25 palabras que repite ante el destinatario descrito.
animate-dead|Convierte restos humanoides en un esqueleto o zombi que obedece órdenes mentales. El control dura 24 horas y puede renovarse.
banishment|Salvación de Carisma. El objetivo es desterrado hasta 1 minuto con concentración. Si procede de otro plano y se mantiene todo el minuto, no regresa al terminar.
barkskin|Con concentración, la CA del objetivo no puede bajar de 16 durante hasta una hora.
bestow-curse|Salvación de Sabiduría al tocar. Aplica una maldición elegida: penaliza una característica, dificulta atacar al lanzador, puede hacerle perder su acción o añade daño necrótico.
blade-barrier|Crea un muro de cuchillas y terreno difícil. Al entrar por primera vez en un turno o comenzarlo dentro, salvación de Destreza contra 6d10 cortante, mitad si tiene éxito.
bless|Hasta tres criaturas elegidas suman 1d4 a sus tiradas de ataque y de salvación mientras dure la concentración.
blight|Salvación de Constitución contra 8d8 necrótico, mitad si tiene éxito. No afecta a autómatas ni muertos vivientes; es más potente contra plantas.
blindness-deafness|Salvación de Constitución. Deja al objetivo ciego o ensordecido hasta 1 minuto. Repite la salvación al final de cada turno.
blur|Con concentración, los ataques contra el lanzador tienen desventaja si dependen de verlo y no pueden ver a través de la ilusión.
calm-emotions|Salvación de Carisma de humanoides en el área. Suspende hechizado o asustado, o vuelve temporalmente indiferente a una criatura hostil hacia objetivos elegidos.
charm-person|Salvación de Sabiduría de un humanoide, con ventaja si está combatiendo contra el lanzador o sus aliados. Si falla, lo trata como conocido amistoso hasta que el conjuro termina o le hacen daño.
clairvoyance|Crea un sensor invisible en un lugar conocido o evidente. Permite ver u oír desde allí y cambiar entre ambos sentidos.
cloudkill|Crea una nube de veneno que oscurece y se desplaza. Salvación de Constitución al entrar o comenzar turno en ella: 5d8 veneno, mitad con éxito.
command|Salvación de Sabiduría. Una criatura que lo entienda obedece una orden de una palabra en su próximo turno si no le causa daño directo; no afecta a muertos vivientes.
commune|Hace hasta tres preguntas de sí o no a una deidad o a su intermediario. Una respuesta puede ser incierta si el ser consultado no la sabe.
cone-of-cold|Salvación de Constitución en un cono de 18 m: 8d8 de frío, mitad con éxito.
confusion|Salvación de Sabiduría en área. Los afectados no pueden reaccionar y una tirada decide su conducta cada turno; repiten la salvación al final de sus turnos.
conjure-elemental|Invoca un elemental de un elemento presente. Obedece órdenes, pero si se rompe la concentración puede volverse hostil y permanecer un tiempo.
contagion|Ataque de conjuro cuerpo a cuerpo que envenena al objetivo. Sus salvaciones de Constitución posteriores deciden si se recupera o sufre la enfermedad elegida.
control-weather|Cambia gradualmente la precipitación, temperatura o viento del área. Se lanza y mantiene al aire libre.
counterspell|Reacción para interrumpir un conjuro al ver que se está lanzando. Si su nivel excede el espacio gastado, requiere una prueba con la característica de lanzamiento.
create-food-and-water|Crea 45 libras de comida y 30 galones de agua. La comida alimenta a 15 humanoides o cinco monturas y se estropea en 24 horas.
creation|Forma un objeto no vivo de materia vegetal o mineral. La duración depende del material.
cure-wounds|Al tocar a una criatura recupera 1d8 + modificador de lanzamiento de PG. No afecta a autómatas ni muertos vivientes.
dancing-lights|Crea hasta cuatro luces tenues móviles mientras el lanzador mantiene concentración; también pueden combinarse en una figura luminosa.
darkness|Llena una esfera de 4,5 m de radio de oscuridad mágica. La visión en la oscuridad y la luz no mágica no permiten ver dentro.
detect-evil-and-good|Percibe aberraciones, celestiales, elementales, feéricos, infernales, muertos vivientes y lugares u objetos consagrados o profanados cercanos.
detect-magic|Detecta la presencia de magia cercana; con una acción permite ver el aura y conocer la escuela de la magia visible.
detect-thoughts|Lee pensamientos superficiales. Para profundizar, el objetivo hace una salvación de Sabiduría y se da cuenta del intento.
dimension-door|Teletransporta al lanzador hasta 150 m, con la opción de llevar a una criatura voluntaria apta; llegar a un lugar ocupado puede infligir daño.
disguise-self|Cambia mediante ilusión la apariencia del lanzador y su equipo. El contacto no engaña; se puede descubrir al examinarla.
disintegrate|Salvación de Destreza contra 10d6 + 40 de fuerza. Puede desintegrar al objetivo; también destruye materia no mágica o creaciones de fuerza.
dispel-evil-and-good|Protege frente a determinados seres extraplanares y muertos vivientes. También permite romper ciertos encantamientos, miedos o posesiones, o intentar devolver un ser a su plano.
dispel-magic|Termina conjuros activos en una criatura, objeto o efecto elegido. Para un conjuro de nivel superior al espacio gastado, requiere una prueba de lanzamiento.
divination|Un dios o su servidor responde una pregunta sobre un objetivo, evento o actividad de los próximos siete días mediante una respuesta breve.
dominate-monster|Salvación de Sabiduría. Hechiza a una criatura y permite darle órdenes telepáticas mientras dure la concentración; recibir daño le permite volver a salvar.
dominate-person|Salvación de Sabiduría de un humanoide. Lo hechiza y permite dirigirlo por vía telepática; el daño permite una nueva salvación.
dream|Un mensajero entra en el sueño de una criatura dormida. Puede conversar o causar una pesadilla que, si falla su salvación, inflige daño psíquico e impide el descanso.
druidcraft|Produce un pequeño efecto natural: predice el clima próximo, hace brotar una planta, crea una señal sensorial inocua o enciende/apaga una llama pequeña.
enlarge-reduce|Salvación de Constitución si el objetivo no quiere. Cambia su tamaño, altera pruebas y salvaciones de Fuerza y suma o resta 1d4 al daño de sus armas.
entangle|Las plantas vuelven difícil el terreno. Quien esté en el área al lanzarse hace salvación de Fuerza o queda apresado; puede usar su acción para intentar soltarse.
faerie-fire|Salvación de Destreza de las criaturas del área. Lo delineado brilla, no se beneficia de invisibilidad y los ataques contra ello tienen ventaja si se lo puede ver.
feather-fall|Reacción al caer. Hasta cinco criaturas descienden a velocidad reducida y no reciben daño si aterrizan antes de que termine el conjuro.
finger-of-death|Salvación de Constitución contra 7d8 + 30 necrótico, mitad con éxito. Un humanoide muerto por el conjuro se alza como zombi bajo control.
fire-bolt|Ataque de conjuro a distancia: 1d10 de fuego al impactar. Puede encender un objeto inflamable que nadie lleve puesto ni transporte.
fire-shield|Da resistencia a frío o fuego, según la variante. Quien golpee al lanzador en cuerpo a cuerpo dentro de 1,5 m recibe 2d8 del tipo contrario.
fireball|Explosión de 6 m de radio. Salvación de Destreza contra 8d6 de fuego, mitad con éxito; prende objetos inflamables que no lleva nadie.
flame-strike|Un cilindro de llamas divinas inflige 4d6 de fuego y 4d6 radiante. Salvación de Destreza para recibir la mitad.
fly|Otorga vuelo a 18 m por turno a una criatura voluntaria mientras dure la concentración. Puede caer si sigue en el aire al terminar.
fog-cloud|Crea niebla muy densa en una esfera de 6 m de radio. La niebla impide ver y se disipa con viento al menos moderado.
freedom-of-movement|Durante una hora, el terreno difícil y la magia no reducen el movimiento ni paralizan o apresan al objetivo; puede escapar más fácilmente de sujeciones no mágicas.
gaseous-form|El objetivo voluntario se vuelve niebla: vuela despacio, pasa por pequeños huecos, resiste daño no mágico y no puede atacar ni lanzar conjuros.
geas|Salvación de Sabiduría. Hechiza al objetivo y lo obliga mediante un mandato; desobedecer inflige 5d10 psíquico como máximo una vez al día.
globe-of-invulnerability|Una esfera inmóvil impide que conjuros de nivel 5 o inferior lanzados desde fuera afecten al interior; un espacio mayor eleva el límite.
goodberry|Crea hasta diez bayas. Cada una restaura 1 PG, alimenta a una criatura durante un día y pierde su magia a las 24 horas.
greater-invisibility|Una criatura tocada se vuelve invisible hasta 1 minuto con concentración; atacar o lanzar conjuros no termina la invisibilidad.
greater-restoration|Reduce un nivel de agotamiento o acaba con una de varias afecciones: hechizado, petrificado, maldición, reducción de característica o de PG máximos.
guardian-of-faith|Un guardián ocupa su espacio. Hostiles que se acercan hacen salvación de Destreza contra 20 radiante, mitad con éxito; desaparece tras infligir 60 de daño.
guiding-bolt|Ataque de conjuro a distancia que inflige 4d6 radiante. El siguiente ataque contra el objetivo antes del final del próximo turno del lanzador tiene ventaja.
harm|Salvación de Constitución contra 14d6 necrótico, mitad con éxito. Si falla, reduce también sus PG máximos; el conjuro no lo deja por debajo de 1 PG.
heat-metal|Un objeto metálico se calienta y causa 2d8 de fuego al contacto. Una acción adicional puede repetir el daño; quien no suelta el objeto tiene desventaja temporal.
heroes-feast|Tras el banquete se curan enfermedades y venenos, aumenta el máximo de PG y se obtiene inmunidad a asustado y envenenado y ventaja en salvaciones de Sabiduría durante 24 horas.
hold-monster|Salvación de Sabiduría o el objetivo queda paralizado con concentración. Repite la salvación cada turno. No afecta a muertos vivientes.
hold-person|Salvación de Sabiduría de un humanoide o queda paralizado. Puede repetirla al final de cada turno.
ice-storm|Granizo en un cilindro: 2d8 contundente y 4d6 de frío, mitad con salvación de Destreza. Deja terreno difícil hasta el final del próximo turno del lanzador.
identify|Revela propiedades, uso y cargas de un objeto mágico y los conjuros activos sobre él; en una criatura revela los conjuros que le afectan.
inflict-wounds|Ataque de conjuro cuerpo a cuerpo contra una criatura; si impacta, causa 3d10 necrótico.
insect-plague|Una esfera de insectos oscurece y dificulta el movimiento. Salvación de Constitución contra 4d10 perforante al aparecer, entrar o terminar turno dentro; mitad con éxito.
invisibility|Una criatura tocada se vuelve invisible con concentración. El efecto termina para ella si ataca o lanza un conjuro.
legend-lore|Revela información significativa sobre una persona, lugar u objeto de importancia legendaria; saber más de antemano mejora la precisión.
lesser-restoration|Termina una enfermedad o una de estas condiciones de la criatura tocada: ciego, ensordecido, paralizado o envenenado.
levitate|Eleva una criatura u objeto. Una criatura no voluntaria puede resistir con Constitución; el objetivo no se desplaza horizontalmente salvo apoyándose en algo fijo.
light|Un objeto emite luz brillante y tenue. Si lo sostiene o lleva una criatura hostil, puede resistir con una salvación de Destreza.
lightning-bolt|Relámpago en una línea de 30 m. Salvación de Destreza contra 8d6 de rayo, mitad con éxito.
locate-object|Indica la dirección de un objeto conocido o del más cercano de una clase, mientras esté a 300 m o menos y sin plomo bloqueando la ruta.
longstrider|Aumenta 3 m la velocidad de la criatura tocada durante una hora.
mage-armor|Una criatura voluntaria sin armadura queda con CA 13 + su modificador de Destreza durante 8 horas.
mage-hand|Una mano espectral manipula objetos ligeros a distancia. No puede atacar, activar objetos mágicos ni llevar más de 10 libras.
magic-missile|Tres dardos impactan sin tirada y causan 1d4 + 1 de fuerza cada uno. Pueden repartirse; el conjuro Escudo los bloquea.
major-image|Crea una ilusión que puede incluir apariencia, sonido, olor y temperatura. El contacto revela que no es material.
mending|Repara una rotura o rasgadura pequeña en un objeto. No restaura la magia perdida.
mind-blank|Durante 24 horas protege frente a daño psíquico, hechizado, lectura mental y adivinación dirigida a obtener información sobre el objetivo.
minor-illusion|Crea un sonido o la imagen de un objeto pequeño. La imagen no produce otros estímulos y el contacto puede revelar el engaño.
mirror-image|Tres duplicados pueden desviar ataques dirigidos al lanzador. Los golpes pueden destruir duplicados hasta agotar el efecto.
misty-step|Como acción adicional, teletransporta al lanzador hasta 9 m a un espacio libre que pueda ver.
nondetection|Durante 8 horas protege al objetivo de ser blanco de adivinación o percibido mediante sensores mágicos de escudriñamiento.
pass-without-trace|Los aliados elegidos cerca del lanzador obtienen +10 a Sigilo y no dejan rastro salvo por medios mágicos.
plane-shift|Transporta a un grupo voluntario a otro plano. También puede desterrar a una criatura no voluntaria mediante ataque cuerpo a cuerpo y salvación de Carisma.
power-word-kill|Mata sin salvación a una criatura visible si tiene 100 PG o menos; si tiene más, no ocurre nada.
power-word-stun|Aturde sin salvación inicial a una criatura visible con 150 PG o menos. Puede terminar el efecto con una salvación de Constitución al final de sus turnos.
prestidigitation|Realiza un truco menor, como un efecto sensorial inocuo, encender una vela, limpiar, ensuciar, enfriar, calentar, dar sabor o dejar una marca.
produce-flame|Una llama ilumina la mano. Puede arrojarse como ataque de conjuro a distancia e inflige 1d8 de fuego.
protection-from-poison|Neutraliza un veneno y, durante una hora, otorga ventaja contra el estado envenenado y resistencia a daño de veneno.
raise-dead|Devuelve la vida a una criatura muerta hace hasta diez días con 1 PG, si su alma puede y quiere volver. Sufre una penalización temporal.
ray-of-enfeeblement|Ataque de conjuro a distancia. Al impactar, los ataques con arma que usan Fuerza hacen la mitad de daño; salvación de Constitución al final de cada turno.
ray-of-frost|Ataque de conjuro a distancia: 1d8 de frío y reduce la velocidad en 3 m hasta el comienzo del siguiente turno del lanzador.
remove-curse|Termina maldiciones de la criatura u objeto tocado. Un objeto mágico maldito conserva su maldición, pero se rompe la sintonización.
resurrection|Devuelve la vida con todos sus PG a una criatura muerta hace hasta un siglo, con límites como muerte por vejez y alma dispuesta. Aplica penalización temporal.
sacred-flame|Salvación de Destreza o la criatura recibe 1d8 radiante. No recibe beneficio de la cobertura para esta salvación.
sanctuary|Un atacante debe superar una salvación de Sabiduría para dirigir un ataque o conjuro dañino a la criatura protegida. No protege contra efectos de área.
scrying|Observa a una criatura en el mismo plano mediante sensor, si falla una salvación de Sabiduría modificada por el vínculo. También puede observar un lugar conocido.
shield|Reacción al ser impactado o recibir Proyectil mágico. Da +5 a CA hasta el siguiente turno y anula el daño de Proyectil mágico.
shield-of-faith|Da +2 a CA a la criatura elegida mientras dure la concentración.
shillelagh|Vuelve mágico un garrote o bastón de madera, cambia su dado de daño a d8 y permite usar la característica de lanzamiento en lugar de Fuerza.
shocking-grasp|Ataque de conjuro cuerpo a cuerpo, con ventaja contra armadura metálica. Causa 1d8 de rayo y el objetivo pierde sus reacciones hasta su siguiente turno.
silence|En la esfera no se produce ni entra sonido. Quien está totalmente dentro queda ensordecido, es inmune al daño de trueno y no puede lanzar conjuros con componente verbal.
sleep|Tira 5d8 y duerme criaturas en orden de PG actuales de menor a mayor hasta agotar la suma. El daño o una acción para despertarlas termina el efecto.
spare-the-dying|Estabiliza a una criatura viva con 0 PG. No afecta a autómatas ni muertos vivientes.
speak-with-animals|Permite entender y hablar con bestias durante diez minutos. La información depende de lo que la bestia perciba y pueda comprender.
spirit-guardians|Espíritus cercanos ralentizan a los afectados. Salvación de Sabiduría al entrar o comenzar el turno en el área: 3d8 radiante o necrótico, mitad con éxito.
spiritual-weapon|Crea un arma espectral. Su ataque cuerpo a cuerpo inflige 1d8 + modificador de lanzamiento de fuerza; puede moverse y volver a atacar como acción adicional.
stoneskin|Con concentración, la criatura tocada resiste contundente, perforante y cortante no mágicos.
suggestion|Salvación de Sabiduría. Una criatura que entienda sigue una sugerencia que suene razonable; una orden obviamente dañina no funciona.
telekinesis|Mueve criaturas u objetos con la mente. Contra una criatura o un objeto sujeto, se enfrenta la característica de lanzamiento a la Fuerza.
teleport|Transporta al lanzador y a hasta ocho criaturas voluntarias, o un objeto, al mismo plano. La familiaridad con el destino influye en la precisión.
thaumaturgy|Produce una señal sobrenatural menor, como amplificar la voz, cambiar llamas, hacer temblar el suelo o abrir una puerta sin seguro.
thunderwave|Salvación de Constitución en un cubo: 2d8 de trueno y empuje de 3 m al fallar; mitad de daño y sin empuje al tener éxito.
time-stop|Detiene el tiempo para los demás durante 1d4 + 1 turnos del lanzador. Termina antes si afecta a otra criatura o sus pertenencias, o se aleja demasiado.
tongues|El objetivo entiende los idiomas hablados que oye; cuando habla, cualquier criatura que conozca al menos un idioma puede entenderlo.
true-seeing|Otorga visión verdadera hasta 36 m, permite detectar puertas secretas ocultas mágicamente y ver el Plano Etéreo durante una hora.
vicious-mockery|Salvación de Sabiduría de una criatura que pueda oír. Si falla, recibe 1d4 psíquico y su siguiente ataque tiene desventaja durante un turno.
wall-of-fire|Crea un muro de fuego. Inflige 5d8 de fuego, con salvación de Destreza al aparecer, y un lado elegido vuelve a dañar al entrar o terminar el turno cerca.
wall-of-force|Crea una barrera invisible que bloquea el paso físico y etéreo. No se disipa con Disipar magia; Desintegrar la destruye.
water-breathing|Hasta diez criaturas voluntarias pueden respirar bajo el agua durante 24 horas sin perder su respiración normal.
wind-walk|Hasta diez criaturas voluntarias se vuelven nubes, vuelan rápido y resisten daño no mágico. Solo pueden correr o invertir la transformación, que tarda un minuto.
zone-of-truth|Salvación de Carisma al entrar o empezar turno. Quien falle no puede mentir deliberadamente en el área, pero puede callar o esquivar preguntas.
`.trim().split('\n').map(line=>line.split('|'))));
 // Datos de consulta. Los disparadores distinguen una salvación inicial de otra opción
 // del conjuro (p. ej. tocar a un objetivo involuntario) o del efecto en turnos siguientes.
 const timingValues=Object.freeze({
  '1 action':Object.freeze({kind:'action',amount:1,unit:'action'}),
  '1 bonus action':Object.freeze({kind:'bonus',amount:1,unit:'bonus-action'}),
  '1 reaction':Object.freeze({kind:'reaction',amount:1,unit:'reaction'}),
  '1 minute':Object.freeze({kind:'casting',amount:1,unit:'minute'}),
  '10 minutes':Object.freeze({kind:'casting',amount:10,unit:'minute'}),
  '1 hour':Object.freeze({kind:'casting',amount:1,unit:'hour'})
 });
 const specialSaves={
  'detect-thoughts':['wis','probe'],levitate:['con','unwilling'],light:['dex','held-by-hostile'],
  'dispel-evil-and-good':['cha','dismiss'],scrying:['wis','creature-target'],
  'enlarge-reduce':['con','unwilling'],'plane-shift':['cha','unwilling'],
  'heat-metal':['con','held-or-worn'],sanctuary:['wis','incoming-attack'],
  contagion:['con','later-turns'],'ray-of-enfeeblement':['con','later-turns'],
  'power-word-stun':['con','later-turns'],'spirit-guardians':['wis','enter-or-start'],
  'zone-of-truth':['cha','enter-or-start']
 };
 const inspectionSpells=new Set(['disguise-self','major-image','minor-illusion']);
 const restoreSpells=new Set(['greater-restoration','lesser-restoration','protection-from-poison','remove-curse']);
 const automaticDamage=new Set(['magic-missile','fire-shield']);
 const revivalSpells=new Set(['raise-dead','resurrection']);
 const abilityKeys=new Set(['str','dex','con','int','wis','cha']);
 const nothing=Object.freeze([]);
 const result=(kind,data={})=>Object.freeze({kind,...data});
 const finite=n=>Number.isFinite(n)?n:null;
 function classify(id,spell,casting,modifier){
  if(!Object.hasOwn(effects,id))return result('unknown');
  if(!spell)return result('unknown');
  if(id==='cure-wounds'||id==='goodberry'){
   const dice=spell.heal_at_slot_level?.[spell.level]?.replace(/\s*\+\s*MOD\b/i,'')||null;
   return result('healing',id==='goodberry'?{fixed:1}:{dice,modifier});
  }
  if(revivalSpells.has(id))return result('revival');
  if(restoreSpells.has(id))return result('restoration');
  if(id==='spare-the-dying')return result('stabilize');
  if(automaticDamage.has(id))return result('automatic-damage');
  if(id==='sleep')return result('hp-pool',{dice:'5d8'});
  if(id==='power-word-kill')return result('hp-threshold',{maximum:100});
  if(id==='telekinesis')return result('contest',{check:Object.freeze({ability:casting.ability,modifier,opposedAbility:'str'})});
  if(id==='counterspell'||id==='dispel-magic')return result('conditional-check',{
   check:Object.freeze({ability:casting.ability,modifier,dcBase:10,dcVariable:'target-spell-level',trigger:'above-slot-level'})
  });
  if(inspectionSpells.has(id))return result('inspection',{
   check:Object.freeze({ability:'int',skill:'investigation',dc:finite(casting.dc),trigger:'examine-illusion'})
  });
  const [ability,trigger]=specialSaves[id]||[spell.dc?.dc_type?.index,'initial'];
  const save=abilityKeys.has(ability)?Object.freeze({ability,dc:finite(casting.dc),trigger}):null;
  const range=spell.attack_type||(id==='dispel-evil-and-good'?'melee':null);
  const attack=range?Object.freeze({range,bonus:finite(casting.attackBonus),trigger:id==='dispel-evil-and-good'?'dismiss':id==='plane-shift'?'unwilling':'initial'}):null;
  const hp=id==='power-word-stun'?{hpMaximum:150}:{};
  if(attack&&save)return result('attack-save',{attack,save});
  if(attack)return result('attack',{attack});
  if(save)return result('save',{save,...hp});
  return result('utility');
 }
 function forCreature(actor){
  const id=typeof actor==='string'?actor:actor?.bestiaryId;
  const traits=Object.hasOwn(traitData||{},id)?traitData[id]:nothing,monster=catalog?.monsters?.[id];
  if(!monster||!Array.isArray(traits))return nothing;
  const rows=[];
  for(const {id:sourceTrait,spellcasting:casting} of traits){
   if(!casting?.spells.length)continue;
   const score=actor?.abilities?.[casting.ability]??monster.abilities?.[casting.ability];
   const modifier=Number.isInteger(score)?Math.floor((score-10)/2):null;
   for(const grant of casting.spells){
    const definition=catalog.spells[grant.id],level=definition?.level??grant.level;
    let usage;
    if(grant.usage?.type==='per day')usage={type:'per-day',times:grant.usage.times};
    else if(grant.usage?.type==='at will'||level===0)usage={type:'at-will'};
    else if(sourceTrait==='spellcasting'&&Number.isInteger(casting.slots?.[grant.level]))usage={type:'slots',level:grant.level,count:casting.slots[grant.level]};
    else usage={type:'unlisted'};
    const timing=timingValues[definition?.casting_time]||Object.freeze({kind:'casting',amount:null,unit:null});
    rows.push(Object.freeze({id:grant.id,sourceTrait,level,timing,usage:Object.freeze(usage),modifier,resolution:classify(grant.id,definition,casting,modifier)}));
   }
  }
  return Object.freeze(rows);
 }
 return Object.freeze({effects,forCreature});
});
