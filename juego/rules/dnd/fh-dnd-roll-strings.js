(function(root){'use strict';root.FH_DND_ROLL_TEXT=Object.freeze({
 choice:'Elige tu habilidad',skill:'Habilidad para la tirada',continue:'Preparar tirada',unavailable:'No se pudo preparar la física del dado. Vuelve a cargar la partida.',physicsError:'No se pudo completar la simulación. Cancela esta tirada para volver a intentarlo.',rolling:'Tirando D20…',title:'Tirada D20',roll:'Tirar D20',cancel:'Cancelar',close:'Cerrar',dc:'CD',unknown:'Dificultad oculta',
 chance:'Probabilidad de éxito',modifier:'Modificador total',
 success:'ÉXITO',failure:'FALLO',advantage:'Ventaja',disadvantage:'Desventaja',normal:'Tirada normal',
 hint:'Pulsa o arrastra para lanzar.',invalid:'La situación cambió. Vuelve a preparar la tirada.',
 result:(label,r)=>label+' · '+(r.dice?.length>1?'['+r.dice.join(', ')+'] → ':'')+r.roll+' '+(r.modifier>=0?'+':'')+r.modifier+' = '+r.total
 });})(typeof globalThis!=='undefined'?globalThis:this);
