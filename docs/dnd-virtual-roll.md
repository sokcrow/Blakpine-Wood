# Tiradas manuales D&D

Las acciones existentes de habilidad, salvación y ataque de entrenamiento abren un dado virtual. Al pulsar **Tirar D20** o arrastrarlo, se lanza un icosaedro rígido sobre una superficie plana con gravedad, fricción y rebotes. Cada lanzamiento tiene orientación y velocidad iniciales distintas; arrastrar aporta dirección al impulso. El cuerpo solo puede dormir cuando una cara está alineada con el suelo (normal vertical > 0,999), con velocidad por debajo de 0,04 durante 0,8 segundos. Durante el balanceo final la física continúa; no se fija una orientación. Entonces se elige la normal de cara más alineada con el eje vertical: esa cara alimenta la prueba o el D20 de ataque, sin otra tirada y sin reorientar el dado al revelar. Los dados de daño conservan su resolución actual.

Preparar el diálogo no consume azar. Lanzar consume azar para las condiciones iniciales; cancelar durante el movimiento descarta el lanzamiento sin consumir acción, daño ni tiempo de acción. Después de resolver, Cerrar no revierte la acción aplicada. El resultado conserva la postura física durante 1,2 segundos antes del aviso sobre la cabeza. Con movimiento reducido se calcula la misma simulación sin presentar la espera. Ventaja/desventaja lanzan dos cuerpos en superficies físicas independientes y seleccionan el mayor/menor; se anulan entre sí. Las vistas aparecen una junto a otra, cada una siguiendo la posición y orientación de su cuerpo. No hay paredes ni otro dado que puedan sostenerlo sobre una arista. Se eliminó el estado «inclinado» y la petición de repetir: la simulación continúa hasta apoyar una cara. No hay correcciones de orientación ni repeticiones automáticas. Un límite técnico de 30 segundos detiene una simulación defectuosa sin inventar ni aplicar resultado; no vuelve a lanzar automáticamente.

El diálogo presenta el modificador total (característica y competencia/pericia cuando corresponda), CD pública y porcentaje exacto. El color varía continuamente entre rojo (0 %), amarillo (50 %) y verde (100 %). Ventaja/desventaja se incluyen cuando la llamada de la prueba las proporciona. El diálogo no añade nuevas fuentes de bonificadores ni detecta condiciones todavía no implementadas.

`FHDndRules.d20Success` y `d20Chance` comparten la condición de éxito. Las habilidades y salvaciones comparan total con CD; ataques conservan 1 natural fallido y 20 natural exitoso. La probabilidad enumera resultados posibles, sin consumir el generador aleatorio.

Las dificultades desconocidas no se presentan ni se usan para mostrar porcentajes que revelen CA de criaturas. Solo el Training Dummy actual tiene dificultad de práctica pública. El diálogo revalida revisión, ataque y disponibilidad al confirmar. Si el recurso del dado no está cargado en el navegador, no se hace una tirada automática como sustituto.

El resultado propio dura 3,8 segundos sobre la cabeza: dado centrado por sí mismo sobre el personaje, con total y desglose debajo. El fondo es negro y el contorno blanco antes de resolver; después el contorno presenta un brillo en movimiento verde con ÉXITO o rojo con FALLO. Aparece aunque la barra de vida esté oculta. Se retira al quedar fuera de pantalla y se limpia al cerrar la sesión. El nombre decorativo de la barra se elimina; nombre y ficha siguen disponibles en Estado.

Mientras el diálogo está abierto se bloquea el movimiento; Escape cancela, Tab conserva el foco y al cerrarlo se restaura el foco. Al solicitar una tirada desde Estado se cierra ese panel para poder ver al personaje tras resolverla.

No añade combate contra enemigos, IA, pruebas automáticas de puertas/trampas ni condiciones: conecta las acciones ya disponibles. No cambia el esquema de mapa ni el de guardado.

La vista `tests/fixtures/dnd-combat-overhead-preview.html` permite elegir tirada normal, ventaja o desventaja y usa el motor y los módulos reales con datos de ejemplo en memoria. No escribe fichas ni partidas.

El dado usa la misma geometría 3D tanto para colisiones como para perspectiva, profundidad, descarte de caras traseras y sombreado en Canvas 2D. Las caras opuestas suman 21. El renderizador consume directamente posición y cuaternión de la simulación; la orientación frontal estática se usa únicamente antes de lanzar. No se añaden contextos WebGL. El motor físico se carga antes del diálogo dentro del iframe real y en las vistas de prueba. Su alcance es uno o dos dados mientras el diálogo está abierto; no participa en colisiones del mapa.

## Dependencia física

Se incluye `juego/vendor/cannon-es-0.20.0.js`, fijado a cannon-es 0.20.0 (MIT). Fuente: https://registry.npmjs.org/cannon-es/-/cannon-es-0.20.0.tgz, archivo `package/dist/cannon-es.cjs.js`. La licencia original acompaña al recurso. Se envuelve el build CJS para exponer `FHDndCannon` en navegador y se sustituye la referencia Node a `perf_hooks` por `globalThis.performance`; el algoritmo físico se conserva. No depende de una CDN durante la partida.

Esta dependencia es necesaria para contactos entre poliedros convexos, impulsos, fricción y reposo: el resultado debe surgir del movimiento visible en lugar de una secuencia animada y una tirada independiente. Se usa paso fijo de 1/120 s, como máximo 0,1 s acumulado por actualización, y la simulación se abandona al cerrar el diálogo. No se afirma haber medido rendimiento en un teléfono físico.
