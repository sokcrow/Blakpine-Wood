# Propuesta del creador para jugadores

Prototipo conectado a la creación y guardado reales, para revisión visual antes de integrar. Sigue a las etapas de razas 2014 y trasfondos/métodos. No incorpora nuevos contenidos de reglas.

## Dirección propuesta

Audiencia: jugador creando su primera ficha y DM preparando personajes. La primera vista invita a elegir una forma de jugar, con doce emblemas originales de línea, nombres y descripciones breves. No necesita sprites ni ilustraciones ajenas.

Identidad: bosque oscuro, verde apagado, marfil y latón; títulos serif y ayudas sans serif. La ficha ocupa una columna propia en escritorio y una cabecera compacta en pantallas estrechas. La selección se indica con marca y borde, además del color. El HUD y sus recursos no cambian.

Recorrido: clase, raza, trasfondo, atributos, habilidades, equipo y revisión. Cada avance valida lo elegido; se puede retroceder. Una elección cambia la ficha provisional inmediatamente. Las fórmulas, edición alternativa y referencias quedan en desplegables. La ficha definitiva se construye y guarda exclusivamente con el modelo existente.

Atributos: en matriz y tiradas se elige un valor y se toca el atributo receptor. Los valores se intercambian: no hay que introducir seis números y descubrir al final que están repetidos. En compra de puntos, los incrementos respetan el coste existente y desactivan opciones que exceden el presupuesto. En personalizados, se mantienen los límites y la nota obligatoria del criterio del DM; no autentica permisos de campaña. Solo hay una tirada por creación, conservada al alternar métodos.

Estados y acceso: controles nativos con etiquetas, estado pulsado de tarjetas, navegación por teclado, foco atrapado en el diálogo y restaurado al cerrar, Escape para cancelar, foco en error, objetivos de al menos 44 px, movimiento breve que se elimina con `prefers-reduced-motion`. La información secundaria no desaparece de la ficha guardada.

## Límites

Es una propuesta visual para aprobar, no un cambio fusionado ni desplegado. No implementa progresión, acciones de clase, permisos del DM, conjuros ni dotes. No entrega equipo al inventario del mapa. No altera los catálogos, fórmulas, mapa, motor, HUD ni fichas existentes. Las vistas previas se identifican como provisionales hasta completar las elecciones.

## Comprobaciones realizadas

- PASS: 33/33 pruebas dirigidas de reglas, razas, trasfondos y métodos (incluidas las 2184 combinaciones del catálogo).
- Suite D&D: 166/167. Persiste el fallo previo «Portal transmite modo del contexto y no publica campañas DnD como Legacy», en `tests/dnd-medieval-editor-catalog.test.cjs:36`. No se modificó el Portal.
- Chrome: creación y guardado de Aren (guerrero/elfo de los bosques/marinero, 4d6, 13 PG y CA 14), Brann (guerrero/enano de las colinas/marinero, personalizados, 15 PG y CA 18) y Rok (bárbaro/semiorco/marinero, matriz, 14 PG y CA 11). El ejemplo utiliza el gestor real con almacenamiento volátil.
- Interacciones: intercambio de valores, misma serie 4d6 tras alternar método, bloqueo con puntos sin repartir, presupuesto de cero y botones desactivados, escritura que actualiza ficha, nota obligatoria del DM, competencias repetidas y selección visual de equipo.
- Vista de 390 × 844 px dentro de un iframe real: recorrido completo y guardado. Pendiente teléfono físico y sesión multijugador.
- NEEDS WORK: aprobación estética del usuario antes de fusionar. No se presenta como entrega ya desplegada.
