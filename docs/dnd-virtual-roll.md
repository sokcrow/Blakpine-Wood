# Tiradas manuales D&D

Este diálogo corresponde a tiradas puntuales importantes o de rol, solicitadas por una acción explícita. No se activa por caminar ni añade comprobaciones automáticas de exploración. Las acciones existentes de habilidad, salvación y ataque de entrenamiento abren un dado virtual; esta modificación no implementa un canal multijugador ni autorización de DM. Al pulsar **Tirar D20** o arrastrarlo, se lanza un icosaedro rígido sobre una superficie plana con gravedad, fricción y rebotes. El cuerpo se simula en metros, con radio de 1 cm, masa de 4 g y gravedad de 9,82 m/s². Sale desde distintas direcciones alrededor del suelo, a 2,5–4,5 cm de altura, con velocidad horizontal de 0,65–1,20 m/s, giro de hasta 70 rad/s por eje, rebote de 0,62 y fricción de 0,24. Arrastrar añade impulso al mismo cuerpo. La escala visual se calcula por separado sin cambiar su orientación. La cámara conserva una zona de recorrido y mantiene las caras legibles. La sombra permite leer altura, rebote y contacto. El cuerpo solo puede dormir cuando una cara está alineada con el suelo (normal vertical > 0,999), con velocidad por debajo del umbral de reposo 0,04 durante 0,15 segundos. Durante el balanceo final la física continúa; no se fija una orientación. Entonces se elige la normal de cara más alineada con el eje vertical: esa cara alimenta la prueba o el D20 de ataque, sin otra tirada y sin reorientar el dado al revelar. Los dados de daño conservan su resolución actual.

Preparar el diálogo genera las condiciones iniciales aleatorias y muestra ese mismo cuerpo inmóvil, con su posición y orientación reales. Todavía no se resuelve la prueba ni se aplica una acción. Pulsar o arrastrar inicia el cuerpo preparado sin volver a consumir azar ni cambiarle la orientación; cancelar durante el movimiento descarta el lanzamiento sin consumir acción, daño ni tiempo de acción. Después de resolver, Cerrar no revierte la acción aplicada. El resultado conserva la postura física durante 1,2 segundos antes del aviso sobre la cabeza. Con movimiento reducido se calcula la misma simulación sin presentar la espera. Ventaja/desventaja lanzan dos cuerpos en superficies físicas independientes y seleccionan el mayor/menor; se anulan entre sí. Las vistas aparecen una junto a otra, cada una siguiendo la posición y orientación de su cuerpo. No hay paredes ni otro dado que puedan sostenerlo sobre una arista. Se eliminó el estado «inclinado» y la petición de repetir: la simulación continúa hasta apoyar una cara. No hay correcciones de orientación ni repeticiones automáticas. Un límite técnico de 15 segundos detiene una simulación defectuosa sin inventar ni aplicar resultado; no vuelve a lanzar automáticamente.

El diálogo presenta el modificador total (característica y competencia/pericia cuando corresponda), CD pública y, debajo, solo el porcentaje exacto (por ejemplo, «40 %»). Se retiran la etiqueta visible «Probabilidad de éxito» y la explicación de bonificadores; la etiqueta accesible del porcentaje se conserva para lectores de pantalla. Con dificultad oculta se muestra «CD —» y se omite el porcentaje. El color varía continuamente entre rojo (0 %), amarillo (50 %) y verde (100 %). Ventaja/desventaja se incluyen cuando la llamada de la prueba las proporciona. El diálogo no añade nuevas fuentes de bonificadores ni detecta condiciones todavía no implementadas.

`FHDndRules.d20Success` y `d20Chance` comparten la condición de éxito. Las habilidades y salvaciones comparan total con CD; ataques conservan 1 natural fallido y 20 natural exitoso. La probabilidad enumera resultados posibles, sin consumir el generador aleatorio.

Las dificultades desconocidas no se presentan ni se usan para mostrar porcentajes que revelen CA de criaturas. Solo el Training Dummy actual tiene dificultad de práctica pública. El diálogo revalida revisión, ataque y disponibilidad al confirmar. Si el recurso del dado no está cargado en el navegador, no se hace una tirada automática como sustituto.

El resultado propio dura 3,8 segundos sobre la cabeza: dado centrado por sí mismo sobre el personaje, con el total y ÉXITO/FALLO. No incluye ecuación, modificadores ni lista de dados en el aviso flotante; el desglose permanece únicamente en el diálogo de quien tira. El fondo es negro y el contorno blanco antes de resolver; después el contorno presenta un brillo en movimiento verde con ÉXITO o rojo con FALLO. Aparece aunque la barra de vida esté oculta. Se retira al quedar fuera de pantalla y se limpia al cerrar la sesión. El nombre decorativo de la barra se elimina; nombre y ficha siguen disponibles en Estado.

Mientras el diálogo está abierto se bloquea el movimiento; Escape cancela, Tab conserva el foco y al cerrarlo se restaura el foco. Al solicitar una tirada desde Estado se cierra ese panel para poder ver al personaje tras resolverla.

No añade combate contra enemigos, IA, pruebas automáticas de puertas/trampas ni condiciones: conecta las acciones ya disponibles. No cambia el esquema de mapa ni el de guardado.

La vista `tests/fixtures/dnd-combat-overhead-preview.html` permite elegir tirada normal, ventaja o desventaja y usa el motor y los módulos reales con datos de ejemplo en memoria. No escribe fichas ni partidas.

El dado usa la misma geometría 3D tanto para colisiones como para perspectiva, profundidad, descarte de caras traseras y sombreado en Canvas 2D. Las caras opuestas suman 21. El renderizador consume directamente posición y cuaternión de la simulación; la vista previa ya usa el cuerpo preparado antes de lanzar. No se añaden contextos WebGL. El motor físico se carga antes del diálogo dentro del iframe real y en las vistas de prueba. Su alcance es uno o dos dados mientras el diálogo está abierto; no participa en colisiones del mapa.

## Dependencia física

Se incluye `juego/vendor/cannon-es-0.20.0.js`, fijado a cannon-es 0.20.0 (MIT). Fuente: https://registry.npmjs.org/cannon-es/-/cannon-es-0.20.0.tgz, archivo `package/dist/cannon-es.cjs.js`. La licencia original acompaña al recurso. Se envuelve el build CJS para exponer `FHDndCannon` en navegador y se sustituye la referencia Node a `perf_hooks` por `globalThis.performance`; el algoritmo físico se conserva. No depende de una CDN durante la partida.

Esta dependencia es necesaria para contactos entre poliedros convexos, impulsos, fricción y reposo: el resultado debe surgir del movimiento visible en lugar de una secuencia animada y una tirada independiente. Se usa paso fijo de 1/240 s, como máximo 0,1 s acumulado por actualización, y la simulación se abandona al cerrar el diálogo. No se afirma haber medido rendimiento en un teléfono físico.

## Focus, Choice Throw y combate (2026-11-30)

Los ataques y `rollSave` se resuelven de inmediato por el coordinador/reglamento,
con resultado sobre la cabeza y daño por el único escritor existente. No abren
el modal ni hacen esperar la animación. La integración del mapa sigue limitada al
blanco de entrenamiento; no se incorpora IA ni un puerto de criaturas en este cambio.

`FHDndFocus.create()` es un director **en el mismo proceso**. El host de confianza
lo entrega como `focusDirector` a cada `FHDndEngine.create`. `request({players,
choices,dc,...})` admite IDs conectados y habilidades de la lista del reglamento.
Una opción abre focus; varias abren Choice Throw antes de preparar el dado.
La habilidad elegida se valida de nuevo contra las opciones del DM. Cancelar,
desconectarse o cambiar revisión invalida la petición sin resolverla. El evento
público contiene exclusivamente `requestId`, `characterId` y `success`; no transporta
CD, modificadores, dado, total, ficha ni habilidad elegida. Cada visor proyecta el
resultado con `readActorHead(id)`; sin posición válida se oculta.

No se usa `postMessage` para atribuir permisos de DM. No existe en este repositorio
un servidor multijugador/autoridad DM: esta API no implementa conexión entre equipos
ni debe conectarse directamente a mensajes de clientes sin autenticación y resolución
autoritativa. La demo `tests/fixtures/dnd-focus-preview.html` conecta tres motores
reales en iframes de una sola página, con datos de ejemplo y sin guardados.

`rollSkill` se conserva como prueba manual local del panel de ficha para compatibilidad;
las solicitudes del DM entran por el director. Solo las solicitudes focus del director
se comparten con sus observadores.

## Daño y conocimiento del objetivo

`FHDndSheet.damageRange({damageCount,damageDie,damageBonus})` calcula mínimo/máximo
con suelo cero y notación clásica. La ficha muestra rango subrayado; tooltip nativo
en escritorio y botón accesible al tocar/teclado. `dnd.preferences.damageNotation`
es opcional: `range` por defecto o `dice` para invertir principal y tooltip; se guarda
con el estado D&D existente sin migración de mapas.

Armas: `ability` define la característica. `finesse:true` usa el mejor de FUE/DES
cada vez que se lee la ficha. `light:true` habilita la descripción de secundaria,
sin modificador positivo salvo `offHandModifier:true`; el modificador negativo se
conserva. Esto describe el rango: no implementa todavía una acción adicional ni
valida pares de equipo. `heavy:true` exige FUE 13 (`ranged:true`: DES 13); por debajo,
el coordinador tira dos D20 y conserva el menor. El crítico usa ese dado conservado.

Rasgos y hechizos configurados: `features.damage` y `spellcasting.spells` aceptan
listas de `{id?,name,damageCount,damageDie,damageBonus?,damageType?}`. Se muestran
antes de activar ninguna acción y comparten el mismo formateador. No se adivinan
fórmulas desde texto libre; no se añade todavía catálogo de conjuros, escalado de
ranura/nivel ni ejecución automática de Ataque furtivo o Bola de fuego.

El bestiario opcional es `{carried:true,entries:{[targetId]:{armorClass}}}` en el estado
D&D. Sin llevarlo o sin entrada válida, `targetInfo` no devuelve probabilidad ni CA.
Con conocimiento explícito, actualiza el porcentaje según arma, bono y desventaja.
No aprende CA desde impactos/fallos ni consulta CA secreta para mostrarla. Esta entrega
lee registros configurados; el sistema de estudio, adquisición del libro y criaturas
del mapa está pendiente. Ejemplos SRD 5.2.1: hacha a dos manos 1D12, estoque 1D8,
Pesada con umbral 13; Bola de fuego base 8D6 (8–48), sin bono de característica.
