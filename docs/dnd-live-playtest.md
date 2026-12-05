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
