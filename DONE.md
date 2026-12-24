# Eirden Survival libre — primer corte
Base: afa9755 (Lumen 109 / PR #368), copia separada. Sin sustituir el motor ni alterar la rama Claude.
- Beinn Odhar: dos guardias Durnhael nuevos con identidades estables, cama, turnos y patrulla.
- Caballo y carreta de abasto dentro del mapa real, geometría propia de bajo polígono y colisión. Este corte no promete locomoción ni descarga automática.
- La selección de cuerpos cercanos no omite personajes en móvil ni excede su presupuesto cuando un NPC está retenido por conversación/combate/memoria.
- Núcleo puro de abasto: barco/carreta, inventario reservado, entrega, contratación, emboscada, recompensa única y revisión esperada. No conectado aún a las tiendas ni a la red.
- Pruebas de geometría, rutinas y selección; abrir el mundo en portátil y móvil emulado, sin errores ni regresión en guardado.
Resultado local: 26 pruebas de mundo/vecinos/guardias y 4 de logística, sin fallos. Chromium local no instalado, descarga rechazada (403), navegador externo no alcanza localhost. No certificación visual ni P2P.

Siguientes cortes: red de asentamientos/transportes determinista, descarga con transferencia de existencias, contratos y pagos únicos, encuentros y protección por guardias, sincronización P2P con host autoritativo y reconexión. No publicar antes de recorrido completo real con dos jugadores.

## Corte 2 — abasto conectado a la partida (candidato)
- Reloj monotónico compartido entre Beinn Odhar y Vado del Sauce; viajar entre ellos cuesta 4 horas del juego. Tiempo de ruta provisional, no mapa intermedio ni distancia oficial de Eirden.
- Barco (origen costero abstracto) y carreta: 3 h/4 h de viaje y 30 min de descarga; se separa el inicio de descarga de la transferencia real. Barco primero, carreta 45 min después de descargar. Las tres mercancías actuales (raciones, sal, aceite) ya no se rellenan mágicamente al amanecer en las dos tiendas de abasto; conservan la reserva del proveedor. Las demás conservan el comportamiento previo.
- Libro y existencias guardados juntos; bolsa/dinero y reloj acompañan al PJ, los objetos dejados en suelo permanecen en su pueblo. Carga de carreta visible mientras descarga en Beinn Odhar, cerca y en línea de vista; no hay animación de porteadores todavía. Panel Partida → Abasto de Eirden. Costa aún sin escena ni modelo de barco; rutas, escoltas jugables y P2P pendientes.
- Pruebas exactas de compra, descarga, tránsito, guardar/reabrir, cartucho, salto de hora, rescate de errores, emboscada y réplica de eventos: 13/13 relacionadas pasan. No publicar en main ni correr Codex Reviews. Validación visual de cada revisión en proceso.

## Corte 3: puerto costero y transporte visible
- Nuevo mapa `puerto` en el mismo motor Lumen, con camino al norte, dársena al sur, nave mercante nativa de dos mástiles, muelles transitables, almacén, caballo, carreta, dos guardias y cuatro trabajadores. El nombre y las distancias son provisionales.
- Viaje desde Partida; red de abasto Mar abierto → Puerto → Vado → Odhar, con descarga y reserva reales. Los barcos previos en viaje conservan su destino. Sin fundir monedas ni duplicar mercancía.
- 61 pruebas de módulos y rutinas pasan. Nave, PJ, guardia y trabajadores visibles en navegador real (vista sencilla); corregida la posición de inspección de carretas para no invadir la cámara del muelle. Todavía no hay desplazamiento físico del barco/carretas ni P2P, y la actividad de estibadores todavía es rutina ambiental.

## Corte 4: desplazamiento de la carreta y descarga vinculada
- Trayectos locales por caminos del Puerto, Vado y Beinn Odhar, con dirección y posición derivadas del libro de abasto y avance suavizado; los dos volúmenes de colisión se actualizan junto al modelo. La carreta no empuja ni transporta a un PJ/NPC: espera si alguien ocupa el tramo siguiente. Geometría y colisión se descargan fuera de la vecindad.
- Estibadores del puerto alternan su rutina normal con la rutina de carga exclusivamente mientras el libro indica descarga. La entrega/stock no depende de sumar objetos cosméticos. Se conservan el barco fijo, la reserva, el reloj, las emboscadas abstractas y los guardados previos.
- Pruebas de trayectos con la geometría real, bloqueo y reanudación, proyección y no duplicación: 65 módulos/rutinas. Pendiente inspeccionar animación de ruedas y caballo, barco en movimiento, escolta jugable, P2P y móvil físico.

## Corte 5: marcha y manifiesto visual
- La misma carreta tiene cuatro ejes de giro y cuatro patas articuladas alrededor de sus pivotes. Las ruedas giran por la distancia realmente recorrida, la marcha se detiene al bloquearse, y no se regeneran mallas por fotograma. La silueta en reposo conserva el modelo anterior. Los giros comprueban también el espacio barrido por el caballo.
- Las cargas del puerto y Vado se dibujan a partir del manifiesto disponible (raciones, sal y aceite). Las compras y reservas cambian los bultos previstos. En descarga, la proyección de mercancía trasladada aumenta y la que queda disminuye, mientras el libro acredita el stock una única vez al final.
- Pruebas de geometría, matrices reales de Three, manifiesto, reloj, colisión y guardado: 70 en la misma batería. Aún no se certifican visualmente los ciclos de marcha completos ni hay barco móvil, escoltas, bandas interactivas o P2P.

## Integración en PR #368 (24 dic)
- Se combinan las dos historias de trabajo de Eirden, conservando clima, gestos, manos, oficios, mobiliario, patrullas y cola de puertas de #368 junto con puerto, reloj común, red de abasto y transporte de la rama dot.
- Conflictos resueltos en juego y vecinos: censo antes del hogar, selección cercana con presupuesto en el modo de mundo y liberación de puertas al retirar un cuerpo. Sin sustituir los controles de autor.
- El catálogo conserva el límite existente de 700 triángulos por objeto: caballo 272, carreta cargada con caballo 691, barco 636. Se conserva colisión, cubierta, hueco de pasarela, cuatro ruedas y las cuatro patas articuladas. La carga dinámica mantiene el manifiesto.
- El cierre/rebloqueo diferido de puertas compartidas sigue pendiente. Tampoco se certifican aún las escoltas, viaje físico completo, sincronización P2P o rendimiento en teléfono físico.

## Caballos vivos — anatomía y marcha articulada
- El cuerpo cercano está modelado con secciones elípticas orgánicas, cuello y morro proporcionados, crin, orejas, ojos, narinas, cola y patas afinadas. Normales suavizadas, sin líneas de alambre sobre la piel. Dos niveles de detalle en ejecución (1690/1046 triángulos del caballo); el catálogo estático compacto conserva el límite de 700.
- La marcha tiene cuatro tiempos, hombro/cadera, rodilla/corvejón y pezuña por extremidad. IK de dos segmentos sobre el suelo: el apoyo recorre exactamente los metros avanzados, la pata se recoge y la pezuña se apoya plana. Ruedas siguen la distancia real, sin rodar al bloquearse.
- De pie respiran, mueven la cabeza y agitan la cola. Los caballos del mapa también se animan, con cuerpos acotados por distancia y colisión persistente separada. Sin nuevas dependencias.
- Validación geométrica y cinemática local, continuidad de carga y ruta. Sin certificación de móvil físico, multijugador o ciclo completo real de viaje.

## Caballo según las guías de Sok (24 dic)
- Referencia de vistas frontal, lateral y superior: escultura de secciones trazadas en una mitad y reflejadas al plano sagital. Unión de pecho, grupa, cuello, mandíbula y las cuatro extremidades mediante remallado de volumen de Blender, suavizado y reducción de triángulos. Se decima solo una mitad, se refleja y se comprueba que la superficie queda cerrada. Malla de 1276 / 874 triángulos de piel (alta/media), accesorios por separado; no se distribuyen las imágenes de referencia.
- Anatomía revisada, crin con mechones, ojos, narinas, pezuñas claras, pelaje sin textura de cuero cosido.
- Esqueleto de 28 huesos Three (pelvis/lumbar/tórax, 3 cervicales/cabeza, cuatro cadenas de miembros, cinco huesos de cola). Pesos de deformación interpolados desde las secciones y transferidos al volumen soldado. Se deforma una sola malla por caballo, también en vista sencilla mediante matrices de huesos, en vez de mover bloques separados.
- Cola: resortes angulares por segmento, momento por aceleración y giro, gravedad hacia reposo y amortiguamiento. Conserva el apoyo de las pezuñas y el reloj de la carreta. Sin dependencias nuevas.
- Regeneración opcional del volumen: `node tools/horse-sculpt.cjs > entrada.json`; `blender -b --python tools/horse-sculpt.py -- entrada.json juego/mundo/fh-mundo-caballo-malla.js`. El juego carga la malla local ya creada; no necesita Blender.

## Ajuste de anatomía equina (24 dic)
- Revisión frente a la guía de perfil/frente: cruz y cuello volumétricos, pecho ancho, glúteo y muslo de tiro, vientre levantado junto al arranque de las patas y cañas robustas con carpo, corvejón y menudillo diferenciados. El casco conserva el contacto del rig; se corrigió la unión de casco y piel. Crin de superficie continua con borde de mechones.
- El volumen esculpido sigue siendo una sola superficie cerrada, reflejada, con los 28 huesos y la cola de cinco segmentos anteriores. Piel 1278/880 tris; el cuerpo visible (piel más accesorios) 2046/1576 tris, dentro del presupuesto anterior. Los volúmenes fuente se usan para regenerar, no se dibujan junto a la piel.
- QA: comparación renderizada de las mallas reales anterior/nueva en perfil, tres cuartos, frente y marcha. Añadida verificación de secciones anatómicas, presupuesto visible y conectividad de toda la superficie en ambas resoluciones. Pendiente comprobación de la escena publicada.
- La colisión del caballo ahora tiene 1.12 m de anchura; el barrido de carro se amplía a 0.56 m de semiancho. La comprobación de los recorridos en los tres mapas sigue aprobada.

## Reconstrucción guiada por perfil y normales (24 dic)
- Se reemplazaron las proporciones anteriores por coordenadas de la vista lateral de Sok y anchos de frente/superior: contorno de cráneo, garganta, cruz, dorso, vientre, grupa y miembros. Las articulaciones carpo/corvejón se sitúan en los puntos de la guía; se recalibraron los segmentos de IK y el paso, manteniendo casco en apoyo y cola física.
- Crin continua sobre la superficie real, flequillo, cola con tres mechones, iris y ollares ajustados a la piel. La malla alta/media conserva 1280/878 triángulos de piel, cuerpo visible 2020/1546 tris.
- La imagen de normales facilitada es una proyección ortográfica, no un atlas UV. Se hornearon direcciones compatibles con las normales geométricas en 771/1280 y 523/878 caras, desde perfil/frente; se mezclan al deformar la malla con su esqueleto. No se publican las imágenes. Reproducción opcional tras generar la malla: `python tools/horse-normals.py juego/mundo/fh-mundo-caballo-malla.js NORMAL_VIEW.jpg COLOR_VIEW.jpg` (ambas guías 2048×1152).
- QA: comparación de perfil a escala común y prueba de pose, 218/218 módulos mundo/Eirden, 17/17 transporte tras el ajuste final. El solapamiento aproximado de la silueta lateral es 87%, no una medida de semejanza integral. Pendiente marcha completa en el escenario publicado.

## Montura jugable de Eirden — puerto (24 dic)
- Caballo libre con silla, manta, cincha, brida, riendas y estribos; el caballo de la carreta conserva su trabajo (no es una montura apropiable por el jugador).
- Acércate al lateral; el botón contextual **Montar** / Espacio / E inicia el ascenso. El jinete real, con IK de las dos manos y piernas, se sienta a horcajadas. Los estribos se ajustan a sus pies, las riendas a las manos, la silla sigue al caballo. Repetir acción al detenerse desmonta en un lado libre. **M** o botón de aire alterna Paso, Trote, Galope, con movimiento normal (WASD/joystick táctil).
- Tres patrones de pisadas y transición por velocidad real: cuatro tiempos, diagonales a dos tiempos, galope con suspensión; apoyos calculados mediante IK, rueda del carro intacta, cola física. El caballo gira y frena con inercia. Colisión móvil con cuerpos, paredes, techo bajo, desnivel y agua; no se permite atravesar personas ni terreno inseguro.
- Persistencia de la posición del caballo por mapa, en el cartucho de partida; al recargar el PJ reaparece a su lado en suelo seguro, sin duplicar animales. Combate/acciones de ficha y viaje entre mapas requieren desmontar (combate desde montura y transferencia P2P aún pendientes).
- Vista directa normal: `?mapa=puerto&zona=Monturas`, letrero junto a la montura. Pruebas sobre el mapa nativo y personajes reales del motor humano y mediano.
- QA real de navegador: en la vista de ensayo local del mismo juego aparecieron Montar / Paso / Trote / Galope / Desmontar, se desplazó al personaje montado y se desmontó sin errores de consola. Se corrigió la espada que quedaba en la mano al montar, el asiento se hizo de volumen curvo y la manta se integra en la piel (sin polígonos solapados). No se certifica todavía un teléfono físico ni combate montado.

## Caravana real y cierre diferido de casas (24 dic)
- Caravana de puerto a Vado verificada en la partida del mismo motor, usando Esperar y Viajar, sin importar cartuchos. A las 14:44 la carreta estaba cargada y parada; a las 14:54 avanzaba con rueda girada y pata en vuelo. Al llegar a Vado a las 16:55 el libro decía Descargando (20 min); a las 17:56 el almacén había recibido exactamente 12 raciones, 8 sal y 6 aceite.
- Regresión confirmada: una puerta que un vecino había abierto con llave se quedaba abierta y desbloqueada cuando debía ceder a otro cuerpo. El cierre pendiente se completa con giro suave solo tras quedar libre la zona y todo el arco de la hoja; si vuelve a haber tráfico, se pausa. Se repone la cerradura al alcanzar el ángulo cero, incluso al cerrar desde el sentido opuesto. La apertura manual no programa este cierre y tomar explícitamente la manija para abrir cancela el pendiente.
- Se conservan las colas, apertura por llave, puerta cerrada físicamente y salida sin bloqueo del vecino. 227/227 pruebas mundo/Eirden, incluidas dos regresiones nuevas y la prueba de seis vecinos y llegada tardía. Arranque del motor corregido en navegador real (vista sencilla); no se realizó una prueba visual específica del cierre bloqueado, ni certificación WebGL, móvil físico o P2P.

## Montura: marcha atrás y recuperación de obstáculos
- Aceptación: la orden hacia atrás permite retroceder sin girar 180°, con paso lento aun si estaba elegido el galope, sin atravesar cuerpos, paredes ni agua; frena antes de invertir y no desmonta en movimiento. Animación de la malla local y del GLB avanza en fase inversa según metros realmente recorridos. El caballo conserva el modelo nuevo; su carga no debe impedir que el motor abra. La carreta seguirá siendo un envío separado hasta disponer del modelo de Sok.
- Resultado (24 dic): 231/231 pruebas nativas, regresiones de pared frontal/trasera, NPC intruso y apoyo inverso, GLB real con cuatro clips y 7 primitivas deformadas en CPU cuando WebGL no existe. Reversa limitada a 1,10 m/s; detener antes de cambiar de sentido; retomar aire elegido al avanzar. El GLB conserva todos los materiales y geometría de Codex. El visor separado que antes daba "Error creating WebGL context" ahora usa la misma vista sencilla; el juego conserva el modelo local si el GLB falla.
- QA en navegador real del puerto, vista sencilla: modelo GLB visible, Montar, Galope, avance hasta el límite de agua, estado "Obstáculo · retrocede", tecla S, estado Reversa y distancia recuperada sin girar, Desmontar. No se certifica móvil físico ni WebGL nativo.
