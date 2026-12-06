# Sala D&D para la auditoría de dotes

Este primer cambio **no es una partida multijugador sincronizada**. Permite que el DM comparta una versión inmutable del mapa de prueba y que un invitado inscrito cargue la misma versión en el motor D&D. La ficha, los PG, los turnos y las acciones de cada cliente siguen siendo locales, y el guardado del navegador se separa de la partida D&D local por versión publicada. Legacy mantiene el formato de sus publicaciones anteriores.

## Verificación sin tocar campañas reales

- Usar un proyecto Firebase desechable y un mapa sintético, nunca un cartucho con información privada del DM.
- Ejecutar las reglas de Firestore con `firebase emulators:exec --only firestore --project demo-lumen-play 'node --test tests/lumen-play-rules.test.cjs'` con el SDK de pruebas instalado: publicar como DM, entrar como invitado inscrito, comprobar misma versión, negar la lectura a un tercero y cerrar la sala.
- Ejecutar el escenario de navegador `tests/lumen-dnd-room-browser.cjs` en un servidor local. Usa el puente real del Portal y motor 3D con un servicio de sala simulado; no conectarse a producción con esa prueba.

## Qué falta para probar las dotes en vivo

1. Un estado de encuentro compartido por sala y versión, con el DM como autoridad. No compartir datos privados de fichas ni dejar que un segundo cliente reemplace un estado más reciente.
2. Acciones autorizadas por participante, con envío y confirmación de un único resultado; sincronizar al menos criatura, posición, PG, turno y recursos afectados.
3. Validar en un entorno de ensayo con dos cuentas reales: una dote que cambie el estado debe verse en ambos clientes; reconectar no debe repetir el efecto; cerrar la sala debe retirar el acceso.
4. Publicar la app y las reglas de ese entorno por separado. GitHub Pages no publica reglas de Firestore. Ni el emulador ni dos vistas del mismo mapa certifican un despliegue o una partida en vivo.

## Segundo cambio: lectura compartida del encuentro

En el ensayo, el DM ejecuta la acción en el motor D&D 3D. Abre **Encuentro compartido · prueba** y confirma **Compartir estado del encuentro**. El invitado abre el mismo panel en su cliente: la lectura muestra ronda, turno, posición, PG y si los participantes del mapa están agarrados o apresados. Es una publicación manual para mapas sintéticos; comparte esos datos de todas las criaturas colocadas, así que no se debe usar con un mapa que contenga criaturas por revelar. No se envían fichas, inventarios, notas ni relaciones.

El estado pertenece a una combinación de versión del mapa y sala. Repetir exactamente el mismo resultado no crea otra revisión. Una copia antigua no puede reemplazar una más reciente; el invitado sólo lee. Al cerrar la sala se retira el acceso al estado incluso si se intenta reabrir la vista. Esta sincronización sólo llega al panel; todavía no mueve miniaturas en la escena del invitado ni permite que el invitado ejecute una dote desde su cliente.

Prueba del navegador: `node tests/lumen-dnd-encounter-browser.cjs http://127.0.0.1:8965/`. Ejecuta un golpe improvisado y el agarre de acción adicional de **Luchador de taberna** desde el motor real, publica la lectura y la muestra al invitado en otro contexto de Chromium. El transporte del escenario de navegador es simulado. Con Firestore Emulator, la otra prueba pasa el resultado del motor entre dos identidades del SDK y comprueba reapertura, duplicados, publicación anterior y cierre. Ninguna de las dos sustituye la prueba con dos cuentas en un entorno autorizado.

## Primera acción solicitada por el jugador

1. El DM coloca una criatura y abre Rondas en el mapa de ensayo. Comparte el estado inicial desde el panel.
2. El jugador elige una criatura visible en ese panel y pulsa **Solicitar agarre de Taberna**. Es una petición al DM, no una tirada ni una acción ya gastada. Sólo hay una solicitud pendiente por sala.
3. El DM usa la ficha de ensayo con Luchador de taberna, resuelve el golpe y el agarre de acción adicional en el motor, y pulsa **Confirmar agarre resuelto**. Si no se aplica, puede cerrar la solicitud sin alterar el encuentro.
4. Ambos clientes ven el resultado confirmado. El DM no puede confirmar si el motor no muestra agarrado al blanco solicitado o si el estado compartido ya cambió. El reintento de una confirmación no duplica la revisión.

La prueba de navegador usa la interfaz real y un transporte simulado. La prueba de Firestore Emulator usa dos identidades y valida tanto la transacción de confirmación como el rechazo de otra solicitud pendiente y de una confirmación hecha por el invitado. Esto no mueve piezas en el cliente del jugador, no permite otras acciones todavía y no está desplegado.

## Ficha vinculada y primer paso táctico

Con el PJ de ensayo abierto en el motor, el DM puede vincular esa ficha al último invitado que haya completado una solicitud. Se guarda una huella de la ficha para esta sala y versión, no su contenido. Abrir otra ficha no permite resolver el paso pendiente con ella. El DM comparte el turno y la posición inicial. El invitado vinculado elige una dirección y pide un paso de hasta 5 ft durante el turno del PJ; un invitado sin vincular no puede hacerlo.

El DM confirma el paso y el motor usa el mismo desplazamiento que **Caminar hasta 5 ft**: respeta turno, presupuesto, obstáculos y reacciones; no teletransporta. El panel comparte la posición resultante. De existir una copia obsoleta, el paso se rechaza; volver a confirmar un resultado enviado no crea otra revisión. Este ensayo todavía controla un solo PJ que el DM abrió, no comparte la escena 3D ni autoriza turnos de varios personajes.

## Reintento tras una publicación interrumpida

El paso resuelve el agarre que se rompe por distancia antes de capturar el resultado. Si falla la publicación, la pestaña del DM conserva el resultado pendiente. Recargar esa misma pestaña y abrir la misma ficha permite confirmar el resultado ya guardado, siempre que coincidan la solicitud, revisión, ficha y estado del motor. No vuelve a ejecutar el paso ni aplica otra revisión. Una posición, ficha o revisión distinta no se publica automáticamente; el recibo no se comparte entre dispositivos ni sustituye el guardado del motor.

La sala carga el catálogo de 105 de `main` y la corrección del borde de alcance para el ensayo; las pruebas locales no certifican todas las dotes ni sustituyen una sala desplegada.

## Marcador en la escena del invitado

El invitado vinculado ve un marcador dorado en el piso y la posición que el DM publicó para el PJ. Se actualiza sólo con el estado confirmado; un paso pendiente de publicar no mueve el marcador. Es una referencia visual, no la ficha local del invitado: no colisiona, no gasta acciones y no altera su partida. Si se retira el vínculo, se sale del mapa o se cierra la sala, se quita el modelo de la escena. El marcador no da control directo del PJ ni sincroniza el resto de miniaturas.
