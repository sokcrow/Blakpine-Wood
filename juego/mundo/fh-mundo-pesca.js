/* Duelo de pesca. Reglas puras: el anfitrión aporta el dado y guarda la ficha. */
(function(root,factory){
  'use strict';
  const api=Object.freeze(factory());
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.FHMundoPesca=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ACTIONS=Object.freeze({
    anclar:{name:'Anclar',attribute:'str'},jalar:{name:'Jalar',attribute:'str'},tensar:{name:'Tensar',attribute:'str'},
    dar_cuerda:{name:'Dar cuerda',attribute:'dex'},asegurar:{name:'Asegurar',attribute:'dex'},desenredar:{name:'Desenredar',attribute:'dex'},
    seguir_movimiento:{name:'Seguir el movimiento',attribute:'dex'},aflojar:{name:'Aflojar',attribute:'dex'}
  });
  const MOVES=Object.freeze({
    embiste:{good:['anclar'],bad:['dar_cuerda','aflojar'],texts:['El pez está hundiendo la cabeza hacia el fondo.','La caña se curva hacia abajo de golpe.','El pez está buscando el lecho del agua.']},
    tiron_profundo:{good:['tensar','anclar'],bad:['aflojar'],texts:['El pez está tirando con todo su peso.','La línea se siente como un peso muerto constante.']},
    salto:{good:['dar_cuerda'],bad:['anclar','jalar'],texts:['El pez está rompiendo la superficie.','El pez está sacudiéndose en el aire.']},
    coletazo_rapido:{good:['seguir_movimiento'],bad:['jalar','anclar'],texts:['El agua estalla a un costado.','Sientes un latigazo seco y el sedal se dispara de lado.']},
    giro_enredo:{good:['desenredar','asegurar'],bad:['jalar'],texts:['El pez está dando vueltas en el mismo punto.','El sedal empieza a vibrar en círculos.','La boya gira frenéticamente sin avanzar.']},
    a_flote:{good:['jalar'],bad:['dar_cuerda','aflojar'],texts:['El pez está flotando de lado, inmóvil.','La línea pierde peso por un momento.','Solo salen burbujas lentas en el agua.']}
  });
  const FISH=Object.freeze({
    trucha_plateada:{name:'trucha plateada',dc:12,stamina:3,lineTension:3,moveWeights:{embiste:2,tiron_profundo:2,salto:2,coletazo_rapido:1,giro_enredo:1,a_flote:2}},
    lucio:{name:'lucio',dc:14,stamina:5,lineTension:3,moveWeights:{embiste:3,tiron_profundo:2,salto:1,coletazo_rapido:2,giro_enredo:2,a_flote:1}}
  });
  const ids=Object.keys(MOVES), cap=(v,n)=>Math.max(0,Math.min(n,Number.isFinite(v)?Math.floor(v):0)), pick=(list,r)=>list[Math.min(list.length-1,Math.floor(r()*list.length))];
  function moveFor(fish,random){const weights=fish.moveWeights||{},rows=ids.map(id=>[id,Math.max(0,Number(weights[id])||1)]),sum=rows.reduce((n,x)=>n+x[1],0);let k=random()*sum;for(const [id,w] of rows){k-=w;if(k<0)return id;}return rows.at(-1)[0];}
  function proficiency(player){const level=Math.max(1,Math.floor(player.level||1)),derived=Math.min(6,2+Math.floor((level-1)/4));return cap(player.proficiencyBonus??player.prof??derived,6);}
  function getEffectiveActionBonus(player,actionId){return cap(player?.fishingMastery?.[actionId],proficiency(player||{}));}
  function startFishingDuel(player,fish,options={}){
    const random=options.random||Math.random,id=typeof fish==='string'?fish:fish?.id||'trucha_plateada',data=typeof fish==='object'&&fish?fish:FISH[id]||FISH.trucha_plateada;
    const move=moveFor(data,random),model=MOVES[move];
    return {phase:'PLAYER_TURN',turn:1,fishId:id,fishName:data.name||FISH[id]?.name||'pez',fishDc:Math.max(1,Math.floor(data.dc||12)),fishStamina:Math.max(1,Math.floor(data.stamina||3)),fishMaxStamina:Math.max(1,Math.floor(data.stamina||3)),currentFishMove:move,currentTelegraphText:pick(model.texts,random),lineTension:Math.max(1,Math.floor(data.lineTension||3)),maxLineTension:Math.max(1,Math.floor(data.lineTension||3)),moveWeights:data.moveWeights||{},successfulActions:[]};
  }
  function rollFishingAction(state,player,actionId,options={}){
    if(!state||state.phase!=='PLAYER_TURN'||!ACTIONS[actionId])return {state,result:null};
    const random=options.random||Math.random,move=MOVES[state.currentFishMove],edge=move.good.includes(actionId)?1:move.bad.includes(actionId)?-1:0,one=options.roll?options.roll():1+Math.floor(random()*20),other=edge?options.roll?options.roll():1+Math.floor(random()*20):one,natural=edge>0?Math.max(one,other):edge<0?Math.min(one,other):one,ability=ACTIONS[actionId].attribute,mod=Math.floor(((player?.[ability]??10)-10)/2),mastery=getEffectiveActionBonus(player||{},actionId),total=natural+mod+mastery,success=total>=state.fishDc;
    let next={...state,successfulActions:[...(state.successfulActions||[])]},effect='';
    if(actionId==='aflojar'){
      if(success){next.lineTension=Math.min(next.maxLineTension,next.lineTension+1);next.successfulActions.push(actionId);effect='Recuperas 1 punto de tensión.';}
      else {const loss=edge<0?2:1;next.lineTension-=loss;effect=`El sedal pierde ${loss} punto${loss===1?'':'s'} de tensión.`;}
    } else if(success){const damage=(state.currentFishMove==='a_flote'&&actionId==='jalar')||natural===20?2:1;next.fishStamina-=damage;next.successfulActions.push(actionId);effect=`Le quitas ${damage} punto${damage===1?'':'s'} de estamina al pez.`;}
    else {const loss=edge<0||natural===1?2:1;next.lineTension-=loss;effect=`El sedal pierde ${loss} punto${loss===1?'':'s'} de tensión.`;}
    if(next.fishStamina<=0)next.phase='CAUGHT';else if(next.lineTension<=0)next.phase='ESCAPED';
    else {next.turn++;next.currentFishMove=moveFor(next,random);next.currentTelegraphText=pick(MOVES[next.currentFishMove].texts,random);}
    return {state:next,result:{actionId,move:state.currentFishMove,edge,natural,other:edge?other:null,modifier:mod,mastery,total,dc:state.fishDc,success,effect,critical:natural===20,botch:natural===1}};
  }
  function abandonFishingDuel(state){return state&&state.phase==='PLAYER_TURN'?{...state,phase:'ESCAPED',lineTension:0}:state;}
  return {ACTIONS,MOVES,FISH,proficiency,getEffectiveActionBonus,startFishingDuel,rollFishingAction,abandonFishingDuel};
});
