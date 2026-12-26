# Reglas de juego — DnD

> **Documento rector del modo DnD.** Se complementa conforme el Director elige edición, libros y reglas aplicables. Distingue **prototipo actual** de **reglamento aprobado**.
>
> **Identificador técnico:** `dnd`. DnD no es Legacy con un D20 añadido ni Moon con dados. Su resolución, estadísticas y economía de acciones pertenecen exclusivamente a DnD.

## 1. Identidad y alcance

- **Juego:** DnD, con sus propias reglas de dados, modificadores, defensas, tiradas, recursos y acciones.
- **Ambientación principal:** fantasía medieval. Herramientas, viviendas, castillos, caminos, transporte, oficios y fuentes de iluminación deben provenir del perfil de mundo DnD elegido.
- **Edición y libros aplicables:** **PENDIENTE DE DECISIÓN DEL DIRECTOR**. No declarar conformidad con una edición específica mientras no se elija.
- Las reglas de éxito y fallo no se derivan de `Hit % - EVA %`, PE, Fear & Hunger ni de monedas Moon.
- **Unidades, enemigos, criaturas, NPC y sus IA de combate también son exclusivos del modo/catálogo autorizado.** Las Sombras son enemigos de **Blakpine Wood (`legacy`)**, no criaturas DnD ni Moon. Un modo no puede reutilizar enemigos, especies, fichas, spawns, habilidades, botines o historias de otro por el simple hecho de compartir mapa 3D. Excepciones solo mediante autorización explícita del Director; la compatibilidad técnica no concede esa autorización.

## 2. Resolución DnD

### Estado actual verificado en código (prototipo, no edición completa)

El módulo `juego/rules/dnd/fh-dnd-combat.js` contiene una evaluación de ataque **parametrizable**:

- Tirada de ataque por defecto de **D20**; `tirada + bonus >= defensa` determina impacto en el prototipo.
- Daño de demostración por defecto **1D4**, ajustado con bono y resistencia configurables y limitado a la vida restante.
- **Ataque básico con coste 0**: no gastar PE Legacy ni un recurso de energía inventado para acertar o fallar.
- **El ataque básico del jugador no tiene cooldown artificial de un minuto.** El prototipo histórico **conectaba indebidamente DnD a las Sombras** y su disparador de movimiento/cooldown; esta violación **se retiró de la ruta DnD** en la integración con Training Dummy (§10), sin cambiar Legacy.
- Campos antiguos como `energy`, `energyCost` y `lastPlayerMinute` pueden persistir **solo por compatibilidad con guardados DnD v1**; no autorizan coste o bloqueo de ataque.
- El coordinador mantiene identidad de acción (`actionId`), autorización y **aplicación única**; no transforma reglas DnD en cálculos Legacy.
- **Las consultas físicas de alcance, contacto y ruta deben venir de las capacidades espaciales comunes**, no de un actor o una IA específica de Blakpine. Que hoy `FHShadowAI` encapsule `contactClear` **no autoriza reutilizar `FHShadowAI` como bestiario DnD**. No crear segunda física ni navegación.

**Estos valores son un prototipo de prueba; no son una definición de DnD por el Director.** El estado DnD debe seguir aislado de atributos, habilidades y recursos Legacy.

### Reglas DnD pendientes de acordar

| Apartado | Decisión necesaria |
| --- | --- |
| Edición y suplementos | Edición exacta, libros y variantes autorizadas |
| Personajes | Atributos, clases, niveles, competencia, progresión |
| Pruebas | Tipos de tirada, modificadores, dificultad, éxito/fallo, especiales |
| Combate por turnos | Iniciativa, encuentro, rondas, orden y fin de turno |
| Economía de acciones | Acción, acción adicional, reacción y movimiento según edición |
| Ataques y defensas | Alcance, armas, armaduras, críticos, ventaja/desventaja si aplica |
| Recursos y descanso | Vida, capacidades, espacios y recuperación conforme a la edición |
| Magia y estados | Conjuros, concentración, duraciones, efectos y salvaciones |
| Criaturas y muerte | Fichas, IA durante turnos, incapacitación y reglas de muerte |
| Guardado e interfaz | Persistencia de encuentros, turnos, recursos y HUD correspondiente |

**Prohibido completar esos vacíos con reglas de Blakpine o Moon**, o atribuir al prototipo una edición que no se ha elegido.

## 3. Mundo, recursos naturales y excepciones

- Configuración predeterminada: asentamientos medievales/fantásticos, materiales, vías, alimentos, armas y oficios autorizados para el escenario.
- Iluminación habitual: velas, antorchas, faroles de aceite, braseros y fuentes mágicas **si el perfil elegido las permite**. La ausencia de electricidad moderna por defecto no implica ausencia de toda forma de tecnología o magia.
- **Eberron es una excepción de ambientación configurable:** puede incluir magitecnología e infraestructura especial, pero **no presupone** automáticamente enchufes domésticos estándar, red eléctrica moderna, internet, teléfonos o potencias equivalentes a Blakpine. Cada dispositivo y fuente debe definirse en el perfil aprobado.
- El motor universal aporta relieve, montañas, ríos, biomas, vegetación, cuevas, minas, geología, luz, clima cuando exista, colisiones, visibilidad y navegación. DnD define qué materiales, especies, objetos y recursos se colocan, no crea otro motor físico.
- El reloj físico existe para el mundo, pero eso **no concede al personaje conocimiento exacto de la hora** sin medio diegético autorizado.

## 4. Fronteras de implementación

**Propiedad de DnD:** tiradas y reglas de éxito, iniciativa, acciones, daño DnD, estadísticas, progresión, conjuros, estados, equipo, **unidades, bestiario, fichas de NPC, IA táctica, aparición de criaturas y botines autorizados** y persistencia privada DnD.

**Propiedad del motor común:** geometría, movimiento real, contacto, colisión, visibilidad, fuentes físicas de luz, navegación, estructura de puertas y mapas.

**No permitido:** usar `FHSkills.roll` como resolutor DnD; usar PG/PS/PE Legacy como representación interna DnD; gastar PE en ataques por conveniencia; fabricar cooldowns en vez de turnos; usar Power/Coin Power; **instanciar Sombras de Blakpine en DnD o convertirlas en DnD cambiando sus valores**; mover actores atravesando obstáculos por decisión del adaptador; aplicar daño dos veces.

La combinación técnica con una demo moderna utilizada durante la integración **no convierte DnD en un juego moderno**, ni autoriza intercambiar reglamentos entre juegos. El uso de mapas de demostración debe reconocerse como **limitación técnica temporal**.

## 5. Evidencia actual y estado

- Implementación: `juego/rules/dnd/fh-dnd-combat.js`, `fh-dnd-engine.js`, `fh-dnd-save-adapter.js`, el coordinador y el selector.
- Registro oficial: `contratos/multimodo/ejemplos/reglas/dnd.json`, marcado `implemented` para el **adaptador existente**, no para DnD completo.
- Informe de etapa: `docs/ETAPA3_4_COMBATE_DND.md`. Sus valores iniciales de demo no son reglas definitivas de edición.
- **Pendiente:** iniciativa y controlador completo de rondas/turnos, edición, **catálogo de unidades DnD aprobado** y contenido medieval jugable. El perfil medieval declarativo no equivale a mapa 3D completado.
- **Incompatibilidad histórica (corregida para el Dummy):** antiguamente `fh-dnd-engine.js` y el hook conectaban DnD a `FHShadowAI`, enfrentándolo con Sombras. La conexión funcional de §10 retira esa ruta y usa únicamente Training Dummy. El juego DnD completo sigue pendiente.
- Los ejemplos cruzados de perfiles/reglamentos que existen por motivos de pruebas estructurales **no son combinaciones de juego autorizadas**. Su bloqueo real en el selector requerirá un cambio independiente; este documento no modifica el runtime.

## 6. Cómo añadir una regla DnD

Anotar en esta ficha: **edición/libro/fuente autorizada, condición, dados y modificadores, economía de acciones, resultados, excepciones, estado propietario, persistencia, interfaz y pruebas**. Clasificarla `APROBADA`, `IMPLEMENTADA Y PROBADA` o `PENDIENTE`. No anunciar una capacidad como operativa por estar escrita aquí.

**Orden permanente:** DnD conserva su propio reglamento y usa únicamente las capacidades físicas universales del motor.

## 7. Auditoría correctiva de correspondencia (17 de noviembre de 2026)

**Alcance auditado:** `juego/rules/dnd/fh-dnd-combat.js`, `fh-dnd-engine.js`, `fh-dnd-save-adapter.js`, `juego/core/fh-session-coordinator.js`, `fh-multimode-persistence.js`, `fh-multimode-save-identity.js`, `fh-multimode-save-hook.js`, `juego/assets/fh-shadow-ai.js` y `tests/dnd-combat.test.cjs`, sobre `main`. Los PR **#215** y **#216** ya están fusionados. Esta auditoría **no selecciona ninguna edición** ni amplía el combate.

### Clasificación de autoridad

- **APROBADO (contrato propio del proyecto):** reglamento `dnd` aislado; motor común para contacto, movimiento real, luz y navegación; D20 parametrizable de demostración; ataques básicos sin gastar PE ni «energía DnD»; ausencia de cooldown artificial **del jugador**; coordinación con `actionId`, autorización, revisión y aplicación única; compatibilidad con guardados DnD v1; nada de `FHSkills` como resolutor.
- **IMPLEMENTADO COMO PROTOTIPO, NO COMO REGLA DE EDICIÓN:** `playerHp:20`, `creatureHp:8`, `defense:10`, `resistance:0`, `attackBonus:0`, `damageBonus:0`, D20 de ataque, D4 de daño y su fórmula actual. Los campos `energy:6/4`, `maxEnergy`, `energyCost`, `lastPlayerMinute`, `actionSequence` existen en el esquema v1 por compatibilidad: **no son recursos ni acciones aprobados**. `energyCost:0` expresa la prohibición de consumir energía, no una nueva economía de turnos.
- **PENDIENTE DEL DIRECTOR:** edición y suplementos; iniciativa, rondas y turnos; acciones/acciones adicionales/reacciones/movimiento; atributos, competencia, niveles y tiradas; AC y defensas específicas; armas, crítico, 1 y 20 naturales, ventajas/desventajas, daño por tipo y resistencias; muerte y salvaciones; capacidades, magia, estados, descanso, HUD de turnos y esquema persistente de encuentros.
- **INCOMPATIBILIDAD DE UNIDADES (PROHIBIDA POR EL DIRECTOR):** DnD hoy invoca el runtime y los actores de Sombras de Blakpine (`fh-dnd-engine.js` → `FHShadowAI`). Su detección de movimiento, `attackCooldown` (9 minutos), `pe` para fase y `touchFt:2` pertenecen a la IA Legacy. **No** se consideran parámetros provisionales DnD ni pueden convertirse a estadísticas DnD. Debe eliminarse esta dependencia de contenido de la ruta DnD, conservando intactas las Sombras de Blakpine y reutilizando únicamente capacidades espaciales comunes.

### Matriz: documento rector × fuente externa × código vigente

| Tema | Documento / autoridad | Fuente externa de comparación (NO adoptada) | Código existente en `main` | Decisión / propuesta técnica |
| --- | --- | --- | --- | --- |
| Edición | §1, edición pendiente | Reglas básicas 2014 y 2024; SRD 3.5; fuentes 4e/AD&D 2e | Adaptador `status:implemented` solo para **prototipo** | Director elige edición, libros, erratas y variantes; después declarar `editionId` y versión **sin alterar** `rulesetId:dnd` ni atribuir conformidad retrospectiva |
| Catálogo de enemigos y NPC | §1 y §4: **unidades exclusivas por modo, aprobado** | Cada edición DnD determina criaturas y fichas mediante fuentes autorizadas; esto **no** convierte criaturas de otros juegos en DnD | **INCORRECTO:** `FHDndEngine.create({shadowRuntime:fhHorror})` en el hook; `actor()` consulta Sombras Legacy y crea combatientes genéricos | Desacoplar `FHDndEngine` de `FHShadowAI`; proveer puerto espacial universal y registro de unidades DnD con identidad/estado propios; sin criaturas DnD autorizadas, **no instanciar Sombras como fallback** |
| Iniciativa | §2 pendiente | 2014: prueba de Destreza y sorpresa priva primer turno; 2024: sorpresa da desventaja a iniciativa | `fh-dnd-engine.js` carece de iniciativa; Sombras actúan mediante `tick` de IA Legacy ajena a DnD | Proponer estado de encuentro `initiativeOrder`, `initiativeRolls`, desempates y regla de sorpresa **solo tras edición aprobada** |
| Rondas y turnos | §2 pendiente | 2014/2024: orden de iniciativa por rondas; 3.5/4e usan economías diferentes | No existen `round`, `turnIndex`, transición de turno ni fin de encuentro | Proponer controlador DnD aparte del reloj físico; definir cuándo entra/sale de combate y quién avanza turno, con pruebas de jugador/NPC |
| Acción y acción adicional | §2 pendiente; prohibidos cooldown y PE | 2014/2024: acción, bonus action solo si una capacidad la concede; 3.5: estándar/movimiento/completa/rápida/inmediata; 4e: estándar/movimiento/menor | `playerAttack()` está disponible repetidamente si hay contacto; no consume economía de acciones | Proponer `turnBudget` **derivado exclusivamente de la edición seleccionada**, validado antes de `requestAttack`; nunca inventar barra de energía |
| Reacciones | §2 pendiente | 2014/2024: reacción condicionada a disparador, normalmente recuperada al comienzo del turno propio | Sin eventos ni reservas de reacción DnD; `FHShadowAI` responde al movimiento mediante un ataque ordinario | Proponer cola de disparadores y reacción de la edición aprobada; no presentar el ataque automático de Sombra como «ataque de oportunidad» |
| Movimiento y alcance | §3–4: el motor es dueño de colisión/navegación | 2014/2024: movimiento conforme a velocidad y alcance/posición; otras ediciones difieren | `contactClear()`, `canPlayerAttack()`, `touchFt:2`, `canWalk()`; sin presupuesto DnD de movimiento | Registrar velocidad, alcance y desplazamiento consumido en DnD; consultar siempre posición real al motor, sin segundo raycast ni teletransporte |
| Ataques y tiradas | §2 prototipo autorizado D20 parametrizable | 2014/2024: d20 + modificadores contra AC; competencia/atributos y ventaja varían por capacidad | `evaluate()` usa `dice.hit + attackBonus >= defense` | Mantener hasta autorización; añadir origen trazable de bonificadores, dado(s) y reglas de ventaja al definir edición; no usar `FHSkills.roll` |
| Defensas y daño | §2: `defense`, `resistance` son parámetros de demo | 5e 2014/2024: AC y resistencia por **tipo** de daño que normalmente reduce daño a la mitad; 4e: AC/Fortitude/Reflex/Will | `defense:10`; `damage = max(0, dado + bono − resistance)`, limitado a HP | No llamar `resistance` numérica «resistencia 5e». Tras decisión: esquema de AC, tipos, resistencias/inmunidades y orden de aplicación |
| Críticos y 1/20 | §2: **no implementados** | 2014/2024: 20 natural en ataque impacta/crítico y duplica dados; 1 natural falla | `evaluate()` compara solo suma y defensa: **no** hay 1/20 especial ni dados críticos | Aprobar primero edición/excepciones; después registrar `naturalRoll`, resultado crítico y dados extra con tests de límites |
| Atributos, clases, competencia | §2 pendiente; prohibida reutilización Legacy | 5e: seis características, modificadores, competencia y progresión; ediciones antiguas y 4e difieren | Solo `attackBonus`/ `damageBonus` configurables por actor; sin ficha, clases, nivel ni salvaciones | Definir una ficha DnD propia y validadores, separada de `character`, `stats`, `skills`, PG/PS/PE Legacy |
| Muerte y 0 HP | §2 pendiente | 2014/2024: 0 HP puede producir inconsciencia, salvaciones de muerte y excepciones; regla de monstruos con tratamiento propio | `apply()` resta HP hasta 0; ahora retira erróneamente una Sombra Legacy; **no hay salvaciones ni estado de muerte DnD** | Definir `unconscious`, `stable`, muerte instantánea y salvaciones según edición y catálogo propio; eliminar el retiro de Sombras de la ruta DnD |
| Coordinación e idempotencia | §2, §4 **aprobado** | No depende de la edición | `bindDndCombat()` valida sesión, revisión, capacidad y `actionId`, reclama acción antes de callbacks y aplica una vez | Conservar. Cuando existan turnos, validar autoridad/turno/reacción dentro del coordinador sin duplicar física; probar reentrada, repetición y revocación |
| Persistencia | §2, §4 **aprobado** aislamiento v1 | No depende de la edición | `fh-dnd-save-adapter.js` y `fh-multimode-persistence.js`: estado `dnd` privado, identidad compuesta y reglas v1 exactas | Mantener lectura de v1; decidir nueva versión/migración para fichas y encuentros **antes** de cambiar validador o guardados |
| HUD y mapa | §3–5: motor común / perfil medieval | No hay elección de mundo implícita en reglas de combate | HUD solo muestra HP y ataque; demo moderna; selector registra adaptador DnD | HUD de orden/turnos y perfil medieval después de aprobar contrato; no convertir la demo moderna ni Eberron en regla general |

### Diferencias de edición que alteran el diseño

**5e 2014 y 5e 2024 comparten** la estructura de D20, AC, características, turno, acción, posible acción adicional y reacción, pero **no son intercambiables**. Un caso que obliga a escoger edición antes de implementar es **sorpresa**: 2014 puede impedir actuar y moverse en el primer turno, mientras que 2024 impone desventaja a iniciativa. El catálogo y nombres de acciones de 2024 incluyen `Magic`, `Influence`, `Search`, `Study` y `Utilize`, y no debe copiarse sin aprobación. Ambos contienen críticos y salvaciones de muerte, ausentes en el prototipo.

**3.5** exige considerar acciones estándar, de movimiento, de asalto completo, gratuitas, rápidas e inmediatas, con ataques de oportunidad; **4e** introduce economía estándar/movimiento/menor, poderes y defensas AC/Fortitude/Reflex/Will; **AD&D 2e** usa THAC0 e iniciativa distinta. Estas son **alternativas** para estudiar, no una lista de módulos autorizados ni una recomendación de mezclar sistemas.

### Fuente y trazabilidad de reglas externas (solo para contrastar)

1. 2014, Basic Rules, combate, iniciativa, economía, ataques, críticos y muerte: https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat
2. 2024, Free Rules, `Playing the Game`, acciones, iniciativa, sorpresa, ataques, daño y muerte: https://www.dndbeyond.com/sources/dnd/br-2024/playing-the-game
3. 2024, `Rules Glossary`, reacciones, alcance, condiciones y resistencia: https://www.dndbeyond.com/sources/dnd/br-2024/rules-glossary
4. 3.5, SRD, `Actions in Combat`: https://www.d20srd.org/srd/combat/actionsInCombat.htm
5. 4e, referencia del `Player's Handbook` y glosario de defensas: https://anyflip.com/dovce/swms/basic/251-300 y https://www.dyasdesigns.com/dnd4e/static-site/glossary/glossary179-defense-scores.html
6. AD&D 2e, referencia secundaria para iniciativa y THAC0: https://adnd2e.fandom.com/wiki/Initiative_%28PHB%29 (contrastar con libro primario si el Director elige 2e).

### Decisiones pendientes que deben volver al Director **antes de programar**

1. ¿Edición base exacta: 5e 2014, 5e 2024, 3.5, 4e, AD&D 2e u otra, y cuáles libros/erratas/variantes?
2. ¿Encuentros estrictamente por turnos, y cómo se pausa o convive el reloj del mundo con el combate? ¿Qué ocurre con jugadores/NPCs externos al encuentro?
3. ¿Cómo se autorizan atributos, clase/nivel/competencia, iniciativa, sorpresa, movimiento, economía de acciones, reacciones y desencadenantes?
4. ¿Qué armas, tipos de daño, armaduras, defensas, resistencias, ventajas, críticos y salvaciones se usan?
5. ¿Qué significa 0 HP para jugador, criatura, NPC especial y estados persistidos? ¿Qué recuperación, muerte y descansos se autorizan?
6. **Decisión ya cerrada por el Director:** las Sombras son **exclusivas de Blakpine Wood**. No preguntar si se migran. **Trabajo técnico pendiente:** desconectar `FHShadowAI` de DnD, conservar intacto Legacy y permitir solo unidades DnD aprobadas; sin catálogo válido, no iniciar encuentros con enemigos prestados.
7. ¿Cuál será el esquema, migración y HUD para fichas, recursos, encuentros y turnos? **No** cambiar `rulesetVersion:1` unilateralmente.

**Resultado de esta auditoría:** las decisiones anteriores quedan **PENDIENTES**. El adaptador implementado no equivale a reglamento completo; no se introducen turnos, críticos, atributos, muerte, costes ni edición por inferencia.

## 8. Corrección del Director — exclusividad de enemigos y unidades (18 de noviembre de 2026)

**APROBADO — REGLA ESTRICTA:** compartir un motor 3D **no** implica compartir personajes, enemigos, NPC, bestiarios o IA táctica. Cada juego posee su propio catálogo de unidades y el comportamiento/equipamiento/estadísticas/apariciones que les correspondan. Las Sombras y su IA/GOAP son exclusivas de **Blakpine Wood**; un ciberpsicópata de ambientación futurista tampoco aparece en DnD sin un crossover expresamente autorizado. La excepción de ambientación Eberron no permite importar automáticamente tecnología, criaturas ni NPC ajenos.

**Diagnóstico histórico y corrección posterior:** el hook anterior inyectaba `shadowRuntime:fhHorror`; ahora `FHDndEngine` recibe un puerto de blancos neutros y la creación de Sombras se omite en sesión DnD (§10). Las antiguas pruebas DnD contra Sombras se sustituyeron por pruebas de Dummy. Esta corrección no implementa bestiario DnD.

**Corrección técnica obligatoria para la próxima integración:** (1) aislar la instancia de Sombras y sus spawns, GOAP, `pe` y cooldown dentro de `legacy`; (2) exponer al adaptador DnD únicamente capacidades universales de posición, contacto, colisión, navegación y visibilidad, sin filtrar instancias de Sombras como unidades; (3) exigir `rulesetId`/catálogo/perfil de mundo compatible para cada criatura, NPC, encuentro y spawn; (4) emplear fichas y comportamientos de unidades **DnD autorizadas** por el Director, sin inventar criaturas ni convertir las de Blakpine; (5) rechazar/evitar encuentros sin catálogo autorizado y probar que las Sombras no aparecen en DnD ni Moon; (6) preservar pruebas de regresión de las Sombras dentro de Blakpine. **No** introducir por este arreglo una edición, economía de acciones o combate nuevo.

## 9. Orden del Director — Training Dummy como blanco de integración (18-11-2026)

**APROBADO:** para integrar y probar ataques DnD se usará el **Training Dummy**, una instancia neutra en blanco y sin IA enemiga, **no las Sombras**. Las Sombras, su GOAP, su cooldown, su PE, sus tiradas y sus estadísticas permanecen en Blakpine Wood; están prohibidas como adversarios de prueba o puente de DnD.

**Contrato de integración:** (1) el motor común proporciona existencia, posición, contacto, alcance físico, colisión y visibilidad; (2) **solo DnD**, desde su propio adaptador, decide si una acción está permitida y calcula tiradas, bonificaciones y resultado conforme a reglas **aprobadas** o a un **prototipo expresamente etiquetado**; (3) el coordinador reclama y aplica una sola vez la intención; (4) el Dummy recibe el **resultado** para registrar la prueba, sin introducir una ficha de monstruo DnD ni copiar reglas Legacy; (5) una prueba de ataque DnD contra Dummy **no** certifica una edición completa, turnos ni daño definitivo.

Las invariantes de inmovilidad/indestructibilidad del Dummy integradas en `main` por [PR #217](https://github.com/sokcrow/Blakpine-Wood/pull/217) son del blanco de entrenamiento, **no estadísticas DnD inferidas**. Un Dummy con `rulesetId:'dnd'` no habilita ni introduce enemigos de catálogo DnD. **IMPLEMENTADO COMO PROTOTIPO:** se eliminó `shadowRuntime:fhHorror` de DnD y se conectó el Dummy por un puerto de objetivos autorizados (§10). Las Sombras permanecen únicamente en Legacy. La edición y las reglas DnD completas siguen pendientes.

## 10. Integración DnD → coordinador → Training Dummy (IA 4, 18-11-2026)

**APROBADA como dirección del Director; IMPLEMENTADO el circuito de entrenamiento en el código:** un objetivo `training_dummy` puede ser elegido desde el HUD o por ID; el motor universal verifica posición/piso, alcance físico y línea geométrica libre mediante `fhNpcCanWalk`; el coordinador ejecuta una sola intención `actionId`; `FHDndCombat.evaluate` determina éxito y daño provisional; `FHTrainingDummyRuntime.receiveHit` registra resultado **sin restar el 1/1 PG, sin muerte, sin desaparición ni recompensa**.

- Fórmula conservada **PROTOTIPO**: `D20 + attackBonus >= defense`. Daño nominal `max(0,D4 + damageBonus - resistance)` (por defecto) para Dummy, **sin recorte por su PG 1**; la fórmula habitual sigue acotada a HP del blanco ordinario. Valores de referencia `defense:10`, `resistance:0` proceden del prototipo existente; no son una ficha de monstruo ni una edición DnD seleccionada.
- Las Sombras de Blakpine no se instancian ni reciben ataques en sesión DnD. No se llama `FHSkills.roll`, GOAP, `FHShadowAI`, PE ni daño Legacy para evaluar estos ataques. Los datos `horror` antiguos de DnD v1 pueden leerse por compatibilidad, pero ya no se conservan en la restauración/captura DnD; tampoco los antiguos actores `fh-shadow-*` de la conexión incorrecta, sin eliminar los demás actores guardados.
- La vinculación espacial del Dummy emplea la colisión/caminabilidad central ya existente; no introduce otro mapa físico. Moon continúa `planned` y deshabilitado.
- **IMPLEMENTADA Y PROBADA** se concede solamente a los casos efectivamente ejecutados, con descripción de entorno; no inferir que edición, turnos, críticos, muerte o encuentros DnD completos estén implementados.

**Evidencia técnica detallada:** [ETAPA3_4_DND_TRAINING_DUMMY.md](./ETAPA3_4_DND_TRAINING_DUMMY.md) y pruebas `tests/dnd-combat.test.cjs`, `tests/training-dummy.test.cjs`. Estas referencias describen el prototipo; no certifican gameplay DnD completo.

## 11. Conjuros con reglas estándar (18-12-2026)

**IMPLEMENTADA Y PROBADA.** Todos los conjuros del catálogo tienen una regla estándar de **daño, alcance, salvación y estado** (`juego/rules/dnd/fh-dnd-spell-rules.js`). La jugadora elige conjuro, espacio y blancos; el sistema tira ataques, salvaciones y daño, aplica resistencias y estados, y retira los estados al perder la concentración, al expirar o al superar la salvación repetida. Los conjuros de apoyo se registran solos y solo los de elección abierta (Polimorfar, Sugestión, Destierro…) siguen pidiendo al DM. Detalle, modos de resolución y simplificaciones: [`docs/dnd-spell-rules.md`](dnd-spell-rules.md).

## 12. Modo Exploración: velocidad continua, terreno difícil y puertas con tirada (18-12-2026)

**IMPLEMENTADA Y PROBADA.**

- **Velocidad:** 30 ft de speed = 100 % de la velocidad continua en el mundo 3D. Más o menos speed escala ese 100 % (25 ft = 83 %, 15 ft = 50 %). Terreno difícil, trepar, nadar sin velocidad de nado y arrastrarse cuestan el doble; agarrado, restringido o agotamiento 5 detienen; agotamiento 2 reduce a la mitad. En Rondas el terreno se cobra de los pies del turno, no dos veces (`fh-dnd-movement-feats.js`, `explorationScale`).
- **Puertas cerradas con tirada:** en el editor de mapas, cada puerta muestra dos campos opcionales: **CD abrir cerradura** (DES con herramientas de ladrón; suma competencia si la ficha la tiene) y **CD forzar** (FUE, Atletismo). Con una sola CD, vale para ambos métodos. Sin CD, la puerta sólo se abre con su llave, como antes.
  - Si la jugadora no lleva la llave, al usar la puerta elige método y tira el D20. La CD no se le muestra.
  - Éxito: la puerta queda abierta y sin cerrojo (se guarda en la partida). Fallo: puede reintentar.
  - Forzar siempre hace ruido; fallar con la ganzúa hace un ruido leve. El aviso lo ven jugadora y DM en la misma pantalla.
  - En combate por Rondas cada intento gasta la acción del turno; fuera de turno o sin acción no se tira.
  - Los campos de CD sólo cuentan si la puerta tiene *Cerradura* marcada.
  - Código: `juego/rules/dnd/fh-dnd-doors.js`, `doorCheck` en `fh-dnd-engine.js`, parche de `toggleDoor` en `juego/core/fh-multimode-save-hook.js`. Pruebas: `tests/dnd-doors.test.cjs`, `tests/dnd-exploration-speed.test.cjs`.

## 13. Cerraduras universales y candados (18-12-2026)

**IMPLEMENTADA Y PROBADA.** Todo lo que se cierra usa la misma mecánica (`juego/rules/dnd/fh-dnd-locks.js`), especializada por **tipo de cierre**:

| Tipo | Sin la llave | Argolla para candado |
| --- | --- | --- |
| Puerta de madera, metálica, de celda | Herramientas de ladrón (DES) o forzar (FUE) | Sí |
| Puerta de cristal | Herramientas de ladrón (DES) o forzar (FUE) | No |
| Puerta electrónica | Sólo con su tarjeta o código | No |
| Portón de cochera | Levantar (FUE) | Sí |
| Rastrillo (reja levadiza) | Sólo levantar (FUE); no hay cerradura | No |
| Cofre, armario | Herramientas de ladrón (DES) o forzar (FUE) | Sí |
| Cajón | Herramientas de ladrón (DES) o forzar (FUE) | No |

- El tipo se deduce del modelo (puerta de cristal, arcón, armario…). El DM puede especializarlo en el inspector (*Cerradura → Tipo de cierre*); por ejemplo, una reja gigante como **Rastrillo**, que no admite ganzúa aunque tenga CD.
- **Capas:** el candado va por fuera; primero se quita el candado y después la cerradura propia.
- **Candados:** el DM los coloca en el inspector (nombre, llave, CD para abrirlo y CD para romperlo).
  - Con su llave o con herramientas de ladrón, el candado se abre y **va al inventario**. Se puede volver a poner en cualquier puerta, cofre o armario con argolla que esté cerrado; al usar el objeto aparece *Poner candado*.
  - Quien tenga la llave lo abre sin tirada; quien no, necesita la tirada con herramientas de ladrón (o romperlo con FUE, y entonces se destruye).
  - Si el inventario está lleno, no se puede guardar un candado abierto.
- **Modelos:** arcón y baúl abren la tapa, el armario sus dos puertas y la cómoda su cajón superior. Cuando un arcón, baúl o armario lleva candado, se ve el candado 3D colgado de su argolla y en las puertas cuelga junto al canto libre de la hoja.
- **Puerta de celda:** nuevo modelo de barrotes de hierro forjado (`forest-horror/biblioteca/arquitectura/generar_kit_celda.py`), con cerradura de caja y argolla. En el editor se elige en *Modelos de puerta → Puerta de celda*; se ve a través de ella y su tipo de cierre es *Puerta de celda*.
- **Contenido:** si el objeto tiene una interacción con efectos (p. ej. *dar objeto*), se ejecuta al abrirlo: es su contenido.
- Fuera de D&D (Legacy) sólo valen las llaves; las tiradas necesitan la sesión D&D.
- En Rondas cada tirada gasta la acción; usar una llave no.
- El estado (abierto, cerrado, candados puestos y candados en el inventario) se guarda en la partida.
- Código: `fh-dnd-locks.js` (reglas), `juego/assets/fh-lockables.js` (motor), `juego/assets/fh-lock-editor.js` (inspector), `lockCheck`/`chooseLock` en `fh-dnd-engine.js`. Pruebas: `tests/dnd-locks.test.cjs`.

## 14. Editor de mapas: herramientas profesionales

- **Puertas y ventanas con un clic:** con la herramienta Puerta, Puerta con mirilla, Ventana o Vano, pasa el cursor sobre un muro: aparece una vista fantasma de una casilla. Un clic la coloca centrada en esa casilla y el muro se divide solo. Si haces clic lejos de un muro, sigue funcionando el trazado por inicio y final.
- **Inspector por secciones:** las propiedades se agrupan en secciones plegables (Modelo y aspecto, Posición y tamaño, Comportamiento, Cerradura, Avanzado). El editor recuerda qué secciones dejaste abiertas.
- **Vista previa 3D:** al seleccionar un mueble con modelo, o una puerta con modelo de arquitectura, aparece una vista 3D giratoria. Arrástrala para girarla.
- **Catálogo de muebles:** la búsqueda ignora los acentos y busca en nombre, categoría, etiquetas y descripción. Hay una categoría de Recientes y el número de modelos de cada categoría. Cada tarjeta muestra las medidas, y un 🔒 si el mueble admite cerradura y candado.

## 15. Visión en la oscuridad

- **Oscuridad:** dentro de su alcance (normalmente 60 pies; 120 para la visión superior), el personaje ve como si hubiera penumbra, en escala de grises. Fuera del alcance no ve nada, salvo su radio mínimo de 5 pies.
- **Penumbra:** dentro del alcance cuenta como luz brillante y se ve en color.
- **Luz brillante:** se ve normal, en color.
- **Vista del diablo:** ve en color en la oscuridad hasta su alcance.
- **Cegado:** el personaje no ve nada.
- El alcance sale de la ficha (`senses.darkvisionFt` y `senses.devilsSightFt`), que el creador rellena según la raza y las dotes.
- **Cómo se pinta en 3D:** la máscara de visión guarda la luz real en los canales verde y azul, y lo que solo se ve por visión en la oscuridad en el rojo. El shader quita el color donde no hay luz.
- Los objetos y las criaturas dentro del alcance también se revelan, aunque estén a oscuras.

## 16. Vínculos y notas del DM (editor)

El botón **Vínculos DM** (junto a Cuartos o en Acciones) dibuja en el mapa del editor lo que el jugador nunca ve:

- **Naranja, llave:** une cada puerta, mueble con llave, candado o interacción que pide un objeto con quien tiene esa llave. Puede ser un cofre que la guarda en su contenido inicial, un NPC u objeto que la lleva (`inventory`), una interacción que la entrega o el jugador. Si la llave cambia de lugar, la línea apunta al nuevo dueño.
- **Turquesa, activa:** une un botón o una interacción con «abrir o cerrar puerta» con la puerta que controla.
- **Morada punteada, señal:** une quien cambia una señal (flag) con los objetos cuyas condiciones la leen. Sirve, por ejemplo, para un botón que desactiva una trampa.
- **🔑? en ámbar:** esa cerradura pide una llave que nadie tiene en el mapa.
- **📝:** el objeto tiene una nota del DM.

Al seleccionar un objeto, sus vínculos se resaltan y el inspector abre la sección **Notas y vínculos del DM**. Ahí se escribe la nota (`dmNote`) y se ve la lista de lo que abre, lo que lo abre y dónde está su llave. El juego no lee `dmNote` ni muestra las líneas.

## 17. Placas de presión y botones

Hay dos modelos nuevos en el catálogo, en la categoría Mecanismos: **Placa de presión** (losa de piedra de una casilla) y **Botón de pared** (piedra suelta con un botón).

- **Placa de presión:** mientras alguien está encima, abre las puertas que controla y activa su señal (flag). Puede pisarla el jugador o cualquier criatura D&D viva del mapa. Al soltarla, la puerta se cierra; si alguien está en el umbral, la puerta espera. La losa se hunde al pisarla. No bloquea el paso.
- **Varias placas sobre la misma puerta:** en el inspector de la puerta se elige la condición de apertura.
  - **Todas** (predeterminado): deben estar pisadas a la vez. Si solo hay una pisada, la puerta sigue cerrada.
  - **Cualquiera:** basta con una.
- **Placa atascada:** cuenta siempre como pisada. Sirve, por ejemplo, para cuando los jugadores la bloquean con algo.
- **Botón:** se usa con «Usar» o E. Abre o cierra las puertas que controla y alterna su señal. Si el DM le escribió una interacción propia, se respeta la del DM.
- **Señales:** una señal puede desactivar una trampa u otra cosa. Cualquier objeto cuya interacción tenga una condición `flag` igual a esa señal reacciona a ella.
- **Editor:** la sección «Mecanismo» del inspector tiene la lista de puertas del piso para marcar, la señal y la opción «atascada». Las líneas de **Vínculos DM** muestran qué controla cada placa o botón; ⚡? avisa si una placa apunta a algo que ya no existe. El jugador no ve nada de esto.
- **Datos:** `item.mechanism = {kind:'plate'|'button', targets:[idsDePuerta], flag?}`, `item.stuck`, `door.mechanismMode = 'all'|'any'`.

## 18. IA de criaturas D&D (GOAP)

Este GOAP es **exclusivo de DnD** (`juego/rules/dnd/fh-dnd-goap.js`). No usa ni comparte la IA de las Sombras ni el GOAP de los NPC de Blakpine Wood, como exige la §8. Solo **decide**; cada paso se ejecuta con las mismas reglas que los botones del DM: movimiento con ataques de oportunidad, Centinela, tiradas de ataque, daño y reacciones.

- **Quién lo usa:** en combate por rondas, con la casilla «Criaturas hostiles y aliadas con IA (GOAP)» activa (valor predeterminado), cada criatura hostil o aliada juega su turno sola y pasa al siguiente. Las neutrales siguen en manos del DM. El botón «Jugar el turno de la criatura con IA» fuerza un turno.
- **Blanco:** las hostiles atacan al jugador y a las criaturas aliadas; las aliadas atacan a las hostiles. Elige blancos visibles del mismo piso. Una criatura con INT ≥ 8 prefiere rematar al más herido; una menos lista va al más cercano.
- **Metas, por orden:**
  1. **Atacar:** si llega este turno, se acerca y ataca. Un arquero dispara sin acercarse.
  2. **Colocarse:** si no llega, avanza todo lo que puede.
  3. **Protegerse:** si no puede moverse ni atacar, usa Esquivar.
- **Moral:** con 25 % de PG o menos, huye si tiene INT ≥ 6 o está sola. Si está adyacente y le queda la acción, se destraba al huir. También huye si está Asustada. Una bestia con su manada sigue luchando.
- **Aviso:** cada turno muestra qué hizo la criatura y por qué, por ejemplo: «Goblin: falla contra ti. · IA: Quiere herir a tu personaje: ataca.».
- **Límites actuales:**
  - El movimiento va en línea recta, a pasos de 5 ft, y se detiene ante un obstáculo; todavía no busca rutas alrededor de muros.
  - Solo usa los ataques «simples» que el mapa ya reconoce. El mordisco del lobo, por ejemplo, aún no está disponible.
  - No lanza conjuros ni usa rasgos especiales.

## 19. Vida en exploración (GOAP de necesidades)

Fuera de combate (sin turnos activos), las criaturas del mapa viven solas. Módulo propio de DnD: `juego/rules/dnd/fh-dnd-life.js` (`FHDndLife`); usa el planificador de `fh-dnd-goap.js` y no comparte nada con la IA de las Sombras.

- **Necesidades:** hambre (de 100 a 0 en unas 8 h de juego) y energía (unas 16 h; trabajar o patrullar cansa un 25 % más). Comer recupera el hambre en unos 30 min; dormir recupera la energía en unas 8 h.
- **Aldeano** (`humanoid`): trabaja de 08:00 a 17:00 (`life.workFrom` y `life.workTo` en minutos), come cuando tiene hambre, duerme en casa de 22:00 a 06:00 y en su tiempo libre pasea cerca de casa.
- **Guardia** (`guard`, `veteran`, `knight`, `scout`, `thug` o `life.role:'guard'`): los guardias de un mismo `life.group` se reparten los turnos.
  - 1 guardia: de 06:00 a 18:00.
  - 2 guardias: día y noche.
  - 3 o más: 06–14, 14–22 y 22–06, rotando.
  - En turno, recorre los puntos de patrulla de su grupo en orden. Si no hay ruta, se queda en su puesto.
  - Fuera de turno, vive como un aldeano (cuartel o casa).
- **Bestia** (`beast`):
  - Dieta: herbívora o carnívora, según la especie o `life.diet`.
  - Con hambre, va al pasto o a la comida de su dieta; los carnívoros cazan herbívoros cercanos. Si no encuentra nada, deambula buscando.
  - Descansa en su guarida o, si no tiene, en el sitio más alejado de otras criaturas.
  - Las especies nocturnas (lobo, murciélago, búho…) duermen de día.
- **Rutas:** A* sobre la rejilla transitable del mapa, sin cortar esquinas. Las criaturas caminan al 70 % de su velocidad y cazan al doble.
- **Prioridades:** necesidad urgente (agotado, hambriento) > deber (turno, trabajo) > necesidad normal > ocio.
- **Editor:** sección «Lugar para la IA» en el inspector de cualquier objeto. Se guarda en `item.lifePlace = {kind, owner?, group?, order?, diet?}`.
  - Tipos: `home`, `work`, `food`, `field`, `bed`, `den`, `post`, `patrol`, `barracks`, `water`.
  - Un lugar sin dueño es de cualquiera.
- **Sesión:** `FHDndCombatSession.lifeSnapshot(id)` devuelve hambre, energía, actividad y motivo.

### 19.1 Casa y trabajo desde el panel

En la partida: Estado → «Criaturas del mapa · DM» → «Vida de la criatura · DM».

- **Criatura y rol:** se elige la criatura y su rol: automático, aldeano, guardia, bestia o «sin vida» (la mueve el DM).
- **Etiqueta:** un nombre como `ana_herrera`. Coincide con el «Dueño» que se pone en los lugares del editor.
- **Casa o guarida:** casas o camas para aldeanos, cuarteles para guardias, guaridas para bestias.
- **Trabajo o puesto:** trabajos o cultivos para aldeanos; puestos para guardias.
- **Grupo de guardias y dieta:** solo aparecen para el rol que los usa.

Una casa o trabajo asignado así manda sobre el lugar más cercano. Se guarda en `actor.life = {role, tag, home, work, post, group, diet}`.

El estado muestra el hambre, la energía, qué hace y por qué, y los lugares que reconoce como suyos: asignados, de su etiqueta o de su grupo.

Otros comportamientos:
- El hambre y la energía se guardan en `actor.lifeNeeds` y sobreviven a una recarga.
- Si un lugar es un mueble que ocupa su casilla, la ruta termina en la casilla libre más cercana.

## 20. Economía: monedas, gremios y comida

Módulo `juego/rules/dnd/fh-dnd-economy.js` (`FHDndEconomy`).

**Monedas.** Valor en piezas de cobre:

| Moneda | Abreviatura | Valor |
|---|---|---|
| cobre | pc | 1 |
| plata | pp | 10 |
| electro | pe | 50 |
| oro | po | 100 |
| platino | ppt | 1000 |

En el código se usan las claves de la ficha: `cp, sp, ep, gp, pp`.

**Dónde se paga con qué:**
- **Comercio y taberna:** cobre, plata, oro y platino; no aceptan electro.
- **Gremio de artesanos y gremio de artífices:** solo electro. El cambio también se da en electro. Lo que no llega a 1 pe se lo queda el gremio y se avisa como `lost`.
- **Cambista:** convierte cualquier moneda en otra cobrando una comisión (5 % por defecto). El resto que no llega a una moneda entera se devuelve en plata y cobre.
- `pay(monedero, precioPc, comercio)` puede fallar de dos formas:
  - `currency`: hay dinero suficiente, pero no en las monedas que acepta.
  - `funds`: no alcanza el dinero.

**Flujo de comida.** Se guarda en `state.economy = {stock, wallet, work}`.
- Cada hora de trabajo en un cultivo produce 0,5 raciones en el almacén de comida más cercano.
- Cada comida consume 1 ración. Si el almacén está vacío, la criatura busca otro lugar de comida.
- El editor tiene «Raciones al empezar» en los lugares de comida. Vacío significa inagotable.

**Jornales.**
- Taller corriente: 2 pc por hora.
- Taller de gremio (opción en el editor): 1 pe por jornada de 8 h, pagado en electro.
- El panel «Vida de la criatura · DM» muestra el monedero.

### 20.1 Tienda y cambista del jugador

**En el editor.** Cualquier mueble tiene la sección «Tienda», que se guarda en `item.shop = {vendor, markup?, goods?, fee?}`.
- **Tipo:** comercio, taberna, gremio de artesanos, gremio de artífices o cambista.
- **Precios (% del manual):** por defecto 100 %.
- **Mercancía:** ids separados por comas. Si se deja vacía, se usa el surtido típico del tipo de tienda.
- **Cambista:** solo tiene la comisión (5 % por defecto).

**En la partida.** El mueble se abre con «Usar» (E) desde su frente.
- **Comprar:** precios SRD en piezas de cobre. Los gremios redondean hacia arriba al electro entero.
- **Vender:** a mitad de precio, y solo lo que ese comercio trabaja. Se cobra en sus monedas: electro en los gremios; oro, plata y cobre en el resto.
- **Mensajes:**
  - «Tienes dinero, pero no en electro.» si llevas suficiente valor pero no en monedas que acepten.
  - «No te alcanza.» si no llega el dinero.
- **Cambista:** cantidad, moneda que entregas y moneda que recibes. Muestra lo que recibes y la comisión.
- Cada operación cuenta como una acción del reloj.

**Ficha y guardado.**
- Lo comprado se guarda en la ficha con el origen `bought`; el validador de la ficha lo acepta.
- Si el guardado falla, la operación se deshace y no se cobra nada.

## 21. Aldeas procedurales

Módulo `juego/assets/fh-village-gen.js` (`FHVillageGen.generate({seed, houses})`). En el editor se usa con el botón «🏘 Generar aldea»: pide la semilla y el número de casas (2–10) y reemplaza el mapa actual.

La misma semilla da siempre la misma aldea. El mapa generado tiene 64 × 64 casillas, un solo piso y el relieve y el bosque procedurales activados. Las zonas de suelo apartan los árboles y aplanan el terreno.

**Suelo y plaza:**
- Claro de hierba con plaza empedrada en el centro y dos calles en cruz.
- En la plaza: pozo (lugar `water`), puesto del mercado (tienda `market`), cambista (5 %) y cuatro braseros.

**Edificios.** Se colocan en lotes barajados a ambos lados de las calles, con la puerta hacia la calle (`doorRole: 'entrance'`). Cada edificio es una sala (`room`) con muros cerrados.

| Edificio | Contenido |
|---|---|
| Taberna | Barra (tienda `tavern`), despensa (`food`, 30 raciones), barril de trabajo, banco y chimenea |
| Herrería | Mostrador del gremio de artesanos (solo electro), fragua (`work` de gremio) y estantería |
| Taller de artífices | Mostrador del gremio de artífices (solo electro), banco de trabajo arcano (`work` de gremio) y estantería |
| Granero | Almacén (`food`, 12 raciones) y sacos de grano |
| Cuartel | Arcón (`barracks`, grupo `aldea`), tres catres y puesto de guardia (`post`) junto a la puerta |
| Casas | Cama (`home` con dueño), mesa y baúl |

**Alrededor del pueblo:**
- Hasta 4 campos de tierra (`field`) en las esquinas libres. Para la IA, el lugar de un área está en su centro.
- Ruta de patrulla: braseros en las cuatro entradas (`patrol`, grupo `aldea`, orden 1–4).

**Pobladores.** Se guardan en `map.dndPopulation` y viajan al juego con el mapa.
- 1–2 vecinos por casa, con `home` y un trabajo repartido entre los oficios y los campos.
- 3 guardias del grupo `aldea`.
- 2 ciervos en los campos.
- Máximo 22, porque el motor admite 24 criaturas.

En la partida, «Vida de la criatura · DM» → «Poblar aldea» coloca a cada poblador junto a su casa con su vida ya asignada. Los ids son `aldea-N`. Los que ya están no se repiten.

## 22. Regla principal de visión: no ves lo que tu personaje no percibe

Una criatura del mapa solo se dibuja, y solo aparece en el selector de blancos de Combate, si tu personaje la percibe:
- **Línea de visión:** no hay muros, puertas cerradas ni ascensores cerrados en medio.
- **Luz:** el punto está iluminado o dentro de tu visión en la oscuridad o vista del diablo (§15).
- **Invisibilidad:** si la criatura es invisible, necesitas ver lo invisible.

La comprobación (`perceives` en el motor) se repite unas cinco veces por segundo, así que al moverte o cuando cambia la luz aparecen o desaparecen. La única excepción es la mirada espectral, que muestra criaturas fantasma a propósito.

En combate se conserva el blanco ya elegido aunque deje de verse, para atacar sin verlo con desventaja. Los paneles del DM siguen listando a todas las criaturas.

## 23. Agua natural: ríos, lagos, estanques y costas

Módulo `juego/assets/fh-water-bodies.js` (`FHWaterBodies`).

**En el editor.** Herramienta de área «Agua (río, lago, mar)», tipo `water`. El inspector, en la sección «Agua natural», permite elegir:
- el tipo: río, lago, estanque, mar o vado;
- la profundidad en el centro (ft);
- la dirección de la corriente;
- el arrastre por ronda.

**Profundidad y orilla.** Las orillas son siempre agua baja y la profundidad crece hacia el centro.

**Puentes.** Un suelo construido encima del agua hace de puente o muelle: empedrado, madera, hormigón, calle, sala o cualquier objeto con `bridge: true`. La hierba y la tierra no cuentan.

**Reglas (criatura Mediana):**

| Agua | Movimiento | Figura |
|---|---|---|
| Baja (hasta 3 ft) | Terreno difícil | Se hunde según la profundidad |
| Honda (más de 3 ft) | Nadar: cada pie cuesta 1 extra si no tienes velocidad de nado (la misma regla que `waterGround`) | Se hunde hasta media figura |

- Se aplica igual en Exploración, por escala de velocidad, y en Rondas.
- Los aldeanos y las bestias evitan el agua honda en sus rutas.
- **Corriente:** en agua honda con corriente:
  - **Rondas:** al terminar el turno de cada criatura (o el tuyo), la corriente la arrastra `flowFtPerRound` pies en su dirección. Se detiene antes de un obstáculo y avisa: «La corriente te arrastra 10 ft».
  - **Exploración:** el arrastre es continuo, a la misma velocidad (pies por cada 6 s).

**En el juego:**
- Espuma en las orillas: franjas claras que laten suavemente.
- El agua se dibuja con una textura de oleaje animada que se desplaza en la dirección de la corriente (más rápido en los ríos). Le afectan la luz y la noche.
- La figura del jugador se recorta en la superficie y deja de tener sombra.
- Las criaturas del mapa también se hunden.
- El agua aplana el terreno y no crecen árboles en ella.

**Aldeas.** «Generar aldea» pregunta por el agua: río, lago, costa o ninguna; vacío deja que decida la semilla.
- **Río:** cruza el mapa y la calle lo atraviesa como puente.
- **Lago:** queda en una esquina.
- **Costa:** el mar ocupa un borde y la calle hace de muelle.
- Lotes, campos y braseros de patrulla esquivan el agua.

## 24. Efectos visuales (VFX)

`juego/assets/fh-vfx.js` (`FHVfx`) dibuja los efectos en el juego 3D. Usa dos sistemas de partículas, uno de luz y otro de materia, y mallas que duran poco: anillos, rayos y textos. No añade luces ni cambia la lógica.

**De dónde salen los efectos.**
- El motor expone `vfxSnapshot()` y el juego la compara cada 90 ms con la anterior (`FHVfx.diff`).
- Un efecto solo se dibuja si el jugador ve el punto. Es la misma regla de visión del §21.
- Solo se dibujan los efectos del piso actual.

**Conjuros.** Cada `lastSpell` o `lastMapSpell` nuevo genera un efecto según la forma del conjuro:
- proyectil, dardos, rayo o haz;
- explosión, cono, onda o columna;
- curación, motas o bocanada.

El color depende del tipo de daño (fuego, frío, rayo, ácido, necrótico, radiante…). Los conjuros que no están en el catálogo usan un proyectil o un chispazo.

**Combate.**
- Los ataques del jugador quedan registrados y los de las criaturas salen de `lastEncounterAction`.
- Cuerpo a cuerpo: un barrido y chispas. Con arco o arma arrojadiza: una flecha.
- Un fallo muestra «Falla» y un crítico muestra «¡Crítico!».
- Los números de daño y curación salen del cambio en los PG y llevan el color del tipo de daño.
- Cuando una criatura cae a 0 PG aparece «Cae».

**Estados.** Las condiciones de las criaturas visibles y del jugador se muestran como auras: envenenado, asustado, hechizado, aturdido, paralizado, apresado, cegado, inconsciente, petrificado, invisible y concentración. Al ganar una condición aparece un destello.

**Ambiente.**
- Los climas son lluvia, tormenta (con relámpagos), nieve, niebla, polvo en el aire, luciérnagas y ascuas.
- El DM los elige en el panel «Clima y ambiente · DM» con una intensidad. Se guardan en `state.weather`.
- El mapa puede traer `DATA.weather` como clima inicial.
- Al entrar al agua hay salpicadura, y al nadar o vadear queda una estela.

### 24.1 Chimeneas, humo y tejados de la aldea

**Paredes y tejados.** El editor distingue dos tipos de pared:
- La **pared roja** es el perímetro exterior. Su contorno cerrado genera la losa del nivel de arriba, y en D&D el tejado es a dos aguas.
- La **pared azul** es interior y no genera techo.

La aldea generada ahora construye cada edificio con pared roja. La puerta de la fachada lleva `roofBoundary`, así que el hueco no abre el contorno del tejado. El tejado se define en `roof` del nivel: a dos aguas, con 6 ft de cumbrera.

**Chimeneas.**
- Cada casa tiene su hogar (`chimenea_medieval`); la taberna ya tenía uno.
- `FHMedievalFireVisual.buildChimneys` ya existía, pero no se llamaba. Ahora el motor lo usa para levantar el tiro de piedra sobre la cubierta en la planta activa, con recorte de cámara. La lista queda en `window.FHChimneys`.
- Por defecto el tiro sobresale 10 ft de la cubierta. Un nivel puede cambiarlo con `roof.chimneyFt`; la aldea usa 3.

**Humo.** Mientras el hogar arde (tiene leña), la boca de la chimenea echa un penacho de partículas con `FHVfx.chimneySmoke`. El viento lo inclina y suelta alguna chispa. Si el fuego se apaga, el humo se detiene.

### 19.2 Rendimiento de las rutas de la vida del pueblo

Antes, la vida del pueblo podía tardar más de un cuadro (16,7 ms) en cada llamada, lo que daba tirones al explorar. Ahora funciona así:
- **Búsqueda de ruta (`FHDndLife.path`).** Usa un montículo binario en lugar de revisar toda la lista abierta, y cada casilla se consulta al motor una sola vez por búsqueda.
- **Presupuesto.** Como mucho se calculan 2 rutas por llamada (`LIFE_ROUTES_PER_TICK`). Cada llamada empieza por una criatura distinta, así que el presupuesto se reparte entre todas. Si a una criatura le toca esperar, sigue la ruta que ya tenía.
- **Caché.** La lista de lugares y las casillas transitables se reutilizan durante 2 s.
- **Reintentos.** Una ruta imposible se reintenta a los 4 s. Si la criatura choca con otra, reintenta a los 1,5 s en lugar de quedarse parada para siempre.
- **Destinos.** La clave del destino se redondea a 1,5 m. Si la criatura ya está en su sitio no busca ruta.
- **Paseos.** Entre un paseo y el siguiente la criatura se queda quieta de 1,5 a 4 s.

**Medición.** Aldea con 20 criaturas, 150 llamadas seguidas:

| | Media | p95 | Máximo | Llamadas de más de 16,7 ms |
|---|---|---|---|---|
| Antes | 12–60 ms | 17–316 ms | 600 ms | 9–31 |
| Ahora | 0,3–1,6 ms | 0,8–3,7 ms | 6 ms | 0 |

### 19.3 Puertas en la vida del pueblo

Las puertas cerradas bloqueaban a los aldeanos: el juego las trata como muros, y la única forma de abrirlas era la IA de Blakpine Shadows, prohibida en D&D (§8). En una aldea de 20 criaturas, 12 se quedaban dentro de su casa.

Ahora funciona así:
- **Al calcular la ruta** (`FHDndLifeWorld.walkable`), una puerta cerrada **sin llave** cuenta como paso. Las puertas con llave siguen siendo un muro.
- **Al moverse** (`passable`), si el siguiente paso choca con una puerta cerrada sin llave, la criatura la abre (`openDoorNear`, con el mismo estado y sonido que una puerta del jugador) y cruza en la llamada siguiente.
- **Después** (`closeDoors`), una puerta que abrió un aldeano se vuelve a cerrar pasados 2,5 s, cuando ya no hay nadie a menos de 1,4 m del umbral.
- Cada llamada deja de calcular rutas nuevas cuando lleva 4 ms.

**Medición.** Con 20 criaturas caminan las 20, unos 320 m en 15 s; antes caminaban 6 de 20, unos 80 m. En 300 llamadas seguidas, el 95 % tarda menos de 5 ms. Quedan picos aislados de unos 40 ms cuando una ruta cruza la aldea entera: 2 de las 300 llamadas.

### 19.4 Quién vive solo y control del DM en combate

- **Vida de aldea**: solo se mueven por su cuenta los pobladores de «Poblar aldea» y las criaturas a las que el DM asigna rol, casa, trabajo, puesto o grupo en el panel. Lo demás que coloca el DM se queda donde está.
- **IA de combate**: activa por defecto para hostiles y aliados. Espera 1,5 s al empezar el turno de la criatura. Si el DM usa una acción manual con esa criatura, o toca el panel «Criaturas del mapa · DM» durante su turno, la IA deja de jugarla hasta que termine el combate.
- Los tests de dotes que simulan a un DM jugando a mano apagan la IA con `fh_dnd_creature_ai_v1 = '0'`.

## 25. NPC de D&D (fase 1): ficha, editor y nombre sobre la ficha

Un NPC es una criatura del bestiario D&D con datos de persona. Módulo `juego/rules/dnd/fh-dnd-npc.js` (`FHDndNpc`); no comparte nada con los NPC de Blakpine Wood ni con las Sombras (§8).

- **Editor:** en el inspector de cualquier objeto (salvo muros, puertas, ventanas, escaleras, zonas, luces y recintos generados automáticamente, que se rehacen al guardar) está la sección «NPC de D&D». Se elige la especie del bestiario (humanoides primero), nombre, actitud (neutral, aliado u hostil), color de la ficha, rutina, frase y nota del DM. Se guarda en `item.dndNpc = {version:1, bestiaryId, relation, name, color?, greeting?, dmNote?, role?}`.
- **Al jugar:** en una partida D&D, cada NPC del piso aparece una vez junto a su objeto (por ejemplo, el tendero junto al mostrador). Su id es `npc-<id del objeto>`. Si ya existe, vivo o caído, no se repite. También está el botón «Colocar NPC del mapa (del editor)» en «Vida de la criatura · DM». Respeta el máximo de 24 criaturas.
- **Datos en la partida:** `actor.npc = {version:1, name, color?, greeting?, dmNote?, sourceItem}`. Con una rutina elegida, `actor.life = {role, tag}`; la etiqueta es el nombre en minúsculas y sirve como «Dueño» en «Lugar para la IA». Sin rutina, se queda donde aparece.
- **Lo que se ve:** la ficha usa el color elegido (o el de la actitud) y muestra el nombre encima, solo cuando el personaje la percibe (§22). Los avisos de combate y del panel usan el nombre. El panel del DM muestra además la frase y la nota del DM.
- **Pendiente:** «Hablar» con el NPC, tienda propia y cambio de actitud al atacarlo (fase 2); pantalla separada del DM y los jugadores, donde los jugadores no ven la nota ni el nombre hasta que el NPC se presenta (fase 3, depende de abrir la partida D&D en línea en LUMEN). `publicView()` ya excluye la nota del DM.

## 26. La Vigía: director IA de las partidas D&D (fase 1, solo mide)

«El Director» en estos documentos es la persona que dirige el proyecto; la IA se llama **Vigía** para no confundirlas. Módulo `juego/rules/dnd/fh-dnd-vigia.js` (`FHDndVigia`), exclusivo de DnD. Es complementaria del DM: ninguno manda sobre el otro.

- **Qué hace hoy:** cada medio segundo mira la partida y mide la **tensión de 0 a 100**. Sube con criaturas hostiles cerca del personaje en el mismo piso (hasta 60 ft), con las que lo ven, con PG perdidos de golpe y con ruido cercano (puertas y cerraduras forzadas o con ganzúa, y ataques). Baja sola cuando no pasa nada. No mueve criaturas, no manda pistas y no guarda nada en la partida.
- **Fases:** Calma (menos de 35), Acecho (35 o más) y Respiro: si la tensión se queda en 70 o más durante 90 s de exploración, la Vigía marca 60 s de respiro, como el director de Alien Isolation. En combate solo observa y no cuenta ese tiempo.
- **Dónde se ve:** panel «Vigía · DM», dentro de «Criaturas del mapa · DM», plegado por defecto: barra de tensión, fase y motivo. Casilla «Vigía activa» para pausarla (`fh_dnd_vigia_v1 = '0'`). Hoy DM y jugador comparten pantalla; los jugadores no deben ver este panel.
- **Afinar:** los números están en `FHDndVigia.CONFIG`.
- **Siguiente (fases 2 a 5):** pistas vagas en exploración a través de `FHDndLife` (investigar, acechar, replegarse) y en combate a través de un campo `hint` en `FHDndGoap.decide()` (presionar, flanquear, replegarse); cada criatura decide si hace caso. Luego, controles del DM y la Vigía en línea solo en la pantalla del DM.

## 27. Mesa de juego y combate automático (22-12-2026)

Prioridad del Director: «hay que trabajar en el sistema dnd y dejarlo funcionando al 100% para que una partida vaya fluida». La pantalla de juego (`fh-dnd-table.js`) muestra sólo lo que sirve en ese momento y el motor hace el resto.

- **Caminar**: tocar el suelo. En combate sale un botón «Ir aquí · N pies» antes de gastar movimiento.
- **Botón principal**: cambia solo entre «Atacar», «Ir y atacar», «Acercarme» y «Correr» según el alcance y el movimiento que queda.
- **Turnos de las criaturas**: los juega la IA (GOAP, §18). El DM puede tomar el control de una desde «DM»; sólo entonces deja de jugar sola. Usan ataque múltiple, efectos al golpear, conjuros y reacciones de su ficha.
- **Huida**: una criatura que escapa sale del encuentro y da su PX. Acorralada, pelea.
- **Clases**: furia, ataque furtivo, ki, castigo divino, oleada de acción, segundo aliento y las demás acciones propias aparecen como botón cuando se pueden usar.
- **Conjuros de apoyo** (`fh-dnd-buffs.js`): Armadura de mago, Escudo de la fe, Bendición, Perdición, Guía, Heroísmo, Celeridad, Marca del cazador, Maleficio, castigos y las invocaciones aplican sus números y terminan solos al acabarse la duración o la concentración. Escudo se ofrece cuando un ataque iba a dar.
- **Críticos**: dado base al máximo más una tirada extra (regla crítica del Director, sin cambios).

Reglas de la casa que añade la mesa:

1. **Lanzar con las manos ocupadas**: al lanzar se guarda y se vuelve a sacar el arma sin gastar acción.
2. **Sigilo**: para esconderte no debe verte ningún enemigo. Ya oculto, puedes recorrer hasta 15 pies a la vista antes de que te descubran, para poder sorprender.

## 28. Editor fácil (22-12-2026)

Prioridad del Director: «el motor de Mapas 3d tenga sentido y sea fácil de usar».

- Es la entrada normal de `?editor=1`, en vertical y horizontal. El editor completo de §14 sigue en ☰ → «Modo avanzado» y se recuerda la elección (`lumen_editor_mode_v1`).
- **No hay formato nuevo**: `fh-easy-editor.js` cambia el mismo `project` con `record()` y `undo()`. La geometría es pura y tiene pruebas (`fh-easy-map.js`, `tests/easy-map.test.cjs`).
- **Sala**: arrastrar crea suelo y muros. Dos salas que se pisan se unen; si sólo se tocan comparten muro. **Puerta**: tocar un muro; quitarla repone el muro.
- **Criaturas**: van a `map.dndPopulation` con `pos` en casillas (hasta 24) y ahora también entran en deshacer y rehacer. El nombre, la frase y el secreto son los de §25.
- **Muros y suelos**: piedra junto a suelos de piedra y tablones junto a madera. El acabado automático de una sala lleva `surfaceStyle.auto`; uno elegido a mano no se toca.
- **Mis mapas** se guardan en el teléfono (`lumen_my_maps_v1`). Si cambia un mapa con partida empezada, «Jugar» pregunta si empezar de nuevo o seguir la anterior.
- En una campaña del portal el modo fácil sólo se activa con reglamento D&D y el guardado sigue siendo el del cartucho.

## 29. Encuentros con jefe y arma según la distancia

- Los mapas listos arman el grupo con `squad()`: un jefe más fuerte que su escolta, dentro del mismo presupuesto de experiencia. Si a ese nivel no cabe un jefe, queda el encuentro simple.
- El jefe lleva `tough: true` en `dndPopulation`: entra con 1.6 veces sus PG promedio (casi el máximo de sus dados). Es regla de la casa.
- Con un rival a 5 pies, el GOAP valora los ataques a distancia al 60 %, porque dispararían con desventaja.

## 30. Experiencia y nivel (22-12-2026)

Prioridad del Director: «Que dé XP según su CR y qué jugadores participaron para dividir la XP total, subida de nivel en auto».

- `fh-dnd-experience.js` es puro: PX por desafío, tabla de niveles, quién participó (`ledger`) y reparto (`split`). Participa quien actuó, pegó o recibió daño en ese combate.
- Los PX viven en `sheet.experience`. Una ficha sin ese dato empieza con el mínimo de su nivel.
- **Subida automática**: al terminar la pelea, `levelUp` avanza cada nivel con `FHDndProgression.advance` (mismas reglas que el creador) y las elecciones recomendadas de los héroes listos. Conserva las elecciones previas y las heridas: sólo suma los PG nuevos. Se apaga en «DM».
- El nivel y los PX se escriben también en la ficha guardada (`fh_dnd_characters_v1`), sin efectos ni heridas de la partida. Editar la ficha no borra los PX.
- La mesa local lleva un personaje; el reparto ya admite varios (`E.party`) para cuando exista el juego sincronizado.

## 31. El kit de las criaturas y las pistas del Director

- `fh-dnd-creature-kit.js` lee del SRD los alientos, miradas, auras, curas, invisibilidad y teletransporte, y convierte los conjuros de la ficha en jugadas con su **utilidad esperada** (PG de provecho). El GOAP usa una sólo si vale más que golpear.
- **Sin spam**: lo recién usado vale menos, los alientos se recargan con 5–6, los usos por día y los espacios se gastan, y una mente de INT 8 o más no malgasta un espacio alto en quien ya cae ni baña de fuego a los suyos.
- Los estados con salvación repetida usan `lingering`; los de un conjuro terminan si su lanzador pierde la concentración.
- `fh-dnd-director.js`: el Director (la Vigía) **sopla observaciones**, nunca órdenes. INT 3 o menos: ninguna; 4–11: una; 12–15: dos; 16–19: tres; 20+: cuatro. Con poca INT a veces se entienden mal. Si la mesa sufre, calla un poco a los hostiles. Sólo el DM ve la lista («Lo que el Director les sopla»).
- Acciones legendarias en el punto 37; muros, engullir y transformaciones en el 38; zonas en el 39; posesión en el 40.
- Quien no puede actuar pierde su turno solo. Un héroe estable y sin aliados queda «por muerto»: los enemigos se olvidan de él media hora después de despertar.

## 32. Historia viva: «El testigo»

Prioridad del Director: varios NPC que piensen por su cuenta, con rumores, testigos y tiradas propias, y un Director que interviene según lo que hacen.

- `fh-dnd-story.js` (puro) guarda en `state.story` la mente de cada NPC: cuánto cree, de quién sospecha, qué teme y cuánto confía en el jugador. Cada momento uno decide con el planificador del GOAP: contar, buscar pruebas, desmentir, desacreditar, amenazar, preguntar o chismear.
- Todo se resuelve con sus estadísticas: Persuasión, Engaño o Intimidación contra Perspicacia. El rumor cambia de boca en boca (cuántos muertos, quién fue).
- El Director sopla a los dos lados, más a quien va perdiendo y a quien tiene más INT. La trama avanza a favor de quien tira mejor y termina aunque nadie intervenga.
- La verdad se sortea: malvado, en duelo o guardián. El jugador puede escuchar, leer intenciones, respaldar, desmentir, revisar pistas, acusar, pedir que reúnan al pueblo, pactar, redimir o pelear. Seis finales.
- `fh-dnd-story-text.js` pone las frases con los hechos reales; `fh-dnd-story-stage.js` mueve a la gente, los globos y los giros; `fh-dnd-story-ui.js` dibuja la charla, las pistas, el diario y la pestaña «Historia» del DM.
- `map.dndStory = {id, place, spots:[{x,y}]}` la activa en un mapa. Sin eso, el DM puede empezarla si hay 4 personas o más. No usa ningún servicio externo ni cuesta dinero.

## 33. Móvil y PC

- Arrastrar gira la cámara de forma libre, con el dedo o el ratón. La rueda y el pellizco acercan.
- Atajos en PC: Enter o 1–9 para los botones, Tab cambia de enemigo, F ataca, C conjuros, X termina el turno, R dados, B diario, M panel del DM, ? muestra la lista.

### 33.1 Asalto, finales y mapa 3D

- Mientras hay combate la historia no se da por terminada: el final se decide al acabar la pelea. Si el testigo cae pero el culpable también, el pueblo le recuerda; si solo cae el testigo, el culpable vuelve al bosque.
- En el asalto, el testigo recibe PG temporales (8 + 4 por nivel del personaje) para que haya tiempo de llegar.
- Si el asalto no puede nacer (mapa cargando, gente apretada) se reintenta cada 4 s y la pestaña «Historia» del DM dice por qué.
- Mientras el jugador habla con alguien, esa persona se queda quieta. Con un vecino elegido, la acción principal es «Hablar»; atacar queda en su tarjeta y pide confirmación.
- El motor usa Three.js r128: no existe `removeFromParent`. Un fallo al dibujar nunca deshace el estado de la partida.

## 34. Historias escritas por el DM (guiones)

- El DM las escribe en DM → Historia → «Escribir una historia». Hay tres clases: secreto (alguien oculta algo y alguien lo vio), disputa (dos personas quieren cosas opuestas) y amenaza (algo se acerca y no todos lo creen).
- El formulario son frases por completar («vio…», «en…», «para…»). De ahí salen los diálogos, las pistas y los finales, y la muestra enseña al momento cómo sonará. Lo que se deja vacío (personas, pistas) lo pone el Director.
- `FHDndStoryScript` limpia lo escrito, trae las frases de cada clase, las ideas listas y los rivales por nivel. `FHDndStory` decide; `FHDndStoryStage` lo lleva al mapa; `FHDndStoryDesk` es la pantalla.
- Se guardan en `state.stories` (las partidas con `state.story` se convierten solas). Hasta 4 activas a la vez.
- Reparto del escenario: habla primero la que lleva más tiempo callada; quien está ocupado en una no aparece en otra; mientras una está en su desenlace, las demás no estallan, y después hay 45 s de respiro.
- «Que corra la voz»: el DM añade un hecho a media partida. Dos vecinos lo saben al momento, lo cuentan a los demás y mueve lo que cree la gente.
- Si quien avisaba falta por otra causa, alguien que ya le creía toma el relevo.
- El jugador nunca ve temas que no conoce: aparecen como «¿Algo nuevo?». El título sí se muestra al terminar.
- Los guiones y el borrador se guardan en el navegador (`lumen_dnd_guiones_v1`, `lumen_dnd_guion_borrador_v1`); no se comparten en línea todavía.

## 35. Explicación de conjuros

- `fh-dnd-spell-help.js` (`FHDndSpellHelp`) da un resumen propio en español de cada conjuro del SRD: `brief(id)` para la lista y `full(id)` para su ficha. Solo explica; no resuelve nada.
- La lista muestra primero lo que la mesa automatiza (daño, cura, mejoras) y, si no hay nada de eso, el resumen. Las distancias salen en pies.
- Al añadir un conjuro nuevo hay que añadir su resumen: `tests/dnd-spell-help.test.cjs` lo exige.

## 36. Idiomas, runas y conjuros en la charla

- `fh-dnd-tongues.js` (`FHDndTongues`): cada criatura habla los idiomas de su especie, o los de `actor.npc.languages` si el DM los pone. El personaje entiende los de `player.languages`. Quien no los tiene habla común.
- Si no entiende, el globo, la ficha de charla, la crónica y «lo que oíste al pasar» salen en runas. Las siete escrituras son dibujos propios del proyecto; no se usa ninguna fuente ni alfabeto de otro juego.
- Antes de dibujar, `veil` cambia cada palabra por letras inventadas. El texto real no llega a la pantalla, ni siquiera cifrado; al ganar el idioma, lo que diga después sí se lee.
- *Comprender idiomas* deja entender pero no contestar. *Don de lenguas* sirve para las dos cosas. También se puede hablar con señas (Interpretación) o traducir a los demás lo que uno entendió.
- «Con magia» aparece en la charla si el personaje tiene Hechizar persona, Sugestión, Calmar emociones, Zona de la verdad, Detectar pensamientos o los dos de idiomas. Gastan su espacio y cambian la historia. Hechizar persona dura 1 hora y después esa persona sabe que fue magia.
- Entre vecinos sin idioma común nadie convence a nadie: hace falta un intérprete. En un guion, «¿Habla un idioma que nadie entiende?» trae a alguien de fuera o cambia el idioma de la persona elegida.
- El DM cambia idiomas en DM → Criaturas → «Idiomas de cada quien» y en el editor, en la hoja «Personaje». La Taberna trae a Hrolda, que solo habla gigante.
- Falta: con un solo personaje local, las runas dependen de ese personaje. En línea, cada jugador tendrá que recibir su propia versión del texto desde el servidor.

### 36.1 Archivos que la red corta

- El motor llega en 13 partes y más de 100 módulos. Si uno falla, `onerror` llama a `fhRetryScript`, que lo pide hasta 3 veces en ese mismo punto para no cambiar el orden.
- Las pruebas con jsdom no detectan una variable sin declarar dentro de un módulo. Antes de entregar hay que abrir la partida en un navegador de verdad.

## 37. Acciones y resistencia legendarias

- `fh-dnd-legendary.js` lee las opciones de las 30 criaturas legendarias del SRD (`rows`) y decide cuál conviene (`pick`). Es puro: no tira dados ni toca el estado.
- **Cuándo**: en `finishClockRound`, al acabar el turno de otra criatura y antes de pasar al siguiente. Una sola opción cada vez, con 3 puntos que vuelven al empezar su propio turno (`actor.legendSpent`). No puede incapacitada, sorprendida ni muerta.
- **Cómo**: `borrowTurn` le presta el turno con las mismas reglas (ataque, salvación, conjuro o paso) y luego devuelve el turno, las acciones y el movimiento de su dueño. No gasta su acción, su reacción ni su movimiento.
- **Qué elige**: cada opción vale los PG que espera quitar o recuperar. `pick` reparte los puntos entre los turnos que quedan y evita repetir la misma si hay otra parecida.
- **Resistencia legendaria**: `combat.setLegendaryPolicy` deja que las criaturas que juegan solas conviertan un fallo en éxito. La guardan para lo que las deja fuera de combate o les quita mucha vida; no la gastan en trucos ni, con INT 8 o más, en conjuros menores.
- **DM**: en «Escena», cada jefe tiene su lista para usar una opción a mano (sólo en combate y fuera de su turno). Con los turnos automáticos apagados, todo queda en sus manos. Cuatro opciones las cuenta siempre él: Drenaje psíquico (aboleth), Nube de tinta (kraken), Canalizar energía negativa (señor de las momias) y Escudo resplandeciente (unicornio).
- La muerte del héroe sin aliados en pie termina el combate; antes los enemigos seguían esperando turno tras turno.
- Las preguntas del navegador (por ejemplo «¿Usas Escudo?») detienen la página entera. El vigilante de `fh-preview-diagnostics.js` ya no toma esa pausa por un motor caído.

## 38. Muros mágicos, presas tragadas y transformaciones

**Muros** (`fh-dnd-walls.js`, viven en `state.walls`)
- Siete conjuros: fuego, viento, piedra, fuerza, hielo, espinas y barrera de cuchillas. El de luz prismática está en el apartado 43. `castSpell` solo los paga (`mode: 'utility'`) y `walls.raise` los levanta y hace el daño.
- El motor envuelve `teleportWorld`, `practiceMap` y `participantMap` (`through`): el muro sólido corta paso y disparo, el opaco la vista y el de viento desvía flechas. Todo lo que pregunta por la vista o el paso lo respeta sin saber que hay muros.
- Daño al aparecer, al cruzar (una vez por turno) y al empezar o acabar el turno, según el conjuro. Hielo y piedra se rompen por tramos de 10 pies: «Romper muro» en la barra. Caen con la concentración (`sweepHazards`).
- **Jugador**: el conjuro abre la colocación con vista previa en 3D. Toca el mapa para moverlo; botones para girar, largo, línea o anillo y lado que quema.
- **IA**: `wallPlays` busca dónde le conviene. Quien piensa rodea el fuego o lo cruza solo si aguanta; golpea el tramo que le estorba y se aparta de las llamas. Nunca encierra al personaje en un muro de fuerza.

**Agarrar y tragar** (`fh-dnd-grab.js`, vive en `actor.held`)
- Lee del SRD quién agarra (CD, si apresa, a cuántos) y los nueve que tragan. El daño repetido llega al empezar el turno de la criatura; escupe si le hacen bastante daño desde dentro y suelta si muere o no puede actuar.
- Dentro, nadie de fuera alcanza a la presa y ella solo alcanza a quien la tragó. El personaje tiene «Zafarte», o «Salir» si basta la Fuerza.
- Cada golpe de un ataque múltiple guarda ahora su `actionId`; antes los efectos añadidos (veneno, derribo, agarre) se perdían en los ataques múltiples.

**Transformaciones** (`fh-dnd-forms.js`, sobre `warlockEffects.polymorph`)
- Forma salvaje (acción de clase, límites por nivel), Polimorfar, Polimorfar verdadero y Cambiar de forma. A 0 PG o al perder la concentración vuelve la forma original con el daño que sobró. Transformado no se lanzan conjuros ni Escudo. Los golpes de la bestia llevan su alcance, su segundo daño, su derribo o veneno y su agarre; tragarse a alguien con tu forma lo decide el DM.
- Al volver a una partida guardada siguen la forma, la presa, la furia, las bendiciones y los efectos con salvación (`carryLive` en `fh-dnd-save-adapter.js`).
- Los licántropos en forma humana pasan a híbrido en su primer turno. En «Escena», el DM transforma a cualquiera con 🐾 y lo devuelve con ↩.

**Dibujo** (`fh-dnd-scenery.js`): muros, vista previa y ficha del personaje transformado. `scene()` del motor dice qué hay que dibujar.

Los personajes rápidos de nivel 7 o más llevan ahora conjuros altos útiles (muros, Polimorfar, Cono de frío, Desintegrar…); antes salían los primeros de la lista.

## 39. Conjuros que se quedan en el mapa

Las zonas usan la misma lista y el mismo módulo que los muros (`state.walls`, `fh-dnd-walls.js`), con `zone: true`. Son 23 conjuros:

- **Hieren a quien entra o empieza ahí**: Rayo de luna, Guardianes espirituales, Nube de dagas, Plaga de insectos, Nube aniquiladora, Nube incendiaria, Tentáculos negros, Esfera de llamas, Crear hoguera, Amanecer y Guardián de la fe (se agota al hacer 60 de daño).
- **Enredan, tiran o frenan**: Telaraña, Enmarañar, Grasa, Tormenta de aguanieve, Tierra en erupción y Crecimiento espinoso (hiere por cada 5 pies). El terreno difícil cuesta el doble de pies.
- **Tapan o callan**: Nube de oscurecimiento, Nube apestosa, Oscuridad y Silencio. Una zona opaca corta la vista si hay más de 6 pies de ella entre los dos.
- **Golpean cada turno**: Llamar al relámpago y Arma espiritual.

Cómo funcionan:
- `raise` extiende la zona ya pagada (`lay`), `affect` hace el daño y el efecto con una sola salvación, `tread` atiende a quien se mueve, `turn` al empezar o acabar el turno, y `sweep` la quita con la concentración o el tiempo. Una vez por turno para cada criatura.
- Quien queda enredado lleva `held.zone` y se suelta con «Zafarte» o cuando la zona desaparece. Una partida guardada conserva la zona y a quien está enredado.
- **Jugador**: al lanzarlo elige el sitio con vista previa; el botón dice a cuántos alcanza y si te toca a ti. Si el conjuro lo permite, la barra añade «Mover», «Otro rayo» o «Arma espiritual», y gasta la acción o la acción adicional que toca.
- **Cámara**: mientras colocas un conjuro o un muro, `gaze()` de la mesa lleva la cámara al punto elegido; tocar a un enemigo o su icono pone la zona sobre él.
- **IA**: `zonePlays` busca el sitio que alcanza a más enemigos sin tocar a los suyos; `aiSpirit` usa el arma espiritual con la acción adicional; `aiLeaveHeat` sale de lo que hiere, contando el terreno difícil; `aiStruggle` se suelta si no tiene a nadie a mano. Dentro del silencio no lanza conjuros con palabras.
- Sigue con el DM: que el fuego queme la telaraña, la Oscuridad ante quien ve en ella, Tormenta de venganza, Invertir la gravedad y Ráfaga de viento.

## 40. Posesión del fantasma

Vive en `fh-dnd-possess.js`. El fantasma lleva `held = {by, inside, ghost}` y su víctima `possessed = {by, name, was}`.

- **Entrar** (recarga 6, a 5 pies): el humanoide salva Carisma con CD 13. Si se resiste, o cuando la posesión acaba, es inmune a ese fantasma 24 horas. No entra en quien tenga Protección contra el bien y el mal o Disipar el bien y el mal, ni en quien esté transformado.
- **Dentro**: nada alcanza al fantasma salvo lo que expulsa muertos vivientes, y su turno se salta.
- **Criatura poseída**: cambia de bando y la IA la juega solo con sus golpes, sin conjuros ni dones. Se lee «(posesión)» junto al nombre. Si era aliada y la tumban, queda inconsciente y vuelve en sí con 1 PG al acabar la pelea; no da PX.
- **Personaje poseído**: pierde la concentración y su turno pasa solo. Su cuerpo camina hacia el aliado más cercano y le da un golpe con el arma en mano, sin su competencia; sin aliados, se hiere a sí mismo. Los enemigos del bando del fantasma no lo atacan.
- **Salir**: el cuerpo cae a 0 PG, Expulsar muertos vivientes (el fantasma salva Sabiduría), Disipar el bien y el mal (botón «Sacar al espíritu» junto a la víctima), el DM con 👻↩ en «Escena», o el final del combate.
- **IA**: `aiPossess` compara lo que gana con lo que haría su toque; prefiere a quien pega fuerte y tiene compañeros cerca.

**Regla de la casa**: el personaje repite la salvación al final de cada uno de sus turnos, con ventaja desde la segunda. En el manual dura hasta que lo saquen; en una mesa de una persona eso dejaría a alguien sin jugar.

Protección contra el bien y el mal y Disipar el bien y el mal ya imponen desventaja a los ataques de aberraciones, celestiales, elementales, feéricos, infernales y muertos vivientes.

Carga: `patch()` en `juego/core/fh-multimode-save-hook.js` pone `fhRetryScript` en todos los archivos del motor, no solo en los de D&D. Antes, uno solo que la red cortara dejaba el mapa sin abrir.

## 41. Dominar, confundir y desterrar

Vive en `fh-dnd-control.js`. Cada efecto se guarda en `actor.warlockEffects[clave] = {owner, actionId, dc, expires, concentrating, kind…}`, la pieza que ya usaba el brujo, así que `syncWarlockEffects` lo quita al caducar, al caer la víctima o al perder la concentración quien lo lanzó.

| Conjuro o don | `kind` | Qué hace |
| --- | --- | --- |
| Dominar bestia, persona y monstruo; Esclavizar (aboleth); Hechizar (súcubo o íncubo) | `thrall` | Cambia de bando (`side`, y `was` para volver). Cada golpe que recibe le da otra salvación. |
| Destierro | `exile` | Sale del mapa (`held.exile`): nadie lo alcanza y su turno se salta. Vuelve donde estaba. Celestiales, elementales, feéricos e infernales no vuelven si la concentración aguanta el minuto, y dan sus PX. |
| Confusión | `daze` | El d10 de cada turno (`creatureTurns.warlockMotion`): camina sin rumbo, no hace nada, golpea a quien tenga al lado o actúa normal. Salva al acabar su turno. |
| Lentitud; Ralentizar (gólem de piedra) | `slow` | Mitad de velocidad, −2 a la CA y a Destreza, un ataque y sin reacciones. |
| Lanzar maldición | `curse` | Puede perder su acción, te ataca con desventaja, recibe 1d8 necrótico de tus golpes o tiene desventaja en Fuerza. |
| Encanto feérico (dríade), Hechizar (vampiro) | `friend` | No puede dañar a quien lo hechizó. Cada golpe que recibe le da otra salvación. |
| Canción tentadora (arpía) | `lure` | Hechizado e incapacitado, camina hacia ella. Salva al acabar su turno y con cada golpe. |

- **Jugador**: la hoja del conjuro dice quién puede caer y por qué no los demás. En Confusión el área se corre lo justo para dejarte fuera a ti y a los tuyos. Si tu turno no es tuyo, la barra dice por qué y pasa sola.
- **Deshacerlo**: Disipar magia y Quitar maldición abren esta misma hoja cuando hay algo que deshacer; los dones de monstruo no se disipan. Atacar a quien te obedece rompe tu dominio.
- **IA**: `controlPlays` compara lo que gana con golpear. Domina al que más pega, no destierra a su único rival y no repite en quien es inmune. Los usan liche, rakshasa, nagas, archimago, esfinges, glabrezu y los monstruos con esos dones.
- **DM**: 🧠 junto a cada criatura en «Escena» pone un efecto sin tirada durante 1 minuto; 🧠↩ lo quita. Hay otro botón para el personaje.
- **Final de la pelea**: si solo quedan enemigos que te obedecen, se rinden y dan sus PX. Si solo quedan desterrados, «Dejar pasar el minuto» lo termina sin esperar turnos.

**Reglas de la casa**
- El personaje dominado repite la salvación al final de cada turno, con ventaja desde la segunda, y pierde su concentración. En el manual solo salva cuando recibe daño.
- Si estás dominado y no te quedan aliados, tu cuerpo se queda quieto en vez de herirse, y los enemigos sí te atacan.
- Si te destierran y cae el último de los tuyos, vuelves en ese momento.
- La ventaja por estar peleando empieza en el segundo asalto o si ya hay heridas.
- El aliado dominado que cae queda inconsciente y vuelve con 1 PG al acabar la pelea.

Corregido de paso: en combate los aliados ya no cierran el paso al personaje (5e deja cruzar su espacio), y quien huye invisible a 25 pies o más sale de la pelea en vez de alargarla sin fin. Además, en un turno confuso sin d8 de dirección, el registro guardaba un campo vacío y el ataque siguiente del personaje fallaba con «No se pudo resolver el ataque».

Los conjuros que faltaban de esta familia están en el punto 42.

## 42. Sugestión en combate, Compulsión, Corona de la locura, Danza irresistible y Mirada penetrante

Viven también en `fh-dnd-control.js` y usan la misma pieza del punto 41. `FHDndControl.MODES` lista lo que se elige al lanzarlos.

| Conjuro | `kind` | Qué hace |
| --- | --- | --- |
| Sugestión, Sugestión en masa (hasta 12, sin concentración) | `urge` | `rest`: baja las armas y espera. `go`: se va. Exige que te entienda (`fh-dnd-tongues.js`) y se rompe con cualquier daño. |
| Compulsión | `march` | `steer` marca un rumbo con la acción adicional. En su turno puede golpear y luego gasta todo su paso en esa dirección, con ataques de oportunidad pero sin entrar en un peligro evidente. Salva al acabar de caminar. |
| Corona de la locura | `crown` | Ataca cuerpo a cuerpo al compañero más herido que tenga al lado; sin nadie al lado actúa normal. Desde el turno siguiente, mantenerla cuesta la acción. |
| Danza irresistible | `dance` | Sin salvación al caer. No avanza, ataca y salva Destreza con desventaja, y a él lo golpean con ventaja. Con su acción intenta parar. |
| Mirada penetrante | `gaze` | `sleep`, `panic` o `sick`. En los turnos siguientes, «Mirar a otro» usa la acción sin gastar espacio (`concentration.gazed` recuerda quién resistió). |

- **Final de la pelea**: si todos los enemigos en pie te hacen caso, la pelea acaba. Los de «baja las armas» se rinden, los de «vete» salen del mapa, y todos dan sus PX.
- **IA**: mago, lamia, ginoesfinge y rakshasa lanzan Sugestión al que más pega y los entiende. Nadie ataca a quien bajó las armas o duerme mientras quede otro peleando. Un compañero gasta su acción en despertar a quien duerme por la mirada. Quien baila intenta parar si no alcanza a nadie o si es listo y tiene buena probabilidad.
- **DM**: 🧠 también ofrece «Baja las armas» y «Baila sin parar».

**Reglas de la casa**: quien ya está herido o lleva más de un asalto peleando salva con ventaja contra Sugestión. El personaje convencido repite la salvación al acabar cada turno, con ventaja desde la segunda.

Corregido de paso: atacar a quien está inconsciente, aturdido o petrificado ahora da ventaja, y golpear de cerca a quien está inconsciente es crítico. Antes solo pasaba con quien estaba paralizado, así que Dormir no servía de mucho.

Recipiente mágico, Geas, Telequinesis y la esfera están en el apartado 45.

## 43. Conjuros que cambian el campo entero

Viven en `fh-dnd-cataclysm.js`, que amplía los muros y zonas de `fh-dnd-walls.js`: usan la misma lista (`state.walls`), los mismos turnos y el mismo dibujo.

- **Ráfaga de viento:** una línea de 60 × 10 pies que sale de quien la lanza y va con él. Quien empieza su turno dentro salva Fuerza o retrocede 15 pies (si choca o entra en otra zona, le pasa lo de siempre). Avanzar contra el viento cuesta el doble. Se gira con la acción adicional. Un viento fuerte deshace las nubes que toca (niebla, apestosa, aniquiladora, incendiaria) y acaba con su concentración.
- **Invertir la gravedad:** 50 pies de radio. Quien no vuela y no tiene algo fijo a mano (pared, reja, mueble) sube sin tirada; si lo tiene, salva Destreza. Arriba no puede moverse ni alcanzar a mano a quien está abajo, y al revés; flechas y conjuros cuentan la distancia real. Al acabar cae: 1d6 por cada 10 pies y queda derribado. La altura es de 100 pies al aire libre y la del techo del mapa bajo techo (también se golpea al subir).
- **Tormenta de venganza:** se coloca dejando a su dueño justo en el borde. Trueno al aparecer; después, al empezar cada turno suyo: ácido, seis rayos contra sus enemigos, granizo y, desde el quinto, viento helado que tapa la vista, hace difícil el terreno e impide las flechas. A los aliados los alcanza.
- **Terremoto:** 100 pies. Al lanzarlo y al final de cada turno de su dueño, Destreza o al suelo y Constitución o se pierde la concentración. Al empezar su turno siguiente se abren de una a seis grietas de 10 a 100 pies de hondo, nunca bajo quien lo lanzó. Quien cae recibe daño de caída y trepa la mitad de su velocidad cada turno. Los edificios que se caen los decide el DM.
- **Caparazón antivida:** 10 pies alrededor de quien lo lanza. Los vivos no entran ni salen; muertos vivientes y constructos sí. Si su dueño se mueve de modo que obligue a alguien vivo a cruzarlo, se rompe.
- **Muro prismático:** línea de 90 pies o anillo de 30, 10 minutos, sin concentración. No puede aparecer donde hay alguien. Quien lo lanza y sus aliados lo cruzan sin daño. A 20 pies ciega (Constitución). Cruzarlo son cinco colores de 10d6 (Destreza, mitad), el añil (apresado y tres salvaciones: libre o piedra) y el violeta (cegado y Sabiduría o a otro plano: el personaje vuelve al minuto). Nada lo atraviesa volando. Romperlo capa por capa lo lleva el DM.
- **Jaula de fuerza:** anillo de 20 pies, 1 hora, sin concentración ni salvación. No se rompe a golpes; entre los barrotes pasan flechas y conjuros.
- **Telaraña que arde:** cualquier fuego (conjuro, aliento, muro o zona) la prende entera: 2d4 a quien empieza ahí su turno y, tras una ronda, desaparece y suelta a los enredados.

Ninguna criatura del SRD trae estos conjuros en su lista, así que la IA no los lanza sola; sí los entiende cuando los sufre: rodea el muro prismático, no huye flotando y espera o dispara desde la jaula. El botón de atacar dice por qué no llegas cuando el blanco está en el aire, en una grieta, tras la jaula o al otro lado de tu caparazón.

Los siete que quedaban (esfera, globo, telequinesis, antimagia, rociada, recipiente y geas) están en el apartado 45.

### Detalles de la mesa que acompañan a estos conjuros

- Si estás derribado y te queda movimiento, te levantas solo al caminar o atacar con los botones; también hay un botón «Levantarte».
- Tu héroe se ve tendido cuando está derribado o a 0 PG.
- Al empezar tu turno, o al volver a una pelea guardada, ya hay un enemigo elegido, el más cercano.
- Los botones de arma del panel del enemigo también caminan hasta él si está lejos.

## 44. Rutina de los NPC, lo que ves y cómo se llaman

### Rutina

- Aldeano: trabaja en su horario, come a mediodía o con hambre hasta quedar satisfecho, duerme de noche y, en su rato libre, va a un sitio concreto (la plaza, el pozo, su casa, su propio sitio) y se queda ahí unos minutos. Guardia: hace su ronda y se detiene en cada punto. Bestia: pasta un rato largo entre paseo y paseo.
- La historia manda cuando alguien va a hablar con otra persona. Juntarse en la plaza no interrumpe el trabajo, la comida ni el sueño. Ahí forman un corro: cada quien tiene su lugar, mira al centro y no queda encimado con otro. Si alguien le tapa el paso, lo rodea.
- El DM marca los lugares en «Lugar para la IA»; hay uno nuevo, «Punto de reunión». Sin lugares marcados, cada quien se queda donde lo pusieron.
- Quien no está a la vista avanza una vez por segundo. Por solo caminar, la partida se guarda cada 20 segundos; lo que hace el jugador se guarda al momento.

### Lo que ves

- Se dibuja solo a quien tu personaje ve: línea de visión, luz y alcance. Árboles, muros y puertas cerradas tapan. Fuera de combate no basta una rendija: hay que verle también un costado.
- El rótulo de quien no es enemigo sale a 30 pies o menos, o si lo tocas.

### Cómo se llaman

- La primera vez se lee lo que se ve: oficio («Tabernera»), cargo («Guardia») o aspecto («Aldeana», «Anciano», «Forastera»). Quien no es humanoide se lee con el nombre de su especie.
- En la charla, «¿Cómo te llamas?» lo revela, sin tirada. Hace falta un idioma en común.
- El diario, los avisos y los finales tampoco revelan nombres que tu personaje no sabe. Si oyes un nombre en una frase, ya puede leerse, aunque no sepas a quién pertenece.
- El panel del DM muestra siempre los nombres reales. En el editor, «Cómo lo ven antes de saber su nombre» cambia el rótulo.
- Datos: `actor.npc.met` (se presentó), `actor.npc.heard` (le suena), `actor.npc.trade` y `actor.life.trade` (oficio). Código: `FHDndNpc.describe`, `seenAs`, `veil`.

## 45. Los últimos siete conjuros

- **Telequinesis:** tu característica de conjuros contra su Fuerza (d20 cada uno; el empate es suyo). Hasta tamaño Enorme y 60 pies. Eliges empujar 30 pies, atraer a tu lado o alzar a 30 pies. Queda apresado hasta el final de tu turno siguiente; alzado, además, no se mueve y al soltarlo cae (3d6 y derribado). Con la concentración viva, «Mover con la mente» lo repite cada turno con la acción, sin gastar espacio. Fuera de combate suelta al momento. La usa el gigante de las nubes.
- **Esfera resistente** (en la lista, «Esfera elástica»): Destreza; tamaño Grande o menor. Nada entra ni sale, en los dos sentidos, tampoco las zonas. Tú y los tuyos entran sin tirada. Dentro, una criatura pierde su turno. No se mueve rodando.
- **Globo de invulnerabilidad:** 10 pies, quieto donde lo lanzas. Quien está dentro no recibe conjuros de nivel 5 o menos lanzados desde fuera (un nivel más por cada nivel de espacio sobre 6), ni el efecto de esas zonas. Hacia fuera sí se lanza. La IA no gasta conjuros contra quien está a salvo. Lo usan el archimago y el liche si enfrente hay lanzadores.
- **Campo antimagia:** 10 pies, va contigo. No se lanzan conjuros desde dentro, hacia dentro ni desde fuera; las zonas no hacen efecto dentro y los conjuros de control quedan en pausa. La armadura animada, la espada voladora y la alfombra asfixiante caen inertes; lo invocado pierde su turno. Las bonificaciones de armas mágicas y las bendiciones ya puestas no se apagan solas: eso lo decide el DM.
- **Rociada prismática:** cono de 60 pies. Cada quien salva Destreza y tira un d8: cinco colores de 10d6 (mitad si salva), añil (apresado y camino de volverse piedra), violeta (cegado y quizá a otro plano); con un 8, dos rayos. La mesa propone el cono que alcanza a más enemigos.
- **Recipiente mágico** (en la lista, «Receptáculo mágico»): fuera de combate preparas la joya. Luego «Ocupar un cuerpo», con una acción, sobre un humanoide a 100 pies que ves: Carisma, y si te rechaza queda a salvo 24 horas. Usas sus PG, CA, ataques y físico con tu mente, tu clase y tus conjuros; él espera dentro. «Volver a tu cuerpo» lo devuelve con los PG que le queden, si el tuyo está a 100 pies o menos. Si el cuerpo muere, salvas Carisma contra tu propia CD: vuelves, o caes a 0 PG. Tu cuerpo vacío se marca en el suelo y nadie lo ataca.
- **Geas:** al hablar con alguien que te entiende, fuera de combate (tarda un minuto). Sabiduría. Durante 30 días hace lo razonable que le pidas y no te ataca. Si es fuerte (más de 35 PG) y se pone en tu contra, rompe la orden y sufre 5d10 psíquicos una vez al día. Levantar maldición lo quita. La lamia y el naga guardián no lo usan en combate, por el minuto.

Código: `fh-dnd-control.js` (`grasp`, `orb`, `oath`), `fh-dnd-cataclysm.js` (globo, antimagia y `spray`), `fh-dnd-walls.js` (`ward`, `nulled`), `fh-dnd-jar.js` y `warded` en el motor. Pruebas: `tests/dnd-last-spells.test.cjs`.
