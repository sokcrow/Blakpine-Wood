/* El HUD no decide posiciones, visibilidad ni colisiones. No usa bucles, red ni almacenamiento. */
(() => {
  'use strict';
  const techniques = Object.freeze({
    cut:{kind:'attack',basePower:4,coins:[2,2],damageType:'corte',affinity:'ira'},
    heavy:{kind:'attack',basePower:7,coins:[3],damageType:'contusion',affinity:'orgullo'},
    counter:{kind:'counter',basePower:4,coins:[2],damageType:'corte',affinity:'ira'},
    powerGuard:{kind:'clashable-guard',basePower:5,coins:[3]},
    guard:{kind:'guard',basePower:6,coins:[3]},
    evade:{kind:'evade',basePower:6,coins:[3]},
    red:{kind:'attack',basePower:2,coins:[4,1],unbreakable:[0],damageType:'corte',affinity:'ira'},
    powerCounter:{kind:'clashable-counter',basePower:5,coins:[3],unbreakable:[0],damageType:'corte',affinity:'ira'},
    wait:{kind:'wait'}
  });
  const fresh = () => [
    {hp:40,maxHp:40,sp:0,offenseLevel:12,defenseLevel:10,staggerThresholds:[70,40]},
    {hp:36,maxHp:36,sp:0,offenseLevel:9,defenseLevel:11,staggerThresholds:[70,40],
      physicalResistances:{corte:0.5,contusion:1.25},affinityResistances:{ira:1.25,orgullo:1.5}}
  ];
  const names = ['Jugador','Blanco'];
  const percent=n=>(n>=0?'+':'')+(n*100).toLocaleString('es',{maximumFractionDigits:1})+'%';
  function describe(e){
    if(e.kind==='clash')return `Choque ${e.exchange}: ${e.powers.join(' a ')}. ${e.loser===null?'Empate':names[e.loser]+(e.cracked?' sufre una moneda agrietada':' pierde una moneda')}.`;
    if(e.kind==='win')return `${names[e.actor]} gana${e.guard?'':' y vuelve a tirar'} (+${e.spGain} SP).`;
    if(e.kind==='counter')return `${names[e.actor]} usa Counter al terminar el ataque de ${names[e.target]}.`;
    if(e.kind==='guard-clash')return `${names[e.actor]} intercepta con Clashable Guard.`;
    if(e.kind==='guard-reroll')return `${names[e.actor]} vuelve a tirar Clashable Guard (${e.flips[0].heads?'cara':'cruz'}): reduce el poder enemigo en ${e.reduction}.`;
    if(e.kind==='stagger-raise')return `${names[e.actor]} sube el umbral de Stagger de ${names[e.target]} en ${e.amount} HP. No inflige daño.`;
    if(e.kind==='counter-clash')return `${names[e.actor]} intercepta con Clashable Counter.`;
    if(e.kind==='cracked-response')return `${names[e.actor]} vuelve a tirar sus monedas agrietadas.`;
    if(e.kind==='shield')return `${names[e.actor]} gana ${e.amount} de Shield con Guard.`;
    if(e.kind==='shield-expired')return `El Shield de ${names[e.actor]} vence (${e.amount}).`;
    if(e.kind==='evade')return `${names[e.actor]}: Evade ${e.evadePower} contra ${e.attackPower}. ${e.avoided?'Esquiva, sin impacto.':'Falla y se desactiva.'}`;
    if(e.kind==='blocked')return `${names[e.actor]} no tiene alcance o visión.`;
    if(e.kind==='stagger')return `${names[e.actor]} entra en Stagger (${(e.thresholdsHp?.map(hp=>hp+' HP')??e.thresholds.map(p=>p+'% HP')).join(', ')}). Pierde su próxima acción.`;
    if(e.kind==='stagger-skip')return `${names[e.actor]} no actúa por Stagger.`;
    if(e.kind==='stagger-recover')return `${names[e.actor]} se recupera de Stagger.`;
    if(e.kind==='hit')return `${names[e.actor]}, impacto ${e.index+1} (moneda${e.cracked?' agrietada':''}): ${e.heads?'cara':'cruz'}, poder ${e.power} (OF–DF ${percent(e.breakdown.level)}, choque ${percent(e.breakdown.clash)}, físico ${percent(e.breakdown.physical)}${e.breakdown.staggerLevel?' por Stagger '+e.breakdown.staggerLevel:''}, afinidad ${percent(e.breakdown.affinity)}${e.breakdown.damageDealtPct||e.breakdown.damageTakenPct?`, causado ${percent(e.breakdown.damageDealtPct/100)}, recibido ${percent(e.breakdown.damageTakenPct/100)}`:''}), daño ${e.damage}${e.damage>e.breakdown.damage?' (mínimo)':''}. ${names[e.target]} pierde ${e.hpLoss} HP${e.shieldLoss?' · Shield pierde '+e.shieldLoss+' (restan '+e.shield+')':''}.`;
    return '';
  }
  function mount({readTargets,readPlayer,checkTarget}){
    const admittedTargets=new Map(readTargets().map(entry=>[entry.id,entry]));
    const panel=document.createElement('details');
    panel.className='fh-moon-hud';
    panel.innerHTML=`<summary>Moon · Duelo de entrenamiento</summary>
     <p data-moon="stats"></p>
     <div class="fh-moon-grid"><label>Blanco<select data-moon="target"></select></label>
      <label>Técnica<select data-moon="technique"><option value="cut">Corte doble</option><option value="heavy">Golpe firme</option><option value="guard">Guard · Shield</option><option value="powerGuard">Clashable Guard</option><option value="evade">Evade</option><option value="counter">Counter</option><option value="powerCounter">Clashable Counter</option><option value="red">Ataque Unbreakable</option><option value="wait">Esperar</option></select></label>
      <label>Respuesta<select data-moon="response"><option value="cut">Atacar</option><option value="guard">Guard · Shield</option><option value="powerGuard">Clashable Guard</option><option value="evade">Evade</option><option value="counter">Counter</option><option value="powerCounter">Clashable Counter</option><option value="red">Ataque Unbreakable</option><option value="wait">Esperar</option></select></label></div>
     <p data-moon="forecast"></p><div class="fh-moon-actions">
     <button data-moon="resolve" type="button">Resolver ronda</button><button data-moon="reset" type="button">Reiniciar</button></div>
     <p data-moon="result" role="status"></p><details data-moon="trace" hidden><summary>Ver tiradas</summary><ol class="fh-moon-log"></ol></details>`;
    const at=key=>panel.querySelector('[data-moon="'+key+'"]');
    const target=at('target'), action=at('technique'), response=at('response'), resolve=at('resolve');
    let n=0;for(const id of admittedTargets.keys()){const opt=document.createElement('option');opt.value=id;opt.textContent='Blanco '+(++n);target.append(opt);}
    const sessions=new Map();
    const chosen=()=>admittedTargets.has(target.value)?target.value:null;
    function encounter(){const id=chosen();if(!id)return null;if(!sessions.has(id))sessions.set(id,{actors:fresh(),round:1});return sessions.get(id);}
    const done=state=>state.actors.some(a=>!a.hp);
    function paint(){
      const s=encounter();resolve.disabled=!s||done(s);
      at('stats').textContent=s?s.actors.map((a,i)=>`${names[i]}: HP ${a.hp}/${a.maxHp} · SP ${a.sp} · OF ${a.offenseLevel} · DF ${a.defenseLevel}${a.staggerRounds?' · STAGGER':''}`).join(' | '):'No hay blancos de entrenamiento en este mapa.';
      const power=window.FHMoonDuel.preview(techniques[action.value]);
      at('forecast').textContent=s&&power?`Poder de técnica ${power.min}–${power.max} · Cara ${window.FHMoonDuel.headsChance(s.actors[0].sp)}%. Alcance y visión se comprueban al resolver.`:'';
    }
    function clear(){at('result').textContent='';at('trace').hidden=true;at('trace').open=false;at('trace').querySelector('ol').replaceChildren();}
    target.addEventListener('change',()=>{clear();paint();});
    action.addEventListener('change',paint);
    at('reset').addEventListener('click',()=>{sessions.delete(chosen());clear();paint();});
    resolve.addEventListener('click',()=>{
      const s=encounter();if(!s||done(s))return;
      const spatialStart=performance.now();
      const spatial=checkTarget(chosen());
      panel.dataset.lastSpatialMs=String(performance.now()-spatialStart);
      if(!spatial.allowed){clear();at('result').textContent=spatial.reason+'. No se tiraron monedas.';return;}
      const started=performance.now();
      const r=window.FHMoonDuel.resolveRound({actors:s.actors,actions:[techniques[action.value],techniques[response.value]],canReach:()=>true});
      const elapsed=performance.now()-started;
      s.actors=r.actors;
      const outcome={clash:'Choque resuelto',tie:'Choque empatado',unopposed:'Ataque sin oposición','no-attack':'Sin ataque'};
      at('result').textContent=`Ronda ${s.round++}: ${outcome[r.outcome]}.${done(s)?' Duelo terminado.':''}`;
      const log=at('trace').querySelector('ol');
      log.replaceChildren(...r.events.map(e=>{const li=document.createElement('li');li.textContent=describe(e);return li;}));
      at('trace').hidden=!r.events.length;
      panel.dataset.lastResolveMs=String(elapsed);
      paint();
    });
    document.body.append(panel);
    paint();
    return Object.freeze({readPlayer,checkTarget,close:()=>panel.remove()});
  }
  window.FHMoonHUD=Object.freeze({mount});
})();
