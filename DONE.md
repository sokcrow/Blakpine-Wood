# Eirden Survival libre — primer corte
Base: afa9755 (Lumen 109 / PR #368), copia separada. Sin sustituir el motor ni alterar la rama Claude.
- Beinn Odhar: dos guardias Durnhael nuevos con identidades estables, cama, turnos y patrulla.
- Caballo y carreta de abasto dentro del mapa real, geometría propia de bajo polígono y colisión. Este corte no promete locomoción ni descarga automática.
- La selección de cuerpos cercanos no omite personajes en móvil ni excede su presupuesto cuando un NPC está retenido por conversación/combate/memoria.
- Núcleo puro de abasto: barco/carreta, inventario reservado, entrega, contratación, emboscada, recompensa única y revisión esperada. No conectado aún a las tiendas ni a la red.
- Pruebas de geometría, rutinas y selección; abrir el mundo en portátil y móvil emulado, sin errores ni regresión en guardado.
Resultado local: 26 pruebas de mundo/vecinos/guardias y 4 de logística, sin fallos. Chromium local no instalado, descarga rechazada (403), navegador externo no alcanza localhost. No certificación visual ni P2P.

Siguientes cortes: red de asentamientos/transportes determinista, descarga con transferencia de existencias, contratos y pagos únicos, encuentros y protección por guardias, sincronización P2P con host autoritativo y reconexión. No publicar antes de recorrido completo real con dos jugadores.
