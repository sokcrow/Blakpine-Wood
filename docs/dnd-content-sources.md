# Contenido y progresión D&D 2014

Este incremento continúa las ramas de orígenes, kits y dotes. No cambia el esquema de mapas v1 ni el HUD HP/CA.

## Fuentes y atribución

This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

- Datos mecánicos normalizados del SRD 5.1: [5e-bits/5e-database, src/2014/en](https://github.com/5e-bits/5e-database/tree/main/src/2014/en). Se omiten descripciones, imágenes y texto narrativo. Cambios: normalización de IDs, selección de campos, traducciones propias y adaptación a las fichas del juego.
- Procedencia Git de los blobs: Levels b588d3bc26db81798bbecdcbf43e70ef63aabb87; Classes e15d4e12b75ff03b3c22ffc7f4e49f3578b1929a; Features fb3df8e7f61497052cc0094e219c8fec899b195d; Monsters 4193e12e8be65e3c97da4787f5591233c4333111.
- [Lista oficial del Manual del Jugador](https://media.wizards.com/2015/downloads/dnd/DnD_SpellLists_1.01.pdf): contraste de nombres, niveles, escuelas y listas de clase.
- PDF aportados por el usuario de El caldero de Tasha para todo y Guía de Xanathar para todo: nombres, opciones, tablas y metadatos mecánicos. No se añaden los libros, sus ilustraciones ni transcripciones de capítulos.
- Las otras fuentes de orígenes y trasfondos se documentan en las entregas anteriores. No se etiqueta una opción como procedente de un libro sólo por haber recibido su enlace.

## Cobertura verificable

| Parte | Integración | Límite |
|---|---|---|
| Clases | 13 clases monoclase, niveles 1–20, Artífice con kit y herramientas | Sin multiclase |
| Especializaciones | 101 opciones PHB/Xanathar/Tasha, nivel de acceso, fuente, listas de conjuros y algunos beneficios permanentes | Registrar una opción no automatiza todos sus rasgos |
| Progresión | PG, DG, competencia, calendarios de mejoras, dote alternativa, movimiento, estilos, pericia, ataques adicionales | Los cambios de origen y tiradas previas se bloquean al subir |
| Magia | 477 entradas: 361 PHB/SRD, 95 Xanathar, 21 Tasha; selección, libro, preparados, espacios, recursos y concentración | Los componentes y requisitos espaciales los confirma el DM; no se deducen de sprites inexistentes |
| Opciones de clase | Metamagias, pacto, 32 invocaciones PHB, Arcanum, Secretos Mágicos; Caballero Arcano y Embaucador Arcano | 28 rasgos opcionales de Tasha seleccionables; sustituciones excluyentes, habilidades, pericia, idiomas, movimiento y recursos. Las acciones condicionadas y metamagia aplicada a acciones necesitan al DM |
| Dotes | 42 PHB y 30 Tasha/Xanathar, requisitos y elecciones persistentes | Reacciones y maniobras necesitan decisión del DM; no todas tienen botón de efecto |
| Tasha: origen | Sustituciones de idiomas, habilidades, herramientas y armas según su categoría | No concede más competencias que el origen |
| Bestiario | 334 fichas mecánicas SRD, nombres españoles, búsqueda por tipo/VD, ejemplares independientes con PG/CA y daños/curación | Ataques simples con d20/CA, crítico y daño por tipo. Sin sprites ni IA; acciones especiales requieren DM |
| Campaña | Permiso del DM por jugador, propuestas, revisión y aprobación, creación por el DM con asignación | No convierte la sala D&D en un mundo multijugador publicado |

## Resolución de magia

El motor sólo ejecuta automáticamente los efectos sencillos incluidos explícitamente en su lista de soporte: ataque o salvación, daño inmediato, curación, escalado, resistencias y HP temporal. Un efecto complejo o ritual requiere una resolución explícita del DM; una petición rechazada no consume recursos.

Los objetivos de área comparten tirada base de daño. Los rayos se distribuyen entre los objetivos elegidos. Proyectil mágico usa la misma tirada por proyectil. El empate contra CA sigue fallando por la variante pedida para este juego; las salvaciones conservan empate exitoso.

Concentración registra conjuro, objetivos y duración. El daño comprueba salvación de CON y la derrota la termina. El DM puede terminar la concentración desde el panel. La expiración y la retirada de efectos asociados al paso del tiempo requieren al DM. El panel no promete simulación completa de geometría, línea de visión, materiales costosos, invocaciones o condiciones complejas.

El encuentro del DM es un cuaderno local persistente separado de las autorizaciones del portal. No sincroniza actores entre navegadores y no añade sprites provisionales al mapa.

## Permisos y pruebas

Rutas nuevas: campaigns/{cid}/characterPermissions/{uid} y campaigns/{cid}/characters/{uuid}. El jugador sólo consulta sus propias fichas mediante where(ownerUid == uid). El DM puede consultar todas las de su campaña. Sólo el propietario de la campaña concede permisos y aprueba. El JSON propuesto por un jugador se considera no confiable hasta revisión del DM.

Los validadores de Firestore limitan campos, tipos, tamaño, UID, estado, revisión y fechas. Se probaron en el emulador local con proyecto demo, sin desplegar reglas al servidor real. Son reglas prototipo que necesitan revisión antes de abrir el acceso ampliamente.

Pruebas automáticas incluidas:
- Matriz de 13 clases × 20 niveles.
- Orígenes, trasfondos, kits, dotes y sustituciones culturales.
- Magia: empate, críticos, área, salvaciones, resistencia, HP temporal, curación, recursos, repetición y concentración.
- 334 criaturas: fichas válidas, búsqueda y ejemplares independientes.
- Emulador Firestore: permisos, propuestas, aprobación, consultas reales, revocación, expulsión, campos extra, propietario, autor, fechas, revisiones y límites.

Estado de revisión: PASS en los recorridos automáticos comprobados. NEEDS WORK para automatización exhaustiva de todas las capacidades, efectos temporales, multijugador D&D y sprites. Esta tabla evita confundir cobertura de catálogo con ejecución completa de cada regla.

Revisión visual: Chrome comprobó creación/guardado de artífice con dos trucos, tres preparados, kit, 10 PG y CA 14; subida a nivel 2 con cuarto preparado y 17 PG, conservando pertenencias. El bestiario se abre antes de elegir personaje.

Verificación final de esta revisión: 248/249 pruebas D&D/portal aprobadas. La restante es la aserción previa del catálogo opcional del editor en tests/dnd-medieval-editor-catalog.test.cjs (espera una llamada directa retirada anteriormente). Cinco pruebas del emulador de Firestore aprobadas, incluida la consulta real del cliente. Se conservó el fallo previo y no se modificó su aserción para ocultarlo.
