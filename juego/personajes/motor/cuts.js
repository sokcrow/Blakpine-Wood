// cuts.js — ready haircuts. A cut sets shape only; colour, tips and streaks stay as they are.
const c=(back,fringe,sides,tied='nada',o={})=>({back,fringe,sides,tied,length:.5,fringeLength:.5,sideLength:.3,volume:1,wave:.35,flare:.4,flicks:false,ahoge:0,...o});
export const CUTS={
 'Corto clásico':c('corto','centro','cortas'),
 'Pixie de lado':c('pixie','barrido','tras_oreja'),
 'Hongo':c('hongo','lado','cortas','nada',{fringeLength:.3}),
 'Degradado con copete':c('degradado','atras','ninguna','nada',{length:.35}),
 'Hacia atrás':c('corto','atras','ninguna','nada',{length:.4}),
 'Rebelde partido':c('puntas','cortina','ninguna','nada',{fringeLength:.25,ahoge:1}),
 'Bob recto':c('bob','recto','mejilla'),
 'Bob redondo':c('bob_redondo','centro','mejilla'),
 'Bob ondulado':c('bob_ondulado','ralo','mejilla','nada',{wave:.8}),
 'Melena suelta':c('melena','barrido','mejilla','nada',{wave:.5}),
 'Lobo':c('lobo','ralo','cortas'),
 'Largo con cortina':c('largo','cortina','largas','nada',{wave:.75,flare:.7,length:.6}),
 'Largo lacio':c('largo','recto','largas','nada',{wave:0,flare:.1,length:.8}),
 'Melena gigante':c('melenon','recto','largas','nada',{wave:.85,flare:.7,length:.75,sideLength:.5}),
 'Cascada sobre los ojos':c('cascada','cubre','largas','nada',{wave:.6,flare:.45,length:.6,sideLength:.75,volume:1.12}),
 'Rizado':c('rizado','ninguno','ninguna','nada',{length:.3}),
 'Media cola':c('largo','centro','mejilla','media_cola',{wave:.5}),
 'Cola alta larga':c('corto','centro','largas','cola_alta',{length:.8,wave:.6,flare:.8}),
 'Cola baja de lado':c('corto','cortina','ninguna','cola_lado',{wave:.5}),
};
