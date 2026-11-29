(function(root){'use strict';root.FH_DND_ROLL_TEXT=Object.freeze({
 rolling:'Tirando D20…',title:'Tirada D20',roll:'Tirar D20',cancel:'Cancelar',close:'Cerrar',dc:'CD',unknown:'Dificultad desconocida',
 unknownChance:'Probabilidad oculta',chance:'Probabilidad de éxito',modifier:'Modificador total',
 success:'ÉXITO',failure:'FALLO',advantage:'Ventaja',disadvantage:'Desventaja',normal:'Tirada normal',
 includes:'Incluye característica y competencia cuando corresponda.',
 hint:'Pulsa el dado para tirar. Cancelar no consume la acción.',invalid:'La situación cambió. Vuelve a preparar la tirada.',
 result:(label,r)=>label+' · '+(r.dice?.length>1?'['+r.dice.join(', ')+'] → ':'')+r.roll+' '+(r.modifier>=0?'+':'')+r.modifier+' = '+r.total
 });})(typeof globalThis!=='undefined'?globalThis:this);
