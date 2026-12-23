// themes.js — the modules of the wardrobe. A piece may belong to several; anything not named here is basic and shows in all of them.
export const THEMES={moderna:'Moderna',medieval:'Medieval',tribal:'Tribal',futurista:'Futurista',especial:'Especial'};
const m=(o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v.split(' ')]));
const T={
 moderna:m({dress:'victoriano sirvienta gotico princesa gala coctel verano lolita qipao',outer:'abrigo gabardina chaqueta traje traje_cruzado esmoquin frac bomber deportiva capelina',vest:'sastre tactico cruzado gala punto acolchado',shoes:'tenis zapatos plataforma botin_tacon bota_cordones bota_alta oxford mocasin bota_trabajo',weapon:'espadon katana arpon hacha bate guja cuchillo sombrilla estoque latigo pistola hacha_mano',shield:'moderno',
  accessory:'medallon llave placa aretes aretes_barra hombreras cordones correas brazales bolsa cadena broche bufanda lentes corbata gafete tirantes_clip arnes funda insignias roseta guantes vendas gargantilla guantelete diadema gafete_cordon reloj_cadena correa_muslo mono_cintura parche parche_medico venda_ojo curita antifaz mascara_hueso mascara_porcelana mascara_gas cubrebocas cinta_pelo cofia bonete auriculares'}),
 medieval:m({dress:'tunica tabardo campesina corte habito',outer:'capa',cape:'clasica espalda capucha corta piel rasgada',vest:'cruzado',waist:'cinturon corse fajin cinturones cinturon_ancho faja_hebillas',shoes:'bota_medieval escarpe bota_alta sandalias',weapon:'espada espadon lanza alabarda hacha maza martillo arco guadana cuchillo garrote clava daga hacha_mano jabalina martillo_ligero baston hoz lanza_inf ballesta_ligera dardo arco_corto honda mangual guja hacha_doble mazo lucero pica estoque cimitarra espada_corta tridente pico_guerra latigo cerbatana ballesta_mano ballesta_pesada red mosquete pistola',shield:'medieval redondo broquel puas roto torre',
  helmet:'yelmo visera barbuta nasal capellina cofia_malla capucha',chest:'placas malla escamas cuero gambeson',shoulders:'placas cuero pieles',arms:'placas malla cuero',legs:'placas malla cuero',hips:'placas malla cuero',
  accessory:'corona tiara gorguera carcaj medallon llave broche bolsa brazales cordon_cintura guantes vendas parche'}),
 tribal:m({dress:'pieles',outer:'poncho capa',cape:'plumas piel rasgada',shoes:'descalzo sandalias bota_piel',weapon:'lanza_piedra garrote arco cuchillo clava jabalina lanza_inf honda hacha_mano cerbatana arco_corto red dardo daga hoz arpon',shield:'tribal puas roto',
  helmet:'craneo capucha',chest:'huesos cuero',shoulders:'pieles huesos cuero',arms:'pieles huesos cuero',legs:'pieles cuero',hips:'taparrabo pieles hojas cuero',
  accessory:'penacho plumas_pelo mascara_tribal mascara_hueso collar_colmillos collar_cuentas pintura_guerra pintura_cuerpo carcaj aretes vendas cuernos'}),
 futurista:m({dress:'neon',outer:'cyber poncho gabardina abrigo capa',cape:'rasgada capucha',vest:'tactico acolchado',shoes:'bota_neon bota_trabajo bota_cordones',weapon:'sable_luz blaster bate katana cuchillo ballesta_mano baston latigo',shield:'energia moderno',
  helmet:'tactico integral astronauta',chest:'exo',shoulders:'exo puas',arms:'exo cuero',legs:'exo cuero',hips:'exo cuero',
  accessory:'visor_luz respirador auriculares implante brazo_mecanico mochila_aire alas_mecanicas mascara_gas arnes funda correas correa_muslo cadena guantes vendas lentes'}),
 especial:m({dress:'hechicero sacerdotisa kimono gotico princesa',outer:'capa',cape:'clasica capucha plumas espalda',shoes:'sandalias bota_medieval botin_tacon',weapon:'baculo guadana katana sombrilla sable_luz baston hacha_doble estoque latigo tridente',shield:'medieval energia',
  helmet:'kabuto sombrero_mago capucha',chest:'lamelar',shoulders:'lamelar puas',arms:'lamelar',legs:'lamelar',hips:'lamelar',
  accessory:'alas_angel alas_demonio halo cuernos orejas_gato cola_gato cola_demonio mascara_zorro mascara_ninja mascara_hueso antifaz tiara corona medallon'})};
const all={};for(const t in T)for(const g in T[t])for(const v of T[t][g])((all[g]??={})[v]??=new Set()).add(t);
// does value v of slot g belong to module t? basics belong to every module
export const inTheme=(t,g,v)=>!t||t=='todo'||!all[g]?.[v]||all[g][v].has(t);
export const modules=(g,v)=>[...(all[g]?.[v]||[])];
modules.all=all;
