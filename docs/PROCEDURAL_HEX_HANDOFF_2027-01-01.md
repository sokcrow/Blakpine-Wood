# Entrega técnica — Eirden / HEX (1 de enero de 2027)

## Rama y reglas de integración

Main es la línea canónica. El [PR 377](https://github.com/sokcrow/Blakpine-Wood/pull/377) preservó ambos historiales (Main y Mesa); el [PR 378](https://github.com/sokcrow/Blakpine-Wood/pull/378) añadió exploración y contenido nativo. Main verificado: `a6861f21cb2f5afd05936ca695145c99ea2128f4`. Trabajo siguiente en [PR 379](https://github.com/sokcrow/Blakpine-Wood/pull/379) basado en Main. No mantener implementaciones duplicadas del motor ni reescribir historia. Revisar el head exacto antes de integrar.

Objetivo acordado: motores procedurales y juego funcional primero; arte/animación/acabado después. El jugador usa cámara 4 m fija, pantalla móvil horizontal 844×390; el DM tiene inspección separada. No confundir WebGL reproducido en Chromium con un celular físico. La simulación remota debe conservar sus datos; activar sólo geometría/colliders autorizados.

## Contratos de escala y fuente

- Eirden21: fuente geográfica derivada y verificada en `juego/mundo/data/worlds/eirden`. Global: separación regional ~4.828 km, sin alterar escala oficial; exploración local: HEX de 500 m entre caras, 216.506,35 m² (21,650635 ha), 20 propietarios de 128 m recortados a la forma real. Entre propietarios se comparte determinísticamente la misma fuente de altura y semilla del HEX. La semilla de un edificio/asentamiento es separada.
- 91 caminos terrestres, 99 ríos, 39 lagos agregados, 140 cruces, 96 bloques climáticos verificados. La geografía publicada es derivada; no importar ZIP/NPZ original. Temperatura/precipitación/elevación/cobertura de origen; humedad de compatibilidad o niveles hidrológicos locales derivados se declaran como aproximaciones, nunca mediciones.
- `fh-mundo-atlas-local-source.js` y `fh-mundo-hex-local-calibration.js` validan identidad, límites y fuente. `fh-mundo-hex-local-exploration.js` liga selección y posición al handle vivo de Red/HexSession, comprueba ruta y reloj antes/después de operaciones asíncronas. Sólo se puede montar una capacidad de jugador auténtica, de un uso; DM inspecciona sin crear actor ni revelar/guardar datos.
- `fh-mundo-hex-native-owner-window.js` mantiene identidad de Space/actor; `fh-mundo-vista.js` usa descriptores/meshes recortados por dueño. Preparar 2→3→2 fuera del bucle de dibujado, no cargar todos los sectores. No cambiar sectores bajo el agua hasta que se pruebe una política de soporte en movimiento. Nunca teletransportar para pasar una costura.

## Estado funcional comprobado

| Módulo | Prueba real | Límites |
|---|---|---|
| Juego / mapa | Entrar desde posición de viaje (llegada o pausa en ruta), cuerpo nativo/cámara 4 m, caminar, volver con mismo viaje/reloj/personaje; Chrome horizontal, cero errores. | Escena de prueba sin avance de reloj; no admite poblados ni agua sin certificado. |
| Viaje métrico (`ece38290`) | Punto seleccionado por clic, misma/adyacente celda, Red calcula distancia/tiempo; R01-04→W009 real 4.627,786 m en 57,511 min con restauración exacta. | Nada de destinos remotos/encuentros saltados; conservar rutas de centro anteriores. |
| Bosque | P01 real 20 propietarios/3.999 costuras, 2.443 robles planeados, 5.192 pasos físicos en 3; WebGL real otra prueba. | No afirmar capacidad de toda la flora. |
| Pradera / frío / húmedo dry | Terreno real, pradera y perfil categórico nativo. Stock código frío/húmedo seco avisa vegetación no disponible. | Geometría proxy explícita; no falsear bioma o censo. |
| Ruina | S37/T21 real sin marcador, dos semillas templo/torre; mismo actor 2→3→2→3→2, 7.606 pasos, 220,8 m, 9 grupos/12 sólidos; altar sellado. | No dungeon/loot/discovery ni selección automática por probabilidad. |
| Río W009 | Ancho local fuente 150 m, 20 owners, 1.015 costuras húmedas exactas. Nado nativo de orilla a orilla 0.875 m/s si caminar 1.75 (50%), 1.1667 m/s con 20ft de nado. Chrome agua con shader existente y cámara4, 134 superficies/736 costuras dibujadas exactas. | Profundidad/velocidad locales declaradas de ensayo; no puente de piedra inventado. Entrar desde mapa será el siguiente gate stock; no asumir cualquier río compatible. |
| Lago G01 | Nivel fuente 8 m, datum1, 20 propietarios y 3.999 costuras húmedas exactas, 332.820 muestras Y intactas. | Sólo interior same-label, no aparición terrestre. No inventar orilla ni usar profundidad agregada70 como local. |
| Villa400 referencia | 80 casas/6 servicios/400 camas familiares, 86 accesos; exportación full20 con 266.772 muestras coincidentes, 7 edificios compartidos. | Prueba local, no fuente real de cualquier Villa. |
| Villa Brynhallt real | S37/T17 son una vía, no dos. Variante actual61/80+6,305 camas,67 entradas físicas,63.352 pasos, 4,30336 ha, 5 calles locales. Anterior59/80 sigue como variante segura. | Déficit19, no censo o Villa completa ni admisión. |
| Hamlet real | Caso W009 tiene año entero río y acceso de ribera físico; prueba explícita50: 4 casas/20 camas, 3 accesos adaptativos; otra parcela ampliada auténtica en investigación. | Déficit, no tirada oficial u ocupación hasta cubrir condiciones y pruebas. |
| Descubrimiento | Política existente de probabilidad, 3 parcelas nativas T21/S37 certificadas físicamente; su acceso a agua/densidad requiere autoridad adicional. | No inventar porcentaje ni forzar Hamlet, ni mostrar ID oculto a jugador. |

## Cómo continuar sin deshacer lo validado

1. Montar agua del río desde la **llegada real** de la ruta métrica W009. Spawn exacto en suelo seco, pre-cargar el corredor; conservar cuerpo, nado según la ficha (sin velocidad propia 50%), cámara y retorno al mapa. El piloto acuático requiere que el río/cauce/altura se certifiquen. No suponer puente. No habilitar marítimo o lagos interiores sin medio.
2. Aldeas: el bloqueo de Brynhallt es morfología y espacio de acceso entre lotes, no sólo superficie. La variante de calles paralelas de 59 ocupa más que la compacta de 61; 4,30 ha contiene 61 y faltan 19. Probar planeación conjunta de parcelas, acceso, desnivel y trazado **antes** de la asignación voraz. No forzar número, reducir casas familiares ni ampliar 5 ha sin renovar contrato de escala. Conservar las variantes y sus pruebas como opt-in; no activar una población de 400 si sólo hay 305 camas residenciales.
3. Exportar al Window real todas las construcciones admitidas por sus geometrías y propietarios, incluidos umbrales y servicios. No enviar gigantescas mallas JSON completas al navegador: una captura de toda la Villa agotó ~4 GB heap. Enviar descriptores pequeños con fuente autenticada/re-materialización nativa por propietarios y render por cono; no subir memoria para ocultar el problema.
4. Flora: sólo especies con geometría nativa adecuada al bioma. Taiga parcial tiene pino nativo, no abeto certificado; tropical, desierto, marisma y costa requieren su propio repertorio. No pino universal. FOG por oclusión y altura ojos, clima niebla real aparte; no niebla artificial para ocultar terreno faltante.
5. Mantener población desconocida marcada como desconocida. El default de Villa explícita 400 es estimación procedural, no registro oficial. No materializar metrópolis/ciudadela desde categorías contradictorias. Hamlet pequeño 50–200, promedio5/hogar, puede haber varios en el HEX local; las parcelas y accesos se validan antes de probabilidad.
6. Validar primero funcionalidad y fuente; después visual, rendimiento, animaciones y vida del mundo con las referencias aprobadas. Siguiente paso no debe ser otro motor aislado o demo ficticia.

## Pruebas reproducibles clave

Ejecutar desde la raíz, Node y Playwright/Chrome instalado:

- `node tools/hex-local-exploration-real-source-test.cjs`
- `node tools/hex-local-exploration-partial-source-test.cjs`
- `node tools/hex-local-exploration-categorical-source-test.cjs`
- `node tools/hex-local-exploration-stock-browser-test.cjs --positive`, `--partial`, `--categorical`, `--formerly-unsupported`, `--metric-ui`, y sin bandera para rechazo.
- `node tools/hex-metric-point-route-test.cjs`
- `node tools/atlas-river-window-swim-test.cjs`, `node tools/atlas-river-window-vista-browser-test.cjs`
- `node tools/atlas-lake-owner-pilot-test.cjs`
- `node tools/eirden-ruin-owner-window-test.cjs`
- `node tools/eirden-villa-single-arterial-native-test.cjs --compact-extension` (alternativas `--infill`, `--lot-recovery`, sin bandera).
- `node tools/atlas-river-hamlet-native-adaptive-test.cjs`, `node tools/hamlet-procedural-native-test.cjs`
- `node tools/native-hex-owner-vista-browser-test.cjs --atlas` y `--forest`.

Una prueba de geometría, una de integración, una revisión independiente. No llamar «jugable general» a la prueba nativa aislada.

## Actualización del siguiente lote (PR 379)
- Viaje métrico real confirmado: existe una ruta desde R01-04 hasta ribera seca W009/X001 de 4.627,786 m (57,511 minutos). La partida restaura exactamente el destino. Elegir punto dentro de HEX actual/adyacente es distinto de elegir su centro; las rutas anteriores no se cambiaron.
- Selector de agua stock: admite únicamente la capacidad de fuente auténtica verificada del piloto W009/X001. No admite aparición terrestre dentro de agua; cámara 4 m, 2→3 desde tierra, nado nativo, 3→2 en tierra y regreso exacto. El jugador puede vadear/nadar y regresar a la misma orilla; el cruce completo fue probado en el Window nativo aparte. Sin puente de piedra inventado, sin avance del reloj de campaña. Usar la velocidad de ficha: cap0,875m/s cuando caminar1,75 y no hay swim; con20ft el cap1,1666667, corriente aparte. Verificación stock Chromium horizontal, no celular físico.
- Hamlet real ampliado: 6 de 10 viviendas (30 camas,18 puertas,47.323 pasos), misma fuente W009 y parcela octogonal seca 1,0688ha. Las escaleras permitieron subir de 1→4→6 sin alterar agua/relieve/pintura del camino fuente. No se disparó la probabilidad de Hamlet ni se asignó censo. Faltan4; las reservas/frente, no sólo desnivel, son el bloqueo.
- Fuente geométrica adicional seca códigos1 (cumbres),4 (desiertos/salares),7 (matorral),8 (estepa): identidad original y perfil de relieve proxy, seis HEX20/3999 verificados; materiales/vegetación aún no disponibles. No se activa automáticamente en juego hasta revisión de identidad/presentación.
- Ruta de prueba Brynhallt61 no sustituye otros resultados ni declara completa población400. Propuesta técnica siguiente: empaquetar descriptores + fuente/owner cap, no malla JSON completa; preplanificar lotes/acceso antes de generar calles.
## Handoff funcional de las 03:45 (PR 380 y 381)
**Rama canónica: main.** Mesa está incorporada y no es otro producto. PR377–380 fusionados; PR381 continúa exactamente desde Main 47b5fa65. Mantener PR cortos auditados; no incorporar cambios parciales en el juego por el mero hecho de tener una geometría de prueba.

### Verificado
- W009: Hamlet50 completo en fuente auténtica con 10 viviendas, 30 puertas y 50 camas recorridas/verificadas; 77.978 frames ground, 6 accesos adaptativos/14 escalones, río y relieve sin mutación. El plan general de acceso deriva geometría proporcional desde parcela y dirección de entrada; no contiene coordenadas de W009. Autor reprodujo físicamente toda la prueba, revisión independiente lógica y rotación/traslación pasaron; repetición física independiente del plan nuevo pendiente por memoria. No dispara descubrimiento, probabilidad ni población oficial. Segunda fuente auténtica W013/R04 sin acceso seguro certificado: rechazo, no se generó una casa.
- Cartucho etiquetado: flujo estándar de importación autentica y reproduce estado ANTES de sustituir avance local; un cartucho dañado no altera partida activa, uno válido restaura punto exacto, escena acuática y regreso. Usar una partida de prueba aparte/respaldo; reemplaza claves locales lumen.*. Navegador real Chromium, no celular físico.
- Taiga parcial auténtica [304,80]: 20 sectores, 3999 costuras, 1528 pinos; 2 sectores materializados con 182 pinos. Fuente sin caminos, recorrido no certificado. Faltan abeto y otras especies; no renormalizar ni convertir a pino universal.
- Orilla G01 auténtica: nivel 8m, sin excavación. Máscara única de inundación conectada en 20 sectores, 332820 alturas/materiales originales, 137225 puntos húmedos, 79572 secos, 83 depresiones aisladas secas, 3999 uniones idénticas. El piloto no modifica callbacks nativos; no es aparición de jugador ni orilla jugable completa.
- Capacidad regional de estructuras: manifest de Villa sintética 400 con 86 edificios; sólo 2 registros Family5 certificados (uno contenido, otro compartido por dos sectores), 49923 muestras exactas, 1482 frames de acceso, 10 camas; 84 no admitidos. No hay Window general integrado. No publicar geometría mutada/caché no verificada.

### Prioridades de Cloude: cerrar funcionamiento, no volver a crear mapas manuales
1. Brynhallt oficial400 sigue 61/80 viviendas +6 servicios con 67 accesos físicos, casco 4.303ha. Mantener ese resultado hasta superarlo. La alternativa de parcelas primero encontró3598 sitios y7194 accesos candidatos pero sólo7 casas conectadas, por colisiones de carriles; **la superficie no es el bloqueo**.
2. Planificar candidatos de barrios con corredor público compartido real (2.6m), 4–10 solares y accesos individuales (>=1.3m), reservar servicios/patios, exigir triángulos dry/pendiente<=12% y entrada<=.15m o escalera autorizada. Grafo conectado al terminal del camino oficial; prohibir cruces no justificados, solapes y destrucción de accidentes naturales. Selección global lexicográfica servicios→casas→menor casco/longitud/pendiente. No variar semilla, no añadir acceso exterior ficticio y mantener <=5ha de núcleo. Pruebas de casos greedy, auténtico80 y regresión 61/legacy/sintético antes de integrar.
3. Integración de registros de región en Window: autenticación exacta de fuente/manifiesto/geometría, planificación y staging fuera de RAF, unión de dependencias y una instancia para registro que cruza sector, preservar identidad de puertas/camas y estado ocupado/dentro/abierto, rollback. Subconjunto diagnóstico explícito; nunca habilitar región incompleta para partida. Evitar serializar mallas completas o activar los 20 sectores a la vez.
4. Bosque y agua: admitir sólo fuente auténtica; siguiente etapa de orilla es adjuntar máscara nativa autorizada con pruebas de Y/material/costuras y nueva certificación de proveedor. Mantener correspondencia ecológica, densidad y relieve, logística de acceso, no inventar caminos para aprobar. Ruinas existentes son piloto nativo, no dungeon jugable. Conectar pruebas al selector de HEX de forma incremental sin sustituir datos de Eirden.
5. Pendiente escalada: montaña autenticada llegó a 63.263 grados; búsqueda de 384+3186 apoyos no encontró postura válida de cuerpo. Ray de pie/pecho sobre triángulo real, cabeza sin contacto. No falsear pared, grip o suelo; falta contrato de apoyo/cuerpo y transición de saliente. Mantener velocidad de nado al 50% si no hay propia. Prueba real local, cámara 4m, 844×390, transición mundo/HEX y retorno exacto, consola/GL sin errores.

**Comandos nuevos:** node tools/atlas-river-hamlet-native-coplan-u-test.cjs ; node tools/atlas-river-hamlet-generic-site-plan-test.cjs ; node tools/atlas-taiga-native-window-test.cjs ; node tools/atlas-lake-shore-owner-pilot-test.cjs ; node tools/region-structure-capability-test.cjs ; node tools/hex-tagged-cartucho-import-test.cjs. Ejecutar las pruebas nativas grandes secuencialmente si la memoria es limitada; no alterar configuración del equipo ni generar cargas simultáneas innecesarias.
