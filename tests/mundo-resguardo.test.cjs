const test = require('node:test'), assert = require('node:assert/strict');
const mundo = n => require('../juego/mundo/fh-mundo-' + n + '.js');
const F = mundo('forma'), L = mundo('lugar'), V = mundo('villa'), B = mundo('bienes');
mundo('resguardo'); mundo('ley');

test('la ventana cerrada obstruye un rayo y la casa se cierra al salir', () => {
  const place = L.place(V), house = place.houses.find(h => h.id === 'casa-rosa');
  const residents = [{home:house.id, w:{pos:[house.center[0],house.y+.1,house.center[1]]}}];
  const r = FHMundoResguardo.create(place,residents,{model:l=>l,unmodel(){}});
  const d = r.homes.find(entry => entry.house.id === 'casa-rosa').doors[0];
  assert.ok(d);
  const block = house.shutters[0].closed[0], mid = block.lo.map((v,i)=>(v+block.hi[i])/2);
  const dir = block.hi[0]-block.lo[0] < .1 ? [1,0,0] : [0,0,1];
  const hit = () => place.space.ray(mid.map((v,i)=>v-.3*dir[i]),dir,.6);
  r.step(720);
  assert.ok(!hit());
  r.step(1320); d.settle(.05);
  assert.ok(hit()); assert.ok(d.locked);
  r.step(720); assert.ok(!d.locked);
  residents[0].w.pos = [0,0,0]; r.step(721); d.settle(.05);
  assert.ok(d.locked);
  r.dispose();
});

test('sin línea de visión no hay identificación y la denuncia se archiva a los tres días', () => {
  const space = F.space(), wall = F.box(0,0,0,.2,3,4);
  const owner = {id:'vecino',name:'Vecino',day:[],w:{pos:[-1,0,0]},saw:true};
  const guard = {id:'guard',watch:true,w:{pos:[1,0,0]},glimpse:{minute:1,at:[0,0,0]}};
  let time = 100;
  const events = [], bienes = B.create(), noop = ()=>{};
  const ley = FHMundoLey.create({place:{space,houses:[],doors:[]},people:[owner,guard],bienes,say:noop,
    h:{me:()=>({pos:[1,0,0]}),minute:()=>time,keep:noop,note:noop,voice:noop,happen:e=>events.push(e),lost:()=>false}});
  space.add(wall);
  assert.equal(ley.eyes().length,0);
  ley.noticed(owner,[{good:'pan',minute:1}]); ley.investigate(time);
  assert.equal(bienes.cases[0].state,'pendiente');
  space.drop(wall); assert.equal(ley.eyes()[0],owner);
  ley.investigate(time);
  const saved = B.create({saved:bienes.save()});
  assert.equal(saved.cases[0].state,'investigando');
  ley.investigate(time+4319); assert.equal(bienes.cases[0].state,'investigando');
  ley.investigate(time+4320); assert.equal(bienes.cases[0].state,'cerrado');
  assert.equal(bienes.fine,0);
  ley.asalto(); ley.denuncia(guard); ley.investigate(time+4320);
  assert.equal(bienes.fine,0);
  ley.report(owner,80,true); ley.investigate(time);
  assert.ok(ley.conoce(guard)); assert.ok(!ley.conoce({id:'otra',watch:true}));
  time += 60; assert.ok(ley.conoce({id:'otra',watch:true}));
});

test('el comerciante reconoce lo suyo al ofrecérselo, no por ver pasar al viajero', () => {
  const T = mundo('rutina'), market = T.market({panaderia:{name:'Panadería',goods:{pan:3},coins:100}});
  const p = {id:'panadero', shop:'panaderia',w:{pos:[0,0,0]}}, g = {watch:true,id:'g',w:{pos:[1,0,0]}};
  const bienes = B.create(), noop = ()=>{};
  const ley = FHMundoLey.create({place:{space:F.space(),houses:[],doors:[]},market,people:[p,g],bienes,
    h:{minute:()=>100,keep:noop,note:noop,happen:noop,lost:()=>false}});
  assert.ok(bienes.takeShelf(p.shop,'pan',market,10));
  market.bag.pan = 2;
  assert.equal(ley.reconoce(p,'pan'),false);
  assert.equal(bienes.fine,0);
  market.bag.pan = 1;
  assert.equal(ley.reconoce(p,'pan'),true);
  assert.ok(ley.conoce(g));
  const total = bienes.fine;
  ley.reconoce(p,'pan');
  assert.equal(bienes.fine,total);
});

test('inspeccionar la tinaja muestra el volumen y el porcentaje incluso en la interfaz compacta', () => {
  const Tienda = mundo('tienda'), hogar = mundo('hogar').create({homes:[{id:'casa'}]});
  const tienda = Tienda.create({place:{}, hogar, people:[], el:()=>({}), hud:{append(){}}, h:{},
    say:(texto, tono, opciones)=>[texto,opciones.short]});
  for (const [agua, porcentaje] of [[0,0],[11,25],[22,50],[44,100]]) {
    hogar.homes.casa.agua = agua;
    const [texto, corto] = tienda.peek({what:'tinaja',o:{id:'casa'}});
    assert.ok(texto.includes(agua+' de 44 litros'));
    assert.ok(corto.includes(porcentaje+' %'));
  }
});

test('las casas de vecinos generados también se cierran', () => {
  const place = L.place(V);
  const vecinos = mundo('vecinos').create(V, place.homes.map(({id}) => ({
    id, beds: place.seats.filter(s => s.house?.id === id && s.kind === 'acuesta').length
  })));
  const r = FHMundoResguardo.create(place,vecinos,{model:l=>l,unmodel(){}});
  r.step(1260);
  for (const h of r.homes) for (const d of h.doors) d.settle(.05);
  assert.ok(r.homes.some(h => h.house.id === "n1" && h.closed && h.doors.some(d => d.locked) && h.house.shutters.length));
});

test('forzar una ventana exige tirada y solo abre el postigo elegido', () => {
  const M = mundo('paso'), place = L.place(V), events = [];
  const r = FHMundoResguardo.create(place,[{home:'casa-rosa'}],{model:l=>l,unmodel(){}});
  r.step(1320);
  const h = r.homes.find(entry => entry.house.id === 'casa-rosa'), [a,b] = h.house.shutters.map(w=>w.closed[0]);
  const [x,,z] = a.lo.map((v,i)=>(v+a.hi[i])/2);
  const dir = Math.atan2(h.house.center[0]-x,h.house.center[1]-z);
  const yaw = Math.round(dir/(Math.PI/2))*Math.PI/2;
  const attempt = (tools,die) => {
    const w = M.walker(place.space,M.traits({tools,dex:18,prof:3}),{
      at:[x-.65*Math.sin(yaw),h.house.y,z-.65*Math.cos(yaw)],yaw,roll:()=>die,tell:e=>events.push(e)});
    w.step(.03,{});
    assert.ok(w.offer?.shutter, w.offer?.act);
    w.step(.03,{act:true});
    return events.filter(e=>e.kind==='tirada').at(-1);
  };
  assert.equal(attempt(1,1).ok,false);
  assert.ok(h.solids.includes(a));
  assert.equal(attempt(0,1).skill,'Atletismo');
  assert.equal(attempt(1,8).skill,'Herramientas de ladrón');
  assert.ok(!h.solids.includes(a) && h.solids.includes(b));
});

test('el kit comprado persiste y permite elegir ganzúa aun sin competencia', () => {
  const T = mundo('rutina'), M = mundo('paso'), place = L.place(V);
  const market = T.market(V.shops);
  assert.ok(market.buy('tienda','ganzuas').ok);
  assert.equal(T.market(V.shops,{saved:market.save()}).bag.ganzuas,1);
  const r = FHMundoResguardo.create(place,[{home:'casa-rosa'}],{model:l=>l,unmodel(){}});
  r.step(1320);
  const h = r.homes.find(entry => entry.house.id === 'casa-rosa'), a = h.house.shutters[0].closed[0];
  const [x,,z] = a.lo.map((v,i)=>(v+a.hi[i])/2);
  const yaw = Math.round(Math.atan2(h.house.center[0]-x,h.house.center[1]-z)/(Math.PI/2))*Math.PI/2;
  const w = M.walker(place.space,M.traits({dex:16}),{at:[x-.65*Math.sin(yaw),h.house.y,z-.65*Math.cos(yaw)],yaw,roll:()=>12});
  let choose;
  w.lockMenu = (_,run)=>{choose=run};
  w.step(.03,{act:true});
  assert.ok(h.solids.includes(a));
  assert.equal(choose(true),true);
  assert.ok(!h.solids.includes(a));
});

test('los locales abren sus puertas por horario y sus postigos por la luz del día', () => {
  const place = L.place(V), {RISE, SET} = mundo('cielo');
  const r = FHMundoResguardo.create(place, [], {model: pieces => pieces, unmodel() {}}, {sunrise: RISE, sunset: SET});
  const inn = r.homes.find(o => o.house.id === 'posada');
  const shop = r.homes.find(o => o.house.id === 'tienda');
  for (const o of [inn, shop]) {
    assert.ok(o.doors.length);
    assert.equal(o.house.shutters.length, V.things.find(t => t.id === o.house.id).windows.length);
  }

  r.step(60);
  for (const o of [inn, shop]) {
    assert.ok(o.doors.every(d => d.locked && !d.open));
    assert.ok(o.solids.includes(o.house.shutters[0].closed[0]));
  }
  r.step(RISE);
  for (const o of [inn, shop]) assert.equal(o.solids.length, 0);
  r.step(570);
  for (const o of [inn, shop]) assert.ok(o.doors.every(d => d.open && !d.locked));
  r.step(750);
  assert.ok(shop.doors.every(d => d.open));

  r.step(SET);
  assert.ok(inn.doors.every(d => d.open));
  for (const o of [inn, shop]) assert.ok(o.solids.includes(o.house.shutters[0].closed[0]));
  r.step(1320);
  for (const o of [inn, shop]) for (const d of o.doors) {
    for (let i = 0; i < 55; i++) d.settle(.05);
    assert.ok(d.locked && !d.open);
  }
  r.dispose();
});
