/* Textos del jugador D&D 2024: ninguna cadena de la ficha vive en la lógica. */
(function(root){
 'use strict';
 const ability=Object.freeze({str:'FUE',dex:'DES',con:'CON',int:'INT',wis:'SAB',cha:'CAR'});
 const skills=Object.freeze({
  acrobatics:'Acrobacias',animalHandling:'Trato con animales',arcana:'Arcanos',
  athletics:'Atletismo',deception:'Engaño',history:'Historia',insight:'Perspicacia',
  intimidation:'Intimidación',investigation:'Investigación',medicine:'Medicina',
  nature:'Naturaleza',perception:'Percepción',performance:'Interpretación',
  persuasion:'Persuasión',religion:'Religión',sleightOfHand:'Juego de manos',
  stealth:'Sigilo',survival:'Supervivencia'
 });
 const signed=n=>(n>=0?'+':'')+n;
 root.FH_DND_TEXT=Object.freeze({
  demo:Object.freeze({title:'Focus, Choice Throw y combate automático',help:'Sesión simulada local. Cada columna es un jugador independiente; no conecta equipos ni guarda partidas.',director:'Director · Seleccionar jugadores',focus:'Pedir Percepción',choice:'Pedir Atletismo o Acrobacias',sent:n=>'Solicitudes aceptadas: '+n,busy:'Selecciona jugadores disponibles. Termina o cancela sus tiradas pendientes.',attack:'Atacar práctica · Automático',save:'Salvación DES · Automática',book:'Llevar bestiario con CA de práctica conocida',rapier:'Estoque',shortsword:'Espada corta',axe:'Hacha a dos manos',sneak:'Ataque furtivo · Ejemplo 2D6',fireball:'Bola de fuego · Ejemplo'}),
  title:'D&D 2024 · Partida',attack:'Atacar (F)',
  time:Object.freeze({
   title:'Tiempo D&D',exploration:'Exploración',rounds:'Rondas',endRound:'Cerrar ronda (+6 s)',
   helpTitle:'Cómo avanza el tiempo',
   help:'Tiempo de esta partida local. Explorar cuenta la distancia recorrida y 6 s por interacción realizada. En práctica individual, Rondas inicia tu turno. Cerrar ronda recupera tu acción para el siguiente turno y avanza 6 s. Moverte y actuar durante la ronda no agregan tiempo. Las tiradas de habilidad y salvación por sí solas no consumen tiempo. Avanzar horas no recupera PG ni recursos automáticamente.',
   wait:minutes=>minutes===480?'Avanzar 8 h (descanso)':minutes===60?'Avanzar 1 h (descanso)':'Esperar '+minutes+' min',
   status:v=>v.day+'/'+v.month+'/'+v.year+' · '+[v.hour,v.minute,v.second].map(n=>String(n).padStart(2,'0')).join(':')+
    ' · '+(v.mode==='rounds'?'Ronda '+v.round:'Exploración')
  }),
  ui:Object.freeze({character:'Personaje',level:'Nivel',hp:'PG',ac:'CA',
   speed:'Movimiento',proficiency:'Competencia',abilities:'Características',
   saves:'Salvaciones',skills:'Habilidades',attacks:'Ataques',combat:'Combate',tests:'Pruebas y salvaciones',
   heavyDisadvantage:'Pesada · Desventaja por característica insuficiente',offHand:'Mano secundaria',trait:'Rasgo',spell:'Conjuro',damageNotation:'Mostrar daño',rangeNotation:'Rango mínimo – máximo',diceNotation:'Dados clásicos',modifier:'Modificador',score:'Puntuación',attackBonus:'Ataque',damage:'Daño',feet:'pies'
  }),
  damageTypes:Object.freeze({fire:'Fuego',cold:'Frío',slashing:'Cortante',piercing:'Perforante',bludgeoning:'Contundente',acid:'Ácido',force:'Fuerza',lightning:'Relámpago',necrotic:'Necrótico',poison:'Veneno',psychic:'Psíquico',radiant:'Radiante',thunder:'Trueno'}),
  unknownTarget:'Objetivo sin estudiar · Probabilidad desconocida',hitChance:n=>'Probabilidad de impacto: '+n.toLocaleString('es')+' %',
  automaticResult:r=>(r.success?'Éxito con ':'Fallo con ')+r.total,
  empty:'Acércate al blanco de entrenamiento.',
  hint:'D&D 2024: F ataca al blanco; las salvaciones y habilidades utilizan d20 y CD.',
  status:(hp,max)=>'PG '+hp+'/'+max,
  saveName:id=>ability[id]||id,skillName:id=>skills[id]||id,
  sheet:s=>[
   (s.name||'Personaje')+' · '+(root.FH_DND_CHARACTER_TEXT?.classes?.[s.classId]||s.classId)+' · Nivel '+s.level,
   'Trasfondo: '+s.backgroundId,
   'PG '+s.hp+'/'+s.maxHp+' · CA '+s.armorClass+
    ' · Iniciativa '+signed(s.initiative)+' · Velocidad '+s.speedFt+' pies',
   'Competencia '+signed(s.proficiency)+' · Dados de golpe '+
    s.hitDice.available+'/'+s.hitDice.total+'d'+s.hitDice.sides,
   Object.entries(s.abilities).map(([id,v])=>ability[id]+' '+v.score+' ('+signed(v.modifier)+')').join(' · '),
   'Salvaciones: '+Object.entries(s.saves).map(([id,v])=>ability[id]+' '+signed(v)).join(' · '),
   'Habilidades: '+Object.entries(s.skills).map(([id,v])=>skills[id]+' '+signed(v)).join(' · '),
   'Percepción pasiva '+s.passivePerception,
   'Ataques: '+s.attacks.map(a=>a.weaponName+' '+signed(a.attackBonus)+
    ' · '+a.damageCount+'d'+a.damageDie+signed(a.damageBonus)).join(' | '),
   ...(s.features?.secondWind?['Segundo aliento '+s.features.secondWind.current+'/'+s.features.secondWind.max]:[]),
   ...(s.features?.fightingStyle?['Estilo: '+s.features.fightingStyle]:[]),
   s.spellcasting?'Ficha de conjuros configurada':'Sin lanzamiento de conjuros'
  ].join('\n'),
  rollSave:'Lanzar salvación',rollSkill:'Probar habilidad',
  saveSelect:'Seleccionar salvación',skillSelect:'Seleccionar habilidad',dc:'Dificultad (CD)',
  invalidTest:'Tirada no válida. Comprueba la CD.',
  rollUnavailable:'El dado virtual no está disponible. Vuelve a cargar la partida.',
  testResult:(name,r)=>name+': d20 '+r.roll+' '+signed(r.modifier)+' = '+r.total+
    ' contra CD '+r.dc+' · '+(r.success?'Éxito':'Fallo'),
  selectAttack:'Ataque del personaje',
  selectTarget:'Seleccionar blanco de entrenamiento',
  target:id=>'Blanco: '+id,
  hit:(roll,total,damage,critical)=>(critical?'Impacto crítico con ':'Impacto con ')+total+' · Daño '+damage,
  miss:(roll,total)=>'Fallo con '+total,
  defeated:'Criatura derrotada.',lost:'Has caído en combate.',
  unavailable:'No puedes atacar ahora.',
  unknown:'No se pudo resolver el ataque.'
 });
})(typeof window!=='undefined'?window:globalThis);
