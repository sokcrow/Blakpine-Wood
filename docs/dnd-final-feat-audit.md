# Guía de auditoría: Artillero y Adepto sobrenatural

**Estado:** Cierre de 72/72 dotes jugables en partida local; [PR #351](https://github.com/sokcrow/Blakpine-Wood/pull/351) para Artillero y Adepto sobrenatural. Las 72 entradas son **42 del Manual 2014, 15 de Xanathar y 15 de Tasha**. La [matriz de las 72](dnd-feat-inventory.md) distingue ficha, efecto jugable y excepciones. No se suma ninguna invocación al contador de dotes.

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
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ depths
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ freedom
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ flies
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ tomb
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ gift
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ gift-control
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ maddening
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ relentless
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ hex-maddening
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ hex-relentless
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ blade-maddening
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ blade-relentless
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ undying
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ undying-bones
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ water-attack-control
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ water-attack-free
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ tomb-explore
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ ghost
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ ghost
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ investment
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ protectors
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ tal-rebuke
DND_TEST_MOBILE=1 node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ tal-protection
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ tal-bond
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ book-control
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ book-moon
node tests/dnd-last-feats-3d-browser.cjs http://127.0.0.1:8956/ book-scribe
node --test --test-concurrency=2 tests/dnd-*.test.cjs
```

| Recorrido | Aceptación |
| --- | --- |
| Artillero / control | Misma escena, mismo equipo ficticio del DM y hostil a 5 ft. Con dote: +1 DES, competencia, se elimina sólo esa desventaja y se pueden hacer los dos ataques de la clase (2→1→0 unidades). Sin dote: hay desventaja, no se recibe competencia y Cargar bloquea el segundo ataque. |
| Lanza del letargo | Descarga sobrenatural acierta dos veces: aplicar una sola reducción; el ogro pasa de 40 a 30 ft, luego vuelve a 40 ft al cerrar el siguiente turno del brujo. |
| Arma del Pacto mejorada | Manifestar la espada del Pacto, ocupar la otra mano con una daga y lanzar Invisibilidad como conjuro de brujo usando el foco. Debe quedar concentración activa. Comparar con el control sin la invocación. |
| Castigo sobrenatural | Brujo 8, Pacto de la Espada. El ogro sale de 5 ft. Confirmar ataque de oportunidad y el gasto de un espacio de Pacto; una secuencia fija produce 5 PG de fuerza extra. Aceptar o rechazar derribarlo no cambia ese daño. Si se derriba, el resto del tramo de este paso cobra como arrastre. Rechazar el Castigo no gasta el espacio; fallar el ataque no lo ofrece. |
| Manto de sombras | Brujo 15 o más. Invisibilidad a nivel base conserva los componentes y la concentración, pero no gasta espacios, incluso al volver a lanzarla. No ofrecer a un brujo 14 ni a un mago 15. |
| Don de las profundidades | Brujo 5+. En Movimiento táctico, marca agua: el brujo conserva su velocidad de nado igual a la terrestre y respira bajo el agua. En Magia de dote, elige hasta diez blancos visibles y dispuestos a 30 ft: respiran 24 h; no ganan velocidad de nado. Un uso sin espacio por descanso largo. Dos blancos comprobados en 3D local. |
| Escape del embaucador | Brujo 7+. Libertad de movimiento sobre sí, una hora sin concentración y sin espacio; un uso por descanso largo. En Rondas, tras agarre no mágico confirmado, usa 5 ft sin prueba ni otra acción. Las pruebas de reglas cubren terreno difícil, reducción mágica de velocidad y parálisis mágica entrante. |
| Manto de moscas | Brujo 5+. Activar y disipar en acciones adicionales separadas; un uso por descanso corto o largo. En el mapa, una criatura aliada a 5 ft perdió 3 PG de veneno al empezar su turno, no antes ni después de disipar el aura. Las pruebas de reglas cubren inmunidad, ventaja en Intimidación y desventaja en otras pruebas de CAR, no en salvaciones. |
| Tumba de Levistus | Brujo 5+. Al recibir daño en Rondas, la reacción ofrece 10 PG temporales por nivel de brujo; sustituyen el saldo, no se suman. El daño inicial no se duplica por fuego. Después del daño: incapacitado, sin concentración, velocidad 0 y fuego doble hasta terminar el turno propio siguiente. En la prueba con un ogro y un brujo 8, el golpe entró en la reserva de 80, no en sus PG reales. |

| Don de los que viven eternamente | Brujo del Pacto de la Cadena, lechuza aliada a 5 ft. Estado → Invocaciones sobrenaturales → selecciona la lechuza → Vincular a tu familiar. Con CON +2 y SAB +0, el descanso con dado de golpe cura 10 PG y Curar heridas 8 PG; sin el vínculo la misma tirada baja cura 3 y 1 PG. Pruebas de reglas: 100 ft inclusive, fuera de alcance, otro piso, familiar caído y curación de otro blanco. No otorga las acciones de Voz del Maestro de la Cadena. |

| Maldición enloquecedora con Signo de mal agüero | El ogro falla la salvación de Imponer maldición. Si queda visible a 30 ft, usa una acción adicional: recibe CAR (mínimo 1) de daño psíquico; escoge por separado criaturas a 5 ft del ogro, incluido tu personaje si está ahí. La tirada de salvación corresponde al conjuro previo, no a la invocación. |
| Maldición implacable con Signo de mal agüero | Sobre el ogro visible y ya maldito, elige un destino visible libre a 30 ft de ti y 5 ft del blanco. La casilla ocupada se rechaza sin gastar la acción; saltar a una vecina válida gasta sólo la acción adicional y no mueve al ogro. |

| Las dos invocaciones con Maleficio 2014 | Brujo 8 que conoce Maleficio y no necesita Signo de mal agüero. Lanza Maleficio sobre un ogro visible, elige SAB y gasta un espacio de nivel 4. La concentración se registra por 8 h. Pasa al siguiente turno del brujo y usa la invocación: 3 PG psíquicos a cada blanco elegido en el recorrido enloquecedor; en el implacable, rechazo sin coste de la casilla ocupada y salto de 10 ft a una libre. Los controles de reglas verifican el traslado de la marca después de caer a 0 PG, sin volver a gastar espacio, y que el daño necrótico extra exige un impacto con tirada de ataque. |

| Las dos invocaciones con la Maldición de la Espada Maldita | Un brujo de la subclase Espada Maldita inicia la maldición con acción adicional, a 30 ft, un minuto, sin concentración ni espacio. Al turno siguiente, enloquecedora causa 3 PG al ogro y a otro blanco elegido; implacable rechaza la casilla ocupada y mueve 10 ft sólo al brujo. Pruebas de reglas: daño de competencia, crítico de 19 sólo al blanco maldito, curación al caer la criatura de mapa y traslado de nivel 14 en vez de curar. |

| Servidumbre inmortal | Derrota un humanoide pequeño o mediano. El DM confirma sus restos accesibles a 10 ft y que puedes completar los componentes durante un minuto fuera de Rondas. Aparece un zombi o esqueleto con PG y turno propios. A 60 ft puede recibir una orden con acción adicional. Las reglas rechazan ataques que contradicen su orden, limitan a un uso por descanso largo sin espacio, y permiten renovar hasta cuatro sirvientes antes de vencer. Al expirar el control, sigue vivo y pasa a decisión del DM. |
| Ataques en inmersión completa | Marca la inmersión desde Movimiento táctico. Garrote: sin Libertad de movimiento falla con desventaja y con Libertad impacta con la misma secuencia. Las pruebas de reglas también cubren armas permitidas, velocidad de nado, fallo automático a distancia larga dentro del agua y resistencia a fuego de una criatura sumergida. Una casilla de agua no activa inmersión completa por sí sola. |
| Tumba fuera de Rondas | Exploración y trampas → Resolver trampa o peligro. Fuego de 5 PG: al aceptar la reacción, 80 PG temporales pasan a 75 sin duplicar ese daño inicial. Un segundo golpe baja a 65. El hielo desaparece con el reloj ficticio; si se entra en Rondas, vence al terminar el primer turno propio. |

| Mirada fantasmal | Activar con acción y concentración. La vista espectral dibuja bordes de paredes y puertas del plano y siluetas de criaturas a 30 ft, incluso tras un sólido, sin quitar la cobertura. No revela invisibles ni otros pisos. Dura un minuto; abandonar la concentración la apaga. Un uso por descanso corto o largo. |

| Inversión del Maestro de la Cadena | Pacto de la Cadena. El ritual de un diablillo consume 10 PO de componentes y 70 min, no espacio. El brujo puede ordenarle atacar gastando su acción adicional; el diablillo ataca en su turno, con daño de arma mágico y salvación de veneno con CD del brujo. El brujo puede gastar reacción para darle resistencia contra daño; no se acumula con otra resistencia. Modo elegido de vuelo o nado a 40 ft como mínimo cuando el DM confirma el medio apropiado, sin atravesar paredes ni cambiar de piso. |
| Don de los protectores | Brujo 9+, Pacto del Tomo. Una criatura dispuesta firma como acción a alcance del Libro de las Sombras, con un máximo de nombres igual a competencia. El primer firmante que caería a 0 PG sin morir al instante queda a 1 PG, sin reacción. Un uso compartido por todo el libro hasta descanso largo. Borrar un nombre cuesta la acción del brujo. |

| Protección y Reprimenda del Talismán | El portador falla una salvación de trampa y el d4 convierte el fallo en éxito. Tras un impacto simple real, el brujo ve al atacante dentro de 30 ft, usa reacción, inflige 3 PG psíquicos y lo mueve 10 ft si hay tramo libre. Las pruebas de reglas comprueban saldos separados para el pacto básico y Protección, e impiden activar Reprimenda tras un fallo o sin ver al atacante. |
| Vínculo del Talismán | Brujo 12+, talismán en otra criatura. Ambas partes pueden usar su acción para llegar junto a la otra; se elige la casilla libre más cercana del mapa local actual. Se probaron los dos sentidos, sin caminar, con usos compartidos; sólo descanso largo recupera el saldo. |
| Escriba lejano | El goblin del mapa firma estando a 5 ft y con permiso del DM. El brujo escribe un mensaje al firmante y la respuesta aparece en el libro. Al avanzar un minuto, ambos se borran. No gasta espacio ni material. Las reglas cubren 25 palabras, rechazo de no firmantes, borrado y 5 % de fallo interplanar. No envía mensajes fuera del juego. |
| Aspecto de la Luna | El botón de sueño impuesto añade inconsciencia al control y no al brujo con el rasgo. La vigilia de 8 h explícitas avanza el reloj y recupera PG en Descansos bajo confirmación del DM. No evita veneno ni inconsciencia por daño. |

## Límites, reglas de mesa y pruebas pendientes

- **Xanathar:** Mirada fantasmal cuenta con representación de criaturas y estructuras del mismo piso; no se certifica ver a través de pisos, oscuridad mágica especial ni objetos no representados en el mapa. Maddening Hex y Relentless Hex tienen recorridos con Maleficio (Hex), Signo de mal agüero y Maldición de la Espada Maldita.
- **Don de los que viven eternamente:** dados de golpe y Curar heridas tienen recorridos reproducibles. Kit de sanador, comida de Chef y Fortaleza enana están conectados al mismo criterio; no se certifican pociones, curación adjudicada manualmente ni distancia entre pisos.
- **Tumba fuera de Rondas:** la reacción está conectada a daño tipado de la exploración y vence tras dos pulsos de 6 s del reloj ficticio si no se entra en turnos. No se certifican fuentes de daño externas a ese circuito.
- **Bordes acuáticos:** el DM declara inmersión completa; no se infiere de una casilla de agua. Sin buceo vertical ni asfixia automática. Se verifica arma de PJ y acciones simples de criatura; los ataques especiales o que cruzan la superficie se adjudican en mesa.
- **Tasha:** Mente sobrenatural sí tiene prueba de concentración. Servidumbre inmortal tiene un recorrido con restos de una criatura real en el mapa; también acepta una pila de huesos que el DM marca en el mapa, que se consume al animar al esqueleto. El pacto básico y las tres invocaciones del Talismán están conectados a partida local. Escriba lejano conserva la adjudicación del DM para planos y diálogo. Inversión tiene recorrido de combate con un diablillo, e integra salvaciones de venenos de otras formas de 2014; las acciones no ofensivas de formas especiales y el tránsito entre pisos no se certifican. Don de los protectores tiene un flujo de página, supervivencia y uso compartido en la partida local.
- **Pruebas fuera de alcance de esta entrega:** móvil físico, partidas online y persistencia allí. La falla preexistente Portal/Legacy se informa por separado, no se oculta en el resultado.

Fuentes: [reglas de brujo 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/classes#EldritchInvocations), [dotes de Tasha](https://www.dndbeyond.com/posts/919-no-mean-feat-fifteen-new-feats-from-tashas), [errata oficial de Tasha](https://media.wizards.com/2021/dnd/downloads/TCE-Errata.pdf), [presentación de las invocaciones de Xanathar](https://www.dndbeyond.com/posts/106-new-eldritch-invocations-in-xanathars-guide-to), [referencia D&D Beyond con Castigo, XGtE p. 56](https://www.dndbeyond.com/sheet-pdfs/Gooei_124590375.pdf#page=2) y [referencia D&D Beyond con Manto, XGtE p. 57](https://www.dndbeyond.com/sheet-pdfs/Actionsparda_127094857.pdf#page=2). Las introducciones y los extractos no sustituyen los capítulos completos de los suplementos. No se usaron reglas de 2024 ni borradores de playtest como regla final. Para estas invocaciones: [Don (XGtE p. 57)](https://www.dndbeyond.com/sheet-pdfs/b46cractt2_73761634.pdf#page=2), [Escape (XGtE p. 57)](https://www.dndbeyond.com/sheet-pdfs/ronjdaniel_86237010.pdf#page=2), [Respirar bajo el agua 2014](https://www.dndbeyond.com/spells/2297-water-breathing) y [Libertad de movimiento 2014](https://www.dndbeyond.com/spells/2116-freedom-of-movement).

Para este par: [Manto en D&D Beyond (XGtE p. 56)](https://www.dndbeyond.com/sheet-pdfs/Stripsicle_135422282.pdf#page=2) y [Tumba en D&D Beyond (XGtE p. 57)](https://www.dndbeyond.com/sheet-pdfs/9875phz7rz_93798360.pdf#page=2).

Don de los que viven eternamente: [ficha de D&D Beyond con la regla de Xanathar (p. 57)](https://www.dndbeyond.com/sheet-pdfs/Parzill_118309829.pdf#page=3).

Maldiciones: [ficha de D&D Beyond con las dos invocaciones de Xanathar (p. 57)](https://www.dndbeyond.com/sheet-pdfs/CrazyGods3600_108049416.pdf#page=2).

Maleficio 2014: [guía editorial de D&D Beyond de 2018](https://www.dndbeyond.com/posts/392-warlock-101-a-beginners-guide-to-eldritch-might) (concentración y nuevo blanco si cae el anterior) y [guía editorial de 2023](https://www.dndbeyond.com/posts/1487-warlock-201-the-best-spells-for-warlocks) (impacto y desventaja en pruebas, no en salvaciones). El enlace al conjuro Legacy dirige a la tienda fuera de una cuenta con acceso. No se tomó la duración de 2.º nivel de la versión 2024.

Espada Maldita: [ficha D&D Beyond con la Maldición (XGtE p. 55)](https://www.dndbeyond.com/sheet-pdfs/CrazyGods3600_108049416.pdf#page=2) y [Maestro de maldiciones (XGtE p. 56)](https://www.dndbeyond.com/sheet-pdfs/caineporter_37326068.pdf#page=3). Esta entrega no certifica los demás rasgos del patrón.

[Servidumbre inmortal, Tasha p. 71, ficha de D&D Beyond](https://www.dndbeyond.com/sheet-pdfs/CrazyGods3600_108049416.pdf#page=2) y [Animar a los muertos, reglas 2014](https://www.dndbeyond.com/spells/1996-animate-dead). [Combate bajo el agua 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/combat#UnderwaterCombat).

[Mirada fantasmal, ficha de D&D Beyond, Xanathar p. 56](https://www.dndbeyond.com/sheet-pdfs/Cybergoth02_124012664.pdf#page=2) y [Jeremy Crawford sobre concentración y visión espectral](https://www.dndbeyond.com/posts/106-new-eldritch-invocations-in-xanathars-guide-to).

[Inversión del Maestro de la Cadena, ficha de D&D Beyond con Tasha p. 71](https://www.dndbeyond.com/sheet-pdfs/4n6hm7sd9d_108223766.pdf#page=2), [Encontrar familiar 2014](https://www.dndbeyond.com/spells/2097-find-familiar) y [Don de los protectores, ficha de D&D Beyond de 2021 en un avance de Dungeon Masters Guild](https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/368645-sample.pdf#page=2).


**Talismán (evidencia de Adepto, no una dote independiente).** La prueba con una trampa CD 4 en exploración (844×390 emulado) ofreció Protección sólo tras fallar la salvación; el d4 convirtió el fallo en éxito sin daño. El recurso es independiente de la bonificación de pruebas del pacto. En Rondas (1280×720), un ogro acertó al portador: Reprimenda gastó la reacción, aplicó 3 PG psíquicos y lo empujó 10 ft. El portador puede cambiar por entrega de contacto en el mapa. Se integran pruebas y salvaciones activas, peligros y salvaciones de conjuros compatibles. No se certifican multiataques agrupados, salvaciones automáticas de concentración ni tiradas que el DM resuelve fuera del motor. [Reglas del talismán y Reprimenda, ficha editorial Tasha pp. 70–71](https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/368976-sample.pdf#page=2); [Protección, ficha D&D Beyond archivada](https://www.scribd.com/document/627939280/Aelwynn-Wynn-Celestial-Warlock).

Cotejo final: [Aspecto de la Luna, Xanathar p. 56, facsímil de la fuente impresa](https://fliphtml5.com/fqnlh/pjcz/D%26amp%3BD_5E_-_Xanathar%26%2339%3Bs_Guide_to_Everything/57/); [Tasha: Vínculo y Escriba, extracto de la edición de D&D Beyond de 2020](https://www.scribd.com/document/745547003/Tasha-s-Cauldron-of-Everything); [Enviar, reglas 2014](https://www.dndbeyond.com/spells/2243-sending) y [Descansos, reglas 2014](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/adventuring#Resting). Los movimientos más allá del piso activo, la reacción en multiataque agregado y la sincronización entre jugadores no están automatizados. El DM adjudica interrupciones de descanso y fuentes de sueño que no tienen resolución directa en el motor.

## Guardar y volver a abrir una partida con Adepto sobrenatural

El primer cierre comprobó ambas invocaciones jugando, pero no detectó que la ficha configurada sustituía parte de su estado al cargar. La corrección conserva la inversión y la manifestación cuando el guardado aún contiene sus datos y el personaje sigue cumpliendo los requisitos.

- **Inversión del Maestro de la Cadena:** abre una partida local con un brujo que sólo tiene esta invocación para el vínculo. Invoca al diablillo, entra a Rondas y ordénale atacar. Cierra y reabre la misma partida con la misma ficha. Conserva el familiar y su orden, las 10 PO ya gastadas y la acción adicional usada. En su turno el diablillo puede ejecutar su ataque mágico; el brujo no vuelve a invocarlo ni a pagar.
- **Arma del Pacto mejorada:** con daga en mano, manifiesta la espada larga en Rondas, cierra y reabre. Sigue equipada en la misma mano y seleccionada para atacar, con una sola entrada en inventario y la acción de manifestación ya gastada. En el siguiente turno puede lanzar Invisibilidad usando esa espada como foco, aunque tenga las dos manos ocupadas.
- Las pruebas de reglas también reconstruyen el perfil del arma a partir de la forma válida, no de sus estadísticas guardadas. Cambiar de pacto o perder la invocación inhabilita el beneficio correspondiente; una forma a distancia no permitida no conserva una fila fantasma. No se asegura recuperar datos que ya se hayan perdido y vuelto a guardar con la versión anterior.

Repetir con los modos `investment-reopen` y `pact-reopen` del script anterior; añadir `DND_TEST_MOBILE=1` para 844×390 emulado. Esto prueba guardado local, no una campaña online.
