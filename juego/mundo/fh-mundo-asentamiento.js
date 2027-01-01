/* Planifica la geometría local a partir del nodo y de la plantilla opcional. */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./fh-mundo-clima-local.js'));
  else root.FHMundoAsentamiento = factory(root.FHMundoClimaLocal);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Clima) {
  'use strict';
  const profiles = {
    villa: [170,8,20,['residencial','artesanal'],['granja','taller']],
    pueblo: [220,20,45,['mercado','residencial','artesanal'],['mercado','plaza']],
    ciudad: [420,45,90,['mercado','artesanal','militar','noble','residencial'],['mercado','ciudadela','gremio']],
    puerto: [240,20,45,['puerto','mercado','residencial'],['muelle','aduana']],
    fortaleza: [210,15,35,['militar','residencial'],['patio','ciudadela']],
    posta: [130,4,8,['residencial'],['plaza']]
  };
  function random(key) {
    let seed = 2166136261;
    for (const c of key) seed = Math.imul(seed ^ c.codePointAt(0), 16777619);
    return () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
  }
  function contains(polygon, [x,z]) {
    let inside = false;
    for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
      const [a,b]=polygon[i], [c,d]=polygon[j];
      if ((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
    }
    return inside;
  }
  function project(p,a,b) {
    const dx=b[0]-a[0], dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
    return {t,d:Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
  }
  const box = (x,z,w,d) => [[x,z],[x+w,z],[x+w,z+d],[x,z+d]];
  const segments = points => points.slice(1).map((b,i)=>[points[i],b]);

  // Coste en metros equivalentes. Infinity descarta la ruta completa.
  function routeCost(points,sampler,scale,options={}) {
    if (!Array.isArray(points) || points.length<2 || !Number.isFinite(scale) || scale<=0 ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
        !options || typeof options!=='object' || Array.isArray(options)) return Infinity;
    const {waterCrossingAt,defensiveGrade=.12}=options;
    if ((waterCrossingAt!==undefined && typeof waterCrossingAt!=='function') ||
        !Number.isFinite(defensiveGrade) ||
        defensiveGrade<.12) return Infinity;

    function elevation(x,z) {
      const water=sampler.water(x,z);
      if (water!==-Infinity && (!Number.isFinite(water) || waterCrossingAt?.(x,z,water)!==true)) return NaN;
      return sampler.ground(x,z)?.y;
    }
    const normalized=v=>Number.isFinite(v) && v>=0 && v<=1;
    let cost=0, x, z, y;
    for (const point of points) {
      if (!Array.isArray(point) || point.length!==2 ||
          !normalized(point[0]) || !normalized(point[1])) return Infinity;
      const endX=(point[0]-.5)*scale, endZ=(point[1]-.5)*scale;
      if (x===undefined) {
        x=endX;
        z=endZ;
        y=elevation(x,z);
        if (!Number.isFinite(y)) return Infinity;
        continue;
      }
      const dx=endX-x, dz=endZ-z, length=Math.hypot(dx,dz);
      const steps=Math.ceil(length);
      if (!Number.isSafeInteger(steps) || steps===0) return Infinity;
      const run=length/steps;
      let segmentCost=length;
      for (let i=1;i<=steps;i++) {
        const sx=i===steps?endX:x+dx*(i/steps), sz=i===steps?endZ:z+dz*(i/steps);
        const height=elevation(sx,sz);
        if (!Number.isFinite(height)) return Infinity;
        const grade=Math.abs(height-y)/run;
        // Cada 0.1 punto porcentual de exceso añade diez veces la distancia del paso.
        if (grade>defensiveGrade+1e-12) segmentCost+=run*10000*(grade-defensiveGrade);
        y=height;
      }
      cost+=segmentCost;
      x=endX;
      z=endZ;
    }
    return cost;
  }

  // Cada candidato es una polilínea. En empate se conserva el primero.
  function selectRoute(candidates,sampler,scale,options={}) {
    if (!Array.isArray(candidates)) return null;
    let best=null;
    for (const [index,points] of candidates.entries()) {
      const cost=routeCost(points,sampler,scale,options);
      if (Number.isFinite(cost) && (!best || cost<best.cost)) best={index,points,cost};
    }
    return best;
  }

  function procedural(worldId, type, districts, landmarks, rng) {
    const walls=[], gates=[], water=[];
    const [width,depth,stride]=type==='posta'?[.32,.30,.24]:type==='villa'?[.28,.30,.31]:[.21,.26,.24];
    const walledTown=worldId==='eirden' && type==='pueblo';
    if (walledTown || ['ciudad','fortaleza'].includes(type)) {
      walls.push({points:[...box(.1,.1,.8,.8),[.1,.1]]});
      if (walledTown) {
        gates.push({name:'Puerta norte',position:[.5,.1]}, {name:'Puerta sur',position:[.5,.9]});
      } else gates.push({name:'Puerta principal',position:[.5,.9]});
    }
    if (type==='puerto') water.push({name:'Costa',type:'costa',polygon:box(0,.78,1,.22)});
    return {walls,gates,water,bridges:[],districts:districts.map((kind,i)=>({
      name:kind[0].toUpperCase()+kind.slice(1),type:kind,density:type==='villa'?.38:.65,
      polygon:box(.15+i%3*stride+rng()*.025,.14+Math.floor(i/3)*.33+rng()*.025,width,depth)
    })),landmarks:landmarks.map((kind,i)=>({
      type:kind,name:{granja:'Campos de cultivo',taller:'Taller rural',mercado:'Mercado',plaza:'Plaza',
        ciudadela:'Ciudadela',gremio:'Gremio',muelle:'Muelle',aduana:'Aduana',patio:'Patio militar'}[kind],
      position:kind==='muelle'?[.42,.78]:[.24+.25*i,.47]
    }))};
  }

  function carnvaelRoadGraph(key) {
    const rng=random(key+'|roads-v1');
    const bend=z=>z+(rng()-.5)*.02;
    // Coordenadas normalizadas y anchos en metros. El eje va de oeste a este.
    const points=[
      [0,bend(.36)], [.12,bend(.34)], [.23,bend(.30)], [.34,bend(.28)],
      [.456,bend(.30)], [.60,bend(.33)], [.72,bend(.31)], [.85,bend(.26)], [1,bend(.24)],
      [.41,bend(.21)], [.33,bend(.12)], [.67,bend(.42)], [.71,bend(.55)]
    ];
    const main=[0,1,2,3,4,5,6,7,8];
    const links=segments(main);
    links.push([4,9],[9,10],[5,11],[11,12]);
    return {points,links,main,plaza:4,entrances:[0,8],widthMain:4.5,widthBranch:2.75};
  }

  function roadCandidates({roadGraph,districts},scale) {
    const {points,links,main,widthMain,widthBranch}=roadGraph;
    const candidates=[], radius=7/scale, spacing=7/scale;
    for (const [link,[from,to]] of links.entries()) {
      const [x,z]=points[from], [endX,endZ]=points[to];
      const dx=endX-x, dz=endZ-z, length=Math.hypot(dx,dz);
      if (!Number.isFinite(length) || length<=0) continue;
      const width=link<main.length-1?widthMain:widthBranch;
      // Semidiagonal del lote cuadrado más media vía y un metro de margen.
      const offset=radius*Math.SQRT2+(width/2+1)/scale;
      const samples=Math.max(1,Math.floor(length/spacing));
      for (let i=0;i<samples;i++) {
        const t=.5+(i-(samples-1)/2)*spacing/length;
        const point=[x+t*dx,z+t*dz];
        for (const side of [-1,1]) {
          const u=point[0]-side*offset*dz/length, v=point[1]+side*offset*dx/length;
          const position=[u,v];
          const district=districts.findIndex(d=>contains(d.polygon,position));
          if (district<0) continue;
          const yaw=Math.atan2(point[0]-u,point[1]-v);
          candidates.push({district,position,radius,yaw,access:{link,point}});
        }
      }
    }
    return candidates;
  }

  function segmentDistance(a,b,c,d) {
    const side=([x,z],[u,v],[p,q])=>(u-x)*(q-z)-(v-z)*(p-x);
    if (side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0) return 0;
    return Math.min(project(a,c,d).d,project(b,c,d).d,project(c,a,b).d,project(d,a,b).d);
  }

  function lotChecks(geometry) {
    const obstacles=[...geometry.walls,...geometry.bridges].flatMap(o=>segments(o.points));
    const shores=geometry.water.flatMap(w=>segments([...w.polygon,w.polygon[0]]));
    const wet=p=>geometry.water.some(w=>contains(w.polygon,p));
    const sites=[...geometry.landmarks,...geometry.gates];
    function rejection(p,d,r) {
      const corners=box(p[0]-r,p[1]-r,r*2,r*2);
      if (!d || !corners.every(q=>contains(d.polygon,q))) return 'district';
      if (wet(p) || corners.some(wet)) return 'water';
      const near=([a,b])=>project(p,a,b).d<r*Math.SQRT2+.002;
      if (shores.some(near)) return 'shore';
      if (obstacles.some(near)) return 'obstacle';
      if (sites.some(l=>Math.hypot(l.position[0]-p[0],l.position[1]-p[1])<r+.009)) return 'site';
      return null;
    }
    function clearAccess(start,end,halfWidth) {
      const blocked=([a,b])=>segmentDistance(start,end,a,b)<=halfWidth;
      return !wet(start) && !wet(end) && !shores.some(blocked) && !obstacles.some(blocked) &&
        !sites.some(l=>project(l.position,start,end).d<halfWidth+.009);
    }
    return {rejection,clearAccess};
  }

  function facade({position:[x,z],radius,access}) {
    const dx=access.point[0]-x, dz=access.point[1]-z;
    const t=radius/Math.max(Math.abs(dx),Math.abs(dz));
    return [x+t*dx,z+t*dz];
  }

  function validateRoadCandidates(geometry,scale) {
    const {roadGraph,roadCandidates,districts}=geometry;
    const {points,links,main,widthMain,widthBranch,plaza}=roadGraph;
    const {rejection,clearAccess}=lotChecks(geometry);
    const roads=links.map(([from,to],i)=>({
      a:points[from],b:points[to],width:i<main.length-1?widthMain:widthBranch
    }));
    const [px,pz]=roadGraph.plazaCenter??points[plaza];
    function reason(candidate) {
      const {position:p,district,radius,yaw,access}=candidate;
      const cause=rejection(p,districts[district],radius);
      if (cause) return cause;
      const footprint=radius*Math.SQRT2;
      if (Math.hypot(p[0]-px,p[1]-pz)<footprint+8/scale) return 'plaza';
      // El mismo metro de margen que en roadCandidates, con tolerancia numérica.
      if (roads.some(({a,b,width})=>project(p,a,b).d+1e-12<footprint+(width/2+1)/scale)) return 'road';
      const road=roads[access?.link], point=access?.point;
      if (!road || !point || !Number.isFinite(yaw) || !(project(point,road.a,road.b).d<=1e-12)) return 'access';
      const dx=point[0]-p[0], dz=point[1]-p[1];
      const distance=Math.hypot(dx,dz);
      if (Math.hypot(Math.sin(yaw)-dx/distance,Math.cos(yaw)-dz/distance)>1e-9) return 'yaw';
      // Desde el borde del lote hasta el eje de la vía, corredor de dos metros.
      return clearAccess(facade(candidate),point,1/scale)?null:'corridor';
    }
    const roadValidCandidates=[], roadRejectionCounts={
      district:0,water:0,shore:0,obstacle:0,site:0,plaza:0,road:0,access:0,yaw:0,corridor:0
    };
    // Solo la primera causa por lote.
    for (const candidate of roadCandidates) {
      const cause=reason(candidate);
      if (cause) roadRejectionCounts[cause]++;
      else roadValidCandidates.push(candidate);
    }
    return {roadValidCandidates,roadRejectionCounts};
  }

  function corridorClear(lot,other,scale) {
    const start=facade(lot), end=lot.access.point;
    const extent=other.radius+1/scale;
    // Recortar el segmento al intervalo de cada eje de la caja expandida.
    let enter=0, exit=1;
    for (const axis of [0,1]) {
      const offset=other.position[axis]-start[axis], delta=end[axis]-start[axis];
      if (delta===0) {
        if (Math.abs(offset)>extent) return true;
        continue;
      }
      const a=(offset-extent)/delta, b=(offset+extent)/delta;
      enter=Math.max(enter,Math.min(a,b));
      exit=Math.min(exit,Math.max(a,b));
    }
    return enter>exit;
  }

  function compatible(a,b,scale) {
    const gap=a.radius+b.radius+.005;
    return (Math.abs(a.position[0]-b.position[0])>gap || Math.abs(a.position[1]-b.position[1])>gap) &&
      corridorClear(a,b,scale) && corridorClear(b,a,scale);
  }

  function selectRoadLots({roadValidCandidates,districts},scale) {
    const quota=4;
    const groups=districts.map((_,i)=>roadValidCandidates.filter(c=>c.district===i));
    const selected=[];
    function search(district,start,needed) {
      if (district===groups.length) return true;
      const group=groups[district];
      for (let i=start;i<=group.length-needed;i++) {
        const lot=group[i];
        if (!selected.every(other=>compatible(lot,other,scale))) continue;
        selected.push(lot);
        const complete=needed===1 ? search(district+1,0,quota) : search(district,i+1,needed-1);
        if (complete) return true;
        selected.pop();
      }
      return false;
    }
    if (!search(0,0,quota)) return null;
    return selected.map(lot=>({...lot,compact:false,type:districts[lot.district].type}));
  }

  function huesarLots(geometry,scale,key) {
    const rng=random(key+'|huesar-v1');
    const [market,plaza]=geometry.landmarks.map(l=>l.position);
    const [north,south]=geometry.gates.map(g=>g.position);
    const points=[north,[.5,.39],plaza,[.5,.68],south,
      [.39,.495],[.32,.495],[market[0],.495],
      [.555,.392],[.77,.38],[.32,.576],[.305,.779],[.55,.675],[.77,.695]];
    const main=[0,1,2,3,4], links=segments(main);
    // La transversal desemboca delante de los puestos. Cada calle comparte su cruce.
    links.push([2,5],[5,6],[6,7],[1,8],[8,9],[6,10],[10,11],[3,12],[12,13]);
    const graph={points,links,main,plaza:2,entrances:[0,4],widthMain:4.5,widthBranch:2.75};
    geometry.roadGraph=graph;
    const [trade,home,craft]=geometry.districts;
    geometry.districts=[
      {...trade,polygon:box(.17,.32,.30,.27)},
      {type:'militar',name:'Cuartel',polygon:box(.32,.14,.16,.12)},
      {...craft,polygon:box(.32,.26,.17,.13)},
      {...home,name:'Barrio noreste',polygon:box(.54,.28,.24,.24)},
      {...home,name:'Barrio suroeste',polygon:box(.20,.54,.24,.245)},
      {...home,name:'Barrio sureste',polygon:box(.55,.58,.23,.22)}
    ];
    const candidates=[];
    function frontage(link,t,side,district,meters,service) {
      const [from,to]=links[link], [x,z]=points[from], [u,v]=points[to];
      const dx=u-x, dz=v-z, length=Math.hypot(dx,dz);
      const point=[x+t*dx,z+t*dz], radius=meters/scale;
      const width=link<main.length-1?graph.widthMain:graph.widthBranch;
      const offset=radius*Math.SQRT2+(width/2+1)/scale;
      const position=[point[0]-side*offset*dz/length,point[1]+side*offset*dx/length];
      const yaw=Math.atan2(point[0]-position[0],point[1]-position[1]);
      candidates.push({position,radius,district,yaw,access:{link,point},service});
    }
    // Reservas en tramos rectos, incluida la extensión lateral del patio de la fragua.
    frontage(6,.05,1,0,8,'posada');
    frontage(5,.03,-1,0,7,'tienda');
    frontage(6,.92,-1,0,7,'almacen');
    frontage(0,.32,1,1,7.3,'cuartel');
    frontage(0,.76,1,2,11.5,'herreria');
    // Dos aceras por manzana. La semidiagonal de una casa de 6,8 × 5,8 m mide 4,47 m.
    for (const [link,district] of [[8,3],[10,4],[12,5]]) {
      for (const side of [-1,1]) {
        const shift=(rng()-.5)*.025;
        for (const t of [.20,.43,.66,.89]) frontage(link,t+shift,side,district,4.5);
      }
    }
    geometry.roadCandidates=candidates;
    Object.assign(geometry,validateRoadCandidates(geometry,scale));
    const lots=[];
    for (const lot of geometry.roadValidCandidates) {
      const conflict=other=>{
        const gap=lot.radius+other.radius+.005;
        return lot.position.every((v,i)=>Math.abs(v-other.position[i])<=gap) ||
          !corridorClear(lot,other,scale) || !corridorClear(other,lot,scale);
      };
      if (lots.some(conflict)) continue;
      lots.push({...lot,compact:false,type:geometry.districts[lot.district].type});
    }
    return lots;
  }

  const roadPoint=p=>Array.isArray(p) && p.length===2 && [...p].every(v=>Number.isFinite(v) && v>=0 && v<=1);
  const roadFailure=reason=>({graph:null,reason});

  const roadDistance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const twiceWallArea=line=>Math.abs(line.slice(1).reduce((sum,p,i)=>sum+line[i][0]*p[1]-line[i][1]*p[0],0));
  function roadPerimeter(wallInput) {
    const lines=wallInput.map(w=>w.points);
    const closed=lines.filter(l=>l.length>=4 && roadDistance(l[0],l.at(-1))<=1e-9 && twiceWallArea(l)>1e-9)
      .sort((a,b)=>twiceWallArea(b)-twiceWallArea(a));
    return closed[0] || (!lines.length?[[0,0],[1,0],[1,1],[0,1],[0,0]]:null);
  }

  function urbanWallArea({walls,water}) {
    if (!Array.isArray(water) || water.length || !Array.isArray(walls) || walls.length!==1) return 0;
    const ring=Object.hasOwn(walls,0) && walls[0] && Object.hasOwn(walls[0],'points') && walls[0].points;
    if (!Array.isArray(ring) || ring.length<4 || ![...ring].every(roadPoint) ||
        roadDistance(ring[0],ring.at(-1))!==0 || twiceWallArea(ring)<=1e-9) return 0;
    const edges=segments(ring);
    for (const [i,[a,b]] of edges.entries()) {
      const c=edges[(i+1)%edges.length][1];
      const turn=project(a,b,c);
      if (roadDistance(a,b)<=1e-9 || (turn.t>0 && turn.d<=1e-9)) return 0;
      for (let j=i+2;j<edges.length;j++) {
        if (i===0 && j===edges.length-1) continue;
        if (segmentDistance(a,b,...edges[j])<=1e-9) return 0;
      }
    }
    return twiceWallArea(ring)/2;
  }

  // Centros y polígonos abiertos en XZ local (metros). La fracción se refiere al hexágono entero.
  function urbanCoverageHexes(plan) {
    const {scale,actualAreaM2,urbanAreaTargetM2,geometry}=plan || {};
    if (!Number.isInteger(urbanAreaTargetM2) || urbanAreaTargetM2<=0 ||
        !Number.isFinite(actualAreaM2) || actualAreaM2<=0 || !Number.isFinite(scale) || scale<=0)
      throw new RangeError('invalid_urban_plan');
    // Limitar también el trabajo cuadrático de validación del anillo.
    if (!Array.isArray(geometry?.walls) || geometry.walls.length!==1 ||
        geometry.walls[0]?.points?.length>1025 || !urbanWallArea(geometry))
      throw new RangeError('invalid_urban_wall');

    const ring=geometry.walls[0].points.slice(0,-1).map(([u,v])=>[(u-.5)*scale,(v-.5)*scale]);
    const cross=([x,z],[a,b],[c,d])=>(a-x)*(d-z)-(b-z)*(c-x);
    function area(points) {
      let sum=0;
      for (let i=2;i<points.length;i++) sum+=cross(points[0],points[i-1],points[i]);
      return Math.abs(sum)/2;
    }
    const tolerance=actualAreaM2*1e-9;
    if (!(Math.abs(area(ring)-actualAreaM2)<=tolerance)) throw new RangeError('urban_area_mismatch');
    let orientation=0;
    for (let i=0;i<ring.length;i++) {
      const turn=Math.sign(cross(ring[i],ring[(i+1)%ring.length],ring[(i+2)%ring.length]));
      if (turn && orientation && turn!==orientation) throw new RangeError('concave_urban_wall');
      if (turn) orientation=turn;
    }

    const spacing=500, apothem=spacing/2, rowHeight=spacing*Math.sqrt(3)/2;
    const radius=spacing/Math.sqrt(3), hexArea=spacing*rowHeight;
    const xs=ring.map(p=>p[0]), zs=ring.map(p=>p[1]);
    const rMin=Math.ceil((Math.min(...zs)-radius)/rowHeight) || 0;
    const rMax=Math.floor((Math.max(...zs)+radius)/rowHeight);
    const qMin=Math.ceil((Math.min(...xs)-radius)/spacing-rMax/2) || 0;
    const qMax=Math.floor((Math.max(...xs)+radius)/spacing-rMin/2);
    if (![qMin,qMax,rMin,rMax].every(Number.isSafeInteger) ||
        (qMax-qMin+1)*(rMax-rMin+1)>10000) throw new RangeError('urban_candidate_limit');

    const normals=Array.from({length:6},(_,k)=>[Math.cos(k*Math.PI/3),Math.sin(k*Math.PI/3)]);
    function clip(points,[x,z],[nx,nz]) {
      const distance=([u,v])=>{
        const d=(u-x)*nx+(v-z)*nz-apothem;
        return Math.abs(d)<=1e-9?0:d;
      };
      const output=[];
      let a=points.at(-1), da=distance(a);
      for (const b of points) {
        const db=distance(b);
        if (da*db<0) {
          const t=da/(da-db);
          output.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
        }
        if (db<=0) output.push(b);
        a=b;
        da=db;
      }
      return output;
    }

    const cells=[];
    let total=0;
    for (let q=qMin;q<=qMax;q++) {
      for (let r=rMin;r<=rMax;r++) {
        const center=[spacing*(q+r/2),rowHeight*r];
        let polygon=ring;
        for (const normal of normals) {
          polygon=clip(polygon,center,normal);
          if (polygon.length<3) break;
        }
        const areaM2=area(polygon);
        if (!areaM2) continue;
        if (!Number.isFinite(areaM2) || areaM2>hexArea*(1+1e-9)) throw new RangeError('invalid_hex_area');
        cells.push({q,r,center,polygon,areaM2,fraction:Math.min(1,areaM2/hexArea)});
        total+=areaM2;
      }
    }
    if (!cells.length || Math.abs(total-actualAreaM2)>tolerance) throw new RangeError('urban_coverage_mismatch');
    return cells;
  }

  // El ancla sustituye a la plaza solo para buscar el recorrido entre puertas.
  function buildTerrainRoadGraph(geometry, scale, sampler, select, plaza) {
    const eps=1e-9, same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<=eps;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const on=(p,a,b)=>Math.abs(cross(a,b,p))<=eps && p[0]>=Math.min(a[0],b[0])-eps && p[0]<=Math.max(a[0],b[0])+eps && p[1]>=Math.min(a[1],b[1])-eps && p[1]<=Math.max(a[1],b[1])+eps;
    const intersects=(a,b,c,d)=>on(a,c,d) || on(b,c,d) || on(c,a,b) || on(d,a,b) || cross(a,b,c)*cross(a,b,d)<-eps*eps && cross(c,d,a)*cross(c,d,b)<-eps*eps;
    const gateInput=geometry.gates===undefined?[]:geometry.gates;
    if (!Array.isArray(gateInput) || [...gateInput].some(g=>!g || !roadPoint(g.position))) return roadFailure('invalid_gates');
    const gates=gateInput.map(g=>[...g.position]);
    gates.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
    let pair=null, best=0;
    for (let i=0;i<gates.length;i++) for (let j=i+1;j<gates.length;j++) {
      const d=Math.hypot(gates[i][0]-gates[j][0],gates[i][1]-gates[j][1]);
      if (d>best+eps) {best=d;pair=[gates[i],gates[j]];}
    }
    if (!pair) return roadFailure('missing_opposite_gates');
    const wallInput=geometry.walls===undefined?[]:geometry.walls;
    if (!Array.isArray(wallInput) || [...wallInput].some(w=>!w || !Array.isArray(w.points) || w.points.length<2 || ![...w.points].every(roadPoint))) return roadFailure('invalid_walls');
    const lines=wallInput.map(w=>w.points);
    const ring=roadPerimeter(wallInput);
    if (!ring) return roadFailure('no_closed_perimeter');
    const walls=(lines.length?lines:[ring]).flatMap(l=>l.slice(1).map((b,i)=>[l[i],b])).filter(([a,b])=>!same(a,b));
    const perimeter=segments(ring);
    const boundary=p=>perimeter.some(([a,b])=>on(p,a,b));
    const inside=p=>!boundary(p) && contains(ring,p);
    if (!inside(plaza) || pair.some(p=>!boundary(p) && !contains(ring,p))) return roadFailure('invalid_gate_or_plaza');
    const legal=(a,b,gate)=>!same(a,b) && roadPoint(a) && roadPoint(b) && inside([(a[0]+b[0])/2,(a[1]+b[1])/2]) && walls.every(([c,d])=>{
      if (!intersects(a,b,c,d)) return true;
      const p=same(a,gate)?a:same(b,gate)?b:null, q=p===a?b:a;
      return !!p && on(p,c,d) && Math.abs(cross(c,d,q))>eps && !on(q,c,d) && (!on(c,a,b) || same(c,p)) && (!on(d,a,b) || same(d,p));
    });
    const leg=(a,b,gate)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz); if (len<=eps) return [];
      const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2],off=Math.min(.15,len*.4);
      const alternatives=[[a,b],...[1,-1].map(sign=>[a,[mid[0]-sign*dz/len*off,mid[1]+sign*dx/len*off],b])];
      return alternatives.filter(path=>path.slice(1,-1).every(inside) && path.slice(1).every((p,i)=>legal(path[i],p,gate)));
    };
    const candidates=[];
    const approaches=leg(pair[0],plaza,pair[0]), exits=leg(plaza,pair[1],pair[1]);
    for (const left of approaches) for (const right of exits) {
      const path=[...left,...right.slice(1)];
      if (path.some((p,i)=>path.slice(0,i).some(q=>same(p,q)))) continue;
      if (path.slice(1).some((p,i)=>path.slice(i+3).some((q,j)=>intersects(path[i],p,path[i+j+2],q)))) continue;
      candidates.push(path);
    }
    if (!candidates.length) return roadFailure('no_legal_geometry');
    let chosen;
    try {
      chosen=select(candidates.map(path=>path.map(p=>[...p])),sampler,scale,{widthMain:4.5});
    } catch {
      return roadFailure('selector_error');
    }
    if (!chosen || !Number.isInteger(chosen.index) || chosen.index<0 || chosen.index>=candidates.length || !Number.isFinite(chosen.cost) || chosen.cost<0) return roadFailure('no_viable_route');
    const picked=candidates[chosen.index];
    if (!Array.isArray(chosen.points) || chosen.points.length!==picked.length || [...chosen.points].some((p,i)=>!roadPoint(p) || !same(p,picked[i]))) return roadFailure('invalid_selector_path');
    const points=picked.map(p=>[...p]),main=points.map((_,i)=>i),plazaIndex=points.findIndex(p=>same(p,plaza));
    return {graph:{points,links:main.slice(1).map((i)=>[i-1,i]),main,plaza:plazaIndex,entrances:[0,main.length-1],widthMain:4.5,widthBranch:2.75},reason:null};
  }

  function buildAnchoredRoadGraph(geometry,scale,sampler,clearCorridor,anchorOptions={}) {
    if (!geometry || typeof geometry!=='object' || Array.isArray(geometry) ||
        !Number.isFinite(scale) || scale<=0 || typeof sampler?.ground!=='function' ||
        typeof sampler.water!=='function' || typeof clearCorridor!=='function') return roadFailure('invalid_input');
    if (!anchorOptions || typeof anchorOptions!=='object' || Array.isArray(anchorOptions)) return roadFailure('invalid_anchor_options');
    const {minMeters=4,maxMeters=8,stepMeters=2}=anchorOptions;
    if (![minMeters,maxMeters,stepMeters].every(Number.isFinite) || minMeters<=0 ||
        maxMeters<minMeters || stepMeters<=0 || (maxMeters-minMeters)/stepMeters>8) {
      return roadFailure('invalid_anchor_options');
    }
    const landmarks=geometry.landmarks;
    if (!Array.isArray(landmarks) || [...landmarks].some(l=>!l || typeof l.type!=='string' || !roadPoint(l.position))) return roadFailure('invalid_landmarks');
    const candidates=landmarks.filter(l=>['plaza','mercado'].includes(l.type));
    candidates.sort((a,b)=>(a.type==='plaza'?0:1)-(b.type==='plaza'?0:1) || a.position[0]-b.position[0] || a.position[1]-b.position[1]);
    if (!candidates.length) return roadFailure('missing_landmark');
    const center=[...candidates[0].position];
    // El índice entero acota la búsqueda incluso si sumar el paso no cambia el radio.
    const steps=Math.ceil((maxMeters-minMeters)/stepMeters);
    let winner=null,clearanceError=false,terrainError=false;
    for (let ring=0;ring<=steps;ring++) {
      const r=ring===steps?maxMeters:minMeters+ring*stepMeters;
      for (let i=0;i<8;i++) {
        const angle=i*Math.PI/4,k=r/scale,cos=Math.cos(angle),sin=Math.sin(angle);
        const anchor=[center[0]+(Math.abs(cos)<1e-12?0:cos)*k,center[1]+(Math.abs(sin)<1e-12?0:sin)*k];
        if (!roadPoint(anchor)) continue;
        let selectedCost;
        const select=(paths,nativeSampler,nativeScale,options)=>{
          const indices=[];
          for (const [index,points] of paths.entries()) {
            try {
              const clearance={...options,anchor:[...anchor],plazaCenter:[...center]};
              if (clearCorridor(points.map(p=>[...p]),nativeScale,clearance)===true) indices.push(index);
            } catch {
              clearanceError=true;
              return null;
            }
          }
          if (!indices.length) return null;
          const sample=method=>(...args)=>{
            try { return nativeSampler[method](...args); }
            catch (error) { terrainError=true; throw error; }
          };
          const chosen=selectRoute(indices.map(index=>paths[index]),{ground:sample('ground'),water:sample('water')},nativeScale,options);
          if (!chosen || !Number.isInteger(chosen.index) || chosen.index<0 || chosen.index>=indices.length) return null;
          selectedCost=chosen.cost;
          return {...chosen,index:indices[chosen.index]};
        };
        const result=buildTerrainRoadGraph(geometry,scale,sampler,select,anchor);
        if (clearanceError) return roadFailure('clearance_error');
        if (terrainError) return roadFailure('terrain_error');
        if (result.reason==='selector_error' || result.reason==='invalid_selector_path') return roadFailure(result.reason);
        if (result.graph && (!winner || selectedCost<winner.cost-1e-9)) {
          winner={graph:{...result.graph,plazaCenter:[...center]},cost:selectedCost};
        }
      }
    }
    return winner?{graph:winner.graph,reason:null}:roadFailure('no_free_anchor_corridor');
  }

  function extendRoadBranches(input) {
    if(!input||typeof input!=='object'||Array.isArray(input))return {graph:null,reason:'invalid_input',deficits:[]};
    const {geometry,graph,scale,sampler,clearCorridor,scoreDistrict,minBranchMeters=10,allowRedistribution}=input;
    const fail=reason=>({graph:null,reason,deficits:[]}), eps=1e-8;
    if(!Number.isFinite(minBranchMeters)||minBranchMeters<10||minBranchMeters>14)return fail('invalid_branch_minimum');
    const point=p=>Array.isArray(p)&&p.length===2&&[...p].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
    const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<eps;
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const on=(p,a,b)=>Math.abs(cross(a,b,p))<eps&&p[0]>=Math.min(a[0],b[0])-eps&&p[0]<=Math.max(a[0],b[0])+eps&&p[1]>=Math.min(a[1],b[1])-eps&&p[1]<=Math.max(a[1],b[1])+eps;
    const intersects=(a,b,c,d)=>on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b)||cross(a,b,c)*cross(a,b,d)<-eps*eps&&cross(c,d,a)*cross(c,d,b)<-eps*eps;
    const inside=(p,poly)=>{let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(on(p,a,b))return false;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
    const dense=(a,p)=>Array.isArray(a)&&[...a].every(p);
    if(!dense(geometry?.districts,d=>!!d)||!dense(graph?.points,point)||!dense(graph?.main,i=>Number.isInteger(i)&&graph.points[i])||graph.main.length<2||!Number.isFinite(scale)||scale<=0||typeof clearCorridor!=='function'||typeof scoreDistrict!=='function')return fail('invalid_input');
    const seen=new Set();
    if(!dense(graph.links,l=>{if(!dense(l,i=>Number.isInteger(i)&&graph.points[i])||l.length!==2||l[0]===l[1])return false;const key=[...l].sort((a,b)=>a-b).join(':');if(seen.has(key))return false;seen.add(key);return true;}))return fail('invalid_links');
    if(new Set(graph.main).size!==graph.main.length||!graph.main.slice(1).every((i,j)=>graph.links[j]?.[0]===graph.main[j]&&graph.links[j]?.[1]===i))return fail('invalid_main_order');
    if(!Number.isInteger(graph.plaza)||!graph.main.includes(graph.plaza)||!dense(graph.entrances,i=>Number.isInteger(i)&&graph.main.includes(i))||graph.entrances.length!==2||graph.entrances[0]!==graph.main[0]||graph.entrances[1]!==graph.main.at(-1))return fail('invalid_anchors');
    const connected=new Set([graph.main[0]]);for(let i=0;i<graph.points.length;i++)for(const [a,b] of graph.links)if(connected.has(a)||connected.has(b)){connected.add(a);connected.add(b);}
    if(connected.size!==graph.points.length)return fail('disconnected_graph');
    if(geometry.districts.some(d=>!dense(d.polygon,point)||d.polygon.length<3))return fail('invalid_districts');
    const wallInput=geometry.walls===undefined?[]:geometry.walls;
    if(!dense(wallInput,w=>!!w&&dense(w.points,point)&&w.points.length>=2))return fail('invalid_walls');
    const ring=roadPerimeter(wallInput);
    if(!ring)return fail('no_closed_perimeter');
    const walls=wallInput.flatMap(w=>w.points.slice(1).map((b,i)=>[w.points[i],b]));
    const aim=poly=>{const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]),lo=[Math.min(...xs),Math.min(...zs)],hi=[Math.max(...xs),Math.max(...zs)],out=[];for(const x of [.25,.5,.75])for(const z of [.25,.5,.75]){const p=[lo[0]+(hi[0]-lo[0])*x,lo[1]+(hi[1]-lo[1])*z];if(inside(p,poly))out.push(p);}return out;};
    const scores=g=>geometry.districts.map((d,i)=>{const v=scoreDistrict(i,g);if(!Number.isFinite(v?.count)||!Number.isFinite(v?.target)||v.count<0||v.target<0)throw Error();return {district:i,type:d.type,count:v.count,target:v.target,missing:Math.max(0,v.target-v.count)};});
    const projection=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return [a[0]+t*dx,a[1]+t*dz];};
    let current=structuredClone(graph),counts,added=[];
    try{counts=scores(current);}catch{return fail('score_error');}
    for(let round=0;round<geometry.districts.length*2;round++){
      let best=null;
      for(const d of counts.filter(d=>d.missing>0))for(const target of aim(geometry.districts[d.district].polygon))for(let i=1;i<current.main.length;i++){
        const a=current.points[current.main[i-1]],b=current.points[current.main[i]],from=projection(target,a,b);
        const length=Math.hypot(from[0]-target[0],from[1]-target[1]);
        const nearest=Math.min(...current.main.slice(1).map((v,j)=>{const p=projection(target,current.points[current.main[j]],current.points[v]);return Math.hypot(p[0]-target[0],p[1]-target[1]);}));
        if(length>nearest+eps||length*scale<minBranchMeters-eps||!inside(target,ring)||!inside([(from[0]+target[0])/2,(from[1]+target[1])/2],ring)||walls.some(([p,q])=>intersects(from,target,p,q)))continue;
        const clash=current.links.some(([u,v])=>{const p=current.points[u],q=current.points[v];if(!intersects(from,target,p,q))return false;return !on(from,p,q)||Math.abs(cross(p,q,target))<eps||on(target,p,q);});
        if(clash)continue;
        const points=current.points.map(p=>[...p]),main=[...current.main],previousBranches=current.links.slice(main.length-1).map(l=>[...l]);
        let junction=same(from,a)?main[i-1]:same(from,b)?main[i]:points.push(from)-1;
        if(junction===points.length-1&&!same(from,a)&&!same(from,b))main.splice(i,0,junction);
        const end=points.push(target)-1,links=[...main.slice(1).map((v,j)=>[main[j],v]),...previousBranches,[junction,end]];
        const next={...current,points,main,links,widthBranch:2.75};let measured,cost;
        try{if(clearCorridor([from,target],scale,{widthMain:2.75,approachMeters:0})!==true)continue;
          cost=typeof sampler?.cost==='function'?sampler.cost([from,target],scale):Math.hypot(target[0]-from[0],target[1]-from[1])*scale;if(!Number.isFinite(cost)||cost<0)continue;measured=scores(next);
        }catch{return fail('callback_error');}
        if(measured.some((m,j)=>m.target!==counts[j].target||(allowRedistribution!==true&&m.count<counts[j].count)))continue;
        const gain=measured.reduce((sum,m,j)=>sum+counts[j].missing-m.missing,0);
        if(gain>0&&(!best||gain>best.gain||(gain===best.gain&&cost<best.cost-eps)))best={next,measured,gain,cost,district:d.district};
      }
      if(!best)break;
      current=best.next;counts=best.measured;added.push({district:best.district,gain:best.gain,cost:best.cost});
    }
    const deficits=counts.filter(d=>d.missing>0);
    return {graph:current,reason:deficits.length?'district_deficit':null,deficits,added};
  }

  // Diagnóstico únicamente: no altera solares, geometría ni el grafo materializado.
  function districtRoadDraft(geometry, buildings, graph, scale, sampler, clearCorridor, minBranchMeters, allowRedistribution=false) {
    const targets=geometry.districts.map((_,i)=>buildings.filter(b=>b.district===i&&!b.compact).length);
    const cache=new WeakMap();
    function score(g) {
      if(cache.has(g))return cache.get(g);
      const candidateGeometry={...geometry,roadGraph:g};
      candidateGeometry.roadCandidates=roadCandidates(candidateGeometry,scale);
      const {roadValidCandidates,roadRejectionCounts}=validateRoadCandidates(candidateGeometry,scale),selected=[];
      for(const lot of roadValidCandidates)if(selected.every(other=>compatible(lot,other,scale)))selected.push(lot);
      const counts=targets.map((target,i)=>({target,count:selected.filter(b=>b.district===i).length}));
      const data={counts,valid:roadValidCandidates.length,candidates:candidateGeometry.roadCandidates.length,compatible:selected.length,roadRejectionCounts};cache.set(g,data);return data;
    }
    const initial=score(graph);
    const result=extendRoadBranches({geometry,graph,scale,sampler:{cost:(points,scale)=>routeCost(points,sampler,scale)},clearCorridor,minBranchMeters,allowRedistribution,scoreDistrict:(i,g)=>score(g).counts[i]});
    return {...result,diagnostics:{initial,final:result.graph?score(result.graph):null}};
  }

  function selectLots(input){
   const fail=reason=>({buildings:[],reason,deficits:{services:[],districts:[]}});
   if(!input||typeof input!=='object'||Array.isArray(input))return fail('invalid_input');
   const {geometry:geo,graph,scale,footprints:kits,required,targets,clearCorridor,spacing=3.5,fillExtra=false,maxLots=128,candidateBudget}=input;
   const dense=(a,p)=>Array.isArray(a)&&[...a].every(p),point=p=>dense(p,v=>Number.isFinite(v)&&v>=0&&v<=1)&&p.length===2;
   if(!Number.isFinite(scale)||scale<=0||!Number.isFinite(spacing)||spacing<3||spacing>5||typeof clearCorridor!=='function'||!dense(geo?.districts,d=>d&&typeof d.type==='string'&&dense(d.polygon,point)&&d.polygon.length>=3)||!dense(geo?.walls,w=>w&&dense(w.points,point)&&w.points.length>=2)||!dense(targets,t=>Number.isSafeInteger(t)&&t>=0)||targets.length!==geo.districts.length)return fail('invalid_input');
   const {rural,certifyLot,nativeKits}=input;
   if(rural && typeof certifyLot!=='function')return fail('invalid_input');
   if(!dense(graph?.points,point)||!dense(graph?.main,i=>Number.isInteger(i)&&graph.points[i])||graph.main.length<2||new Set(graph.main).size!==graph.main.length||!dense(graph.links,l=>dense(l,i=>Number.isInteger(i)&&graph.points[i])&&l.length===2&&l[0]!==l[1])||!graph.main.slice(1).every((v,i)=>graph.links[i]?.[0]===graph.main[i]&&graph.links[i]?.[1]===v)||!rural&&!graph.main.includes(graph.plaza)||!rural&&!point(graph.plazaCenter??graph.points[graph.plaza])||!(rural?[graph.widthMain]:[graph.widthMain,graph.widthBranch]).every(v=>Number.isFinite(v)&&v>0))return fail('invalid_graph');
   if(!rural){
   const links=new Set(graph.links.map(l=>[...l].sort((a,b)=>a-b).join(':')));if(links.size!==graph.links.length)return fail('invalid_graph');const connected=new Set([graph.main[0]]);for(let i=0;i<graph.points.length;i++)for(const [a,b] of graph.links)if(connected.has(a)||connected.has(b)){connected.add(a);connected.add(b);}if(connected.size!==graph.points.length)return fail('invalid_graph');
   }
   if(!dense(required,s=>s&&typeof s.id==='string'&&s.id!=='home'&&(s.preferredType===undefined||typeof s.preferredType==='string')&&(s.fallback===undefined||typeof s.fallback==='boolean'))||new Set(required.map(s=>s.id)).size!==required.length||!kits||typeof kits!=='object')return fail('invalid_catalog');
   if(typeof fillExtra!=='boolean'||!Number.isSafeInteger(maxLots)||maxLots<Math.max(required.length,targets.reduce((a,b)=>a+b,0))||maxLots>512)return fail('invalid_capacity');
   const ids=[...required.map(s=>s.id),'home'];if(ids.some(k=>!Object.hasOwn(kits,k)||!dense(kits[k],Number.isFinite)||kits[k].length!==4||kits[k][0]>=0||kits[k][1]<=0||kits[k][2]>=0||kits[k][3]<=0))return fail('invalid_footprints');
   if(rural && (!nativeKits || typeof nativeKits!=='object' || Array.isArray(nativeKits) ||
      ids.some(k=>!Object.hasOwn(nativeKits,k)||!validVillaKit(nativeKits[k]))))return fail('invalid_native_kits');
   const to=p=>p.map(v=>(v-.5)*scale),norm=p=>p.map(v=>v/scale+.5),roads=graph.links.map(([a,b],i)=>({a:to(graph.points[a]),b:to(graph.points[b]),width:i<graph.main.length-1?graph.widthMain:graph.widthBranch,i}));
   if(roads.some(r=>Math.hypot(r.a[0]-r.b[0],r.a[1]-r.b[1])<1e-8))return fail('invalid_graph');
   const segments=p=>p.slice(1).map((b,i)=>[p[i],b]);function contains(poly,p){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]),on=(p,a,b)=>Math.abs(cross(a,b,p))<1e-8&&p[0]>=Math.min(a[0],b[0])-1e-8&&p[0]<=Math.max(a[0],b[0])+1e-8&&p[1]>=Math.min(a[1],b[1])-1e-8&&p[1]<=Math.max(a[1],b[1])+1e-8,intersects=(a,b,c,d)=>on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b)||cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0;
  const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]),dist=(p,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz);};
  function overlap(a,b){for(const [p,q] of [...edges(a),...edges(b)]){const axis=[q[1]-p[1],p[0]-q[0]],x=a.map(v=>v[0]*axis[0]+v[1]*axis[1]),y=b.map(v=>v[0]*axis[0]+v[1]*axis[1]);if(Math.max(...x)<Math.min(...y)-1e-8||Math.max(...y)<Math.min(...x)-1e-8)return false;}return true;}
  const rect=(x,z,yaw,bb)=>{const c=Math.cos(yaw),s=Math.sin(yaw);return [[bb[0],bb[2]],[bb[1],bb[2]],[bb[1],bb[3]],[bb[0],bb[3]]].map(([u,v])=>[x+u*c+v*s,z+v*c-u*s]);};
  const roadBox=(a,b,half)=>{const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len*half,nz=dx/len*half;return [[a[0]+nx,a[1]+nz],[b[0]+nx,b[1]+nz],[b[0]-nx,b[1]-nz],[a[0]-nx,a[1]-nz]];};
  const walls=geo.walls.flatMap(o=>segments(o.points.map(to))),plaza=rural?null:to(graph.plazaCenter??graph.points[graph.plaza]),districts=geo.districts.map(d=>d.polygon.map(to)),protectedPolys=(geo.protectedAreas||[]).map(p=>p.map(to));
  const touchesDisk=(poly,center,radius)=>contains(poly,center)||edges(poly).some(([a,b])=>dist(center,a,b)<=radius);
  const roadBuffers=rural && roads.map(r=>roadBox(r.a,r.b,r.width/2+.999));
  function accessBoxes(path){
   return segments(path).map(([a,b])=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const ux=dx/len,uz=dz/len;
    return roadBox([a[0]-ux,a[1]-uz],[b[0]+ux,b[1]+uz],1);
   });
  }
  let attempts=0, exhausted=false;
  const count={},rejected={};
  function candidates(kind){
   const out=[],bb=kits[kind].slice();
   const envelope=rural ? bb.map((v,i)=>v+(i%2?1:-1)*rural.padMargin) : bb;
   for(const road of roads){
    const dx=road.b[0]-road.a[0],dz=road.b[1]-road.a[1],len=Math.hypot(dx,dz),n=Math.max(1,Math.floor(len/spacing));
    for(let j=0;j<n;j++){
     const f=.5+(j-(n-1)/2)*spacing/len;
     if(f<=0||f>=1)continue;
     const at=[road.a[0]+dx*f,road.a[1]+dz*f];
     for(const side of [-1,1]){
      const nx=side*-dz/len,nz=side*dx/len,offset=envelope[3]+road.width/2+1;
      const x=at[0]+nx*offset,z=at[1]+nz*offset,yaw=Math.atan2(-nx,-nz);
      const foot=rect(x,z,yaw,envelope),front=[x-nx*bb[3],z-nz*bb[3]];
      const entry=rural && villaEntry(nativeKits[kind],x,z,yaw,envelope,at);
      const access=rural?accessBoxes(entry.path):[roadBox(front,at,1)];
      const di=districts.findIndex(p=>foot.every(v=>contains(p,v)));
      const reject=why=>rejected[why]=(rejected[why]||0)+1;
   if(di<0){reject('district');continue;}const rule=required.find(s=>s.id===kind);if(rule&&!rule.fallback&&rule.preferredType&&geo.districts[di].type!==rule.preferredType){reject('serviceDistrict');continue;}
   if(walls.some(([a,b])=>edges(foot).some(([c,d])=>intersects(a,b,c,d))||access.some(box=>edges(box).some(([c,d])=>intersects(a,b,c,d))))){reject('wall');continue;}
   if(rural){
    if(touchesDisk(foot,rural.core,5)||access.some(box=>touchesDisk(box,rural.core,5))){reject('core');continue;}
    // Los discos cierran los huecos entre cajas en los codos de la vía.
    if(roadBuffers.some(box=>overlap(foot,box)) ||
       graph.points.some(p=>touchesDisk(foot,to(p),2.499)) ||
       roads.some(r=>{
        // Los tramos colineales contiguos comparten la misma franja de enlace.
        if(r.i===road.i || (Math.abs(cross(road.a,road.b,r.a))<1e-8 &&
           Math.abs(cross(road.a,road.b,r.b))<1e-8))return false;
        const strip=roadBox(r.a,r.b,r.width/2);
        return access.some(box=>overlap(box,strip)||touchesDisk(box,r.a,r.width/2)||touchesDisk(box,r.b,r.width/2));
       })){reject('road');continue;}
   }else if(contains(foot,plaza)||edges(foot).some(([a,b])=>dist(plaza,a,b)<8)||edges(access[0]).some(([a,b])=>dist(plaza,a,b)<3)){reject('plaza');continue;}
   if(!rural&&roads.some(r=>overlap(foot,roadBox(r.a,r.b,r.width/2+.999)))){reject('road');continue;}
    if(protectedPolys.some(p=>overlap(foot,p)||access.some(box=>overlap(box,p)))){reject('protected');continue;}
   if(rural && (exhausted || ++attempts>candidateBudget)){exhausted=true;return [];}
   let certificate;
   try{
    if(!rural && clearCorridor([norm(front),norm(at)],scale,{widthMain:2,approachMeters:0})!==true){reject('nativeAccess');continue;}
    if(rural){
     if(!segments(entry.path).every(([a,b],i)=>clearCorridor([norm(a),norm(b)],scale,
       {widthMain:i===0?entry.width:entry.doorWidth,approachMeters:0})===true)){reject('nativeAccess');continue;}
     certificate=villaCertificate(certifyLot,{kind,x,z,yaw,foot:foot.map(p=>p.slice()),
       footprintMeters:bb.slice(),envelope:envelope.slice(),access:entry.path.map(p=>p.slice()),
       width:entry.width,doorWidth:entry.doorWidth,link:road.i},entry);
     if(!certificate){reject('foundation');continue;}
    }
   }catch(error){
    if(!rural)throw error;
    reject('nativeError');continue;
   }
   const accessInfo={link:road.i,point:norm(at)};
   if(rural)Object.assign(accessInfo,{path:entry.path,width:entry.width,doorWidth:entry.doorWidth});
   out.push({...certificate,kind,footprintMeters:bb,district:di,position:norm([x,z]),yaw,radius:Math.max(...envelope.map(Math.abs))/scale,access:accessInfo,foot,accessBox:access,compact:false,type:geo.districts[di].type});}}}count[kind]=out.length;return out;}

   let pool;try{pool=Object.fromEntries(ids.map(k=>[k,candidates(k)]));}catch{return fail('clearance_error');}
   if(exhausted)return fail('candidate_budget');
   const fits=(a,b)=>!overlap(a.foot,b.foot)&&!a.accessBox.some(box=>overlap(box,b.foot))&&
     !b.accessBox.some(box=>overlap(box,a.foot))&&(!rural||!a.accessBox.some(box=>b.accessBox.some(other=>overlap(box,other))));
   const all=Object.values(pool).flat(),size=all.length;if(candidateBudget!==undefined&&(!Number.isSafeInteger(candidateBudget)||candidateBudget<1||candidateBudget>2048||size>candidateBudget))return fail('candidate_budget');const idx=new WeakMap(all.map((lot,i)=>[lot,i])),memo=size<=2048?new Uint8Array(size*size):null;const compatible=memo?(a,b)=>{const i=idx.get(a),j=idx.get(b),k=i*size+j,v=memo[k];if(v)return v===1;const yes=fits(a,b);memo[k]=memo[j*size+i]=yes?1:2;return yes;}:fits;
   const service=required.map(s=>s.id).sort((a,b)=>pool[a].length-pool[b].length),rank=(id,lot)=>required.find(s=>s.id===id)?.preferredType===geo.districts[lot.district].type?0:1;
   for(const id of service)pool[id].sort((a,b)=>rank(id,a)-rank(id,b));
   const countBy=lots=>{const counts=targets.map(()=>0);for(const lot of lots)if(!rural||lot.kind==='home')counts[lot.district]++;return counts},quality=lots=>{const counts=countBy(lots);return [lots.filter(l=>l.kind!=='home').length,counts.reduce((s,c,i)=>s+Math.min(c,targets[i]),0),lots.filter(l=>l.kind!=='home'&&rank(l.kind,l)===0).length,lots.length];};
   let best=[],bestRank=quality(best),visits=0;const better=q=>q.some((x,i)=>x!==bestRank[i]&&q.slice(0,i).every((v,j)=>v===bestRank[j])&&x>bestRank[i]);
   function search(selected,i){if(++visits>20000)return;if(i===service.length){const next=[...selected],used=countBy(next);for(const h of pool.home)if(next.length<maxLots&&used[h.district]<targets[h.district]&&next.every(o=>compatible(h,o))){next.push(h);used[h.district]++;}if(fillExtra)for(const h of pool.home)if(next.length<maxLots&&!next.includes(h)&&next.every(o=>compatible(h,o)))next.push(h);const q=quality(next);if(better(q)){best=next;bestRank=q;}return;}
    for(const lot of pool[service[i]])if(selected.length<maxLots&&selected.every(o=>compatible(lot,o))){search([...selected,lot],i+1);if(bestRank[0]===required.length&&bestRank[1]===targets.reduce((a,b)=>a+b,0)&&bestRank[2]===service.filter(id=>pool[id].some(l=>rank(id,l)===0)).length)return;}if(!pool[service[i]].length||bestRank[0]<required.length)search(selected,i+1);
   }
   search([],0);const buildings=best.map(({kind,foot,accessBox,foundationMark,footprintMeters,...b})=>({...b,footprintMeters:Object.freeze(footprintMeters.slice()),...(kind!=='home'?{service:kind}:{})}));
   const foundationMarks=rural?best.map(lot=>lot.foundationMark):undefined;
   const districtDeficits=countBy(best).map((count,i)=>({district:i,count,target:targets[i],missing:Math.max(0,targets[i]-count)})).filter(d=>d.missing),services=required.filter(s=>!buildings.some(b=>b.service===s.id)).map(s=>s.id);
   return {buildings,...(rural?{foundationMarks}:{}),reason:services.length?'service_deficit':districtDeficits.length?'district_deficit':null,deficits:{services,districts:districtDeficits},candidateCounts:count,rejected,visits};
  }


  // Geometría en metros. La caja solo descarta obstáculos lejanos, también
  // comprobamos contención cuando no hay intersección entre los bordes.
  function gardenShape(points,margin=0,closed=false) {
    const xs=points.map(p=>p[0]), zs=points.map(p=>p[1]);
    return {points,margin,closed,edges:segments(closed?[...points,points[0]]:points),
      bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]};
  }

  function gardenConflict(shape,other) {
    const [x,z,u,v]=shape.bounds, [a,b,c,d]=other.bounds;
    const gap=shape.margin+other.margin-1e-8;
    if (u+gap<=a || v+gap<=b || c+gap<=x || d+gap<=z) return false;
    return (shape.closed && contains(shape.points,other.points[0])) ||
      (other.closed && contains(other.points,shape.points[0])) ||
      shape.edges.some(([p,q])=>other.edges.some(([r,s])=>segmentDistance(p,q,r,s)<gap));
  }

  function gardenTerrain([x,z],size,heightAt) {
    const row=[];
    for (let j=0;j<=size;j++) {
      for (let i=0;i<=size;i++) {
        const h=heightAt(x+i,z+j);
        if (!Number.isFinite(h)) throw new Error('invalid_height');
        if ((i && Math.abs(h-row[i-1])>.12+1e-9) || (j && Math.abs(h-row[i])>.12+1e-9)) return false;
        row[i]=h;
      }
    }
    return true;
  }

  function gardenApproach(from,to,distance,heightAt) {
    const steps=Math.ceil(distance*2);
    let previous;
    for (let i=0;i<=steps;i++) {
      const t=i/steps;
      const h=heightAt(from[0]+(to[0]-from[0])*t,from[1]+(to[1]-from[1])*t);
      if (!Number.isFinite(h)) throw new Error('invalid_height');
      if (i && Math.abs(h-previous)>.12*distance/steps+1e-9) return false;
      previous=h;
    }
    return true;
  }

  function reservePublicGarden(result,options) {
    const fail=reason=>({ok:false,reason});
    try {
      const {key,scale,geometry,buildings}=result;
      const {type,template,footprints,heightAt,clearFootprint,clearCorridor}=options;
      const graph=geometry?.roadGraph;
      if (geometry?.blocked===true) return fail('blocked_geometry');
      if (!['pueblo','ciudad'].includes(type) || template!==false || !graph) return fail('unsupported_layout');
      const positive=n=>Number.isFinite(n) && n>0;
      const valid=(list,test)=>Array.isArray(list) && [...list].every(test);
      if (typeof key!=='string' || !key.trim() || !positive(scale) || !Array.isArray(buildings) ||
          !footprints || typeof footprints!=='object' ||
          ![heightAt,clearFootprint,clearCorridor].every(fn=>typeof fn==='function')) return fail('invalid_input');
      const to=p=>p.map(n=>(n-.5)*scale), norm=p=>p.map(m=>m/scale+.5);
      const {walls,landmarks=[],gates=[],water=[],bridges=[]}=geometry;
      if (walls?.length!==1 || !valid(walls[0].points,roadPoint)) return fail('unsupported_wall');
      const ring=walls[0].points.map(to);
      if (ring.length===5 && !roadDistance(ring[0],ring[4])) ring.pop();
      const [left,top,right,bottom]=gardenShape(ring).bounds;
      if (ring.length!==4 || new Set(ring.map(p=>p.join(','))).size!==4 ||
          segments([...ring,ring[0]]).some(([a,b])=>a[0]!==b[0] && a[1]!==b[1])) return fail('unsupported_wall');

      const {points,links,main,widthMain,widthBranch}=graph;
      const index=i=>Number.isInteger(i) && i>=0 && i<points.length;
      if (!valid(points,roadPoint) || !valid(main,index) || main.length<2 || new Set(main).size!==main.length ||
          !valid(links,l=>valid(l,index) && l.length===2 && roadDistance(points[l[0]],points[l[1]])*scale>1e-8) ||
          !positive(widthMain) || !positive(widthBranch) ||
          (graph.plaza!==undefined && !index(graph.plaza))) return fail('invalid_graph');
      const pair=(i,j)=>i<j?i+','+j:j+','+i;
      const trunk=new Set(segments(main).map(([i,j])=>pair(i,j)));
      const roads=links.map(([i,j],link)=>{
        const width=trunk.has(pair(i,j))?widthMain:widthBranch;
        return {...gardenShape([to(points[i]),to(points[j])],width/2),link};
      });
      const pairs=new Set(links.map(([i,j])=>pair(i,j)));
      if (pairs.size!==links.length || [...trunk].some(k=>!pairs.has(k))) return fail('invalid_graph');
      const neighbors=points.map(()=>[]);
      for (const [i,j] of links) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
      const connected=new Set([main[0]]);
      for (const i of connected) {
        for (const j of neighbors[i]) connected.add(j);
      }
      if (connected.size!==points.length) return fail('invalid_graph');

      const obstacles=[];
      const site=(p,r)=>obstacles.push(gardenShape(box(p[0]-r,p[1]-r,2*r,2*r),1,true));
      const center=graph.plazaCenter??points[graph.plaza]??landmarks.find(l=>l.type==='plaza')?.position;
      if (center!==undefined && !roadPoint(center)) return fail('invalid_plaza');
      const plaza=center && to(center);
      if (plaza) site(plaza,9);
      for (const l of [...landmarks,...gates]) {
        if (!roadPoint(l.position) || (l.radius!==undefined && (!Number.isFinite(l.radius) || l.radius<0))) return fail('invalid_site');
        const civic=['plaza','mercado','market'].includes(l.type);
        site(to(l.position),Math.max(civic?9:4,(l.radius??0)*scale));
      }
      for (const w of water) {
        if (!valid(w.polygon,roadPoint) || w.polygon.length<3) return fail('invalid_water');
        obstacles.push(gardenShape(w.polygon.map(to),1,true));
      }
      for (const bridge of bridges) {
        if (!valid(bridge.points,roadPoint) || bridge.points.length<2 ||
            !positive(bridge.width??widthMain)) return fail('invalid_bridge');
        obstacles.push(gardenShape(bridge.points.map(to),(bridge.width??widthMain)/2+1));
      }
      for (const lot of buildings) {
        const kind=lot.service??'home', kit=footprints[kind];
        if (!roadPoint(lot.position) || !roadPoint(lot.access?.point) || !Number.isFinite(lot.yaw) ||
            (lot.radius!==undefined && (!Number.isFinite(lot.radius) || lot.radius<0)) ||
            !Object.hasOwn(footprints,kind) || !valid(kit,Number.isFinite) || kit.length!==4 ||
            kit[0]>=kit[1] || kit[2]>=kit[3]) return fail('invalid_lot');
        const {link,point}=lot.access;
        if (!Number.isInteger(link) || link<0 || link>=links.length) return fail('invalid_lot');
        const [from,end]=links[link];
        if (project(point,points[from],points[end]).d>1e-8) return fail('invalid_lot');
        const [x,z]=to(lot.position), c=Math.cos(lot.yaw), s=Math.sin(lot.yaw);
        const corners=box(kit[0],kit[2],kit[1]-kit[0],kit[3]-kit[2])
          .map(([u,v])=>[x+u*c+v*s,z+v*c-u*s]);
        if (!corners.flat().every(Number.isFinite)) return fail('invalid_lot');
        obstacles.push(gardenShape(corners,1,true),gardenShape([[x,z],to(lot.access.point)],1.5));
      }

      // Centros anclados al perímetro. Ordenar antes de consultar la geometría nativa.
      for (const size of [20,18,16]) {
        const inset=size/2+3, candidates=[];
        if ((right-left)*(bottom-top)>4*65536) return fail('candidate_budget');
        for (let x=left+inset;x<=right-inset+1e-8;x+=2) {
          for (let z=top+inset;z<=bottom-inset+1e-8;z+=2) {
            const square=gardenShape(box(x-size/2,z-size/2,size,size),0,true);
            if (roads.some(r=>gardenConflict({...square,margin:1},r)) ||
                obstacles.some(o=>gardenConflict(square,o))) continue;
            const position=[x,z], penalty=plaza?.length ? .25*roadDistance(position,plaza) : 0;
            for (const [entryIndex,[a,b]] of square.edges.entries()) {
              const entry=[(a[0]+b[0])/2,(a[1]+b[1])/2];
              let nearest;
              for (const {points:[p,q],link} of roads) {
                const {t,d}=project(entry,p,q);
                if (nearest && d>=nearest.distance-1e-8) continue;
                const point=[p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])];
                nearest={link,point,distance:d};
              }
              const {link,point,distance}=nearest;
              if (distance<1-1e-8 || distance>18+1e-8 || project(position,entry,point).t>0) continue;
              const path=gardenShape([entry,point],1);
              if (roads.some(r=>r.link!==link && gardenConflict(path,r)) ||
                  obstacles.some(o=>gardenConflict(path,o))) continue;
              candidates.push({square,position,entry,entryIndex,link,point,distance,score:distance+penalty});
            }
          }
        }
        candidates.sort((a,b)=>a.score-b.score || a.position[0]-b.position[0] ||
          a.position[1]-b.position[1] || a.link-b.link || a.entryIndex-b.entryIndex);
        let previous,clear;
        for (const {square,position,entry,link,point,distance} of candidates.slice(0,256)) {
          if (square!==previous) {
            previous=square;
            clear=clearFootprint({bounds:[...square.bounds],marginMeters:1});
            if (typeof clear!=='boolean') return fail('invalid_clearance');
            if (clear) clear=gardenTerrain(square.bounds,size,heightAt);
          }
          if (!clear || !gardenApproach(entry,point,distance,heightAt)) continue;
          const open=clearCorridor({from:[...entry],to:[...point],widthMeters:2});
          if (typeof open!=='boolean') return fail('invalid_clearance');
          if (!open) continue;
          return {ok:true,garden:{id:'jardin-publico:'+key,type:'jardin',name:'Jardín público',
            position:norm(position),polygon:square.points.map(norm),boundsMeters:square.bounds,
            areaM2:size*size,entry:norm(entry),access:{link,point:norm(point),widthMeters:2}}};
        }
      }
      return fail('no_reservation');
    } catch {
      return fail('garden_error');
    }
  }

  function draftDistricts(base){
  const g=base?.geometry;if(!g||g.gates?.length!==2||g.water?.length)return {reason:'unsupported_geometry'}; const [a,b]=g.gates.map(x=>x.position),vx=b[0]-a[0],vz=b[1]-a[1],len=Math.hypot(vx,vz),dx=vx/len,dz=vz/len;
  const market=g.landmarks.find(l=>l.type==='mercado')?.position,plaza=g.landmarks.find(l=>l.type==='plaza')?.position;
  if(g.gates.length!==2||!market||!plaza||len<=0||g.water?.length)return {reason:'unsupported_geometry'};
  const m=((market[0]-a[0])*-dz+(market[1]-a[1])*dx)>0?1:-1,pt=((plaza[0]-a[0])*dx+(plaza[1]-a[1])*dz)/len;
  if(pt<.28||pt>.56)return {reason:'plaza_outside_supported_band'};
  const at=(u,v)=>[a[0]+len*(dx*v-dz*(u-.5)*m),a[1]+len*(dz*v+dx*(u-.5)*m)];
  const zone=(id,type,name,u0,u1,v0,v1)=>({id,type,name,semanticKind:'district',density:.65,polygon:[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>at(u,v))});
  const districts=[
    zone('mercado','mercado','Barrio del mercado',.515,.94,pt-.17,pt+.16),
    zone('residencial-entrada','residencial','Barrio de entrada',.515,.94,.06,pt-.17),
    zone('residencial-norte','residencial','Barrio norte',.06,.485,.06,pt),
    zone('residencial-sur-oeste','residencial','Barrio sur oeste',.515,.94,pt+.16,.94),
    zone('residencial-sur-este','residencial','Barrio sur este',.06,.485,pt,.72),
    zone('artesanal','artesanal','Barrio artesano',.06,.485,.72,.94)];
  const wall=g.walls[0]?.points?.slice(0,-1);
  if(!wall||!districts.every(d=>d.polygon.every(v=>contains(wall,v))))return {reason:'district_outside_wall'};
  const tally=type=>base.buildings.filter(b=>g.districts[b.district]?.type===type&&!b.compact).length;
  const r=tally('residencial');if(r<4)return {reason:'residential_minimum'};
  const split=Array.from({length:4},(_,i)=>Math.floor(r/4)+(i<r%4?1:0));
  const targets=[tally('mercado'),...split,tally('artesanal')];
  const buildings=[];let k=0;
  for(const [i,n] of targets.entries())for(let j=0;j<n;j++)buildings.push({...base.buildings[k++],district:i});
  const half=5/base.scale,[x,z]=plaza;
  const semanticAreas=[{id:'plaza',name:g.landmarks.find(l=>l.type==='plaza').name??'Plaza',semanticKind:'landmark',priority:10,polygon:[[x-half,z-half],[x+half,z-half],[x+half,z+half],[x-half,z+half]]}];
  return {reason:null,targets,base:{...base,geometry:{...g,districts,semanticAreas},buildings}};
}

  // Reject collinear overlapping streets and crossings not represented by a shared node.
  function checkedStreetGraph(graph,scale,sampler,clearCorridor,maxGrade=.18) {
    if(!graph||!Array.isArray(graph.points)||!Array.isArray(graph.links))return false;
    const eps=1e-8,points=graph.points,links=graph.links,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const on=(p,a,b)=>Math.abs(cross(a,b,p))<eps&&p[0]>=Math.min(a[0],b[0])-eps&&p[0]<=Math.max(a[0],b[0])+eps&&p[1]>=Math.min(a[1],b[1])-eps&&p[1]<=Math.max(a[1],b[1])+eps;
    for(let j=0;j<links.length;j++){
      const [i,k]=links[j],a=points[i],b=points[k],len=dist(a,b)*scale;
      if(!Number.isFinite(len)||len<eps)return false;
      const width=j<graph.main.length-1?graph.widthMain:graph.widthBranch;
      if(!Number.isFinite(routeCost([a,b],sampler,scale))||clearCorridor([a,b],scale,{widthMain:width,approachMeters:0})!==true)return false;
      const n=Math.ceil(len/.25),xy=p=>p.map(x=>(x-.5)*scale);let y=sampler.ground(...xy(a))?.y;
      for(let h=1;h<=n;h++){const t=h/n,p=a.map((v,d)=>v+(b[d]-v)*t),z=sampler.ground(...xy(p))?.y;if(!Number.isFinite(y)||!Number.isFinite(z)||Math.abs(z-y)/(len/n)>maxGrade+eps)return false;y=z;}
      for(let h=0;h<j;h++){const [u,v]=links[h],c=points[u],d=points[v],shared=[i,k].filter(x=>x===u||x===v);
        if(shared.length>1)return false;
        if(shared.length===1){const common=points[shared[0]],e=i===shared[0]?b:a,f=u===shared[0]?d:c;if(Math.abs(cross(common,e,f))<eps&&((e[0]-common[0])*(f[0]-common[0])+(e[1]-common[1])*(f[1]-common[1]))>eps)return false;}
        else if(on(a,c,d)||on(b,c,d)||on(c,a,b)||on(d,a,b)||cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return false;
      }
    }return true;
  }
  function marketLayout(landmark,plazaCenter,scale) {
    const meters=p=>p.map(v=>(v-.5)*scale), norm=p=>p.map(v=>v/scale+.5);
    const [x,z]=meters(landmark), [px,pz]=meters(plazaCenter), dx=px-x,dz=pz-z;
    const square=gardenShape(box(x-10,z-10,20,20),0,true);
    const axis=Math.abs(dx)>=Math.abs(dz)?0:1, tangent=1-axis, sign=Math.sign(axis===0?dx:dz);
    const at=(depth,offset)=>axis===0?[x+sign*depth,z+offset]:[x+offset,z+sign*depth];
    function entrance(depth,side){
      const offset=6*side, from=at(depth,offset), to=at(7,offset);
      const edge=(p,delta)=>{
        const corner=[...p];
        corner[tangent]+=delta;
        return corner;
      };
      return {from,to,strip:gardenShape([edge(to,-1),edge(from,-1),edge(from,1),edge(to,1)],0,true)};
    }
    return {meters,norm,x,z,square,tangent,entrance};
  }

  // Generar en orden permite parar al primer trazado que también cumpla el cupo de solares.
  function* reserveMarketBeforeLots(geometry,graph,scale,sampler,clearCorridor,maxGrade) {
    const markets=geometry.landmarks.filter(l=>l.type==='mercado');
    const districts=geometry.districts.filter(d=>d.type==='mercado');
    if(markets.length!==1 || districts.length!==1 || !roadPoint(markets[0].position) ||
       !roadPoint(graph.plazaCenter)) return 'invalid_market_site';
    const market=markets[0], landmark=[...market.position];
    const {meters,norm,x,z,square,tangent,entrance}=marketLayout(landmark,graph.plazaCenter,scale);
    const polygon=square.points.map(norm), ring=roadPerimeter(geometry.walls);
    const walls=geometry.walls.flatMap(w=>segments(w.points.map(meters)));
    const touches=([a,b],shape)=>contains(shape.points,a) ||
      shape.edges.some(([p,q])=>segmentDistance(a,b,p,q)<=1e-8);
    const district=districts[0].polygon;
    if(!ring || !polygon.every(p=>roadPoint(p)&&contains(district,p)&&contains(ring,p)) ||
       segments([...district,district[0]].map(meters)).some(edge=>touches(edge,square)) ||
       walls.some(edge=>touches(edge,square))) return 'market_outside_boundary';

    const sites=[...geometry.landmarks.filter(l=>l!==market),...geometry.gates].map(site=>({
      point:meters(site.position), radius:Math.max(site.type==='plaza'?8:site.type?6:5,(site.radius??0)*scale)
    }));
    const blocked=shape=>sites.some(({point,radius})=>contains(shape.points,point) ||
      shape.edges.some(([a,b])=>project(point,a,b).d<=radius));
    const points=graph.points.map(meters);
    const roads=graph.links.map(([a,b],i)=>gardenShape([points[a],points[b]],
      (i<graph.main.length-1?graph.widthMain:graph.widthBranch)/2));
    if(blocked(square) || roads.some(r=>gardenConflict(square,r))) return 'market_obstructed';

    const heights=[];
    for(let j=0;j<=10;j++) for(let i=0;i<=10;i++){
      const u=x-10+2*i,v=z-10+2*j;
      if(sampler.water(u,v)!==-Infinity) return 'market_water';
      const ground=sampler.ground(u,v), n=ground?.n;
      const grade=sampler.grade ? sampler.grade(u,v) : ground?.grade ??
        (n?.[1]>0 ? Math.hypot(n[0],n[2])/n[1] : NaN);
      if(!Number.isFinite(ground?.y) || !Number.isFinite(grade) || grade<0 || grade>.12 ||
         (i && Math.abs(ground.y-heights[i-1])>.24+1e-9) ||
         (j && Math.abs(ground.y-heights[i])>.24+1e-9)) return 'market_grade';
      heights[i]=ground.y;
    }

    const center=meters(landmark), first=points.length, link=graph.links.length;
    function nearest(node,side) {
      return points.map((p,i)=>({i,d:roadDistance(p,node)}))
        .filter(({i})=>side*(points[i][tangent]-center[tangent])>10+1e-8)
        .sort((a,b)=>a.d-b.d || a.i-b.i).slice(0,3);
    }
    for(const gap of [3.5,4.5,5.5]){
      const entrances=[-1,1].map(side=>entrance(10+gap,side));
      const nodes=entrances.map(e=>e.from), strips=entrances.map(e=>e.strip);
      if(strips.some(strip=>!strip.points.every(p=>contains(ring,norm(p))) || blocked(strip) ||
         walls.some(edge=>touches(edge,strip)) || roads.some(r=>gardenConflict(strip,r)))) continue;
      const access=entrances.map(({from,to},i)=>({from:norm(from),to:norm(to),widthMeters:2,link:link+2*i}));
      if(!access.every(({from,to})=>clearCorridor([[...from],[...to]],scale,{widthMain:2,approachMeters:0})===true)) continue;
      const accessExclusions=strips.map(strip=>strip.points.map(norm));
      const marketReserve={type:'mercado',landmark,polygon,access,accessExclusions};
      const protectedAreas=[...(geometry.protectedAreas??[]),polygon,...accessExclusions];
      const left=nearest(nodes[0],-1), right=nearest(nodes[1],1);
      for(const a of left) for(const b of right){
        const path=[points[a.i],...nodes,points[b.i]];
        if(segments(path).some(edge=>gardenConflict(square,gardenShape(edge,graph.widthBranch/2)) ||
           walls.some(w=>segmentDistance(...edge,...w)<=1e-8))) continue;
        const next=structuredClone(graph);
        next.points.push(...nodes.map(norm));
        next.links.push([a.i,first],[first,first+1],[first+1,b.i]);
        if(!checkedStreetGraph(next,scale,sampler,clearCorridor,maxGrade)) continue;
        yield {graph:next,geometry:{...geometry,protectedAreas,marketReserve}};
      }
    }
    return 'no_safe_market_access';
  }

  function repairDistrictBranches(source,geo,missing,scale,sampler,clearCorridor,maxGrade) {
    let g=structuredClone(source);const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),added=[];
    for(const i of [...new Set(missing)].slice(0,2)){
      const poly=geo.districts[i].polygon,target=[0,1].map(k=>poly.reduce((s,p)=>s+p[k],0)/poly.length);
      const choices=g.main.slice(1).map((v,j)=>{const a=g.points[g.main[j]],b=g.points[v],t=Math.max(0,Math.min(1,((target[0]-a[0])*(b[0]-a[0])+(target[1]-a[1])*(b[1]-a[1]))/dist(a,b)**2)),from=a.map((p,k)=>p+(b[k]-p)*t);return{from,j,t,cost:dist(from,target)}}).sort((a,b)=>a.cost-b.cost);
      for(const v of choices){if(v.cost*scale<10)continue;
        const next=structuredClone(g),prev=next.links.slice(next.main.length-1),idx=v.t<1e-8?next.main[v.j]:v.t>1-1e-8?next.main[v.j+1]:next.points.push(v.from)-1;
        if(v.t>1e-8&&v.t<1-1e-8)next.main.splice(v.j+1,0,idx);
        const end=next.points.push(target)-1;next.links=[...next.main.slice(1).map((x,j)=>[next.main[j],x]),...prev,[idx,end]];
        if(!checkedStreetGraph(next,scale,sampler,clearCorridor,maxGrade))continue;
        g=next;added.push({district:i,meters:v.cost*scale});break;
      }
    }return {graph:g,added};
  }

  function validatedMarketSite(geometry,scale,clearCorridor){
    const {marketReserve:market,roadGraph:graph,protectedAreas:areas}=geometry;
    const exact=(a,n)=>Array.isArray(a)&&a.length===n;
    const same=(a,b)=>roadPoint(a)&&roadPoint(b)&&a[0]===b[0]&&a[1]===b[1];
    const matches=(poly,expected)=>exact(poly,4)&&expected.every((p,i)=>same(poly[i],p));
    const sites=geometry.landmarks.filter(l=>l.type==='mercado');
    if(market?.type!=='mercado'||sites.length!==1||!same(market.landmark,sites[0].position)||
       !roadPoint(graph.plazaCenter)||!exact(market.access,2)||!exact(market.accessExclusions,2)||
       !Array.isArray(areas)||areas.length<3)return null;
    const {norm,square,entrance}=marketLayout(market.landmark,graph.plazaCenter,scale);
    const polygon=square.points.map(norm);
    if(!matches(market.polygon,polygon)||!matches(areas.at(-3),polygon))return null;
    const [left,right]=market.access;
    if(left?.link===right?.link)return null;
    // Ambos accesos deben corresponder al mismo trazado nativo, incluidas sus franjas de 2 m.
    const valid=[13.5,14.5,15.5].some(depth=>[-1,1].every((side,i)=>{
      const a=market.access[i], expected=entrance(depth,side);
      if(a?.widthMeters!==2||!same(a.from,norm(expected.from))||!same(a.to,norm(expected.to))||
         !Number.isSafeInteger(a.link)||a.link<0||a.link>=graph.links.length)return false;
      const link=graph.links[a.link], strip=expected.strip.points.map(norm);
      return exact(link,2)&&link.some(k=>same(graph.points[k],a.from))&&
        matches(market.accessExclusions[i],strip)&&matches(areas[areas.length-2+i],strip);
    }));
    if(!valid||!market.access.every(({from,to})=>
      clearCorridor([[...from],[...to]],scale,{widthMain:2,approachMeters:0})===true))return null;
    return sites[0];
  }

  // M6B: bounded secondary loop growth, separate from accepted district draft.
  function coverageStreetDraft(d,node,options,sampler,required,maxGrade){
    const fallback=(reason,more={})=>({reason,retainsDistrictDraft:true,...more});
    const {coverageSamples:samples,protectedAreas:protectedInput=[],householdOccupancy:occupancy,maxLots:technicalCap}=options;
    const point=p=>Array.isArray(p)&&p.length===2&&[...p].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const convex=p=>Array.isArray(p)&&p.length>=3&&p.length<=16&&[...p].every(point)&&(()=>{const turns=p.map((a,i)=>cross(a,p[(i+1)%p.length],p[(i+2)%p.length]));if(!(turns.every(v=>v>1e-9)||turns.every(v=>v< -1e-9)))return false;const edges=segments([...p,p[0]]);for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++){if(j===i+1||i===0&&j===edges.length-1)continue;if(segmentDistance(...edges[i],...edges[j])<=1e-8)return false;}return true;})();
    if(!Array.isArray(samples)||!samples.length||samples.length>512||![...samples].every(point))return fallback('coverage_samples_required');
    if(!Array.isArray(protectedInput)||protectedInput.length>64||![...protectedInput].every(convex))return fallback('invalid_protected_areas');
    if(!Number.isSafeInteger(technicalCap)||technicalCap<required.length||technicalCap>512)return fallback('invalid_technical_cap');
    if(occupancy!==undefined&&(!Number.isFinite(occupancy)||occupancy<1||occupancy>20))return fallback('invalid_household_occupancy');
    const {roadGraph:g,marketReserve:market}=d.geometry,scale=options._coverageScale;
    const generic=structuredClone(protectedInput);
    let marketSite;
    if(options.marketReservation===true || Object.hasOwn(d.geometry,'marketReserve')){
      if(options.marketReservation!==true || !(marketSite=validatedMarketSite(d.geometry,scale,options.clearCorridor)))
        return fallback('invalid_market_reservation');
    }
    // Las franjas llegan hasta la calle existente y sólo excluyen solares.
    const roadProtected=marketSite?[...generic,market.polygon]:generic;
    const geometry={...d.geometry,protectedAreas:marketSite?[...roadProtected,...market.accessExclusions]:generic};
    if(g.points.length>64||geometry.districts.length>8)return fallback('coverage_budget');
    const to=p=>p.map(v=>(v-.5)*scale),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),distance=(p,a,b)=>project(p,a,b).d,
      on=(p,a,b)=>Math.abs(cross(a,b,p))<1e-8&&distance(p,a,b)<1e-8;
    const oldRoads=g.links.map(([a,b])=>[g.points[a],g.points[b]]);
    const nearSite=(poly,pos,radius)=>contains(poly,pos)||segments([...poly,poly[0]]).some(([a,b])=>project(pos,a,b).d<=radius/scale);
    for(const poly of roadProtected){
      if(geometry.gates.some(g=>nearSite(poly,g.position,5)))return fallback('protected_conflicts_gate');
      if(geometry.landmarks.some(l=>!(marketSite && poly===market.polygon && l===marketSite) &&
         nearSite(poly,l.position,l.type==='plaza'?8:6)))return fallback('protected_conflicts_landmark');
      for(const [i,[a,b]] of oldRoads.entries()){
        const width=i<g.main.length-1?g.widthMain:g.widthBranch,margin=(width/2+1)/scale;
        if(contains(poly,a)||contains(poly,b)||segments([...poly,poly[0]]).some(([p,q])=>segmentDistance(a,b,p,q)<=margin))return fallback('protected_conflicts_road');
      }
    }
    const sample=[],seen=new Set();let protectedCount=0;
    for(const p of samples){const k=p.join(':');if(seen.has(k))continue;seen.add(k);if(oldRoads.some(r=>distance(p,...r)*scale<=32))continue;const n=sampler.ground(...to(p))?.n;
      if(roadProtected.some(poly=>contains(poly,p))||sampler.water(...to(p))!==-Infinity||!n||n[1]<=0||Math.hypot(n[0],n[2])/n[1]>.12){protectedCount++;continue;}sample.push(p);}
    const housing=lots=>{const census=Number.isFinite(node.population)?Math.max(0,node.population):null,representedHomes=lots.filter(b=>!b.service).length,requiredHomes=census===null||occupancy===undefined?null:Math.ceil(census/occupancy);return {census,householdOccupancy:occupancy??null,requiredHomes,representedHomes,deficit:requiredHomes===null?null:Math.max(0,requiredHomes-representedHomes),technicalCap,occupancyStatus:requiredHomes===null?'occupancy_not_configured':'assumption_not_bed_capacity'};};
    if(!sample.length)return fallback('no_unserved_developable_samples',{protectedCount,housing:housing(d.buildings)});
    function leg(i,target){const a=g.points[i],meters=dist(a,target)*scale;if(meters<10||meters>90||g.links.some(([j,k])=>{const p=g.points[j],q=g.points[k];if(i===j||i===k)return Math.abs(cross(p,q,target))<1e-8&&on(target,p,q);return on(target,p,q)||on(p,a,target)||on(q,a,target)||cross(a,target,p)*cross(a,target,q)<0&&cross(p,q,a)*cross(p,q,target)<0;}))return null;
      const margin=(g.widthBranch/2+1)/scale;if(roadProtected.some(poly=>contains(poly,a)||contains(poly,target)||segments([...poly,poly[0]]).some(([p,q])=>segmentDistance(a,target,p,q)<=margin)))return null;
      const bits=sample.map(p=>distance(p,a,target)*scale<=32),gain=bits.filter(Boolean).length;return gain?{i,target,meters,bits,gain}:null;}
    const loops=[];let examined=0;
    for(const district of geometry.districts){const xs=district.polygon.map(p=>p[0]),zs=district.polygon.map(p=>p[1]);for(const u of [.25,.5,.75])for(const v of [.25,.5,.75]){
      const target=[Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*u,Math.min(...zs)+(Math.max(...zs)-Math.min(...zs))*v];if(!contains(district.polygon,target))continue;
      const legs=g.points.map((_,i)=>leg(i,target)).filter(Boolean).sort((a,b)=>b.gain-a.gain||a.meters-b.meters||a.i-b.i).slice(0,12);
      for(let i=0;i<legs.length;i++)for(let j=i+1;j<legs.length;j++){const a=legs[i],b=legs[j];examined++;if(dist(g.points[a.i],g.points[b.i])*scale<20||Math.abs(cross(g.points[a.i],target,g.points[b.i]))<1e-7)continue;
        const gain=a.bits.filter((v,k)=>v||b.bits[k]).length;if(gain>0)loops.push({a,b,target,gain,meters:a.meters+b.meters});}
    }}
    loops.sort((a,b)=>b.gain-a.gain||a.meters-b.meters||a.a.i-b.a.i||a.b.i-b.b.i);
    let tested=0,lastReason='no_safe_loop';
    for(const loop of loops.slice(0,3)){tested++;const graph=structuredClone(g),j=graph.points.push(loop.target)-1;graph.links.push([loop.a.i,j],[loop.b.i,j]);
      if(!checkedStreetGraph(graph,scale,sampler,options.clearCorridor,maxGrade))continue;
      const lots=selectLots({geometry,graph,scale,footprints:options.footprints,required,targets:d.targets,clearCorridor:options.clearCorridor,fillExtra:true,maxLots:technicalCap,candidateBudget:2048});
      if(lots.reason!==null||!required.every(s=>lots.buildings.some(b=>b.service===s.id))||!d.targets.every((n,i)=>lots.buildings.filter(b=>b.district===i).length>=n)){lastReason=lots.reason||'district_deficit';continue;}
      return {reason:null,retainsDistrictDraft:true,geometry:{...geometry,roadGraph:graph},buildings:lots.buildings,coverage:{eligibleBefore:sample.length,covered:loop.gain,eligibleAfter:sample.length-loop.gain,protectedCount,examined,tested,newLinks:2,meters:[loop.a.meters,loop.b.meters]},housing:housing(lots.buildings)};
    }
    return fallback(lastReason,{eligibleBefore:sample.length,protectedCount,examined,tested,housing:housing(d.buildings)});
  }


  // Commercial width profile. Explicitly preserve previous district/coverage drafts.
  function streetWidthDraft(candidate,node,options,sampler,required,targets,maxGrade,scale) {
    const fallback=(reason,more={})=>({reason,retainsPreviousDraft:true,...more}),p=options.widthProfile;
    if(!p||typeof p!=='object'||!Number.isFinite(p.main)||p.main<5||p.main>7||!Number.isFinite(p.branch)||p.branch<2.5||p.branch>4||!Number.isFinite(p.pedestrian)||p.pedestrian<2||p.pedestrian>3||typeof p.allowMinimum!=='boolean')return fallback('invalid_width_profile');
    if(node.type!=='pueblo'||node.waterIds?.length||candidate.geometry?.water?.length||!candidate.geometry?.roadGraph)return fallback('unsupported_width_layout');
    const g=candidate.geometry.roadGraph,geometry=candidate.geometry,dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),to=v=>v.map(x=>(x-.5)*scale),norm=v=>v.map(x=>x/scale+.5);
    if(!Array.isArray(g.main)||g.main.length<2||g.points.length>64||!Array.isArray(g.entrances)||!g.entrances.includes(g.main[0])||!g.entrances.includes(g.main.at(-1)))return fallback('invalid_gate_axis');
    const requested={main:p.main,branch:p.branch,pedestrian:p.pedestrian},clear=options.clearCorridor;
    function entranceChoices(first,width){
      const side=first?0:g.main.length-1,adjacent=first?1:g.main.length-2,gate=g.points[g.main[side]],next=g.points[g.main[adjacent]],a=to(gate),b=to(next),len=dist(a,b);if(len<=2)return [];
      const ordered=(bend)=>first?[gate,...(bend?[bend]:[]),next]:[next,...(bend?[bend]:[]),gate];
      if(clear(ordered(null),scale,{widthMain:width,approachMeters:3})===true)return [{bend:null,cost:routeCost(ordered(null),sampler,scale)}];
      const ux=(b[0]-a[0])/len,uz=(b[1]-a[1])/len,list=[];
      for(const along of [1.4,1.8,2.2,2.8,3.5,4.5,6])for(const shift of [-.8,-.6,-.4,-.2,.2,.4,.6,.8]){
        if(along>=len*.6)continue;const bend=norm([a[0]+along*ux-shift*uz,a[1]+along*uz+shift*ux]),path=ordered(bend);
        if(bend.some(v=>v<0||v>1)||clear(path,scale,{widthMain:width,approachMeters:3})!==true)continue;const cost=routeCost(path,sampler,scale);if(Number.isFinite(cost))list.push({bend,cost});}
      return list.sort((a,b)=>a.cost-b.cost).slice(0,3);
    }
    function build(width,north,south){
      const graph=structuredClone(g),prev=graph.links.slice(graph.main.length-1);
      if(north)graph.main.splice(1,0,graph.points.push(north)-1);if(south)graph.main.splice(graph.main.length-1,0,graph.points.push(south)-1);
      graph.links=[...graph.main.slice(1).map((x,i)=>[graph.main[i],x]),...prev];graph.widthMain=width;graph.widthBranch=p.branch;return graph;
    }
    function protectedClear(graph){return !(geometry.protectedAreas||[]).some(poly=>graph.links.some(([i,j],k)=>{const a=graph.points[i],b=graph.points[j],margin=((k<graph.main.length-1?graph.widthMain:graph.widthBranch)/2+1)/scale;return contains(poly,a)||contains(poly,b)||segments([...poly,poly[0]]).some(([x,y])=>segmentDistance(a,b,x,y)<=margin);}));}
    let tested=0,lastReason='width_corridor_failed';
    const widths=p.allowMinimum&&p.main>5?[p.main,5]:[p.main];
    for(const width of widths){
      const first=entranceChoices(true,width),last=entranceChoices(false,width);
      for(const a of first)for(const b of last){tested++;const graph=build(width,a.bend,b.bend);
        if(clear(graph.main.map(i=>graph.points[i]),scale,{widthMain:width,approachMeters:3})!==true||!checkedStreetGraph(graph,scale,sampler,clear,maxGrade))continue;
        if(!protectedClear(graph)){lastReason='width_conflicts_protected_area';continue;}
        const lots=selectLots({geometry,graph,scale,footprints:options.footprints,required,targets,clearCorridor:clear,fillExtra:true,maxLots:options.maxLots,candidateBudget:2048});
        if(lots.reason!==null||!required.every(s=>lots.buildings.some(b=>b.service===s.id))||!targets.every((n,i)=>lots.buildings.filter(b=>b.district===i).length>=n)){lastReason=lots.reason||'district_deficit';continue;}
        return {reason:null,retainsPreviousDraft:true,geometry:{...geometry,roadGraph:graph},buildings:lots.buildings,requested,applied:{main:width,branch:p.branch,pedestrian:p.pedestrian},minimumFallback:width!==p.main,minimumReason:width!==p.main?'requested_width_corridor_failed':null,gateBends:[a.bend,b.bend],tested};
      }
    }return fallback(lastReason,{requested,tested});
  }

  function terrainDistrictDraft(result,node,template,services,options) {
    const fail=(reason,more={})=>({reason,legacyFallback:true,...more});
    const reserve=options.marketReservation;
    if('marketReservation' in options && typeof reserve!=='boolean')return fail('invalid_market_reservation');
    if(reserve && options.widthProfile!==undefined)return fail('unsupported_market_options');
    if(template||node.type!=='pueblo'||node.waterIds?.length||result.geometry.water?.length||result.geometry.roadGraph)return fail('unsupported_layout');
    if(typeof options.terrainFor!=='function'||typeof options.clearCorridor!=='function')return fail('terrain_required');
    const maxGrade=options.maxDistrictGrade??.18;
    if(!Number.isFinite(maxGrade)||maxGrade<.12||maxGrade>.18)return fail('invalid_grade_limit');
    const generated=draftDistricts(result);if(generated.reason)return fail(generated.reason);
    const {base,targets}=generated,geometry=base.geometry,scale=base.scale,{clearCorridor}=options;
    try {
      const sampler=options.terrainFor(node,{key:base.key,scale,environment:base.environment,geometry});
      const axis=buildAnchoredRoadGraph(geometry,scale,sampler,clearCorridor,options.anchorOptions);if(!axis.graph)return fail(axis.reason||'road_graph_required');
      const roadDraft=districtRoadDraft(geometry,base.buildings,axis.graph,scale,sampler,clearCorridor,options.minBranchMeters);
      let graph=roadDraft.graph;if(!checkedStreetGraph(graph,scale,sampler,clearCorridor,maxGrade))return fail('invalid_street_graph');
      const required=services.map(([id,preferredType])=>({id,preferredType,fallback:id==='almacen'||id==='cuartel'}));
      const choose=(g,geo=geometry)=>selectLots({geometry:geo,graph:g,scale,footprints:options.footprints,required,targets,clearCorridor,fillExtra:true,maxLots:options.maxLots,candidateBudget:2048});
      // M5 selector once before repair and at most one further bounded selection.
      let lots=choose(graph),added=[];
      if(lots.reason==='district_deficit'&&!lots.deficits.services.length){
        const missing=lots.deficits.districts.filter(d=>d.count===0).map(d=>d.district);
        if(missing.length){const repair=repairDistrictBranches(graph,geometry,missing,scale,sampler,clearCorridor,maxGrade);graph=repair.graph;added=repair.added;if(added.length)lots=choose(graph);}
      }
      if(lots.reason!==null||!required.every(s=>lots.buildings.some(b=>b.service===s.id))||!targets.every((n,i)=>lots.buildings.filter(b=>b.district===i).length>=n))return fail(lots.reason||'district_deficit',{deficits:lots.deficits,added});
      let draft={reason:null,legacyFallback:false,geometry:{...geometry,roadGraph:graph},buildings:lots.buildings,targets,required:required.map(s=>s.id),added};
      if(reserve){
        const candidates=reserveMarketBeforeLots(geometry,graph,scale,sampler,clearCorridor,maxGrade);
        let failure,step;
        while(!(step=candidates.next()).done){
          const candidate=step.value, marketLots=choose(candidate.graph,candidate.geometry);
          if(marketLots.reason===null && required.every(s=>marketLots.buildings.filter(b=>b.service===s.id).length===1) &&
             targets.every((n,i)=>marketLots.buildings.filter(b=>b.district===i).length>=n)){
            draft={...draft,geometry:{...candidate.geometry,roadGraph:candidate.graph},buildings:marketLots.buildings};
            break;
          }
          failure=fail('market_lot_deficit',{deficits:marketLots.deficits,added});
        }
        if(step.done)return failure??fail(step.value);
      }
       if(options.coverageStreets===true){
         draft.coverageDraft=coverageStreetDraft(draft,node,{...options,_coverageScale:scale},sampler,required,maxGrade);
         if(options.coveragePasses>1){
           const accepted=draft.coveragePassDrafts=[];
           let previous=draft.coverageDraft;
           while(accepted.length<options.coveragePasses){
             if(previous.reason!==null){
               draft.coverageStopReason=previous.reason;
               break;
             }
             const {eligibleBefore,eligibleAfter}=previous.coverage;
             const buildings=previous.buildings;
             if(eligibleAfter>=eligibleBefore||accepted.length &&
                eligibleBefore!==accepted.at(-1).coverage.eligibleAfter){
               draft.coverageStopReason='no_coverage_improvement';
               break;
             }
             if(buildings.length < (accepted.at(-1)?.buildings.length ?? draft.buildings.length)){
               draft.coverageStopReason='lot_regression';
               break;
             }
             if(!required.every(s=>buildings.filter(b=>b.service===s.id).length===1)||
                !targets.every((n,i)=>buildings.filter(b=>b.district===i).length>=n)){
               draft.coverageStopReason='district_deficit';
               break;
             }
             accepted.push(previous);
             if(buildings.length>=options.maxLots){
               draft.coverageStopReason='technical_cap';
               break;
             }
             if(accepted.length<options.coveragePasses)
               previous=coverageStreetDraft({...previous,targets:[...targets]},node,{...options,_coverageScale:scale},sampler,required,maxGrade);
           }
         }
       }
       if(options.widthProfile!==undefined){const base=options.coverageStreets===true?draft.coverageDraft:draft;draft.widthDraft=base?.reason===null?streetWidthDraft(base,node,options,sampler,required,targets,maxGrade,scale):{reason:'coverage_required',retainsPreviousDraft:true};}
       return draft;
    }catch{return fail('terrain_error');}
  }

  function plan(worldId,node,template=null,options={}) {
    if(options && Object.hasOwn(options,'marketReservation') && typeof options.marketReservation!=='boolean') throw new RangeError('invalid_market_reservation');
    if(options?.marketReservation===true && options.districtTopology!==true) throw new RangeError('market_reservation_requires_district_topology');
    const passes=options?.coveragePasses;
    if(passes!==undefined && (options.coverageStreets!==true || !Number.isInteger(passes) || passes<1 || passes>4))
      throw new RangeError('invalid_coverage_passes');
    const urbanAreaTargetM2=options?.urbanAreaTargetM2;
    const urban=urbanAreaTargetM2!==undefined;
    if (urban) {
      if (worldId!=='eirden' || !['pueblo','ciudad'].includes(node?.type) || template || node.id==='PB-JAU3' ||
          node.cityLayoutId!=null || !Array.isArray(node.waterIds) || node.waterIds.length || options.townScaleMetres!==undefined)
        throw new RangeError('unsupported_urban_layout');
      const [min,max]=node.type==='pueblo'?[80000,250000]:[400000,1000000];
      if (!Number.isInteger(urbanAreaTargetM2) || urbanAreaTargetM2<min || urbanAreaTargetM2>max)
        throw new RangeError('invalid_urban_area_target');
    }
    const environment=Clima.environment(node);
    const identity=[worldId,node.id,node.variantSeed??null,environment.climate,environment.elevation,
      node.cityLayoutId??null,node.biome??null,node.type,node.population??null,!!template];
    const seedKey=JSON.stringify(identity);
    const rng=random(seedKey), [size,low,high,types,landmarks]=profiles[node.type]||profiles.posta;
    const huesar=worldId==='eirden' && node.id==='PB-JAU3' && !template;
    const requested=options?.townScaleMetres;
    let scale=size, key=seedKey, townScaleReason;
    if (requested!==undefined) {
      if (node.type!=='pueblo' || template || huesar || options.districtTopology!==true) {
        townScaleReason='town_scale_requires_procedural_pueblo_district_topology';
      } else if (node.waterIds?.length) {
        townScaleReason='town_scale_requires_dry_pueblo';
      } else if (node.cityLayoutId!=null) {
        townScaleReason='town_scale_requires_no_city_layout';
      } else if (!Number.isInteger(requested) || requested<280 || requested>500) {
        townScaleReason='town_scale_requires_integer_280_to_500';
      } else {
        scale=requested;
        key=JSON.stringify([...identity,{townScaleMetres:scale}]);
      }
    }
    const geometry=template||procedural(worldId,node.type,types,landmarks,rng);
    if (template) scale=Math.max(285,size,Math.min(490,360+8*geometry.districts.length));
    // Se conserva la distribución normalizada y se convierten los radios físicos a la nueva escala.
    const placementScale=scale;
    let actualAreaM2;
    if (urban) {
      const area=urbanWallArea(geometry);
      if (!(area>0) || !Number.isFinite(area)) throw new RangeError('invalid_urban_wall');
      scale=Math.ceil(Math.sqrt(urbanAreaTargetM2/area));
      actualAreaM2=area*scale*scale;
      key=JSON.stringify([...identity,{urbanAreaTargetM2,scale}]);
    }
    const buildings=[];
    if (worldId==='eirden' && node.id==='M3' && node.type==='villa' && !template) {
      const polygons=[box(.105,.10,.351,.46),box(.456,.10,.364,.46)];
      const originalDistricts=geometry.districts;
      geometry.districts=originalDistricts.map((d,i)=>({...d,polygon:polygons[i]}));
      geometry.roadGraph=carnvaelRoadGraph(key);
      geometry.roadCandidates=roadCandidates(geometry,scale);
      Object.assign(geometry,validateRoadCandidates(geometry,scale));
      const lots=selectRoadLots(geometry,scale);
      // M3.3: si geometry.blocked es true, no materializar roadGraph.
      geometry.blocked=!lots;
      if (lots) buildings.push(...lots);
      else geometry.districts=originalDistricts;
    }
    if (huesar) buildings.push(...huesarLots(geometry,scale,key));
    const count=Math.min(high,low+Math.floor(node.population>0?Math.log2(node.population+1)*3:(high-low)*.55));
    const {rejection}=lotChecks(geometry);
    function available(p,d,r) {
      return !rejection(p,d,r) &&
        buildings.every(b=>Math.abs(b.position[0]-p[0])>r+b.radius+.005 || Math.abs(b.position[1]-p[1])>r+b.radius+.005);
    }
    const fourLots=!template && (node.type==='posta'||node.type==='villa');
    const pendingDistricts=huesar||buildings.length?[]:geometry.districts;
    for (const [district,d] of pendingDistricts.entries()) {
      const xs=d.polygon.map(p=>p[0]), zs=d.polygon.map(p=>p[1]);
      const x=Math.min(...xs), z=Math.min(...zs), w=Math.max(...xs)-x, h=Math.max(...zs)-z;
      const target=fourLots?4:Math.max(1,Math.round(Math.min(11,w*h*230)*d.density));
      const start=buildings.length;
      function place(position,compact=false) {
        const radius=(compact?4:d.type==='militar'?7.3:7)/placementScale;
        if (!available(position,d,radius)) return;
        buildings.push({position,radius,compact,district,type:d.type,yaw:Math.floor(rng()*4)*Math.PI/2});
      }
      for (let attempt=0;attempt<420&&buildings.length-start<target;attempt++) {
        place([x+w*rng(),z+h*rng()],!fourLots && attempt>=350 && buildings.length===start);
      }
      if (fourLots && buildings.length-start<target) {
        buildings.length=start;
        for (const row of [.25,.75]) for (const column of [.25,.75]) {
          place([x+w*column,z+h*row]);
        }
      }
    }
    const services=fourLots && node.type==='posta'?[['posada','residencial'],['tienda','residencial']]:
      node.type==='villa'?[['herreria','artesanal'],['posada','residencial']]:
      [['posada','mercado'],['tienda','mercado'],['almacen','puerto'],['cuartel','militar'],['herreria','artesanal']];
    if (node.type==='ciudad') services.push(['gremio','artesanal']);
    if (node.type==='puerto') services.push(['aduana','puerto']);
    for (const [service,type] of huesar?[]:services) {
      const free=b=>!b.service&&!b.compact;
      const lot=buildings.find(b=>free(b)&&b.type===type)||buildings.find(free);
      if (lot) lot.service=service;
    }
    const result={key,scale,count,environment,geometry,buildings,smith:node.type==='ciudad'?'city_swordsmith':'village_toolsmith'};
    if (urban) {
      for (const lot of buildings) lot.radius=lot.radius*placementScale/scale;
      Object.assign(result,{urbanAreaTargetM2,actualAreaM2});
    }
    if (townScaleReason) result.townScaleReason=townScaleReason;
    if (options?.districtTopology===true) { result.terrainDistrictDraft=terrainDistrictDraft(result,node,template,services,options); return result; }
    if (!template && typeof options?.terrainFor==='function' && typeof options.clearCorridor==='function') {
      try {
        const sampler=options.terrainFor(node,{key,scale,environment,geometry});
        result.terrainRoadDraft=buildAnchoredRoadGraph(geometry,scale,sampler,options.clearCorridor,options.anchorOptions);
        if (options.extendDistricts===true && result.terrainRoadDraft.graph) result.terrainRoadDraft=districtRoadDraft(geometry,buildings,result.terrainRoadDraft.graph,scale,sampler,options.clearCorridor,options.minBranchMeters,options.generateLots===true);
      } catch {
        result.terrainRoadDraft=roadFailure('terrain_error');
      }
    }
    if (options?.generateLots===true) {
      const graph=result.terrainRoadDraft?.graph;
      if (template || node.waterIds?.length || geometry.water?.length || geometry.roadGraph) result.terrainLotDraft={reason:'unsupported_layout'};
      else if (!graph || options.extendDistricts!==true) result.terrainLotDraft={reason:'road_graph_required'};
      else {
        const required=services.map(([id,preferredType])=>({id,preferredType,fallback:id==='almacen'||id==='cuartel'}));
        const targets=geometry.districts.map((_,i)=>buildings.filter(b=>b.district===i).length);
        const lots=selectLots({geometry,graph,scale,footprints:options.footprints,required,targets,
          clearCorridor:options.clearCorridor,fillExtra:true,maxLots:options.maxLots});
        result.terrainLotDraft={...lots,required:required.map(s=>s.id),targets};
        if (lots.reason===null && required.every(s=>lots.buildings.some(b=>b.service===s.id)) &&
          targets.every((n,i)=>lots.buildings.filter(b=>b.district===i).length>=n)) {
          result.geometry={...geometry,roadGraph:graph};
          result.buildings=lots.buildings;
        }
      }
    }
    return result;
  }
  // La escala describe el plan ordinario. Las plantillas conservan su propia selección.
  const buildingCatalog = new Map();
  function registerService(id, escala_minima, access, molestia_riesgo, funcion, oficio) {
    buildingCatalog.set(id, Object.freeze({
      id, escala_minima,
      requiere_terreno: Object.freeze(['suelo_seco', access]),
      molestia_riesgo, access, funcion, oficio
    }));
  }
  registerService('posada', 'posta', 'camino_principal', 'ninguna', 'alojamiento', 'posadero');
  registerService('tienda', 'posta', 'camino_principal', 'ninguna', 'comercio', 'tendero');
  registerService('almacen', 'pueblo', 'acceso_ancho', 'ninguna', 'almacenamiento', 'almacenero');
  registerService('cuartel', 'pueblo', 'acceso_ancho', 'ruido', 'vigilancia', 'guardia');
  registerService('herreria', 'villa', 'acceso_ancho', 'fuego', 'forja', 'herrero');
  registerService('gremio', 'ciudad', 'camino_principal', 'ninguna', 'organizacion_gremial', 'maestro_artesano');
  registerService('aduana', 'puerto', 'acceso_ancho', 'ninguna', 'control_de_carga', 'aduanero');

  function serviceRule(id) {
    return buildingCatalog.get(id) || null;
  }

  function validateTerrainSegment(a,b,sampler,width=6,options) {
    const fail=reason=>({ok:false,reason});
    const primary=arguments.length>4;
    if (primary) {
      try {
        if (!options || typeof options!=='object' || Object.getPrototypeOf(options)!==Object.prototype ||
            Reflect.ownKeys(options).length!==1 ||
            Object.getOwnPropertyDescriptor(options,'roadClass')?.value!=='primary') return fail('invalid');
      } catch {
        return fail('invalid');
      }
    }
    const primaryLimit=.10-1e-9;
    const finite=Number.isFinite;
    const point=p=>Array.isArray(p) && p.length===2 && finite(p[0]) && finite(p[1]);
    if (!point(a) || !point(b) || !finite(width) || width<=0 ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
        (sampler.grade!==undefined && typeof sampler.grade!=='function')) return fail('invalid');

    const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
    if (!length) return fail('degenerate');
    const along=Math.ceil(length/.25), across=2*Math.ceil(width/.5);
    // Reserve up to three sampler calls per point, including both edges.
    if ((along+1)*(across+1)*3>200000) return fail('sample_limit');
    const ds=length/along, dt=width/across;
    if (!ds || !dt) return fail('degenerate');
    const previous=[];
    try {
      for (let i=0;i<=along;i++) {
        const cx=i===along ? b[0] : a[0]+dx*(i/along);
        const cz=i===along ? b[1] : a[1]+dz*(i/along);
        let left;
        for (let j=0;j<=across;j++) {
          const offset=width*(j/across-.5);
          const x=cx-(dz/length)*offset, z=cz+(dx/length)*offset;
          if (!finite(x) || !finite(z)) return fail('invalid');
          if (sampler.water(x,z)!==-Infinity) return fail('wet');
          const ground=sampler.ground(x,z);
          if (!finite(ground?.y)) return fail('invalid');
          const n=ground.n;
          const grade=sampler.grade ? sampler.grade(x,z) : ground.grade ??
            (n?.[1]>0 && [n[0],n[1],n[2]].every(finite) ? Math.hypot(n[0],n[2])/n[1] : NaN);
          if (!finite(grade) || grade<0) return fail('invalid');
          if (primary) {
            if (grade>=primaryLimit || (i>0 && Math.abs(ground.y-previous[j])>=primaryLimit*ds) ||
                (j>0 && Math.abs(ground.y-left)>=primaryLimit*dt)) return fail('slope');
          } else if (grade>.12+1e-9 || (i>0 && Math.abs(ground.y-previous[j])>(.12+1e-9)*ds) ||
              (j>0 && Math.abs(ground.y-left)>(.12+1e-9)*dt)) return fail('slope');
          previous[j]=left=ground.y;
        }
      }
      return {ok:true};
    } catch {
      return fail('terrain_error');
    }
  }

  // Cruce en metros locales. La pendiente se valida por separado.
  function validateGateCrossingSegment(a,b,input) {
    const fail=reason=>({ok:false,reason});
    const {ring,gate,towers,walls,towerRadius:r,wallThickness,width=6}=input??{};
    const {position,width:span,ends,roadIndex,edge,towerIndices,id,name}=gate??{};
    const finite=Number.isFinite, eps=1e-8;
    const point=p=>Array.isArray(p) && p.length===2 && finite(p[0]) && finite(p[1]);
    const pair=p=>Array.isArray(p) && p.length===2 && point(p[0]) && point(p[1]);
    const dist=(p,q)=>Math.hypot(q[0]-p[0],q[1]-p[1]);
    const label=s=>typeof s==='string' && s.trim().length>0;
    if (!point(a) || !point(b) || ![width,r,wallThickness,span].every(finite) ||
        width<=0 || r<=0 || wallThickness<=0 || wallThickness>=2*r || span<=0 ||
        !Array.isArray(ring) || ring.length<4 || ![...ring].every(point) ||
        dist(ring[0],ring.at(-1))!==0 || !Number.isSafeInteger(edge) || edge<0 || edge>=ring.length-1 ||
        !point(position) || !pair(ends) || !Number.isSafeInteger(roadIndex) || roadIndex<0 || roadIndex>1 ||
        (id!==undefined && !label(id) && !Number.isSafeInteger(id)) || (name!==undefined && !label(name)) ||
        !Array.isArray(towers) || ![...towers].every(point) ||
        !Array.isArray(towerIndices) || towerIndices.length!==2 ||
        ![...towerIndices].every(i=>Number.isSafeInteger(i) && i>=0 && i<towers.length) ||
        towerIndices[0]===towerIndices[1] || !Array.isArray(walls) || !walls.length ||
        ![...walls].every(w=>pair(w) && dist(...w)>eps && finite(dist(...w)))) return fail('invalid');

    const sides=segments(ring);
    for (const [i,[p,q]] of sides.entries()) {
      const next=sides[(i+1)%sides.length][1];
      if (!finite(dist(p,q)) || dist(p,q)<=eps || project(next,p,q).d<=eps ||
          project(p,q,next).d<=eps) return fail('invalid_ring');
      for (let j=i+2;j<sides.length;j++) {
        if (i===0 && j===sides.length-1) continue;
        if (!(segmentDistance(p,q,...sides[j])>eps)) return fail('invalid_ring');
      }
      if (i!==edge && !(segmentDistance(a,b,p,q)>eps)) return fail('other_border');
    }

    const [start,end]=sides[edge], length=dist(start,end);
    const ux=(end[0]-start[0])/length, uz=(end[1]-start[1])/length;
    const along=p=>(p[0]-start[0])*ux+(p[1]-start[1])*uz;
    const side=p=>(p[1]-start[1])*ux-(p[0]-start[0])*uz;
    const center=along(position), first=center-span/2, last=center+span/2;
    const matches=(p,d)=>Math.abs(side(p))<=eps && Math.abs(along(p)-d)<=eps;
    const [i,j]=towerIndices;
    if (!(first>r && last<length-r) || !matches(position,center) ||
        !matches(ends[0],first) || !matches(ends[1],last) ||
        !matches(towers[i],first-r) || !matches(towers[j],last+r)) return fail('invalid_gate');

    const da=side(a), db=side(b), travel=dist(a,b);
    if (!finite(travel) || Math.abs(da)<=eps || Math.abs(db)<=eps ||
        (da>0)===(db>0) || contains(ring,a)===contains(ring,b)) return fail('invalid_crossing');
    const offset=(b[0]-a[0])*ux+(b[1]-a[1])*uz;
    const crossing=along(a)+offset*(da/(da-db));
    if (!(Math.abs(offset)<=eps*travel && crossing>first+eps && crossing<last-eps))
      return fail('invalid_crossing');

    // Limitar el redondeo en el umbral físico de 6 m libres entre torres.
    const radius=r+.55+width/2, margin=(width+wallThickness)/2;
    const tolerance=Math.min(eps,64*Number.EPSILON*Math.max(1,length,travel,radius));
    if (!finite(radius) || !finite(margin) || span+2*tolerance<width+1.1) return fail('tower_clearance');
    for (const [k,p] of towers.entries()) {
      const distance=project(p,a,b).d;
      if (!finite(distance) || distance<radius-tolerance) return fail('tower_clearance');
      for (let n=k+1;n<towers.length;n++) {
        if (dist(p,towers[n])<=2*r) return fail('tower_overlap');
      }
    }
    for (const [k,[p,q]] of walls.entries()) {
      const distance=segmentDistance(a,b,p,q);
      if (!finite(distance) || distance<margin-tolerance) return fail('wall_clearance');
      if (segmentDistance(...ends,p,q)<=eps) return fail('wall_overlap');
      for (let n=k+1;n<walls.length;n++) {
        if (segmentDistance(p,q,...walls[n])<=eps) return fail('wall_overlap');
      }
    }
    return {ok:true};
  }

  // El índice de cada torre corresponde al extremo final del lado original.
  // Los dos recortes y las dos torres de la puerta requieren perfiles propios.
  function terrainGateCandidates(input) {
    const fail=reason=>({ok:false,reason,candidates:[]});
    const {draft,connection,anchor=[0,0],towerRadius:r,wallThickness:t,overlap}=input??{};
    const {id,type,from,to,bearing}=connection??{};
    const {ring,area,towers,walls,towerPads,wallProfiles,reach}=draft??{};
    const finite=Number.isFinite, eps=1e-8;
    const label=s=>typeof s==='string' && s.trim().length>0;
    const list=(a,n)=>Array.isArray(a) && a.length===n;
    const point=p=>list(p,2) && finite(p[0]) && finite(p[1]);
    const dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    const same=(p,q)=>point(p) && dist(p,q)<=eps;
    if (type!=='terrestre' || !label(id) || !label(from) || !label(to) ||
        from.trim()===to.trim() || !finite(bearing)) return fail('invalid_connection');
    if (!point(anchor) || ![r,t,overlap,reach].every(finite) || r<=0 || r>50 ||
        t<=0 || t>=2*r || overlap<0 || reach<=0 ||
        Math.abs(reach-(Math.sqrt(r*r-(t/2)**2)-overlap))>eps) return fail('invalid_dimensions');
    if (draft.ok!==true || draft.foundationPolicy!=='stepped-v1' || !Array.isArray(ring) ||
        ring.length<4 || ring.length>17 || ![...ring].every(point) || dist(ring[0],ring.at(-1))!==0 ||
        !finite(area) || area<=0) return fail('invalid_draft');
    const sides=segments(ring), n=sides.length, base=r+.55;
    if (![towers,walls,towerPads,wallProfiles].every(items=>list(items,n)) ||
        !contains(ring,anchor)) return fail('invalid_draft');

    const dx=Math.cos(bearing), dz=Math.sin(bearing);
    let hit, twiceArea=0;
    for (const [i,[a,b]] of sides.entries()) {
      const x=a[0]-anchor[0], z=a[1]-anchor[1], length=dist(a,b);
      if (!(length>2*base && length<=2000) || project(anchor,a,b).d<=eps)
        return fail('invalid_ring');
      const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
      const at=d=>[a[0]+ux*d,a[1]+uz*d];
      const pad=towerPads[i], wall=walls[i], profile=wallProfiles[i];
      if (!same(towers[i],b) || !same(pad?.center,b) || pad.radiusPhysical!==base || !finite(pad.y) ||
          !list(wall,2) || !same(wall[0],at(reach)) || !same(wall[1],at(length-reach)) ||
          !Array.isArray(profile) || !profile.length || profile.length>1024 ||
          !same(profile[0]?.a,wall[0]) || !same(profile.at(-1)?.b,wall[1]))
        return fail('invalid_draft');
      let cursor=0;
      for (const span of profile) {
        if (span?.start!==cursor || !finite(span.end) || span.end<=cursor || !finite(span.y) ||
            !same(span.a,at(reach+cursor-(cursor===0?0:.01))) ||
            !same(span.b,at(reach+span.end+(span===profile.at(-1)?0:.01))))
          return fail('invalid_draft');
        cursor=span.end;
      }
      if (Math.abs(cursor-dist(...wall))>eps) return fail('invalid_draft');

      const cross=x*uz-z*ux;
      twiceArea+=cross*length;
      const divisor=dx*uz-dz*ux;
      if (Math.abs(divisor)<=Number.EPSILON*8) {
        const forward=x*dx+z*dz;
        if (Math.abs(cross)<=eps && Math.max(forward,forward+length*(ux*dx+uz*dz))>0)
          return fail('ambiguous_ray');
        continue;
      }
      const along=(x*dz-z*dx)/divisor;
      if (cross/divisor<=0 || along < -eps || along>length+eps) continue;
      if (hit || along<=eps || along>=length-eps) return fail('ambiguous_ray');
      hit={edge:i,along,at,ux,uz,length};
    }
    if (!hit || !finite(twiceArea) || Math.abs(Math.abs(twiceArea)/2-area)>eps*Math.max(1,area))
      return fail('invalid_ring');

    const {edge,along,at,ux,uz,length}=hit;
    const outward=Math.sign(twiceArea), candidates=[];
    // Tras el corte cada tramo conserva una torre original y toca una nueva.
    const incident=walls.map((_,i)=>[(i+n-1)%n,i]);
    incident.splice(edge,1,[(edge+n-1)%n,n],[n+1,edge]);
    for (const offset of [0,-4,4,-8,8,-12,12,-16,16]) {
      const center=along+offset, left=center-3.55-r, right=center+3.55+r;
      if (left<=2*base || length-right<=2*base) continue;
      const position=at(center);
      const gate={position,width:7.1,ends:[at(center-3.55),at(center+3.55)],
        roadIndex:0,edge,towerIndices:[n,n+1],id};
      const crossing=[-6,6].map(d=>[position[0]+d*outward*uz,position[1]-d*outward*ux]);
      const nextTowers=[...towers,at(left),at(right)];
      const nextWalls=walls.slice();
      nextWalls.splice(edge,1,[walls[edge][0],at(left-reach)],[at(right+reach),walls[edge][1]]);
      const geometry={ring,area,gate,towers:nextTowers,walls:nextWalls,towerRadius:r,wallThickness:t};
      if (!validateGateCrossingSegment(...crossing,geometry).ok) continue;

      if (nextTowers.some((p,i)=>nextTowers.slice(i+1).some(q=>dist(p,q)<=2*base) ||
          nextWalls.some(([a,b],j)=>!incident[j].includes(i) && project(p,a,b).d<=base+t/2)))
        continue;
      if (nextWalls.some(([a,b],i)=>nextWalls.slice(i+1).some(([c,d])=>segmentDistance(a,b,c,d)<=t)))
        continue;
      candidates.push({...geometry,geometryOnly:true,edge,offset,crossing});
    }
    return candidates.length ? {ok:true,reason:null,geometryOnly:true,edge,candidates} : fail('no_clear_gate');
  }

  // Diagnóstico de anillo sin accesos. Los radios solo sitúan las torres.
  // Cada disco o franja se evalúa una vez. La caché de puntos tiene su propio límite.
  function selectTerrainRing(input) {
    const fail=reason=>({ok:false,reason});
    const stepped=input?.foundationPolicy==='stepped-v1';
    if (!stepped && Object.hasOwn(input??{},'foundationPolicy')) return fail('invalid_input');
    const {center,radius,bearings,offsets,footprint,bounds,sampler,
      towerRadius:r,wallThickness,overlap,innerDryRadius=0}=input??{};
    const finite=Number.isFinite;
    const numbers=(values,min,max)=>Array.isArray(values) && values.length>=min &&
      values.length<=max && [...values].every(finite);
    const point=p=>numbers(p,2,2);
    if (!point(center) || !numbers(bounds,4,4) || bounds[0]>=bounds[2] || bounds[1]>=bounds[3] ||
        !Array.isArray(footprint) || footprint.length<3 || footprint.length>128 || ![...footprint].every(point) ||
        !numbers(bearings,3,16) || !numbers(offsets,1,5) ||
        ![radius,r,wallThickness,overlap,innerDryRadius].every(finite) ||
        radius<=0 || r<=0 || r>50 || wallThickness<=0 || wallThickness>=2*r ||
        overlap<0 || innerDryRadius<0 || typeof sampler?.ground!=='function' ||
        typeof sampler.water!=='function' || (!stepped && sampler.grade!==undefined && typeof sampler.grade!=='function'))
      return fail('invalid_input');

    const eps=1e-8, turn=2*Math.PI, half=wallThickness/2;
    const baseRadius=stepped?r+.55:r;
    const reach=Math.sqrt(r*r-half*half)-overlap;
    const choices=[...new Set(offsets.map(d=>radius+d))].sort((a,b)=>b-a);
    if (!(reach>0) || choices[0]>1000 || choices.at(-1)<=innerDryRadius+baseRadius)
      return fail('invalid_dimensions');
    const angles=bearings.map(a=>((a%turn)+turn)%turn).sort((a,b)=>a-b);
    // Cada lado queda en su propio sector abierto salvo por sus extremos.
    for (const [i,angle] of angles.entries()) {
      const gap=(angles[i+1]??angles[0]+turn)-angle;
      if (gap<=eps || gap>=Math.PI-eps) return fail('invalid_bearings');
    }

    const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const limit=footprint.slice();
    if (dist(limit[0],limit.at(-1))<=eps) limit.pop();
    const boundary=segments([...limit,limit[0]]);
    for (const [i,[a,b]] of boundary.entries()) {
      const next=boundary[(i+1)%boundary.length][1];
      if (dist(a,b)<=eps || project(next,a,b).d<=eps || project(a,b,next).d<=eps)
        return fail('invalid_footprint');
      for (let j=i+2;j<boundary.length;j++) {
        if (i===0 && j===boundary.length-1) continue;
        const [c,d]=boundary[j];
        if (Math.min(project(a,c,d).d,project(b,c,d).d,project(c,a,b).d,project(d,a,b).d)<=eps ||
            cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0)
          return fail('invalid_footprint');
      }
    }

    const step=.25, samples=new Map(), sampleLimit=new RangeError();
    let evaluations=0;
    function safe(x,z) {
      const key=x+','+z;
      if (samples.has(key)) return samples.get(key);
      if (samples.size>=4000000) throw sampleLimit;
      let ok=false;
      if (x>=bounds[0] && x<=bounds[2] && z>=bounds[1] && z<=bounds[3] &&
          contains(limit,[x,z]) && sampler.water(x,z)===-Infinity) {
        const ground=sampler.ground(x,z);
        const n=ground?.n;
        const grade=sampler.grade ? sampler.grade(x,z) : ground?.grade ??
          (n?.[1]>0 ? Math.hypot(n[0],n[2])/n[1] : NaN);
        ok=finite(ground?.y) && finite(grade) && grade>=0 && grade<=.12;
      }
      samples.set(key,ok);
      return ok;
    }
    function disk([x,z]) {
      if (++evaluations>2000) throw sampleLimit;
      if (!safe(x,z)) return false;
      const count=Math.ceil(r/step);
      for (let i=1;i<=count;i++) {
        const d=i*r/count, samplesAround=4*Math.ceil(turn*d/(4*step));
        for (let j=0;j<samplesAround;j++) {
          const angle=turn*j/samplesAround;
          if (!safe(x+d*Math.cos(angle),z+d*Math.sin(angle))) return false;
        }
      }
      return true;
    }
    function strip({a,length,ux,uz}) {
      if (++evaluations>2000) throw sampleLimit;
      const count=Math.ceil(length/step), lanes=Math.ceil(half/step);
      for (let i=0;i<=count;i++) {
        const along=i*length/count;
        for (let j=-lanes;j<=lanes;j++) {
          const side=half*j/lanes;
          if (!safe(a[0]+ux*along-uz*side,a[1]+uz*along+ux*side)) return false;
        }
      }
      return true;
    }

    // El perfil consulta agua antes de altura en cada punto, incluso al subdividir.
    const masonrySampler={
      water:(x,z)=>contains(limit,[x,z])?sampler.water(x,z):NaN,
      ground:(x,z)=>sampler.ground(x,z)
    };
    let remaining=4000000;
    function certify(item,geometry) {
      if (++evaluations>2000 || remaining<=0) throw sampleLimit;
      const result=defensiveFoundationProfile({...geometry,bounds,sampler:masonrySampler,
        maxSamples:Math.min(1000000,remaining)});
      remaining-=result.samples;
      if (result.reason==='sample_limit') throw sampleLimit;
      if (result.reason==='terrain_error') throw new Error(result.reason);
      if (!result.ok) return false;
      item.foundation=result.pad??result.spans;
      return true;
    }
    function validTower(from) {
      return stepped ? certify(from,{kind:'torre',center:from.p,towerRadius:r}) : disk(from.p);
    }
    function validWall(edge) {
      if (!stepped) return strip(edge);
      const [a,b]=edge.wall;
      if (!certify(edge,{kind:'muralla',a,b,wallThickness})) return false;
      return Math.abs(edge.foundation[0].y-edge.from.foundation.y)<=.5 &&
        Math.abs(edge.foundation.at(-1).y-edge.to.foundation.y)<=.5;
    }

    const layers=angles.map(angle=>choices.map(d=>({
      d,p:[center[0]+d*Math.cos(angle),center[1]+d*Math.sin(angle)],edges:[]
    })));
    for (const [i,layer] of layers.entries()) {
      for (const from of layer) for (const to of layers[(i+1)%layers.length]) {
        const a=from.p, b=to.p, length=dist(a,b), area=cross(center,a,b)/2;
        if (!(length>2*baseRadius && area>0 && finite(area))) continue;
        const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
        const wall=[[a[0]+reach*ux,a[1]+reach*uz],[b[0]-reach*ux,b[1]-reach*uz]];
        from.edges.push({from,to,a,length,area,ux,uz,wall});
      }
    }

    // Fijar el primer disco conserva el coste del cierre. En empate gana
    // la suma de radios y luego el primer recorrido en orden descendente.
    const better=(p,q)=>!q || p.area>q.area || (p.area===q.area && p.sum>q.sum);
    function bestCycle(excluded) {
      let best;
      for (const start of layers[0]) {
        let states=new Map([[start,{area:0,sum:0,path:[]}]]);
        for (let i=0;i<layers.length && states.size;i++) {
          const next=new Map();
          for (const [from,state] of states) {
            if (from.valid===false || excluded.has(from)) continue;
            for (const edge of from.edges) {
              if (edge.valid===false || excluded.has(edge) || (i===layers.length-1 && edge.to!==start)) continue;
              const candidate={area:state.area+edge.area,sum:state.sum+from.d,path:[...state.path,edge]};
              if (better(candidate,next.get(edge.to))) next.set(edge.to,candidate);
            }
          }
          states=next;
        }
        const cycle=states.get(start);
        if (cycle?.path.length && better(cycle,best)) best=cycle;
      }
      return best;
    }

    function conflict(path) {
      for (const {from} of path) {
        for (const edge of path) {
          if (edge.from!==from && dist(from.p,edge.a)<=2*baseRadius) return [from,edge.from];
          const {t,d}=project(from.p,...edge.wall);
          const nonincident=stepped ? edge.from!==from && edge.to!==from : t>0 && t<1;
          if (nonincident && d<=baseRadius+half) return [from,edge];
        }
      }
    }

    // El óptimo provisional acota los ciclos aún sin muestrear. Un fallo
    // local elimina el disco o lado para todos los recorridos siguientes.
    const pending=[new Set()];
    let best, attempts=0;
    try {
      while (pending.length) {
        if (++attempts>2000) return fail('search_limit');
        const excluded=pending.pop();
        const cycle=bestCycle(excluded);
        if (!cycle || (best && !better(cycle,best))) continue;
        const pair=conflict(cycle.path);
        if (pair) {
          for (const item of pair) pending.push(new Set([...excluded,item]));
          continue;
        }
        if (cycle.path.some(({from})=>!(from.valid??=validTower(from))) ||
            cycle.path.some(edge=>!(edge.valid??=validWall(edge)))) {
          pending.push(excluded);
          continue;
        }
        best=cycle;
      }
    } catch (error) {
      return fail(error===sampleLimit?'sample_limit':'terrain_error');
    }
    if (!best) return fail('no_safe_cycle');
    const ring=best.path.map(edge=>edge.a);
    ring.push([...ring[0]]);
    return {ok:true,reason:null,angles,radii:best.path.map(edge=>edge.from.d),ring,area:best.area,
      walls:best.path.map(edge=>edge.wall),towers:ring.slice(1).map(p=>[...p]),reach,
      seam:Math.max(0,r-Math.hypot(reach,half)),
      ...(stepped && {foundationPolicy:'stepped-v1',towerPads:best.path.map(edge=>edge.to.foundation),
        wallProfiles:best.path.map(edge=>edge.foundation)})};
  }

  // Ajuste local sin accesos. El desplazamiento solo describe el centro del anillo.
  function fitTerrainRingArea(input) {
    let attempts=0, samples=0, foundCycle=false;
    const fail=reason=>({ok:false,reason,attempts,samples});
    const stepped=Object.hasOwn(input??{},'foundationPolicy');
    if (stepped && input.foundationPolicy!=='stepped-v1') return fail('invalid_input');
    const {center,footprint,bounds,sampler,towerRadius,wallThickness,overlap,innerDryRadius=0,
      targetAreaM2,toleranceRatio=.05,maxSamples=1000000}=input??{};
    if (!Array.isArray(center) || center.length!==2 || ![...center].every(Number.isFinite) ||
        !Number.isFinite(targetAreaM2) || targetAreaM2<=0 ||
        !Number.isFinite(toleranceRatio) || toleranceRatio<0 || toleranceRatio>.05 ||
        !Number.isInteger(maxSamples) || maxSamples<1 || maxSamples>1000000 ||
        typeof sampler?.water!=='function' || typeof sampler.ground!=='function' ||
        (!stepped && sampler.grade!==undefined && typeof sampler.grade!=='function')) return fail('invalid_input');

    // Todos los ensayos deben caber en el dominio radial del selector.
    const turn=2*Math.PI, offsets=[0,-4,-8,-12,-16];
    const sizes=[8,12,16].map(n=>({n,nominal:Math.sqrt(targetAreaM2/(n/2*Math.sin(turn/n)))}));
    if (sizes[0].nominal+4>1000 || sizes.at(-1).nominal+offsets.at(-1)<=innerDryRadius+towerRadius)
      return fail('invalid_dimensions');

    // El selector captura las excepciones del terreno. Distinguir el corte
    // propio de un fallo del proveedor sin reiniciar el contador entre ciclos.
    let capped=false;
    function sample(method,x,z) {
      if (samples>=maxSamples) {
        capped=true;
        throw new RangeError('sample_limit');
      }
      samples++;
      return sampler[method](x,z);
    }
    const counted={
      water(x,z) {
        const level=sample('water',x,z);
        if (level!==-Infinity && !Number.isFinite(level)) throw new TypeError('water');
        return level;
      },
      ground(x,z) {
        const ground=sample('ground',x,z);
        if (!Number.isFinite(ground?.y)) throw new TypeError('ground');
        if (stepped) return ground;
        if (!counted.grade && ground.grade==null) {
          const normal=ground.n;
          if (!(normal?.[1]>0) || ![normal[0],normal[1],normal[2]].every(Number.isFinite))
            throw new TypeError('normal');
        } else if (!counted.grade && (!Number.isFinite(ground.grade) || ground.grade<0))
          throw new TypeError('grade');
        return ground;
      }
    };
    if (!stepped && sampler.grade) counted.grade=(x,z)=>{
      const grade=sample('grade',x,z);
      if (!Number.isFinite(grade) || grade<0) throw new TypeError('grade');
      return grade;
    };

    const common={footprint,bounds,sampler:counted,towerRadius,wallThickness,overlap,innerDryRadius,offsets};
    if (stepped) common.foundationPolicy='stepped-v1';
    // Las sumas de sectores equivalentes pueden diferir por redondeo.
    const epsilon=16*Number.EPSILON*targetAreaM2;
    function search(shifts,phases) {
      let best;
      for (const offset of shifts) {
        const origin=[center[0]+offset[0],center[1]+offset[1]];
        for (const {n,nominal} of sizes) for (const phase of phases) {
          const radius=nominal+(phase===0 || phase===.5 ? 4 : 0);
          const bearings=Array.from({length:n},(_,i)=>(i+phase)*turn/n);
          attempts++;
          const cycle=selectTerrainRing({...common,center:origin,radius,bearings});
          if (!cycle.ok) {
            if (capped) return fail('sample_limit');
            if (cycle.reason!=='no_safe_cycle') return fail(cycle.reason);
            continue;
          }
          foundCycle=true;
          const areaErrorM2=Math.abs(cycle.area-targetAreaM2);
          if (!Number.isFinite(cycle.area) || cycle.area<=0) return fail('invalid_area');
          if (areaErrorM2>targetAreaM2*toleranceRatio || (best && areaErrorM2>=best.areaErrorM2-epsilon)) continue;
          best={...cycle,center:origin,offset,n,phase,radius,targetAreaM2,areaErrorM2,
            errorRatio:areaErrorM2/targetAreaM2};
          // El primer óptimo ya gana cualquier empate posterior.
          if (areaErrorM2<=epsilon) return best;
        }
      }
      return best;
    }
    const result=search([[0,0]],[0,.5,.25,.75]) ??
      search([[-12,0],[12,0],[0,-12],[0,12]],[0,.5]);
    return result ? {...result,attempts,samples} : fail(foundCycle?'area_unreachable':'no_safe_cycle');
  }

  // Diagnóstico en metros locales [x,z]. bounds=[minX,minZ,maxX,maxZ],
  // footprint es el polígono límite, road=[inicio radial,salida], bearings en
  // radianes desde +X hacia +Z. offsets son incrementos del radio nominal.
  // roads sustituye a road con 1–2 entradas {start,exit,width,id?,name?}.
  // width hereda gate.width. gates conserva el orden de roads y los índices de torres.
  // water devuelve -Infinity en seco. ground devuelve {y,n} o {y,grade}.
  function draftTerrainPerimeter(input) {
    const fail=reason=>({ok:false,reason});
    if (!input || typeof input!=='object') return fail('invalid_input');
    const {center,radius,bearings,footprint,bounds,road,gate,sampler,offsets,
      towerRadius:r,wallThickness:t,overlap,innerDryRadius=0}=input;
    const point=p=>Array.isArray(p) && p.length===2 &&
      Number.isFinite(p[0]) && Number.isFinite(p[1]);
    const list=(a,min,max)=>Array.isArray(a) && a.length>=min && a.length<=max;
    const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
    const eps=1e-8, turn=2*Math.PI;
    const multi=input.roads!==undefined;
    if (multi && (road!==undefined || !list(input.roads,1,2))) return fail('invalid_input');
    const anchors=multi ? input.roads : [{start:road?.[0],exit:road?.[1]}];
    if (!point(center) || !list(bounds,4,4) || ![...bounds].every(Number.isFinite) ||
        bounds[0]>=bounds[2] || bounds[1]>=bounds[3] ||
        !list(footprint,3,128) || ![...footprint].every(point) ||
        (!multi && !list(road,2,2)) ||
        !Number.isFinite(innerDryRadius) || innerDryRadius<0 ||
        !list(bearings,3,64) || ![...bearings].every(Number.isFinite) ||
        !list(offsets,1,64) || ![...offsets].every(Number.isFinite) ||
        ![radius,r,t,overlap].every(Number.isFinite) ||
        radius<=0 || r<=0 || t<=0 || t>=2*r || overlap<0 ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
        (sampler.grade!==undefined && typeof sampler.grade!=='function')) return fail('invalid_input');
    const half=t/2, reach=Math.sqrt(r*r-half*half)-overlap;
    const choices=[...new Set(offsets.map(offset=>radius+offset))].sort((a,b)=>b-a);
    if (!(reach>0) || innerDryRadius>=choices.at(-1)-r || choices[0]>1000 || r>50) return fail('invalid_dimensions');
    const ids=new Set(), routes=[];
    for (const route of anchors) {
      if (!route || typeof route!=='object' || Array.isArray(route)) return fail('invalid_input');
      const {start,exit,id,name,width=gate?.width}=route;
      if (!point(start) || !point(exit) || !Number.isFinite(width) || width<5.4 ||
          (name!==undefined && (typeof name!=='string' || !name.trim())) ||
          (id!==undefined && !(typeof id==='string' && id.trim() || Number.isSafeInteger(id))) ||
          (id!==undefined && ids.has(id))) return fail('invalid_input');
      if (id!==undefined) ids.add(id);
      routes.push({start,exit,width,id,name});
      const from=dist(center,start), to=dist(center,exit);
      if (!multi && !innerDryRadius && from!==0) return fail('invalid_input');
      if (from<innerDryRadius || from>=to || !Number.isFinite(to)) return fail('invalid_input');
      if (from>0 && (Math.abs(cross(center,exit,start))>eps*to*Math.min(1,from) ||
          (start[0]-center[0])*(exit[0]-center[0])+(start[1]-center[1])*(exit[1]-center[1])<=0))
        return fail('invalid_input');
    }
    const limit=footprint.slice();
    if (dist(limit[0],limit.at(-1))<=eps) limit.pop();
    const edges=segments([...limit,limit[0]]);
    for (const [i,[a,b]] of edges.entries()) {
      const next=edges[(i+1)%edges.length][1];
      if (dist(a,b)<=eps || project(next,a,b).d<=eps || project(a,b,next).d<=eps)
        return fail('invalid_footprint');
      for (let j=i+1;j<edges.length;j++) {
        const [c,d]=edges[j];
        if (j===i+1 || (i===0 && j===edges.length-1)) continue;
        if (Math.min(project(a,c,d).d,project(b,c,d).d,project(c,a,b).d,project(d,a,b).d)<=eps ||
            cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0) return fail('invalid_footprint');
      }
    }
    // Orden angular estricto y saltos menores que π garantizan un anillo simple.
    const angles=bearings.map(a=>((a%turn)+turn)%turn).sort((a,b)=>a-b);
    for (let i=0;i<angles.length;i++) {
      const gap=(angles[i+1]??angles[0]+turn)-angles[i];
      if (gap<=eps || gap>=Math.PI-eps) return fail('invalid_bearings');
    }
    const shift=([x,z],dx,dz)=>[x+dx,z+dz];
    // Resolución máxima en metros y tope de consultas por diagnóstico.
    const step=.25;
    let budget=4000000;
    function safe(x,z) {
      if (--budget<0) throw new RangeError();
      if (!(x>=bounds[0] && x<=bounds[2] && z>=bounds[1] && z<=bounds[3]) ||
          !contains(limit,[x,z]) || sampler.water(x,z)!==-Infinity) return false;
      const ground=sampler.ground(x,z);
      if (!Number.isFinite(ground?.y)) return false;
      const n=ground.n;
      const grade=sampler.grade ? sampler.grade(x,z) : ground.grade ??
        (n?.[1]>0 ? Math.hypot(n[0],n[2])/n[1] : NaN);
      return Number.isFinite(grade) && grade>=0 && grade<=.12;
    }
    function dryCircle([x,z],radius) {
      const samples=4*Math.ceil(turn*radius/(4*step));
      for (let j=0;j<samples;j++) {
        const angle=turn*j/samples;
        if (!safe(x+radius*Math.cos(angle),z+radius*Math.sin(angle))) return false;
      }
      return true;
    }
    function disk([x,z]) {
      if (!safe(x,z)) return false;
      const count=Math.ceil(r/step);
      for (let i=1;i<=count;i++) {
        if (!dryCircle([x,z],i*r/count)) return false;
      }
      return true;
    }
    function strip(a,b,width) {
      const length=dist(a,b), count=Math.ceil(length/step), lanes=Math.ceil(width/step);
      const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
      for (let i=0;i<=count;i++) {
        const along=i*length/count;
        for (let j=-lanes;j<=lanes;j++) {
          const side=lanes ? width*j/lanes : 0;
          if (!safe(a[0]+ux*along-uz*side,a[1]+uz*along+ux*side)) return false;
        }
      }
      return true;
    }
    try {
      if (innerDryRadius>0) {
        if (!dryCircle(center,innerDryRadius)) return fail('unsafe_inner_ring');
      } else if (!safe(...center)) return fail('unsafe_center');
      const radii=[], ring=[];
      for (const angle of angles) {
        const at=d=>shift(center,d*Math.cos(angle),d*Math.sin(angle));
        const origin=innerDryRadius>0 ? at(innerDryRadius) : center;
        const best=choices.find(d=>disk(at(d)) && strip(origin,at(d),0));
        if (best===undefined) return fail('no_safe_radius');
        radii.push(best);
        ring.push(at(best));
      }
      ring.push([...ring[0]]);
      const towers=ring.slice(1).map(p=>[...p]), walls=[];
      const gates=[], sides=segments(ring);
      let area=0;
      for (const [edge,[a,b]] of sides.entries()) {
        const length=dist(a,b), ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
        const at=d=>shift(a,d*ux,d*uz);
        area+=cross(center,a,b)/2;
        if (length<=2*r || !strip(a,b,half)) return fail('unsafe_edge');
        const cuts=[];
        for (const [i,{start,exit,width,id,name}] of routes.entries()) {
          const left=cross(center,exit,a), right=cross(center,exit,b);
          if (!(left<0 && right>0)) continue;
          const along=length*left/(left-right), gap=width/2+r;
          const radial=dist(center,at(along));
          if (radial<=dist(center,start)+eps || !contains(ring,start) ||
              radial+eps>=dist(center,exit) || contains(ring,exit) ||
              cross(a,b,exit)>=0) return fail('unsafe_gate');
          const first=at(along-gap), last=at(along+gap);
          if (gates[i] || along-gap<=2*r || length-along-gap<=2*r ||
              !disk(first) || !disk(last) || !strip(start,exit,width/2)) return fail('unsafe_gate');
          const opening={position:at(along),width,ends:[at(along-width/2),at(along+width/2)]};
          if (multi) {
            opening.roadIndex=i;
            opening.edge=edge;
            opening.towerIndices=[towers.length,towers.length+1];
            if (id!==undefined) opening.id=id;
            if (name!==undefined) opening.name=name;
          }
          towers.push(first,last);
          gates[i]=opening;
          cuts.push([along-gap,along+gap]);
        }
        let cursor=0;
        for (const [first,last] of cuts.sort((p,q)=>p[0]-q[0])) {
          if (first-cursor<=2*r) return fail('unsafe_gate');
          walls.push([at(cursor+reach),at(first-reach)]);
          cursor=last;
        }
        walls.push([at(cursor+reach),at(length-reach)]);
      }
      if (routes.some((_,i)=>!gates[i])) return fail('missing_gate');
      // El orden polar garantiza un solo cruce radial. Comprobar además el
      // espacio lateral de cada acceso frente a todas las torres y murallas.
      if (multi) for (const {start,exit,width} of routes) {
        if (towers.some(p=>project(p,start,exit).d<r+width/2-eps) ||
            walls.some(([a,b])=>segmentDistance(a,b,start,exit)<half+width/2-eps)) return fail('unsafe_gate');
      }
      for (const [i,p] of towers.entries()) {
        if (towers.slice(i+1).some(q=>dist(p,q)<=2*r)) return fail('tower_overlap');
        if (walls.some(([a,b])=>{const {d,t}=project(p,a,b);return t>0 && t<1 && d<=r+half;}))
          return fail('wall_overlap');
      }
      const seam=Math.max(0,r-Math.hypot(reach,half));
      const openings=multi ? {gates} : {gate:gates[0]};
      return {ok:true,reason:null,angles,radii,ring,area,walls,towers,...openings,reach,seam};
    } catch {
      return fail(budget<0?'sample_limit':'terrain_error');
    }
  }

  // Posiciones normalizadas como en geometry. El llamador de plan aporta options.type.
  function planSettlementDefenses(result, options={}) {
    const type=options?.type ?? result?.type;
    const geometry=result?.geometry, scale=result?.scale;
    const draft={ok:true,reason:null,type,walls:[],gates:[],towers:[],refuge:null,access:null,diagnostics:[]};
    const fail=reason=>({...draft,ok:false,reason,towers:[],refuge:null,access:null,diagnostics:[reason]});
    if (options?.worldId!=='eirden') return fail('unsupported_world');
    if (options.template!==undefined && options.template!==false) return fail('unsupported_template');
    const {clearFootprint}=options;
    if (typeof clearFootprint!=='function') return fail('missing_clear_footprint');
    if (!type) return fail('missing_type');
    if (type!=='villa' && type!=='pueblo') return fail('unsupported_type');
    if (!geometry) return fail('missing_geometry');
    if (!Number.isFinite(scale) || scale<=0) return fail('invalid_scale');

    const key=result.key ?? type;
    function accepts(id,kind,position,sizeMeters) {
      const [x,z]=position.map(v=>(v-.5)*scale);
      const r=sizeMeters/2;
      try {
        return clearFootprint({id,type:kind,position:[...position],sizeMeters,
          bounds:[x-r,z-r,x+r,z+r],marginMeters:1})===true;
      } catch {
        return false;
      }
    }

    if (type==='villa') {
      const sites=geometry.landmarks;
      if (!Array.isArray(sites)) return fail('missing_landmarks');
      const refuge=sites.find(s=>s?.type==='taller' && roadPoint(s.position));
      const access=sites.find(s=>s?.type==='granja' && roadPoint(s.position));
      if (!refuge) return fail('missing_refuge_anchor');
      if (!access) return fail('missing_access_anchor');
      const id='refugio:'+key;
      if (!accepts(id,'refugio',refuge.position,8)) return fail('blocked_footprint');
      draft.refuge={id,type:'refugio',position:[...refuge.position]};
      draft.access={id:'acceso:'+key,type:'simple',position:[...access.position]};
      return draft;
    }

    const {walls,gates}=geometry;
    if (!Array.isArray(walls) || !walls.length) return fail('missing_walls');
    if (!Array.isArray(gates) || !gates.length) return fail('missing_gates');
    if (![...gates].every(g=>roadPoint(g?.position))) return fail('invalid_gates');
    if (![...walls].every(w=>Array.isArray(w?.points) && w.points.length>=2 && [...w.points].every(roadPoint)))
      return fail('invalid_walls');
    draft.walls=structuredClone(walls);
    draft.gates=structuredClone(gates);
    draft.wallDimensions={heightMeters:4,thicknessMeters:1};

    // Repartir referencias decorativas por longitud de polilínea, incluso en el cierre.
    for (const [wallIndex,wall] of walls.entries()) {
      const edges=segments(wall.points).map(([a,b])=>({
        a,b,meters:Math.hypot(b[0]-a[0],b[1]-a[1])*scale
      }));
      const length=edges.reduce((sum,e)=>sum+e.meters,0);
      if (!length || edges.some(e=>!e.meters)) {
        draft.diagnostics.push('degenerate_wall');
        continue;
      }
      const count=Math.max(Math.ceil(length/50),Math.round(length/40));
      if (count>Math.floor(length/30) || count>4096) {
        draft.diagnostics.push('unsupported_wall_length');
        continue;
      }
      const spacing=length/count;
      // Desplazar toda la serie si una referencia coincide con una puerta.
      function sample(phase) {
        const towers=[];
        let offset=spacing*phase;
        for (const {a,b,meters} of edges) {
          while (offset<meters) {
            const t=offset/meters;
            const position=a.map((v,i)=>v+(b[i]-v)*t);
            if (gates.some(g=>Math.hypot(g.position[0]-position[0],g.position[1]-position[1])<1e-8))
              return null;
            const id='torre:'+key+':'+wallIndex+':'+towers.length;
            towers.push({id,type:'decorative',wallIndex,position,heightMeters:5});
            offset+=spacing;
          }
          offset-=meters;
        }
        return towers;
      }
      const towers=sample(.5) ?? sample(.25) ?? sample(.75);
      if (towers) draft.towers.push(...towers);
      else draft.diagnostics.push('tower_gate_overlap');
    }
    if (draft.diagnostics.length) return fail(draft.diagnostics[0]);
    for (const tower of draft.towers) {
      if (!accepts(tower.id,'torre',tower.position,4)) return fail('blocked_footprint');
    }
    return draft;
  }

  function traceTerrainPath(input) {
    const {start,end,bounds,step=2,validateEdge,maxNodes=2048}=input??{};
    const fail=reason=>({ok:false,reason});
    const finiteArray=(a,length)=>Array.isArray(a) && a.length===length && [...a].every(Number.isFinite);
    if (!finiteArray(start,2) || !finiteArray(end,2) || !finiteArray(bounds,4) ||
        !Number.isFinite(step) || step<=0 || !Number.isInteger(maxNodes) || maxNodes<1 ||
        typeof validateEdge!=='function') return fail('invalid_input');
    const [left,top,right,bottom]=bounds;
    const inside=([x,z])=>x>=left && x<=right && z>=top && z<=bottom;
    const columns=(right-left)/step, rows=(bottom-top)/step;
    if (left>=right || top>=bottom || !inside(start) || !inside(end) ||
        !Number.isSafeInteger(Math.ceil(columns)) || !Number.isSafeInteger(Math.ceil(rows)) ||
        !Number.isFinite(Math.hypot(right-left,bottom-top))) return fail('invalid_input');

    const limit=Math.min(maxNodes,2048);
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const checks=new Map();
    let capped=false;
    let validatorError=false;
    function allowed(a,b) {
      const key=a.join(',')+'>'+b.join(',');
      if (checks.has(key)) return checks.get(key);
      if (checks.size>=16384) {
        capped=true;
        return false;
      }
      let clear;
      try {
        clear=validateEdge([...a],[...b])===true;
      } catch {
        validatorError=true;
        return false;
      }
      checks.set(key,clear);
      return clear;
    }
    function traversable(a,b) {
      if (!allowed(a,b)) return false;
      if (a[0]===b[0] || a[1]===b[1]) return true;
      // Both orthogonal routes around the corner must be clear in travel order.
      const x=[b[0],a[1]], z=[a[0],b[1]];
      return allowed(a,x) && allowed(x,b) && allowed(a,z) && allowed(z,b);
    }

    const origin=[...start], goal=[...end];
    if (!distance(origin,goal)) {
      if (!allowed(origin,goal)) return fail(validatorError ? 'validator_error' : 'blocked');
      return {ok:true,reason:null,path:[origin],distance:0};
    }
    if (limit<2) return fail('cap');
    const offsets=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
    const lattice=(i,j)=>[left+i*step,top+j*step];
    function indices(value,min) {
      const low=Math.floor((value-min)/step);
      if (min+low*step===value) return [low];
      if (min+(low+1)*step===value) return [low+1];
      return [low,low+1];
    }
    function anchors([x,z]) {
      const result=[];
      for (const j of indices(z,top)) {
        for (const i of indices(x,left)) {
          const point=lattice(i,j);
          if (inside(point)) result.push({point,i,j});
        }
      }
      return result;
    }
    const starts=anchors(origin), ends=anchors(goal);
    const first=starts.find(a=>!distance(a.point,origin));
    const last=ends.find(a=>!distance(a.point,goal));
    const nodes=new Map(), open=new Set();
    function add(point,i,j) {
      const h=distance(point,goal);
      const node={point,i,j,h,index:nodes.size,g:Infinity,f:Infinity,parent:null};
      nodes.set(point.join(','),node);
      return node;
    }
    const source=add(origin,first?.i,first?.j);
    const target=add(goal,last?.i,last?.j);
    source.g=0;
    source.f=source.h;
    open.add(source);
    const earlier=(a,b)=>a.f-b.f || a.h-b.h || a.index-b.index;
    while (open.size) {
      let current;
      for (const node of open) {
        if (!current || earlier(node,current)<0) current=node;
      }
      if (current===target) {
        const path=[];
        for (let node=current;node;node=node.parent) path.push(node.point);
        return {ok:true,reason:null,path:path.reverse(),distance:current.g};
      }
      open.delete(current);
      const {point,i,j}=current;
      const neighbors=current===source && !first ? starts.slice() :
        offsets.map(([dx,dz])=>({point:lattice(i+dx,j+dz),i:i+dx,j:j+dz}));
      if (!last && ends.some(a=>a.i===i && a.j===j)) neighbors.push(target);
      for (const next of neighbors) {
        if (!inside(next.point)) continue;
        let node=nodes.get(next.point.join(','));
        const g=current.g+distance(point,next.point);
        if (node && g>=node.g) continue;
        if (!traversable(point,next.point)) {
          if (validatorError) return fail('validator_error');
          if (capped) return fail('cap');
          continue;
        }
        if (!node) {
          if (nodes.size>=limit) return fail('cap');
          node=add(next.point,next.i,next.j);
        }
        node.g=g;
        node.f=g+node.h;
        node.parent=current;
        open.add(node);
      }
    }
    return fail('blocked');
  }

  // Coordenadas locales en metros. Cada llamada al terreno consume presupuesto,
  // incluso en las franjas que luego se subdividen.
  function defensiveFoundationProfile(input) {
    const {kind,center,towerRadius:r,a,b,wallThickness:t,bounds,sampler,maxSamples=1000000}=input??{};
    const policyVersion=1, step=.25;
    let samples=0;
    const fail=reason=>({ok:false,reason,kind,policyVersion,samples});
    const success=plan=>({ok:true,reason:null,kind,policyVersion,samples,...plan});
    function coordinates(p,n) {
      if (!Array.isArray(p) || p.length!==n) return false;
      for (let i=0;i<n;i++) {
        if (!Object.hasOwn(p,i) || !Number.isFinite(p[i]) || Math.abs(p[i])>1e9) return false;
      }
      return true;
    }
    if (!coordinates(bounds,4) || bounds[0]>=bounds[2] || bounds[1]>=bounds[3] ||
        !Number.isInteger(maxSamples) || maxSamples<1 || maxSamples>1000000 ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function')
      return fail('invalid_input');

    let minY, maxY;
    function check(x,z) {
      if (x<bounds[0] || z<bounds[1] || x>bounds[2] || z>bounds[3]) return 'out_of_bounds';
      if (samples>=maxSamples) return 'sample_limit';
      samples++;
      const water=sampler.water(x,z);
      if (water!==-Infinity) return Number.isFinite(water)?'wet':'invalid_water';
      if (samples>=maxSamples) return 'sample_limit';
      samples++;
      const y=sampler.ground(x,z)?.y;
      if (!Number.isFinite(y)) return 'invalid_ground';
      minY=Math.min(minY,y);
      maxY=Math.max(maxY,y);
      return null;
    }
    const levels=()=>({y:minY,minY,maxY,rise:maxY-minY});
    try {
      if (kind==='torre') {
        if (!coordinates(center,2) || !Number.isFinite(r) || r<=0 || r>50)
          return fail('invalid_tower');
        const [x,z]=center, radiusPhysical=r+.55, rings=Math.ceil(radiusPhysical/step);
        minY=Infinity;
        maxY=-Infinity;
        const error=check(x,z);
        if (error) return fail(error);
        for (let i=1;i<=rings;i++) {
          const radius=radiusPhysical*i/rings, count=4*Math.ceil(Math.PI*radius/(2*step));
          for (let j=0;j<count;j++) {
            const angle=2*Math.PI*j/count;
            const error=check(x+radius*Math.cos(angle),z+radius*Math.sin(angle));
            if (error) return fail(error);
            if (maxY-minY>.5) return fail('tower_rise');
          }
        }
        return success({pad:{center:[x,z],radiusPhysical,...levels()}});
      }
      if (kind!=='muralla' || !coordinates(a,2) || !coordinates(b,2) ||
          !Number.isFinite(t) || t<=0 || t>100 || !(t/2>0)) return fail('invalid_wall');
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if (length<1 || length>1000) return fail('invalid_length');
      const ux=(b[0]-a[0])/length, uz=(b[1]-a[1])/length;
      const at=d=>[a[0]+ux*d,a[1]+uz*d];
      const half=t/2, lanes=Math.ceil(half/step);
      const count=Math.ceil(length/17.98), pending=[], spans=[];
      for (let i=count;i>0;i--) pending.push([i===1 ? 0 : length*(i-1)/count,i===count ? length : length*i/count]);
      while (pending.length) {
        const [start,end]=pending.pop();
        const from=start===0 ? [a[0],a[1]] : at(start-.01);
        const to=end===length ? [b[0],b[1]] : at(end+.01);
        const dx=to[0]-from[0], dz=to[1]-from[1], physical=Math.hypot(dx,dz);
        const rows=Math.ceil(physical/step);
        minY=Infinity;
        maxY=-Infinity;
        // Recorrer toda la franja antes de dividir: el nuevo muestreo podría
        // omitir un punto mojado o inválido de la malla original.
        for (let i=0;i<=rows;i++) {
          const x=from[0]+dx*i/rows, z=from[1]+dz*i/rows;
          for (let j=-lanes;j<=lanes;j++) {
            const offset=half*j/lanes;
            const error=check(x-dz/physical*offset,z+dx/physical*offset);
            if (error) return fail(error);
          }
        }
        if (maxY-minY>.5) {
          const core=end-start;
          if (core<2) return fail('wall_rise');
          if (spans.length+pending.length+2>1024) return fail('span_limit');
          // Conservar la capacidad de formar tramos de al menos un metro.
          const units=Math.floor(core);
          const mid=start+core*Math.floor(units/2)/units;
          pending.push([mid,end],[start,mid]);
          continue;
        }
        const previous=spans.at(-1);
        if (previous && Math.abs(previous.y-minY)>.5) return fail('wall_step');
        spans.push({a:from,b:to,start,end,...levels()});
      }
      return success({spans});
    } catch {
      return fail('terrain_error');
    }
  }

  function attachTerrainGate(input) {
    let attempts=0, samples=0;
    const fail=reason=>({ok:false,reason,attempts,samples});
    const geometry=terrainGateCandidates(input);
    if (!geometry.ok) return fail(geometry.reason);
    const {draft,bounds,sampler,maxSamples=1000000}=input;
    const {ring,area,towerPads,wallProfiles,reach,seam}=draft;
    if (!Array.isArray(bounds) || bounds.length!==4 ||
        ![...bounds].every(v=>Number.isFinite(v) && Math.abs(v)<=1e9) ||
        bounds[0]>=bounds[2] || bounds[1]>=bounds[3] ||
        !Number.isInteger(maxSamples) || maxSamples<1 || maxSamples>1000000 ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
        (sampler.grade!==undefined && typeof sampler.grade!=='function'))
      return fail('invalid_input');

    // terrainGateCandidates ya cotejó centros, radios, extremos y solapes.
    // Verificar las cotas y las subdivisiones originales antes de consultar el terreno.
    const n=towerPads.length;
    const validPoint=p=>Math.abs(p[0])<=1e9 && Math.abs(p[1])<=1e9;
    function validLevels({y,minY,maxY,rise}) {
      return [y,minY,maxY,rise].every(Number.isFinite) && y===minY &&
        rise===maxY-minY && rise>=0 && rise<=.5;
    }
    const joins=(span,pad)=>Math.abs(span.y-pad.y)<=.5;
    if (!(input.wallThickness/2>0) || !towerPads.every(p=>validPoint(p.center) && validLevels(p)))
      return fail('invalid_draft');
    for (const [i,profile] of wallProfiles.entries()) {
      const [a,b]=draft.walls[i];
      const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if (!validPoint(a) || !validPoint(b) || length<1 || length>1000)
        return fail('invalid_draft');
      let index=0, previous=towerPads[(i+n-1)%n];
      function validSegment(start,end) {
        const span=profile[index];
        if (!span || span.start!==start) return false;
        if (span.end===end) {
          if (!validLevels(span) || !joins(span,previous)) return false;
          previous=span;
          index++;
          return true;
        }
        // Solo se admiten cortes que pueda producir defensiveFoundationProfile.
        const core=end-start;
        if (core<2 || span.end>end) return false;
        const units=Math.floor(core);
        const mid=start+core*Math.floor(units/2)/units;
        return validSegment(start,mid) && validSegment(mid,end);
      }
      const count=Math.ceil(length/17.98);
      for (let j=0;j<count;j++) {
        if (!validSegment(length*j/count,j+1===count ? length : length*(j+1)/count))
          return fail('invalid_draft');
      }
      if (index!==profile.length || !joins(previous,towerPads[i])) return fail('invalid_draft');
    }

    // Ambos validadores capturan excepciones. Conservar el motivo del corte
    // y contar solo las consultas que llegan al proveedor.
    let stopped, reason;
    function sample(method,x,z) {
      if (x<bounds[0] || x>bounds[2] || z<bounds[1] || z>bounds[3]) {
        stopped='out_of_bounds';
        throw new RangeError(stopped);
      }
      if (samples>=maxSamples) {
        stopped='sample_limit';
        throw new RangeError(stopped);
      }
      samples++;
      return sampler[method](x,z);
    }
    const counted={
      water(x,z) {
        const level=sample('water',x,z);
        if (level!==-Infinity && !Number.isFinite(level)) throw new TypeError('water');
        return level;
      },
      ground:(x,z)=>sample('ground',x,z)
    };
    if (sampler.grade) counted.grade=(x,z)=>sample('grade',x,z);

    candidates: for (const {edge,offset,crossing,towers,walls,gate,towerRadius,wallThickness} of geometry.candidates) {
      if (samples>=maxSamples) return fail('sample_limit');
      attempts++;
      const lane=validateTerrainSegment(...crossing,counted,6);
      if (!lane.ok) {
        reason=stopped??lane.reason;
        if (reason==='sample_limit' || reason==='terrain_error' || reason==='invalid') return fail(reason);
        stopped=null;
        continue;
      }

      const pads=[], profiles=[];
      for (const part of [
        {kind:'torre',center:towers[n],towerRadius},
        {kind:'torre',center:towers[n+1],towerRadius},
        {kind:'muralla',a:walls[edge][0],b:walls[edge][1],wallThickness},
        {kind:'muralla',a:walls[edge+1][0],b:walls[edge+1][1],wallThickness}
      ]) {
        if (samples>=maxSamples) return fail('sample_limit');
        const result=defensiveFoundationProfile({...part,bounds,sampler:counted,maxSamples:maxSamples-samples});
        if (!result.ok) {
          reason=result.reason;
          if (reason==='sample_limit' || reason==='terrain_error' || reason==='invalid_ground')
            return fail(reason);
          continue candidates;
        }
        if (result.pad) pads.push(result.pad);
        else profiles.push(result.spans);
      }
      const [left,right]=profiles;
      if (!joins(left[0],towerPads[(edge+n-1)%n]) || !joins(left.at(-1),pads[0]) ||
          !joins(right[0],pads[1]) || !joins(right.at(-1),towerPads[edge])) {
        reason='wall_step';
        continue;
      }
      const nextProfiles=wallProfiles.slice();
      nextProfiles.splice(edge,1,left,right);
      return {ok:true,reason:null,foundationPolicy:'stepped-v1',ring,area,towers,
        towerPads:[...towerPads,...pads],walls,wallProfiles:nextProfiles,gates:[gate],
        reach,seam,crossing,edge,offset,attempts,samples};
    }
    return fail(reason);
  }

  // Metros locales. La dirección regional apunta desde la villa hacia el vecino.
  // El contexto aporta una arista incidente, la máscara dryMask(x,z) y el terreno.
  function draftVillaRoute(input) {
    const full=input?.fullCorridorV1===true;
    const grid=full?2:4;
    const {atlas,node,edgeId,plan:draft,roadContext,bounds,step=grid,maxNodes=full?1200:512,maxSamples=2000000}=input??{};
    const {geometry,scale}=draft??{};
    const {sampler,clearCorridor,dryMask}=roadContext??{};
    let samples=0, attempts=0, visited=0;
    const fail=reason=>({ok:false,reason,path:[],attempts,samples,visited});
    const empty=a=>Array.isArray(a) && a.length===0;
    const integer=(v,max)=>Number.isInteger(v) && v>=1 && v<=max;
    const label=s=>typeof s==='string' && s.length<=128 && s.trim().length>0;
    const world=atlas?.world;
    if (world?.meta?.id!=='eirden' || world.meta.mode!=='eirden' || world.meta.version!==1 ||
        !(atlas.nodeById instanceof Map) ||
        !(atlas.edgesByNode instanceof Map) || !Array.isArray(world.nodes) ||
        !Array.isArray(world.edges) || !label(node?.id)) return fail('invalid_input');
    const canonical=atlas.nodeById.get(node.id);
    if (canonical!==node || !world.nodes.includes(canonical) ||
        canonical.type!=='villa' || !empty(canonical.waterIds) || canonical.cityLayoutId!=null ||
        !empty(geometry?.walls) || !empty(geometry.water) || !empty(geometry.gates))
      return fail('unsupported_layout');
    if (!Number.isFinite(scale) || scale<60 || scale>500 ||
        step!==grid ||
        !integer(maxNodes,2048) || !integer(maxSamples,4000000) ||
        typeof sampler?.ground!=='function' || typeof sampler.water!=='function' ||
        (sampler.grade!==undefined && typeof sampler.grade!=='function') ||
        typeof dryMask!=='function' || typeof clearCorridor!=='function' ||
        typeof roadContext.certifyCore!=='function' ||
        (full && typeof roadContext.certifyCorridorDisk!=='function')) return fail('invalid_input');

    const incident=atlas.edgesByNode.get(canonical.id);
    if (!label(edgeId) || !Array.isArray(incident)) return fail('invalid_connection');
    const link=incident.find(entry=>entry?.edge?.id===edgeId);
    const edge=link?.edge;
    if (!edge || !world.edges.includes(edge) || edge.type!=='terrestre' ||
        !Number.isFinite(edge.distanceKm) || edge.distanceKm<=0 ||
        (edge.bidirectional!==undefined && typeof edge.bidirectional!=='boolean') ||
        !label(edge.from) || !label(edge.to) || edge.from.trim()===edge.to.trim() ||
        !(edge.from===canonical.id || (edge.to===canonical.id && edge.bidirectional===true)))
      return fail('invalid_connection');
    const neighborId=edge.from===canonical.id ? edge.to : edge.from;
    const neighbor=atlas.nodeById.get(neighborId);
    if (link.nodeId!==neighborId || neighbor?.id!==neighborId || !world.nodes.includes(neighbor) ||
        ![canonical.x,canonical.y,neighbor.x,neighbor.y].every(Number.isFinite))
      return fail('invalid_connection');
    const direction=[neighbor.x-canonical.x,neighbor.y-canonical.y];
    const length=Math.hypot(...direction);
    if (!Number.isFinite(length) || !length) return fail('invalid_connection');
    const expected=plan('eirden',canonical,null);
    if (draft.key!==expected.key || scale!==expected.scale) return fail('invalid_plan');
    const dx=direction[0]/length, dz=direction[1]/length, half=scale/2;
    const limits=bounds??[-half,-half,half,half];
    if (!Array.isArray(limits) || limits.length!==4 ||
        ![...limits].every(v=>Number.isFinite(v) && Math.abs(v)<=half)) return fail('invalid_bounds');
    const [left,top,right,bottom]=limits;
    if (left>=right || top>=bottom) return fail('invalid_bounds');
    const inside=(x,z)=>x>=left && x<=right && z>=top && z<=bottom;
    // El eje queda dentro del plano. La huella de 3 m puede rebasar su borde.
    const rawInside=full
      ? (x,z)=>Math.abs(x)<=half+1.5 && Math.abs(z)<=half+1.5
      : inside;

    // Un solo presupuesto para todos los intentos, incluidos los rechazos.
    let stopped=null;
    function call(owner,method,...args) {
      if (samples>=maxSamples) {
        stopped='sample_limit';
        throw new RangeError(stopped);
      }
      samples++;
      return owner[method](...args);
    }
    const counted={
      water(x,z) {
        if (!rawInside(x,z) || call(roadContext,'dryMask',x,z)!==true) return Infinity;
        return call(sampler,'water',x,z);
      },
      ground:(x,z)=>call(sampler,'ground',x,z)
    };
    if (sampler.grade) counted.grade=(x,z)=>call(sampler,'grade',x,z);
    const normalized=point=>point.map(v=>.5+v/scale);
    const minNormalY=1/Math.hypot(1,.10-1e-9);
    function validateEdge(a,b) {
      const segment=validateTerrainSegment(a,b,counted,3,{roadClass:'primary'});
      if (segment.reason==='terrain_error' || segment.reason==='invalid') {
        stopped=stopped??'terrain_error';
        throw new Error(stopped);
      }
      if (!segment.ok || call(roadContext,'clearCorridor',[normalized(a),normalized(b)],
          scale,{widthMain:3,approachMeters:0})!==true) return false;
      if (full) {
        // Cinco discos por tramo de 2 m, incluidas ambas juntas.
        for (let k=0;k<=4;k++) {
          const x=a[0]+(b[0]-a[0])*k/4, z=a[1]+(b[1]-a[1])*k/4;
          if (call(roadContext,'certifyCorridorDisk',x,z,1.75,minNormalY)!==true) return false;
        }
      }
      return true;
    }

    function validCore([x,z]) {
      if (!inside(x-4,z-4) || !inside(x+4,z+4) ||
          call(roadContext,'certifyCore',x,z,4,1/Math.hypot(1,.10))!==true) return false;
      // Vértices y centros de celdas de 1 m, incluido el límite del disco.
      for (const offset of [0,.5]) {
        for (let i=-4+offset;i<=4;i++) {
          for (let j=-4+offset;j<=4;j++) {
            if (i*i+j*j<=16 && counted.water(x+i,z+j)!==-Infinity) return false;
          }
        }
      }
      return true;
    }

    function access(offset) {
      const x=-dz*offset, z=dx*offset;
      if (!full) return [dx*radius-dz*offset,dz*radius+dx*offset];
      // Intersección de la recta desplazada con el lado dominante.
      if (Math.abs(dx)>=Math.abs(dz)) {
        const side=Math.sign(dx)*half;
        return [side,z+dz*((side-x)/dx)];
      }
      const side=Math.sign(dz)*half;
      return [x+dx*((side-z)/dz),side];
    }
    const radius=.4*scale, limit=Math.min(maxNodes,2048);
    const moves=[[1,0],[0,1],[-1,0],[0,-1]];
    const offsets=[0,4,-4,8,-8,12,-12,16,-16,20,-20];
    if (full) offsets.push(24,-24,28,-28,32,-32);
    for (const offset of offsets) {
      const start=access(offset);
      if (!inside(...start)) continue;
      if (visited>=limit) return fail('cap');
      attempts++;
      visited++;
      const queue=[{i:0,j:0,point:start,parent:null}];
      const seen=new Set(['0,0']);
      const nearest=Math.hypot(...start.map(v=>v-step*Math.round(v/step)));
      let best=null, bestRadius=scale*.3;
      // BFS ortogonal: cada punto tiene un camino comprobado desde este acceso.
      for (let head=0;head<queue.length && visited<limit;head++) {
        const current=queue[head];
        for (const [di,dj] of moves) {
          const i=current.i+di, j=current.j+dj, key=i+','+j;
          const point=[start[0]+i*step,start[1]+j*step];
          if (seen.has(key) || !inside(...point)) continue;
          const next={i,j,point,parent:current};
          const r=Math.hypot(...point);
          try {
            if (!validateEdge(current.point,point)) continue;
            if (r<=bestRadius && (!best || r<bestRadius) && validCore(point)) {
              best=next;
              bestRadius=r;
            }
          } catch {
            return fail(stopped??'validator_error');
          }
          seen.add(key);
          queue.push(next);
          visited++;
          if (visited>=limit || bestRadius===nearest) break;
        }
        if (bestRadius===nearest) break;
      }
      if (best) {
        const path=[];
        for (let p=best;p;p=p.parent) path.push(p.point);
        path.reverse();
        return {ok:true,reason:null,edgeId,direction,offset,path,core:[...best.point],
          distance:(path.length-1)*step,attempts,samples,visited,
          ...(full?{fullCorridorV1:true,ready:true}:{provisional:true})};
      }
      if (visited>=limit) return fail('cap');
    }
    return fail('blocked');
  }

  function validVillaKit(kit) {
    const {w,d,door}=kit??{};
    return !Array.isArray(kit) && !Array.isArray(door) && door?.side===2 &&
      [w,d,door.at,door.w].every(Number.isFinite) && w>0 && d>0 &&
      door.at>=0 && door.at<=1 && door.w>0 && door.w<=2 &&
      door.w/2<=Math.min(door.at,1-door.at)*w;
  }

  function villaEntry(kit,x,z,yaw,envelope,at) {
    const c=Math.cos(yaw),s=Math.sin(yaw),step=1;
    const halo=step*(Math.abs(c)+Math.abs(s));
    const w=kit.w+.16+2*halo,d=kit.d+.16+2*halo;
    const u=(.5-kit.door.at)*kit.w;
    const world=v=>[x+u*c+v*s,z+v*c-u*s];
    // Reservar la transición máxima antes de consultar el terreno.
    const apron=world(Math.max(envelope[3],d/2+.35,kit.d/2+.08)+.20);
    return {w,d,path:[at,apron,world(kit.d/2)],width:2,doorWidth:kit.door.w};
  }

  function villaCertificate(certifyLot,candidate,entry) {
    const {x,z,yaw,envelope:[left,right,back,front]}=candidate;
    const result=certifyLot(candidate);
    if (result?.ok!==true || Array.isArray(result) ||
        Object.keys(result).some(k=>!['ok','y','foundationMark','reason'].includes(k))) return null;
    const {foundationMark:mark,y}=result;
    if (mark?.kind!=='llano' || Array.isArray(mark) ||
        Object.keys(mark).some(k=>!['kind','x','z','yaw','y','w','d','soft'].includes(k))) return null;
    const {w,d,soft}=mark;
    if (mark.x!==x || mark.z!==z || mark.yaw!==yaw ||
        ![x,z,yaw,y,w,d,soft].every(Number.isFinite) || mark.y!==y-.10 ||
        w!==entry.w || d!==entry.d || soft<=0 || soft>.35 ||
        w/2+soft>Math.min(-left,right)+1e-8 ||
        d/2+soft>Math.min(-back,front)+1e-8) return null;
    return {y,foundationMark:{kind:'llano',x,z,yaw,y:y-.10,w,d,soft}};
  }

  function draftVillaLots(input) {
    const {atlas,node,plan:draft,edgeId,roadContext,footprints,nativeKits,clearCorridor,certifyLot,maxLots=17,candidateBudget=2048,
      padMargin=1.43}=input??{};
    const required=[{id:'posada'},{id:'herreria'}];
    const fail=reason=>({ok:false,reason,buildings:[],foundationMarks:[],
      deficits:{services:required.map(s=>s.id),homes:Number.isSafeInteger(maxLots)&&maxLots>=2?maxLots-2:null}});
    if (typeof clearCorridor!=='function' || typeof certifyLot!=='function' ||
        !Number.isSafeInteger(maxLots) || maxLots<2 || maxLots>512 ||
        !Number.isFinite(padMargin) || padMargin<0) return fail('invalid_input');
    if (!Number.isSafeInteger(candidateBudget) || candidateBudget<1 || candidateBudget>2048)
      return fail('candidate_budget');
    const route=draftVillaRoute({atlas,node,plan:draft,edgeId,roadContext,fullCorridorV1:true});
    if (!route.ok) return fail(route.reason);
    if (route.ok!==true || route.ready!==true || route.fullCorridorV1!==true || route.provisional)
      return fail('invalid_route');
    const {path,core}=route;
    const {scale,geometry:geo}=draft;
    const point=p=>Array.isArray(p)&&p.length===2&&[...p].every(Number.isFinite);
    const protectedAreas=geo.protectedAreas??[];
    if (!Array.isArray(protectedAreas) || ![...protectedAreas].every(poly=>Array.isArray(poly) &&
        poly.length>=3 && [...poly].every(p=>point(p)&&p.every(v=>v>=0&&v<=1)))) return fail('invalid_plan');
    const points=path.map(p=>p.map(v=>v/scale+.5)),main=points.map((_,i)=>i);
    const graph={points,main,links:main.slice(1).map(i=>[i-1,i]),widthMain:3};
    // Ventana nominal de búsqueda, sin inferir un perímetro ni superficie ocupada.
    const geometry={walls:[],protectedAreas,districts:[{type:'residencial',polygon:[[0,0],[1,0],[1,1],[0,1]]}]};
    // Paso nativo de villa de 1 m, más .08 de cimiento y .35 de transición.
    const lots=selectLots({geometry,graph,scale,footprints,nativeKits,required,targets:[maxLots-2],
      clearCorridor,certifyLot,maxLots,candidateBudget,rural:{core,padMargin:Math.max(1.43,padMargin)}});
    if (!lots.foundationMarks) return fail(lots.reason);
    const homes=lots.deficits.districts[0]?.missing??0;
    return {...lots,route,ok:lots.reason===null,reason:lots.reason==='district_deficit'?'home_deficit':lots.reason,
      deficits:{services:lots.deficits.services,homes}};
  }

  function draftVillaBranches(input) {
    const {atlas,node,plan:draft,edgeId,roadContext,maxBranches=2}=input??{};
    const valid=Number.isInteger(maxBranches) && maxBranches>=0 && maxBranches<=2;
    const fail=reason=>({ok:false,reason,graph:{points:[],links:[]},branchPaths:[],
      deficits:{branches:valid?maxBranches:null}});
    if (!valid) return fail('invalid_input');
    try {
      const route=draftVillaRoute({atlas,node,plan:draft,edgeId,roadContext,fullCorridorV1:true});
      if (!route.ok || !route.ready || !route.fullCorridorV1 || route.provisional)
        return fail(route.reason??'invalid_route');
      const {scale,geometry}=draft;
      const areas=geometry.protectedAreas??[];
      const local=p=>p.map(v=>(v-.5)*scale);
      if (!Array.isArray(areas) || ![...areas].every(poly=>Array.isArray(poly) && poly.length>=3 &&
          [...poly].every(p=>Array.isArray(p) && p.length===2 &&
            [...p].every(v=>Number.isFinite(v) && v>=0 && v<=1)))) return fail('invalid_plan');
      const protectedAreas=areas.map(poly=>poly.map(local));
      const {path,core}=route;
      const points=path.map(p=>[...p]), main=points.map((_,i)=>i);
      const links=main.slice(1).map(i=>[i-1,i]);
      const roles=links.map(()=>'primary'), branchPaths=[];
      const graph={points,links,roles,main,widthMain:3,widthBranch:3,units:'m'};
      const roads=segments(path);
      const {sampler}=roadContext;
      const normal=1/Math.hypot(1,.12);
      const radius=1.75, limit=scale/2-radius;
      const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
      const norm=p=>p.map(v=>.5+v/scale);
      const inside=(p,r)=>p.every(v=>Math.abs(v)+r<=scale/2);
      function reserved(a,b,r) {
        return project(core,a,b).d<=4+r || protectedAreas.some(poly=>
          contains(poly,a) || segments([...poly,poly[0]]).some(([c,d])=>segmentDistance(a,b,c,d)<=r));
      }
      const terrain={
        ground:(x,z)=>sampler.ground(x,z),
        water:(x,z)=>roadContext.dryMask(x,z)===true?sampler.water(x,z):Infinity
      };
      if (sampler.grade) terrain.grade=(x,z)=>sampler.grade(x,z);
      function certified(a,b) {
        const check=validateTerrainSegment(a,b,terrain,3);
        if (check.reason==='terrain_error' || check.reason==='invalid') throw new Error('terrain_error');
        if (!check.ok || roadContext.clearCorridor([norm(a),norm(b)],scale,
            {widthMain:3,approachMeters:0})!==true) return false;
        const n=Math.ceil(distance(a,b)/.5);
        for (let i=0;i<=n;i++) {
          const x=a[0]+(b[0]-a[0])*i/n, z=a[1]+(b[1]-a[1])*i/n;
          if (roadContext.certifyCorridorDisk(x,z,radius,normal)!==true) return false;
        }
        return true;
      }

      // Salidas perpendiculares en tramos rectos. Ordenar por desnivel acumulado
      // antes de gastar el presupuesto de A* en rodeos.
      const candidates=[];
      for (let i=4;maxBranches && i<path.length-4;i+=2) {
        const start=path[i], prev=path[i-1], next=path[i+1];
        if (!inside(start,radius) || distance(prev,next)<3.99 || distance(start,core)<10) continue;
        for (const side of [-1,1]) {
          const dx=Math.sign(next[1]-prev[1])*side, dz=-Math.sign(next[0]-prev[0])*side;
          let y=sampler.ground(...start)?.y, climb=0;
          for (let m=2;m<=32;m+=2) {
            const end=[start[0]+dx*m,start[1]+dz*m];
            if (!inside(end,radius)) break;
            const h=sampler.ground(...end)?.y;
            if (!Number.isFinite(h) || !Number.isFinite(y)) break;
            climb+=Math.abs(h-y);
            y=h;
            if (m<20 || m%4 || !inside(end,4) || reserved(end,end,4) ||
                roads.some(([a,b])=>project(end,a,b).d<20) ||
                terrain.water(...end)!==-Infinity) continue;
            candidates.push({i,start,end,dx,dz,score:climb/m+.001*(32-m)});
          }
        }
      }
      candidates.sort((a,b)=>a.score-b.score);
      const used=new Set();
      let attempts=0;
      for (const {i,start,end,dx,dz} of candidates) {
        if (branchPaths.length>=maxBranches || attempts>=6) break;
        if (used.has(i) || branchPaths.some(p=>distance(start,p[0])<12 ||
            segments(p).some(([a,b])=>project(end,a,b).d<20))) continue;
        // Disco de terreno candidato, sin asignar huella, servicio ni vivienda.
        if (roadContext.certifyCore(...end,4,normal)!==true) continue;
        attempts++;
        const advance=p=>(p[0]-start[0])*dx+(p[1]-start[1])*dz;
        function validateEdge(a,b) {
          if (!inside(a,radius) || !inside(b,radius) || reserved(a,b,radius)) return false;
          // Sólo se solapan las huellas en la salida perpendicular del eje.
          if (advance(a)<4 && (advance(b)<=advance(a) || distance(start,b)>advance(b)+1e-8))
            return false;
          for (const [c,d] of roads) {
            if (advance(a)<4 && project(start,c,d).d<3.5) continue;
            if (segmentDistance(a,b,c,d)<=3.5) return false;
          }
          return certified(a,b);
        }
        const bounds=[Math.max(-limit,Math.min(start[0],end[0])-8),
          Math.max(-limit,Math.min(start[1],end[1])-8),
          Math.min(limit,Math.max(start[0],end[0])+8),
          Math.min(limit,Math.max(start[1],end[1])+8)];
        const result=traceTerrainPath({start,end,bounds,step:2,maxNodes:2048,validateEdge});
        if (result.reason==='validator_error') return fail(result.reason);
        if (!result.ok || result.distance>40) continue;
        const legs=segments(result.path);
        if (legs.some(([a,b],k)=>k>=2 && legs.slice(0,k-1).some(([c,d])=>segmentDistance(a,b,c,d)<1e-8)))
          continue;
        used.add(i);
        branchPaths.push(result.path);
        roads.push(...legs);
        let from=i;
        for (const p of result.path.slice(1)) {
          links.push([from,points.length]);
          roles.push('branch');
          from=points.length;
          points.push([...p]);
        }
      }
      const missing=maxBranches-branchPaths.length;
      if (missing && !branchPaths.length) return fail('blocked');
      return {ok:!missing,reason:missing?'branch_deficit':null,route,graph,branchPaths,attempts,
        deficits:{branches:missing}};
    } catch {
      return fail('validator_error');
    }
  }

  return Object.freeze({plan,urbanCoverageHexes,planSettlementDefenses,draftTerrainPerimeter,selectTerrainRing,fitTerrainRingArea,validateTerrainSegment,validateGateCrossingSegment,terrainGateCandidates,attachTerrainGate,traceTerrainPath,draftVillaRoute,draftVillaLots,draftVillaBranches,contains,project,segments,serviceRule,routeCost,selectRoute,reservePublicGarden,defensiveFoundationProfile});
});
