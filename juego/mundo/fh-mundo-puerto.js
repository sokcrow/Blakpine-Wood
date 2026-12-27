/* Puerto costero de prueba: un nuevo lugar del mismo motor Lumen. Nombre y ubicación regional provisionales.
 * El agua ocupa la mitad sur del mapa; la dársena conecta con el camino del norte. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const api=Object.freeze(factory(node?require('./fh-mundo-rutina'):root.FHMundoRutina));
 if(node)module.exports=api;root.FHMundoPuerto=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(T){
 'use strict';
 const d=(...x)=>T.day(x), PI=Math.PI;
 const house=(id,x,z,w=8,dep=6)=>({kind:'casa',id,x,z,w,d:dep,yaw:0,floors:1,seed:14,tone:'#d8c6a6',roof:'#6f6356',doors:[{side:2,at:.5}],windows:[{side:2,at:.2}],furnish:[{kind:'cama',x:-2,z:-1.5},{kind:'cama',x:2,z:-1.5},{kind:'table',x:0,z:0,w:1.2},{kind:'banca',x:0,z:1,w:1.4}]});
 const spots={puerta:{at:[0,-31],yaw:PI},plaza:{at:[-3,-10],yaw:0},'plaza.2':{at:[-1,-10],yaw:0},descarga:{at:[-4,13],y:.7,yaw:0},'descarga.b':{at:[-4,2],y:.7,yaw:PI},'descarga.c':{at:[-6,-6],yaw:0},'descarga.2':{at:[-1,12],y:.7,yaw:0},muelle:{at:[3,14],y:.7,yaw:0},'muelle.2':{at:[7,14],y:.7,yaw:0},'almacen.frente':{at:[-12,-8],yaw:PI},'almacen.mostrador':{at:[-12,-11],yaw:0},'almacen.estante':{at:[-10,-12],yaw:PI},patio:{at:[14,-12],yaw:PI}};
 return {id:'puerto',name:'Puerto costero',city:true,settlement:{people:300,realm:'ARE',kind:'caserio'},spawn:[0,-6],yaw:0,tempo:'vivo',sky:.3525,
 land:{size:108,seed:42,wave:.22,marks:[
  {kind:'llano',x:0,z:-15,w:80,d:40,y:0,soft:3},
  {kind:'camino',w:5,points:[[0,-53],[0,-34],[0,-6]]},
  {kind:'llano',x:0,z:-9,w:34,d:16,y:0,path:1,stone:true,soft:1},
  {kind:'rio',w:99,bank:6,deep:5,level:-.9,speed:0,points:[[-160,55],[160,55]]}
 ]},streets:{points:[[0,-48],[0,-31],[0,-12],[0,-5],[0,-1],[0,7],[0,14],[-4,13],[-4,2],[-6,-6],[-12,-8],[14,-12],[7,14],[3,14],[-1,12]],links:[[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,3],[9,10],[2,11],[6,12],[6,13],[6,14]]},
 things:[
  {kind:'ramp',x:0,z:-3,y:0,w:8,h:.7,d:4,yaw:0,mat:'tabla'},
  {kind:'muelle',x:0,z:7,y:.7,w:8,d:16,down:6},
  {kind:'muelle',x:0,z:14.5,y:.7,w:30,d:4,down:6},
  // El casco fijo permite recorrer la cubierta sin que desaparezca bajo un PJ.
  {kind:'barco_mercante',id:'nave-mercante',x:0,z:20.2,y:.7,yaw:PI/2},
  {kind:'muelle',x:3.4,z:17.85,y:.7,w:1.6,d:3.3,down:5},
  {kind:'caballo',id:'montura-puerto',x:13,z:-6,yaw:PI*.8,tint:'#c48c59',pasto:[13.4,-6.55]},{kind:'brazada',x:13.4,z:-6.55},
  house('almacen',-12,-13,10,7),house('cuartel',13,-19,11,7),house('casa-muelle',-22,-17),house('casa-redes',24,-12),house('casa-establo',23,-25),
  {kind:'abrevadero',x:13,z:-9,yaw:0},
  {kind:'puesto',x:-12,z:-5,w:3,tone:'#526b65'}, {kind:'crate',x:-8,z:-3,s:.82},{kind:'barrel',x:-9,z:-3},{kind:'costal',x:-8.5,z:-4.1},
  ...[[-5,-3],[5,-3],[-10,14],[10,14],[-8,-16],[8,-16]].map(([x,z])=>({kind:'farol',x,z,y:z>0?.7:0})),
  ...[[-26,-31],[27,-33],[-34,-20],[34,-22],[16,-35]].map(([x,z],seed)=>({kind:'tree',x,z,h:5.5,seed:seed+20})),
  {kind:'pozo',x:-18,z:-8}
 ],spots,wells:[],rounds:{ciudad:[[0,-31],[0,-12],[14,-12],[0,-6],[0,7],[3,14],[0,7],[0,-6]]},
 people:[
  {id:'puerto-vigilante',name:'Guardia del camino',beingId:'guard',watch:true,passive:12,dc:12,home:'cuartel',bed:0,seed:'guardia-puerto',day:d('0:00 guardia puerta')},
  {id:'puerto-ronda',name:'Guardia de los muelles',beingId:'guard',watch:true,lantern:true,passive:12,dc:12,home:'cuartel',bed:1,seed:'ronda-puerto',day:d('0:00 ronda ciudad')},
  {id:'puerto-marinero',name:'Marinero',beingId:'commoner',seed:'marinero',oficio:'Marinero',home:'casa-redes',day:d('0:00 pesca muelle')},
  {id:'puerto-estibador',name:'Estibador',beingId:'commoner',seed:'cargador',oficio:'Estibador',home:'casa-muelle',supplyDay:d('0:00 carga descarga'),day:d('0:00 platica plaza')},
  {id:'puerto-estibadora',name:'Estibadora',beingId:'commoner',fem:true,seed:'cargadora',oficio:'Estibadora',home:'casa-muelle',supplyDay:d('0:00 carga descarga.2'),day:d('0:00 platica plaza.2')},
  {id:'puerto-tendero',name:'Encargado de abasto',beingId:'commoner',seed:'almacenista',oficio:'Mercader',home:'almacen',shop:'almacen',day:d('0:00 vende almacen.mostrador')}
 ],tasks:{descarga:[['descarga','levanta',3],['descarga.b','deja',3],['descarga.c','deja',3],['descarga','barre',5]],'descarga.2':[['descarga.2','levanta',3],['descarga.b','deja',3],['descarga.2','barre',5]]},
 shops:{almacen:{name:'Abasto del puerto',front:'almacen.frente',coins:5000,goods:{raciones:0,sal:0,aceite:0,cuerda:5,antorcha:12}}},
 signs:[['Camino hacia Vado del Sauce',0,-29,[0,-47]],['Almacén',-5,-7,[-12,-13]],['Carretas y caballos',3,-11,[10,-7]],['Monturas del puerto',12,-6.7,[13,-6]],['Muelle marítimo',0,-1,[0,13]],['Barco mercante',0,10,[0,20]]]
 };
});
