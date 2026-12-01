# Características y trasfondos 2014

Esta entrega se apoya en las razas del PR #269, sin cambiar su catálogo.

## Cuatro métodos de características

- Compra de puntos: 27 puntos, valores base de 8 a 15, coste oficial y reparto completo.
- 4d6: seis grupos de cuatro dados; se descarta exactamente un mínimo por grupo.
  Los seis resultados pueden redistribuirse sin cambiar su multiconjunto. Se guardan
  los cuatro dados, el índice descartado y la suma de cada grupo. Valores repetidos
  y mínimos empatados son válidos. El formulario genera una serie por creación;
  cambiar de método o retroceder no vuelve a lanzar. No es un sistema antitrampas
  de servidor ni una tirada física compartida con la campaña.
- Matriz estándar: 15, 14, 13, 12, 10, 8, cada valor una vez.
- Personalizados: valores base enteros 1–30 y nota obligatoria del criterio acordado
  con el DM. La ficha valida también que los aumentos raciales no excedan el límite
  estructural 30. El registro no autentica al DM ni sustituye permisos de campaña;
  no se introduce un botón que se atribuya autorización de servidor.

Todos son valores base. Se conserva el método elegido y su procedencia en
`features.creation.input`, separado de las características finales con aumentos.
Las fichas anteriores continúan cargando sin migración.

## Trasfondos

Trece bases PHB 2014: Acólito, Charlatán, Criminal, Artista, Héroe del pueblo,
Artesano gremial, Ermitaño, Noble, Forastero, Erudito, Marinero, Soldado y Pilluelo.
No se incluyen aquí variantes ni suplementos.

Cada entrada registra habilidades, herramientas, elecciones de idiomas y
herramientas, equipo inicial, oro y rasgo narrativo. Las competencias repetidas
con la raza se sustituyen explícitamente. No se repiten idiomas ni herramientas
seleccionables ya conocidos por raza. Los trasfondos 2014 no conceden aumentos
ni dotes 2024; el recorrido anterior conserva sus reglas.

Los rasgos sociales y narrativos requieren al DM; el código no inventa NPC,
alojamiento, descubrimientos, contactos ni resultados de investigación.
El equipo y el oro están en la ficha (`equipmentDelivery: sheet-only`), sin
transferencias al inventario o a la economía del mapa. El dinero del juego no se
confunde con las PO del trasfondo. Las elecciones de equipo menores expresadas
como alternativas quedan descritas para acordarlas con el DM.

El editor y el motor cargan el catálogo y sus textos. La ficha y el creador muestran
el trasfondo y los límites de automatización. El creador sigue siendo de nivel 1;
clases, conjuros, dotes, permisos de campaña y bestiario no se amplían aquí.

## Fuentes

- https://www.dndbeyond.com/sources/dnd/basic-rules-2014/step-by-step-characters
- https://www.dndbeyond.com/sources/dnd/basic-rules-2014/personality-and-background
- https://www.dndbeyond.com/backgrounds (entradas Legacy de 2014)
- Manual del Jugador 2014: datos mecánicos y descripciones de presentación
  originales; sin imágenes ni tablas narrativas copiadas del libro.
- https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_ES.pdf

Esta obra incluye materiales extraídos del Documento de referencia del sistema
5.1 (“SRD 5.1”) de Wizards of the Coast LLC, disponible en
https://dnd.wizards.com/es/resources/systems-reference-document. El SRD 5.1 tiene
la licencia Creative Commons Atribución/Reconocimiento 4.0 Licencia Pública
Internacional: https://creativecommons.org/licenses/by/4.0/legalcode.es.

## Validación

`node --test tests/dnd-backgrounds-methods.test.cjs tests/dnd-base-races.test.cjs tests/dnd-creator-rules.test.cjs`
comprueba generación, descartes empatados, asignación, procedencia de personalizados,
persistencia, 2184 combinaciones nuevas de trasfondo/raza/clase y compatibilidad anterior.
El visualizador `tests/fixtures/dnd-creator-preview.html` usa los módulos reales y
un almacenamiento volátil sin tocar las partidas del usuario.
