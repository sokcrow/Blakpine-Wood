# Kits de inicio de 2014

El creador 2014 combina el equipo de clase con pertenencias y PO del trasfondo. No añade a la vez el oro alternativo de compra de equipo. Esa alternativa y su tienda no forman parte de esta entrega.

## Contenido

Catálogo puro de las doce clases: Bárbaro, Bardo, Clérigo, Druida, Guerrero, Monje, Paladín, Explorador, Pícaro, Hechicero, Brujo y Mago. Incluye sus alternativas de armas, armaduras, instrumentos, símbolos, focos, paquetes y equipo fijo. Los siete paquetes se expanden en objetos y cantidades. El contenido del trasfondo se suma por cantidad y conserva su procedencia; no se pierde un objeto por recibirlo de dos fuentes.

Las elecciones genéricas permiten elegir objetos concretos y dos armas iguales cuando procede. Clérigo solo muestra el martillo de guerra o la cota de malla si la ficha tiene la competencia correspondiente. Todavía no existen elecciones de dominio que concedan armadura pesada: no se presume esa competencia.

El inventario D&D propio contiene `items: [{id, quantity, sources}]` y `coins: {cp,sp,ep,gp,pp}`. Es independiente de las casillas y objetos Legacy del mapa. Se guarda en la ficha del registro y en el estado D&D de la sesión. El kit original queda separado en `features.startingEquipment` como procedencia. La CA, velocidad y ataques se calculan con el equipo realmente elegido; no se puede equipar una armadura de placas gratuitamente por tener entrenamiento.

Poseer un arma no concede competencia. Los ataques solo suman la bonificación por competencia cuando corresponde. Los espadones y mazos conservan sus dos dados. Con escudo equipado, las armas de dos manos permanecen en el inventario y no aparecen entre los ataques utilizables. Desmarcar el escudo al crear permite equiparlas.

La bolsa de componentes, focos y libro de conjuros se conceden como pertenencias; no rellenan ni automatizan conjuros. La red y cerbatana se registran como objetos especiales, sin inventarles un dado de daño que el motor no admite. Las propiedades especiales, alcance arrojadizo y consumo de munición o provisiones siguen requiriendo resolución del DM. No implementa comercio, carga máxima, hambre ni uso de objetos del mapa.

## Guardado y compatibilidad

Crear la ficha concede el inventario una vez. Cargar la misma dotación conserva cantidades y monedas actuales de la partida: no vuelve a rellenar el kit. El editor manual conserva el inventario al modificar una ficha. El cambio no añade kits ni monedas retrospectivamente a personajes existentes, y el recorrido anterior mantiene su compatibilidad.

## Fuentes

- [SRD 5.1, CC BY 4.0](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf): clases y equipo. Atribución incorporada en los textos del kit y revisión del creador.
- [Reglas básicas 2014: clases](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes).
- [Reglas básicas 2014: equipo](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/equipment): paquetes y alternativa de riqueza.

## Validación

Pruebas de las 156 combinaciones de clase/trasfondo, todas las variantes de selección disponibles y objetos de sus grupos, cantidades, procedencia, equipo ajeno, competencia, cantidades/monedas inválidas, registro y tres ciclos de guardado/carga con monedas y provisiones reducidas. Se comprueba la carga en creador y documento de sesión. La suite general mantiene el fallo preexistente de contexto del Portal.

Resultado: PASS, 43/43 pruebas dirigidas. Suite D&D: 176/177; único fallo previo «Portal transmite modo del contexto y no publica campañas DnD como Legacy» (`tests/dnd-medieval-editor-catalog.test.cjs:36`). `git diff --check` y comprobaciones de sintaxis aprobados.

Chrome: Garrad (guerrero/semiorco/marinero) cambia cota de malla por cuero con arco, arma marcial por espada larga, apoyo por dos hachas de mano y paquete por explorador; mochila con 20 flechas, 10 antorchas, 10 raciones y 10 PO; guardado con 12 PG/CA 13. Rina (mago/semiorco/marinero) elige orbe arcano y paquete de erudito; el resultado guardado muestra libro de conjuros, foco, ropa común, cantidades y 10 PO. El editor manual cambia su nombre a «Rina del Puerto» y conserva todas las pertenencias. Se probó el gestor con almacenamiento volátil del ejemplo, no una campaña multijugador ni teléfono físico.
