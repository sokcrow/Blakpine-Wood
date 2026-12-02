# Combate de criaturas y diario

El Bestiario es un catálogo de solo consulta. No crea encuentros, tira dados, cambia PG, registra turnos ni pide marcar el entorno. El enlace histórico `juego/dnd-workbench.html` se mantiene y no lee ni modifica los datos de encuentros guardados. Los enlaces a PDFs, los estados de implementación y la atribución extensa quedan fuera de la pantalla de juego. Para consultar una regla completa, el DM puede abrir el detalle de una acción, rasgo o conjuro desde el Bestiario sin ejecutarlo. El material completo y su crédito se mantienen en `dnd-creature-traits.md` y en los datos de referencia.

El rango visible procede de las mismas expresiones que resuelven el daño. Tentáculo del aboleth: 7–17; cola: 8–23; su multiataque indica tres impactos de 7–17 cada uno. Se conservan los dados internamente, los componentes, críticos, resistencias y PG temporales. El detalle de referencia muestra el mínimo y máximo antes de defensas por cada tipo, no el promedio del SRD. Si el daño es fijo se muestra un solo valor. En un multiataque se enumeran los golpes y sus rangos por impacto, sin sumarlos en la ficha. Las pérdidas directas de PG no se etiquetan como daño de un tipo. Se admiten daños fijos, como el 1 de un murciélago.

## Lectura de defensas

Las defensas físicas condicionadas a ataques no mágicos muestran cada tipo por separado con el icono gris; las condicionadas a armas mágicas usan el azul. Un tipo que se defiende igual con independencia del origen muestra ambos. Las excepciones de plata, adamantina y otras condiciones permanecen en texto. Esto no modifica la resolución de ataques.

## Lectura de conjuros y curación

Las fichas separan acciones, acciones adicionales, reacciones, legendarias y conjuros con otros tiempos de lanzamiento. No se muestran encabezados sin opciones concretas. Dentro de cada tiempo de lanzamiento se separan trucos y niveles; cada conjuro tiene su propia entrada y declara si usa un ataque, una salvación, una curación u otra resolución. El tipo de acción, nivel, uso y resolución se consultan en `FHDndCreatureSpellReference.forCreature(ejemplar)`: una entrada por conjuro de criatura, sin tener que interpretar el texto de la ficha. Esta consulta no lanza conjuros ni consume espacios. El texto abrevia puntos de golpe como PG y presenta el alcance en pies (`ft`). Las curaciones con tirada muestran el rango en verde y exponen el modificador en la ayuda.

## Recargas de acciones

La referencia presenta la probabilidad de recarga en lugar de las caras del dado: 5–6 equivale a 33 % redondeado, 4–6 a 50 % y solo 6 a 17 % redondeado. La regla comprueba la recarga al inicio del turno si la acción está gastada. La vista no automatiza la recarga ni modifica acciones con usos diarios o recarga por descanso.

## Contrato para el combate 3D

El modo de juego resolverá las tiradas y aplicará los resultados a partir de los datos de la criatura (p. ej. salvación de Destreza CD 11). El mapa determinará el contexto: luz ambiental y luz solar directa no son lo mismo, y la iluminación artificial de una cueva no cuenta como sol. Lo mismo aplica a oscuridad, agua y otros estados del entorno. El Bestiario explica las condiciones de cada rasgo, no las decide.

Cuando un cálculo de daño dé un valor fraccionario, se redondea hacia abajo. Ejemplos: 1,5 se convierte en 1; 7 con resistencia da 3,5 y se aplican 3; 17 con resistencia da 8,5 y se aplican 8. Esta regla queda anotada para la integración 3D; el cambio de catálogo no la implementa ni añade tiradas de combate.

## Golpes críticos de Blakpine

Con un 20 natural en una tirada de ataque, el daño es el máximo de sus dados base más una tirada del mismo grupo de dados, con el modificador aplicado una sola vez. Ejemplo: `1d8 + 3` se convierte en `8 + 1d8 + 3` (12–19), antes de defensas. Se aplica por componente de daño del impacto, también en ataques de criaturas y de conjuro. El daño fijo no se duplica. Las salvaciones y los efectos sin tirada de ataque no son críticos. La resistencia reduce el daño después y redondea hacia abajo.

## Acciones conectadas

El resolutor ejecuta los multiataques compuestos exclusivamente por ataques directos: 84 de los 148 registros de multiataque del catálogo. Cada golpe tira, impacta y aplica daño por separado. Un objetivo a cero no recibe los golpes restantes. Se rechazan las peticiones repetidas y los multiataques que contienen capacidades aún no modeladas, antes de ejecutar un fragmento.

El tentáculo del aboleth hace su salvación de CON CD 14 automáticamente después de impactar. Si falla, registra su enfermedad. Transcurrido un minuto bloquea curación fuera del agua; cada diez minutos en seco aplica el ácido por el cálculo compartido. Estar sumergido o humedecer la piel evita ese daño. Curar elimina la enfermedad antes de restaurar PG; Restablecimiento menor la cura antes de activarse, o después si se lanza con espacio de nivel 6 o superior. Las inmunidades a enfermedades de paladín y monje se respetan.

Nube mucosa reacciona a un impacto cuerpo a cuerpo contra un aboleth sumergido cuando el contexto sitúa al atacante a 1,5 m o menos. Resuelve CON CD 14 y duración sin pedir otra salvación manual. El control de contacto continúa disponible para contactos sin ataque. El encuentro sin posiciones confirma la distancia; no se deduce geometría inexistente.

`FHDndEngine` conecta incorporación, acciones y turnos de criaturas con el estado y guardado de la sesión. Los inicios de turno usan la regeneración compartida. El reloj de juego hace progresar las enfermedades al moverse, esperar o terminar una ronda, con un solo descuento por ronda. Los cambios refrescan el diario del menú de jugador.

## Diario

Cuando una criatura ejecuta un ataque contra el jugador, se registra esa acción y su rango bajo su especie. El diario permite guardar notas personales. No incorpora CA ni el resto de la ficha oculta. Guarda sus observaciones en el estado D&D v1; las anotaciones y los rangos nuevos se validan. La ficha del creador no elimina las enfermedades de la partida al restaurarse.

## Límites

Esta entrega conecta las mecánicas descritas con la sesión del motor. No crea modelos 3D, spawns ni una IA que decida cuándo atacar. El puerto de ataques del mapa aún está limitado al blanco de entrenamiento. Las acciones de criaturas se ejecutan por los comandos de sesión y en la mesa del DM; esto no se presenta como combate automático de enemigos colocados en el mapa.

Los otros 64 multiataques, Esclavizar y acciones legendarias todavía necesitan implementación específica. Tampoco se automatizan todos los 152 tipos de rasgo por sustituir sus descripciones. La respiración restringida queda guardada; la asfixia sigue pendiente. No se alteran permisos de campaña ni se habilita autoridad de DM en el menú del jugador.

## Validación

64/64 pruebas específicas de combate, rasgos, conjuros, reloj y sesión aprobadas. Incluyen el rango, daño fijo, multiataques, no repetición, enfermedad, curas, inmunidad, persistencia, registro del diario, ejecución desde la sesión y regeneración sin doble descuento temporal. Todos los componentes de daño del catálogo producen rangos válidos.

Revisión A: PASS en transacciones, validación, duración y persistencia comprobadas. Revisión B: PASS en uso de los resolutores y reloj compartidos y separación de texto. NEEDS WORK en los límites enumerados arriba. Se conservan HUD HP/CA, mapas v1, Legacy/Moon, colisiones, sprites y reglas de acceso existentes.

Batería D&D/portal: 289/290 aprobadas. Permanece el fallo previo del catálogo opcional del editor en `tests/dnd-medieval-editor-catalog.test.cjs`. Se actualizó la aserción de caché del motor al nuevo recurso; la comprobación del orden de carga sigue activa. Sintaxis y `git diff --check` aprobados.

Chrome sobre el commit publicado: rangos 7–17, 8–23 y 21–51; rasgos del aboleth breves y sin enlaces. El trol regeneró de 74 a 84 PG al iniciar su turno. Un multiataque del aboleth le causó 36 de daño (84 → 48 PG) y aplicó la enfermedad del tentáculo automáticamente. Tras recargar se conservaron los 48 PG y la enfermedad.
