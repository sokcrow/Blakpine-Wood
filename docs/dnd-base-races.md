# Razas base 2014 en el creador

Esta entrega incorpora razas 2014 al creador existente. No convierte las clases,
trasfondos ni las partidas anteriores en un reglamento 2014 completo.

## Opciones incluidas

Nueve razas y catorce orígenes seleccionables: dracónido (diez ascendencias), enano
(colinas/montañas), elfo (alto/bosques/drow), gnomo (bosque/rocas), mediano
(piesligeros/fornido), humano estándar, semielfo, semiorco y tiefling.
El humano variante queda para la entrega de dotes; no se ofrece como opción vacía.

## Aplicación

- Aumentos raciales sin acumular los aumentos de trasfondo 2024.
- Elecciones de subraza, idiomas, herramienta enana, truco de alto elfo,
  ascendencia dracónica y características/habilidades de semielfo.
- Competencias sin duplicados; la competencia repetida con el trasfondo se
  sustituye por una habilidad elegida, sin perder la elección de clase.
- Velocidad, tamaño, sentidos y herramientas en ficha; HP adicional solo para
  enano de las colinas; enano no pierde velocidad por FUE insuficiente con armadura.
- Entrenamiento racial de armas y armaduras habilita equipo en el creador.
- Resistencias raciales en el cálculo de ataques, antes de HP temporal.
- Armas pesadas con desventaja por tamaño Pequeño para estos orígenes 2014.
- Magia racial registrada aparte de magia de clase, con característica, CD,
  nivel de conjuro y usos. El aliento registra área, salvación, daño, CD y recarga.

## Capacidades que requieren al DM

Visión en oscuridad se registra en la ficha pero no modifica la iluminación.
Magia racial y aliento no lanzan efectos ni consumen usos automáticamente.
Afortunado, aguante incansable, ataques salvajes, ventajas condicionales,
inmunidad al sueño mágico, trance, ocultación, movimiento a través de criaturas,
construcción de dispositivos y competencias condicionadas requieren al DM.
Las descripciones en el creador y la ficha indican estos límites.
No se presenta ningún rasgo con un botón que simule una implementación inexistente.

El creador continúa limitado a nivel 1. El catálogo sabe proyectar las concesiones
raciales para otros niveles, pero la progresión automática depende de la futura
integración de clases. No se migra ni recalcula ninguna ficha ya guardada.
El selector conserva el recorrido 2024 anterior; los nuevos personajes empiezan
con las razas 2014. Los trasfondos actuales aportan habilidades y herramienta;
en este recorrido no conceden aumentos ni dote 2024.

## Fuentes

- https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1_ES.pdf
- https://www.dndbeyond.com/sources/dnd/basic-rules-2014/races
- Manual del Jugador 2014: opciones de subraza; datos mecánicos, sin ilustraciones
  ni reproducción de los textos narrativos del libro.

Esta obra incluye materiales extraídos del Documento de referencia del sistema
5.1 (“SRD 5.1”) de Wizards of the Coast LLC, disponible en
https://dnd.wizards.com/es/resources/systems-reference-document. El SRD 5.1 tiene
la licencia Creative Commons Atribución/Reconocimiento 4.0 Licencia Pública
Internacional: https://creativecommons.org/licenses/by/4.0/legalcode.es.

## Comprobaciones

`node --test tests/dnd-base-races.test.cjs tests/dnd-creator-rules.test.cjs`
comprueba 672 combinaciones 2014 y el recorrido anterior, elecciones inválidas,
resistencias contra HP temporal, capacidades raciales y persistencia.
El visualizador usa los módulos reales y almacenamiento volátil, sin leer ni
escribir las partidas del usuario: `tests/fixtures/dnd-creator-preview.html`.
