# Integración de orígenes de suplementos, etapa 1

Se incorporan al creador y guardado de nivel 1 las razas, linajes, variantes y trasfondos de cuatro de los libros aportados. No se publican los PDF, sus ilustraciones ni sus textos editoriales: los catálogos contienen datos mecánicos normalizados y textos originales en español.

## Cobertura verificable

| Fuente | Opciones incorporadas | Páginas del PDF aportado |
| --- | --- | --- |
| El Paquete Tortle, 2017 | Tortle | 4 |
| Tomo de Enemigos de Mordenkainen, 2018 | Eladrin, elfo marino, shadar-kai, duergar, gnomo de las profundidades, githyanki, githzerai y los nueve legados tiefling, incluido Asmodeus | 22–24, 63–64, 82, 97, 115 |
| Guía de Van Richten, 2021 | Dhampiro, renacido, sangre maléfica; Atormentado e Investigador | 16, 18, 20, 22, 35–36 |
| Guía del Aventurero Astral, 2022 | Elfo astral, autognomo, giff, hadozee, plasmoide, thri-kreen; Viajero astral y Habitante del espacio salvaje | 8–16 |

El resultado ofrece veinte familias de raza/linaje y cuarenta combinaciones jugables de origen, frente a las catorce bases anteriores. Asmodeus aparece como variante con procedencia de Mordenkainen; el tiefling base mantiene su ID y funcionamiento. Hay diecisiete trasfondos. Los catálogos de compatibilidad de nueve razas y trece trasfondos base siguen disponibles, sin migrar fichas existentes.

Libro y página se conservan en cada opción y ficha. La etiqueta «2014» identifica el recorrido de reglas previo a 2024, no el año de publicación del suplemento. Se aplica la [errata oficial de Spelljammer](https://media.wizards.com/2022/dnd/downloads/SJA-Errata.pdf) al planeo hadozee y al requisito de elfo astral. No se mezcla con las versiones de Monstruos del Multiverso.

## Comportamiento conectado

- Filtro visual por libro, subrazas, tamaño, estación, característica mágica, trucos y competencias de origen.
- Aumentos flexibles +2/+1 o +1/+1/+1 con atributos distintos y límite final de 20 para las opciones que lo exigen. No se añaden también aumentos de la raza anterior o del trasfondo.
- Dos habilidades por legado ancestral al crear un linaje de Ravenloft; no se transforma ni acumula una ficha previa.
- Tortle con CA 17 independiente de DES y posibilidad de escudo. Autognomo y thri-kreen con fórmula opcional 13 + DES sin armadura. Las fórmulas no se suman.
- Garras de tortle y mordisco de dhampiro disponibles como ataques naturales; el mordisco emplea CON en ataque y daño. Los beneficios adicionales del mordisco requieren al DM.
- Tamaño aplicado a la desventaja con armas pesadas del recorrido 2014; tipo de criatura, velocidades de nado/trepa y sentidos registrados en la ficha.
- Resistencias permanentes incorporadas al cálculo de daño existente. Competencias de herramientas, armas y armaduras alimentan los kits existentes.
- Atormentado e Investigador permiten elegir sus dos habilidades. Atormentado exige un idioma exótico, entrega su paquete desglosado y **una pieza de plata**, sin convertirla erróneamente en oro. Las herramientas raciales repetidas con el trasfondo se sustituyen.
- Habitante del espacio salvaje concede Dureza, con +2 PG por nivel reflejados en el máximo inicial. Viajero astral permite elegir dos trucos de clérigo y un conjuro de nivel 1 de la lista base; se registran SAB, CD, bonificación y uso por descanso largo.
- Selecciones, inventario, monedas y fuente sobreviven al registro y guardado/carga; las pertenencias no se vuelven a otorgar al restaurar.

## Alcance real de automatización

El motor ejecuta puntuaciones, PG, CA, ataques básicos, competencias y resistencias permanentes. Se conservan como capacidades con resolución del DM los conjuros, teletransporte, reposos especiales, cambio de competencias tras descansar, planeo, trepa de paredes/techos, percepción especial sobre la iluminación, brazos secundarios, ventaja condicionada y recursos activables. No se simula que mostrar un rasgo ejecute esas acciones. Cada descripción de jugador señala este alcance. Tipo y velocidades especiales quedan registrados sin modificar colisiones del mapa.

Las subclases, dotes generales, personalización opcional de Tasha, catálogo completo de conjuros, herramientas de ambientación y bestiario de los demás libros siguen pendientes de etapas propias. Los permisos de campaña del DM no se autentican desde el filtro por libro: es un filtro del creador, no un control de acceso. Los sprites siguen sin añadirse.

## Validación

Pruebas de las 8160 combinaciones de cuarenta orígenes × diecisiete trasfondos × doce clases, además de casos específicos de defensa, aumentos, ataques naturales, reemplazo de legado, herramientas repetidas, dotes de trasfondo, monedas y persistencia. La suite completa mantiene el fallo previo del Portal, fuera de esta etapa. La revisión visual se registra en el PR después de comprobar el visualizador publicado.

Chrome: cuatro recorridos completos con guardado: Taro (guerrero/tortle/Atormentado, 11 PG, CA 19 y una pieza de plata); Dara (guerrero/dhampiro/Habitante del espacio salvaje, dos habilidades de legado, +2 CON/+1 FUE, 14 PG y CA 18); Nix (mago/autognomo/Viajero astral, dos herramientas, tres aumentos distintos, trucos Guía/Luz y Bendecir, 8 PG y CA 15); Sera (mago/tiefling de Glasya/Investigador, 8 PG y CA 12, INT 15 sin sumar INT del legado base). Se comprobó el filtro por libro, el bloqueo por falta de idioma exótico y el inventario guardado. El ejemplo utiliza el gestor real con almacenamiento volátil. Pendientes teléfono físico y sesión multijugador.
