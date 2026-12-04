# Guía de auditoría: Artillero y Adepto sobrenatural

**Estado:** 70/72 en `main`; Artillero verificado en el borrador #351 y Adepto sobrenatural todavía parcial. Las 72 entradas son **42 del Manual 2014, 15 de Xanathar y 15 de Tasha**. La [matriz de las 72](dnd-feat-inventory.md) distingue ficha, efecto jugable y excepciones. No se suma ninguna invocación al contador de dotes.

## Cómo reproducir

Se usa Blakpine → *Mundos y combate* → D&D partida local, con las criaturas del mapa y el mismo motor 3D. No es prueba de guardado online ni de teléfono físico. [Script de navegador](../tests/dnd-last-feats-3d-browser.cjs) y [pruebas de reglas](../tests/dnd-eldritch-drow.test.cjs).

```sh
# Desde la raíz, con Playwright y Chromium disponibles.
python -m http.server 8956 --bind 127.0.0.1
# En otra terminal. Opcional: LUMEN_CHROMIUM_PATH=/ruta/chrome-headless-shell
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ gunner
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ control
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ lance
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ pact
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ smite
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ smite-no-prone
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ shroud
node --test --test-concurrency=2 tests/dnd-*.test.cjs
```

| Recorrido | Aceptación |
| --- | --- |
| Artillero / control | Misma escena, mismo equipo ficticio del DM y hostil a 5 ft. Con dote: +1 DES, competencia, se elimina sólo esa desventaja y se pueden hacer los dos ataques de la clase (2→1→0 unidades). Sin dote: hay desventaja, no se recibe competencia y Cargar bloquea el segundo ataque. |
| Lanza del letargo | Descarga sobrenatural acierta dos veces: aplicar una sola reducción; el ogro pasa de 40 a 30 ft, luego vuelve a 40 ft al cerrar el siguiente turno del brujo. |
| Arma del Pacto mejorada | Manifestar la espada del Pacto, ocupar la otra mano con una daga y lanzar Invisibilidad como conjuro de brujo usando el foco. Debe quedar concentración activa. Comparar con el control sin la invocación. |
| Castigo sobrenatural | Brujo 8, Pacto de la Espada. El ogro sale de 5 ft. Confirmar ataque de oportunidad y el gasto de un espacio de Pacto; una secuencia fija produce 5 PG de fuerza extra. Aceptar o rechazar derribarlo no cambia ese daño. Si se derriba, el resto del tramo de este paso cobra como arrastre. Rechazar el Castigo no gasta el espacio; fallar el ataque no lo ofrece. |
| Manto de sombras | Brujo 15 o más. Invisibilidad a nivel base conserva los componentes y la concentración, pero no gasta espacios, incluso al volver a lanzarla. No ofrecer a un brujo 14 ni a un mago 15. |

## Qué falta cotejar e implementar

- **Xanathar:** Aspect of the Moon, Cloak of Flies, Ghostly Gaze, Gift of the Depths, Gift of the Ever-Living Ones, Maddening Hex, Relentless Hex, Tomb of Levistus y Trickster’s Escape no tienen recorrido certificado en Blakpine.
- **Tasha:** Mente sobrenatural sí tiene prueba de concentración. Quedan las opciones de familiar, tomo, talismán y Undying Servitude; requieren cotejar la regla final y verificar su efecto en el mapa, no sólo probar el selector.
- **Pruebas fuera de alcance de esta entrega:** móvil físico, partidas online y persistencia allí. La falla preexistente Portal/Legacy se informa por separado, no se oculta en el resultado.

Fuentes: [reglas de brujo 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#EldritchInvocations), [dotes de Tasha](https://www.dndbeyond.com/posts/919-no-mean-feat-fifteen-new-feats-from-tashas), [errata oficial de Tasha](https://media.wizards.com/2021/dnd/downloads/TCE-Errata.pdf), [presentación de las invocaciones de Xanathar](https://www.dndbeyond.com/posts/106-new-eldritch-invocations-in-xanathars-guide-to), [referencia D&D Beyond con Castigo, XGtE p. 56](https://www.dndbeyond.com/sheet-pdfs/Gooei_124590375.pdf#page=2) y [referencia D&D Beyond con Manto, XGtE p. 57](https://www.dndbeyond.com/sheet-pdfs/Actionsparda_127094857.pdf#page=2). Las introducciones y los extractos no sustituyen los capítulos completos de los suplementos. No se usaron reglas de 2024 ni borradores de playtest como regla final.
