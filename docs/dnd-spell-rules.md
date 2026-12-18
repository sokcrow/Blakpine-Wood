# D&D — reglas estándar de conjuros

**Estado:** IMPLEMENTADA Y PROBADA (node + navegador).
**Fuente de reglas:** SRD 5.1 / 5e 2014 y los suplementos ya presentes en el catálogo (Xanathar, Tasha). No se reproducen textos de los libros: solo los datos mecánicos.

## Objetivo

La jugadora elige el conjuro, el nivel del espacio y los blancos. El sistema calcula y aplica en automático:

| Pregunta | Qué hace el sistema |
| --- | --- |
| **¿Daño?** | Dados por nivel de espacio (o por nivel de personaje en trucos), tipo de daño, críticos, resistencias, vulnerabilidades e inmunidades. |
| **¿Alcance?** | Alcance en pies, toque (5 ft), personal y área (esfera, cono, cubo, línea, cilindro). En el mapa 3D el alcance de los ataques mágicos se comprueba contra la posición real. |
| **¿Salvación?** | Característica y CD del lanzador (8 + competencia + modificador). Mitad de daño o ningún efecto con éxito, según el conjuro. |
| **¿Estado?** | Paralizado, Asustado, Hechizado, Inconsciente, Restringido, Cegado, Derribado, Aturdido, Incapacitado, Envenenado… Con origen, duración, concentración y salvación repetida al final de cada turno del blanco. |

## Arquitectura

- `juego/rules/dnd/fh-dnd-spell-rules.js` (`FHDndSpellRules`): tabla de reglas estándar y normalizador del catálogo. Se carga después de `fh-dnd-extra-spell-data.js` y antes de `fh-dnd-spell-actions.js`.
  - **Normaliza** los 477 conjuros: quita espacios sobrantes de `range`, `casting_time` y `duration` (antes `'1 action '` no contaba como acción), corrige el OCR de alcances (`ISO feet` → `150 feet`, `S feet` → `5 feet`, `Vista` → `Sight`) y convierte `Self (radio de 10 feet)` en área.
  - **Completa** daño, salvación, ataque y área de los conjuros de combate que no los traían (sobre todo Xanathar/Tasha: *Tañido por los muertos*, *Mordisco helado*, *Clavo mental*, *Esfera vitriólica*, *Estática sináptica*, *Grito psíquico*…).
  - **Clasifica** cada conjuro en un modo de resolución (`mode(id)`), y expone `summary(id)` con Daño · Alcance · Salvación · Estado para la interfaz.
- `fh-dnd-spell-actions.js` (`cast`): todo conjuro con regla estándar se resuelve sin DM. Los de apoyo se **registran** solos (gastan el espacio, abren concentración y llevan su duración).
- Efectos con estado: `actor.spellEffects = [{spellId, owner, actionId, conditions, added, save, concentrating, expires, untilTurnOf, rider, …}]`.
  - Terminan al **perder la concentración** del lanzador, al **expirar** su duración, al **superar la salvación repetida** al final del turno del blanco, o al **empezar el siguiente turno del lanzador** (efectos de un asalto).
  - Solo se retiran los estados que el conjuro añadió: un estado previo u otorgado por otra fuente se conserva.
  - *Dormir* termina si el blanco recibe daño. *Auxilio* devuelve los PG máximos al expirar.
  - El estado del jugador se conserva al guardar y reabrir (`fh-dnd-save-adapter.js`).

## Modos de resolución

| Modo | Conjuros | Ejemplos |
| --- | --- | --- |
| `attack` | 19 | Descarga de fuego, Orbe cromático (eliges el tipo), Toque helado, Rayo de escarcha, Toque vampírico (drena la mitad) |
| `save` | 73 | Bola de fuego, Relámpago, Onda atronadora, Tañido por los muertos (d12 si está herido), Guardianes espirituales |
| `condition` | 19 | Inmovilizar persona/monstruo, Miedo, Patrón hipnótico, Telaraña, Enmarañar, Hechizar persona, Orden imperiosa |
| `auto` | 3 | Proyectil mágico, Nube de dagas |
| `heal` | 8 | Curar heridas, Palabra de curación, Sanar |
| `pool` | 2 | Dormir, Rociada de color (reserva de PG, de menos a más PG) |
| `power-word` | 2 | Palabra de poder: aturdir (≤150 PG) y matar (≤100 PG) |
| `temp-hp` | 3 | Falsa vida, Armadura de Agathys, Auxilio |
| `utility` | 317 | Armadura de mago, Detectar magia, Volar, Invisibilidad… (se registran solos) |
| `dm` | 31 | Polimorfar, Sugestión, Destierro, Lentitud, Confusión, Rociada prismática… |

Los 31 conjuros `dm` necesitan una elección abierta (qué orden, qué forma, qué plano) y siguen registrándose con confirmación del DM, sin gastar el recurso si se cancela. Las reacciones (*Escudo*, *Contrahechizo*, *Reprensión infernal*) mantienen su flujo de reacción.

## Interfaz

En la sección **Conjuro** del menú de Estado aparece un recuadro con las reglas del conjuro elegido para el espacio seleccionado:

```
Daño: 8d6 Fuego
Alcance: 150 ft · área: esfera de 20 ft
Salvación: DES CD 12 · mitad con éxito
Duración: instantánea
El sistema tira y aplica todo automáticamente.
```

- Con conjuros de área o de varios blancos (o al subir de nivel *Inmovilizar persona*) se pueden marcar los blancos adicionales.
- *Orbe cromático* muestra un selector de tipo de daño.
- Tras lanzar, el aviso resume cada blanco: impacto/fallo, salvación superada/fallada, daño, curación y estados.

## Simplificaciones conocidas

- Los conjuros de zona persistente (*Rayo de luna*, *Guardianes espirituales*, *Muro de fuego*, *Nube de dagas*…) aplican una vez su daño a los blancos elegidos al lanzarse; las aplicaciones de turnos posteriores se vuelven a lanzar o las hace el DM.
- Los efectos secundarios que no son un estado (ventaja del siguiente ataque de *Saeta guiadora*, −10 ft de *Rayo de escarcha*, desventaja de *Burla dañina*) quedan **registrados** en el blanco con su texto y duración; el motor aplica automáticamente *Toque helado* (no puede curarse), *Agarre electrizante* (sin reacción) y *Toque vampírico* (drenaje).
- *Orden imperiosa* aplica la orden «Arrodíllate» (Derribado).

## Pruebas

- `tests/dnd-spell-rules.test.cjs`: normalización del catálogo, clasificación de los 477 conjuros, resumen, lanzamiento sin DM de **todos** los conjuros automáticos de acción o acción adicional, estados y su fin (concentración, duración, salvación repetida, turno), Dormir, Palabras de poder, Orbe cromático, PG temporales, efectos secundarios y registro de apoyo.
- Pruebas actualizadas: `dnd-spells-bestiary.test.cjs` (Inmovilizar persona ya no exige DM) y `dnd-initiate-magic.test.cjs` (Taumaturgia se registra sola).
