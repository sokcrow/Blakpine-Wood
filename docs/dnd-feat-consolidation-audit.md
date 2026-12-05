# Consolidación de las 72 dotes de Blakpine

Auditoría de D&D 2014, Xanathar y Tasha. Hay 72 entradas únicas y una verificación histórica de partida local. Ninguna de esas cifras certifica todas las interacciones, todos los criterios de la auditoría ni una campaña multijugador. No se añaden dotes.

## Primer bloque: cinco hallazgos de la auditoría

| Dote | Resultado contrastado |
| --- | --- |
| Iniciado en combate | Antes se rechazaba a Espada Maldita y Dominio de Guerra. Ahora exige competencia en al menos un arma marcial, de clase, subclase, origen o dote previa. No basta poseer un arma ni tener sólo competencia en armas simples. El criterio se usa en el asistente y en la ficha final. |
| Lanzador de guerra | Antes se rechazaba al Campeón con Iniciado en la magia. Ahora una concesión previa válida que permita lanzar un conjuro satisface el requisito. |
| Francotirador de conjuros | Mismo cambio, manteniendo la selección del truco de ataque. El truco que concede Francotirador no satisface su propio requisito. |
| Adepto elemental | Mismo cambio, sin cambiar los tipos de daño ni los efectos del motor. |
| Telepático | La versión anterior no mostró el uso genérico en la partida local probada: la exclusión ya existía si cargaba el módulo correcto. Ahora la exclusión usa la clave del sistema de recursos, aunque falte el panel dedicado. Un intento de lanzamiento no confirmado no consume el uso; un lanzamiento válido lo consume e inicia Detectar pensamientos. |

La progresión no usa concesiones de niveles posteriores. No se flexibiliza el requisito distinto de rasgo de Lanzamiento de Conjuros o Magia del Pacto de Adepto sobrenatural y Adepto de la metamagia. [Criterio de Adepto elemental en D&D Beyond](https://www.dndbeyond.com/posts/168-design-workshop-feats) · [Dotes de Tasha](https://www.dndbeyond.com/posts/919-no-mean-feat-fifteen-new-feats-from-tashas) · [Detectar pensamientos y Telepático](https://www.dndbeyond.com/posts/1343-detect-thoughts-invade-the-minds-of-your-foes-with).

### Reproducir

```sh
node --test tests/dnd-progression.test.cjs tests/dnd-expedition-feats.test.cjs
python -m http.server 8954 --bind 127.0.0.1
# En otra terminal, con Playwright y Chromium:
node tests/dnd-feat-prereqs-browser.cjs http://127.0.0.1:8954/
node tests/dnd-expedition-feats-3d-browser.cjs http://127.0.0.1:8954/ telepathic
# Repetir con DND_TEST_MOBILE=1 para 844×390 emulado.
```

## Segundo bloque: acciones, reacciones y movimiento

Pruebas con participantes de mapa y PG reales en la partida local. Los escenarios siguientes vuelven a comprobar partes del recorrido; no equivalen a certificar todas las dotes ni a aprobar el multijugador.

| Dote o sistema | Qué se comprobó |
| --- | --- |
| Centinela | Al impactar durante la salida se detiene el desplazamiento incluso si el ogro se Destrabó. La represalia porque el ogro golpeó a un aliado es distinta y no detiene al ogro. |
| Maestro de armas de asta | Reacción de entrada a alcance con lanza y ataque de acción adicional con el extremo. |
| Móvil | Un ataque cuerpo a cuerpo fallido aún protege de ese ogro; el segundo conserva su oportunidad. Correr elimina el recargo del terreno difícil. |
| Afortunado | El punto se gasta al elegir el dado antes del resultado de un ataque propio, una salvación o un ataque recibido; este último no gasta reacción. |
| Atleta y Merodeador | Levantarse por 5 ft, trepar sin recargo de trepa y carrera de 5 ft antes del salto. Merodeador conserva la posición oculta al fallar el disparo y elimina la desventaja por luz tenue. |
| Apresador | Agarra e inmoviliza a una criatura del mapa. Inmovilizar y soltar actualizan las condiciones de ambos. |
| Combatiente montado | Movimiento compartido, ventaja contra criatura menor, desvío de ataque sin usar la reacción del jinete, y daño nulo o medio de un área con salvación de DES aplicable. |

**Regresión de alcance, reproducida con una montura:** si el caballo empieza exactamente a 5 ft del goblin y sale hacia un lado, el cálculo anterior devuelve cero cruces. La partida omite la oportunidad aunque el caballo se salga del alcance. El cálculo ahora detecta esa salida en el punto de partida, pero no crea una reacción para un trayecto que sólo roza el límite desde fuera. Según las [reglas de combate de 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat), la oportunidad es del adversario y puede dirigirse al jinete o la montura. Combatiente montado permite desviar al jinete un ataque dirigido a su montura.

```sh
node --test tests/dnd-mounted-combatant.test.cjs
node tests/dnd-mounted-combatant-3d-browser.cjs http://127.0.0.1:8954/
DND_TEST_MOBILE=1 node tests/dnd-mounted-combatant-3d-browser.cjs http://127.0.0.1:8954/
```

Suite inicial D&D del bloque: 880/881. Se mantiene la falla previa «Portal transmite modo del contexto y no publica campañas DnD como Legacy».

### Contraste con #357

El #357 corrige quién puede ser blanco de una oportunidad montada y aplica Destrabarse al resolver la reacción. No corrige el cruce lateral que parte del borde: en main `5d02683` la prueba geométrica sigue obteniendo cero salidas. Son cambios complementarios. La suite nativa de ese main quedó en 909/910, con el chequeo heredado Portal/Legacy.

## Sigue pendiente para aprobar las 72

- Economía de acciones: pruebas cruzadas de acciones adicionales, reacciones, interceptación del movimiento y Afortunado antes de resolver.
- Efectos pasivos y posición: sorpresa, visibilidad, trampas, colisiones, derribos, agarres, monturas y movimientos sin oportunidad.
- Magia y recursos: concentración y contraconjuros, compatibilidad con conjuros y maniobras, expiraciones, recuperación e interacciones entre dotes.
- Persistencia e interfaz: repetir guardar/reabrir por familia de estados y recursos; revisar controles visibles y probar con dos clientes reales. Una prueba local o un teléfono emulado no aprueban estos criterios.

Las decisiones narrativas del DM no son fallas del motor. La revisión debe separar esas decisiones de alcances, CD, consumos y duraciones que sí puede comprobar el juego.
