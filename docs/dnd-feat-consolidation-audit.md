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

## Sigue pendiente para aprobar las 72

- Economía de acciones: pruebas cruzadas de acciones adicionales, reacciones, interceptación del movimiento y Afortunado antes de resolver.
- Efectos pasivos y posición: sorpresa, visibilidad, trampas, colisiones, derribos, agarres, monturas y movimientos sin oportunidad.
- Magia y recursos: concentración y contraconjuros, compatibilidad con conjuros y maniobras, expiraciones, recuperación e interacciones entre dotes.
- Persistencia e interfaz: repetir guardar/reabrir por familia de estados y recursos; revisar controles visibles y probar con dos clientes reales. Una prueba local o un teléfono emulado no aprueban estos criterios.

Las decisiones narrativas del DM no son fallas del motor. La revisión debe separar esas decisiones de alcances, CD, consumos y duraciones que sí puede comprobar el juego.
