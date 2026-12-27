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
  const MOVES=Object.freeze(Object.defineProperty({
    embiste:{good:['anclar'],bad:['dar_cuerda','aflojar'],texts:['El pez está hundiendo la cabeza hacia el fondo.','El pez está tirando de la caña hacia abajo de golpe.','El pez está buscando el lecho del agua.']},
    tiron_profundo:{good:['tensar','anclar'],bad:['aflojar'],texts:['El pez está tirando con todo su peso.','El pez está resistiendo con un peso constante en la línea.']},
    salto:{good:['dar_cuerda'],bad:['anclar','jalar'],texts:['El pez está rompiendo la superficie.','El pez está sacudiéndose en el aire.']},
    coletazo_rapido:{good:['seguir_movimiento'],bad:['jalar','anclar'],texts:['El pez está sacudiendo el agua a un costado.','El pez está dando latigazos y arrastrando el sedal de lado.']},
    giro_enredo:{good:['desenredar','asegurar'],bad:['jalar'],texts:['El pez está dando vueltas en el mismo punto.','El pez está haciendo vibrar el sedal en círculos.','El pez está girando bajo la boya sin avanzar.']},
    a_flote_cansado:{good:['jalar'],bad:['dar_cuerda','aflojar'],texts:['El pez está flotando de lado, inmóvil.','El pez está dejando de tirar de la línea.','El pez está soltando burbujas lentas en la superficie.']}
  },'a_flote',{get(){return this.a_flote_cansado;}}));
  const FISH=Object.freeze({
    trucha_plateada:{name:'trucha plateada',dc:12,stamina:3,lineTension:3,moveWeights:{embiste:2,tiron_profundo:2,salto:2,coletazo_rapido:1,giro_enredo:1,a_flote_cansado:2}},
    lucio:{name:'lucio',dc:14,stamina:5,lineTension:3,moveWeights:{embiste:3,tiron_profundo:2,salto:1,coletazo_rapido:2,giro_enredo:2,a_flote_cansado:1}}
  });
  const canonical=id=>id==='a_flote'?'a_flote_cansado':id;
  const cap=(v,n)=>Math.max(0,Math.min(n,Number.isFinite(v)?Math.floor(v):0)), pick=(list,r)=>list[Math.min(list.length-1,Math.floor(r()*list.length))];
  const rules=data=>({actions:data?.actions||ACTIONS,moves:data?.moves||MOVES,fish:data?.fish||FISH});
  function moveFor(fish,random,moves){
    const weights=fish.moveWeights||{},rows=Object.keys(moves).filter(id=>id!=='a_flote').map(id=>{
      const value=weights[id]??(id==='a_flote_cansado'?weights.a_flote:undefined)??1;
      return [id,Math.max(0,Number.isFinite(value)?value:0)];
    }),sum=rows.reduce((n,x)=>n+x[1],0);
    if(!sum)throw new RangeError('El pez necesita al menos un movimiento con peso positivo.');
    let k=random()*sum;
    for(const [id,w] of rows){k-=w;if(k<0)return id;}
    return rows.filter(x=>x[1]>0).at(-1)[0];
  }
  function proficiency(player={}){const level=Math.max(1,Math.floor(player.level||1)),derived=Math.min(6,2+Math.floor((level-1)/4));return cap(player.proficiencyBonus??player.prof??derived,6);}
  function getEffectiveActionBonus(player,actionId){return cap(player?.fishingMastery?.[actionId],proficiency(player||{}));}
  // data = {actions, moves, fish}: JSON ya cargado por el anfitrión. Sin E/S ni guardado.
  function startFishingDuel(player,fish,options={}){
    const random=options.random||Math.random,snapshot=options.data?JSON.parse(JSON.stringify(options.data)):null,R=rules(snapshot);
    const id=typeof fish==='string'?fish:fish?.id||'trucha_plateada',data=typeof fish==='object'&&fish?fish:R.fish[id];
    if(!data)throw new RangeError('Pez desconocido: '+id);
    const move=moveFor(data,random,R.moves),model=R.moves[move],tension=Math.max(1,Math.floor(options.maxLineTension??data.lineTension??3));
    return {phase:'PLAYER_TURN',turn:1,fishId:id,fishName:data.name||'pez',fishDc:Math.max(1,Math.floor(data.dc||12)),fishStamina:Math.max(1,Math.floor(data.stamina||3)),fishMaxStamina:Math.max(1,Math.floor(data.stamina||3)),currentFishMove:move,currentTelegraphText:pick(model.texts,random),lineTension:tension,maxLineTension:tension,moveWeights:{...data.moveWeights},successfulActions:[],...(snapshot?{data:snapshot}:{})};
  }
  function rollFishingAction(state,player,actionId,options={}){
    const R=rules(state?.data);
    if(!state||state.phase!=='PLAYER_TURN'||!Object.hasOwn(R.actions,actionId))return {state,result:null};
    const random=options.random||Math.random,move=R.moves[canonical(state.currentFishMove)],edge=move.good.includes(actionId)?1:move.bad.includes(actionId)?-1:0,one=options.roll?options.roll():1+Math.floor(random()*20),other=edge?options.roll?options.roll():1+Math.floor(random()*20):one,natural=edge>0?Math.max(one,other):edge<0?Math.min(one,other):one,ability=R.actions[actionId].attribute,mod=Math.floor(((player?.[ability]??10)-10)/2),mastery=getEffectiveActionBonus(player||{},actionId),total=natural+mod+mastery,success=total>=state.fishDc;
    let next={...state,successfulActions:[...(state.successfulActions||[])]},effect='';
    if(actionId==='aflojar'){
      if(success||edge>=0){next.lineTension=Math.min(next.maxLineTension,next.lineTension+1);if(success)next.successfulActions.push(actionId);effect='Recuperas 1 punto de tensión.';}
      else {const loss=edge<0?2:1;next.lineTension-=loss;effect=`El sedal pierde ${loss} punto${loss===1?'':'s'} de tensión.`;}
    } else if(success){const damage=(canonical(state.currentFishMove)==='a_flote_cansado'&&actionId==='jalar')||natural===20?2:1;next.fishStamina-=damage;next.successfulActions.push(actionId);effect=`Le quitas ${damage} punto${damage===1?'':'s'} de estamina al pez.`;}
    else {const loss=edge<0||natural===1?2:1;next.lineTension-=loss;effect=`El sedal pierde ${loss} punto${loss===1?'':'s'} de tensión.`;}
    next.fishStamina=Math.max(0,next.fishStamina);next.lineTension=Math.max(0,next.lineTension);
    if(next.fishStamina<=0)next.phase='CAUGHT';else if(next.lineTension<=0)next.phase='ESCAPED';
    else {next.turn++;next.currentFishMove=moveFor(next,random,R.moves);next.currentTelegraphText=pick(R.moves[next.currentFishMove].texts,random);}
    return {state:next,result:{actionId,move:state.currentFishMove,edge,natural,other:edge?other:null,modifier:mod,mastery,total,dc:state.fishDc,success,effect,critical:natural===20,botch:natural===1}};
  }
  function abandonFishingDuel(state){return state&&state.phase==='PLAYER_TURN'?{...state,phase:'ESCAPED',lineTension:0}:state;}
  return {ACTIONS,MOVES,FISH,proficiency,getEffectiveActionBonus,startFishingDuel,rollFishingAction,abandonFishingDuel};
});
