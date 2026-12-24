const test=require('node:test'),assert=require('node:assert/strict');
const D='../juego/mundo/',M=require(D+'fh-mundo-paso.js'),L=require(D+'fh-mundo-lugar.js'),C=require(D+'fh-mundo-campo.js'),R=require(D+'fh-mundo-ruta.js'),V=require(D+'fh-mundo-vida.js');
const AGIL={str:15,dex:16,athletics:1,acrobatics:1};
function someone(sheet,at,{roll=()=>12,keys=null,tidy=false,...p}={}){
 const place=L.place(C),S=place.space,said=[],who=M.traits({...sheet,height:1.72,bound:place.bound}),w=M.walker(S,who,{at:[at[0],S.floorAt(at[0],at[1],at[2]??1e9).y,at[1]],roll,tell:e=>said.push(e)});S.bodies=()=>[w];w.keys=keys;
 const map=R.map(S,who),pilot=R.pilot(w,map,{tidy,keys});return {place,S,w,who,said,map,pilot,hurt:()=>said.some(e=>e.kind==='caida')};
}
function travel(a,x,z,y,o={}){a.pilot.go([x,z,a.S.floorAt(x,z,y??1e9).y],o);a.pilot.drive(0,Infinity);const kinds=a.pilot.route.map(e=>e.kind).filter(k=>k!=='anda');for(let t=0;t<90&&(a.pilot.busy||a.pilot.state==='espera');t+=1/30){a.w.step(1/30,a.pilot.drive(1/30,Infinity));a.S.doors.forEach(d=>d.tick(1/30));}return kinds;}
function live(a,p,now,time,until=()=>false){const mind=V.mind(Object.assign(p,{w:a.w}),a.place,{say:t=>a.said.push({kind:'dice',t})});let t=0;for(;t<time&&!until(mind);t+=1/30){a.w.step(1/30,mind.step(1/30,typeof now==='function'?now(t):now));a.S.doors.forEach(d=>d.tick(1/30));}return {mind,t};}
const DAY={me:{pos:[0,0,0],speed:0},minutes:720,fall:0};

test('las hojas de movimiento coinciden con el bestiario del SRD',()=>{const all=require('../juego/rules/dnd/fh-dnd-content-2014.js').monsters;for(const [id,s] of Object.entries(V.SHEETS)){const m=(Array.isArray(all)?all:Object.values(all)).find(v=>v.id===id);assert.ok(m,id);assert.equal(s.str,m.abilities.str,id);assert.equal(s.dex,m.abilities.dex,id);assert.equal(!!s.athletics,'skill-athletics' in m.proficiencies,id);if(s.speed)assert.equal(s.speed,parseInt(m.speed.walk),id);}});
test('con calma se entra por la puerta y se cierra; con prisa, por la ventana',()=>{
 const a=someone({},[0,-6],{tidy:true}),k=travel(a,-15.5,-19.5,2);assert.deepEqual(k,['puerta']);assert.equal(a.pilot.state,'llego');assert.ok(a.S.doors.every(d=>!d.open),'la dejó abierta');
 const b=someone({},[0,-6]);assert.ok(travel(b,-15.5,-19.5,2,{need:true,run:true}).includes('ventana'));assert.equal(b.pilot.state,'llego');
});
test('la hoja decide: quien sabe escalar sube el muro, quien no se queda abajo',()=>{
 const a=someone(AGIL,[31,4]);assert.ok(travel(a,38,17,9,{need:true}).includes('escalar'));assert.equal(a.pilot.state,'llego');assert.ok(a.w.pos[1]>3);
 const b=someone({},[31,4]);travel(b,38,17,9,{need:true});assert.equal(b.pilot.state,'cerca');assert.ok(b.w.pos[1]<1);assert.equal(b.pilot.reached,false);
});
test('con torpeza no se salta la barda: la rodea',()=>{const a=someone({str:1,dex:1},[6.3,1]);assert.deepEqual(travel(a,6.3,6,3,{need:true}),[]);assert.equal(a.pilot.state,'llego');const b=someone({},[6.3,1]);assert.deepEqual(travel(b,6.3,6,3,{need:true}),['pasar']);});
test('sube y baja por la escalera de mano, sin lastimarse',()=>{const a=someone({},[6,-8]);assert.deepEqual(travel(a,12.5,-15,99),['escalera']);assert.ok(a.w.pos[1]>6);assert.deepEqual(travel(a,20,-10),['escalera']);assert.equal(a.pilot.state,'llego');assert.ok(!a.hurt());});
test('una puerta con llave: la abre quien la tiene; los demás no la fuerzan sin necesidad',()=>{
 const S=L.place(C).space,d=S.doors.find(v=>v.locked),e={kind:'puerta',door:d},who=M.traits({});assert.equal(R.can(who,e),false);assert.equal(R.can(who,e,{keys:()=>true}),true);assert.equal(R.can(M.traits({str:16,athletics:1}),e,{need:true}),true);
 const x=d.center[0]+d.n[0]*.8,z=d.center[2]+d.n[1]*.8,a=someone({},[x,z],{keys:()=>true,roll:()=>1}),b=a.S.doors.find(v=>v.locked);a.w.yaw=Math.atan2(-d.n[0],-d.n[1]);assert.equal(a.w.offerAt(-d.n[0],-d.n[1]).act,'Abrir con llave');a.w.step(1/60,{act:true});for(let i=0;i<90;i++)a.w.step(1/60,{});assert.equal(b.locked,false);assert.ok(!a.said.some(v=>v.kind==='tirada'));
 for(let i=0;i<180;i++)b.settle(1/30);assert.ok(b.open);assert.equal(b.locked,false);
});
test('cien viajes al azar: llega, no se atora y no se lastima',()=>{
 let s=41;const rnd=()=>(s=s*16807%2147483647)/2147483647,B=['commoner','guard','bandit-captain','zombie'];let bad=0,hurt=0;
 for(let n=0;n<25;n++){const a=someone(V.SHEETS[B[n%4]],[0,-6],{roll:()=>1+Math.floor(rnd()*20)});for(let k=0;k<4;k++){let x,z,y;do{x=rnd()*60-30;z=rnd()*60-30;y=a.S.floorAt(x,z,2.2).y;}while(y<-99||a.map.stand(x,y,z)!==1);const need=rnd()<.5;travel(a,x,z,2.2,{need,run:need});if(a.pilot.state==='fallo')bad++;}if(a.hurt())hurt++;}
 assert.equal(bad,0);assert.ok(hurt<=1);
});
test('la aldeana vuelve a casa de noche o si llueve, y sale por la mañana',()=>{
 const p={beingId:'commoner',home:1,yaw:2.6},a=someone({},[-9.6,-14.6]),home=a.place.houses[1],inside=()=>a.place.within(a.w.pos[0],a.w.pos[2],a.w.pos[1]+.5)===home;
 let r=live(a,p,{...DAY,minutes:1250},60);assert.equal(r.mind.want,'casa');assert.ok(inside());assert.ok(a.S.doors.filter(d=>d.house===home).every(d=>!d.open));
 r=live(a,{...p,home:1},DAY,1);const b=someone({},[-9.6,-14.6]);let q=live(b,{beingId:'commoner',home:1},{...DAY,fall:.6},60);assert.ok(b.place.within(b.w.pos[0],b.w.pos[2],b.w.pos[1]+.5));
 for(let i=0;i<60*30;i++)b.w.step(1/30,q.mind.step(1/30,DAY));assert.equal(q.mind.want,'rutina');assert.ok(Math.hypot(b.w.pos[0]+9.6,b.w.pos[2]+14.6)<1);
});
test('el guardia persigue a quien se esconde, lo alcanza en la casa, y se calma si se deja ver',()=>{
 const a=someone(V.SHEETS.guard,[-13,-7.5]),foe={pos:[-15.5,.19,-19.4],speed:0},p={beingId:'guard',watch:true,path:[[-13,-7.5],[-19,-3.4]]};let r=live(a,p,{...DAY,me:foe,seen:true,sneak:true},40,()=>Math.hypot(a.w.pos[0]-foe.pos[0],a.w.pos[2]-foe.pos[2])<1.9);assert.equal(r.mind.want,'persigue');assert.ok(r.t<20,'tardó '+r.t);
 for(let i=0;i<90;i++)a.w.step(1/30,r.mind.step(1/30,{...DAY,me:foe,seen:true}));assert.equal(r.mind.want,'rutina');
});
test('si lo pierden de vista busca, se rinde y vuelve a su ronda; y va a ver un portazo',()=>{
 const a=someone(V.SHEETS.guard,[-13,-7.5]),foe={pos:[-10,0,-4],speed:0},p={beingId:'guard',watch:true,path:[[-13,-7.5],[-19,-3.4]]},r=live(a,p,t=>({...DAY,me:foe,seen:t<2,sneak:true}),20);assert.ok(a.said.some(e=>e.t==='¿Dónde te metiste?'));assert.equal(r.mind.want,'rutina');
 const at=[-9,0,-9];r.mind.hear({at,r:14});assert.equal(r.mind.want,'curiosea');let near=9;for(let i=0;i<450;i++){a.w.step(1/30,r.mind.step(1/30,DAY));near=Math.min(near,Math.hypot(a.w.pos[0]-at[0],a.w.pos[2]-at[2]));}assert.ok(near<1.6);assert.equal(r.mind.want,'rutina');
});
test('pensar no detiene el juego: la búsqueda se reparte entre cuadros',()=>{const a=someone({},[0,0]),s=R.search(a.map,[...a.w.pos],[-15.5,a.S.floorAt(-15.5,-17).y,-17],{need:true});let n=0;while(!s.work(.2))n++;assert.ok(n>1);assert.ok(s.reached);});

test('panadería: seis personas cruzan por turnos, incluso si se encuentran en el umbral', () => {
  const place = L.place(require(D+'fh-mundo-villa.js')), space = place.space;
  const door = place.doors.find(d => Math.hypot(d.center[0]-17.4,d.center[2]+17.6)<.01);
  const who = M.traits({height:1.72,bound:place.bound}), map = R.map(space,who);
  const group = [], dt = 1/30;
  space.bodies = () => group.map(a=>a.w);
  function arrive(side, gap) {
    const x = door.center[0]+side*gap, z = door.center[2];
    const w = M.walker(space,who,{at:[x,space.floorAt(x,z,.5).y,z],yaw:-side*Math.PI/2});
    const pilot = R.pilot(w,map,{tidy:true});
    pilot.go([door.center[0]-side*1.84,z,side>0?0:.19],{near:.3});
    group.push({w,pilot,side});
    return w;
  }
  function cross(late = false) {
    let opens = 0, closes = 0;
    for (let frame = 0; frame < 22*30; frame++) {
      for (const {w,pilot} of group) {
        const before = w.mode;
        w.step(dt,pilot.drive(dt,Infinity));
        if (before !== 'door' && w.mode === 'door') {
          if (w.task.shut) closes++; else opens++;
        }
      }
      if (late && group.length === 1 && door.busy?.task.shut) arrive(-1,1.7);
      if (group.every(a=>a.pilot.state==='llego')) break;
    }
    for (const {w,pilot,side} of group) {
      assert.equal(pilot.state,'llego');
      assert.ok((w.pos[0]-door.center[0])*side < -.4);
    }
    assert.equal(opens,1);
    assert.equal(closes,late ? 2 : 1);
    assert.equal(door.angle,0); assert.equal(door.busy,null);
    assert.equal(door.line.length,0);
    group.length = 0;
  }
  for (const direction of [0,1,-1]) {
    for (let i=0;i<6;i++) arrive(direction || (i%2 ? 1 : -1),direction ? .76+i*.23 : .295+i*.015);
    cross();
  }
  // Ya estaba cerrando cuando llegó otro vecino. Suelta la manija y le deja pasar.
  arrive(-1,1.7); cross(true);
  const first = arrive(-1,.8), second = arrive(1,.9);
  for (let i=0;i<90 && !door.busy;i++) for (const a of group) a.w.step(dt,a.pilot.drive(dt,Infinity));
  assert.equal(door.busy,first);
  first.put([14,0,-17.6]);
  assert.equal(door.busy,null); assert.equal(door.line.length,1);
  group[1].pilot.stop();
  assert.equal(second.doorTurn,null); assert.equal(door.line.length,0);
});

test('la llave de un vecino se vuelve a cerrar después de tráfico estacionario', () => {
  const place=L.place(require(D+'fh-mundo-villa.js')), space=place.space;
  const door=place.doors.find(d=>Math.hypot(d.center[0]-17.4,d.center[2]+17.6)<.01);
  door.lock=15; door.locked=true;
  const who=M.traits({height:1.72,bound:place.bound}), map=R.map(space,who), dt=1/30;
  const w=M.walker(space,who,{at:[door.center[0]+1.7,space.floorAt(door.center[0]+1.7,door.center[2],.5).y,door.center[2]],yaw:-Math.PI/2});
  w.keys=()=>true; const pilot=R.pilot(w,map,{tidy:true,keys:w.keys}); pilot.go([door.center[0]-2.5,door.center[2],0],{near:.3});
  let traffic=null; space.bodies=()=>[w,...(traffic?[traffic]:[])];
  for(let i=0;i<25*30;i++){
    w.step(dt,pilot.drive(dt,Infinity));
    if(!traffic && door.open && door.angle>1.3) traffic={pos:[door.center[0]+.8,door.y,door.center[2]+.45],height:1.72};
    door.settle?.(dt);
    if(pilot.state==='llego')break;
  }
  assert.equal(pilot.state,'llego'); assert.ok(traffic); assert.ok(door.open); assert.equal(door.locked,false);
  traffic=null;
  for(let i=0;i<180;i++)door.settle?.(dt);
  assert.equal(door.angle,0); assert.equal(door.locked,true);
});

test('el cierre diferido respeta obstrucciones, colas y ambos sentidos, y no cambia una puerta manual',()=>{
  const P=require(D+'fh-mundo-puerta.js');
  const place=L.place(C), space=place.space;
  let bodies=[]; space.bodies=()=>bodies;
  for(const sign of [-1,1]){
    const door=P.create(space,{hinge:[0,0],dir:[1,0],lock:15});
    // Una apertura manual sigue abierta; el cierre pendiente pertenece a la llave del vecino.
    door.locked=false; assert.ok(door.turn(sign*P.OPEN)); 
    for(let i=0;i<60;i++)door.settle(1/30); assert.equal(door.angle,sign*P.OPEN);
    door.relock=true; door.deferredClose=true;
    const angle=door.angle;
    door.line=[{}]; for(let i=0;i<60;i++)door.settle(1/30); assert.equal(door.angle,angle);door.line=[];
    bodies=[{pos:[.8,0,-sign*.8],height:1.7}];
    for(let i=0;i<60;i++)door.settle(1/30); assert.equal(door.angle,angle);assert.equal(door.locked,false);
    bodies=[]; for(let i=0;i<120;i++)door.settle(1/30);
    assert.equal(door.angle,0);assert.equal(door.locked,true);
    // Una manija que cierra en sentido inverso no depende del piloto anterior.
    door.locked=false;assert.ok(door.turn(-sign*P.OPEN));door.relock=true;assert.ok(door.turn(0));assert.equal(door.locked,true);
    door.locked=false;assert.ok(door.turn(sign*P.OPEN));door.relock=true;door.deferredClose=true;
    door.cancelDeferred();for(let i=0;i<180;i++)door.settle(1/30);assert.ok(door.open);assert.equal(door.locked,false);
  }
});
