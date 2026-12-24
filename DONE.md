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
