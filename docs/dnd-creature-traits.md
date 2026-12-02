# Rasgos de criaturas: primer bloque de ejecución

Objetivo: pasar de nombres de rasgos a decisiones y efectos verificables en el encuentro del DM. Continúa #275; los rasgos de personaje se abordan después, usando el mismo cálculo compartido de daño y salvaciones.

## Datos y cobertura

Las 334 fichas contienen 551 apariciones de rasgos, correspondientes a 152 nombres distintos. Este incremento conserva sus IDs, origen, usos, CD, magia y parámetros mecánicos en un módulo específico. Todos los nombres visibles tienen etiqueta española.

| Estado | Nombres distintos | Apariciones | Comportamiento |
|---|---:|---:|---|
| Conectado al combate | 18 | 132 | Reglas que se ejecutan con sus condiciones y decisiones explícitas |
| Incluido en el ataque | 2 | 4 | Bruto y Armas ardientes: el daño ya está incluido; no se vuelve a sumar |
| Resolución del DM | 132 | 415 | Identificados y visibles; no se presentan como automatizados |

El estado es por familia de rasgo, no una afirmación de automatización de todo el monstruo. Sensibilidad/debilidad solar sólo aplica en los ataques y salvaciones conectados; Percepción y otras pruebas todavía necesitan al DM. Enjambre bloquea la recuperación de PG en el ajuste y los conjuros del panel; no se añade una nueva acción que conceda PG temporales.

## Reglas conectadas

- Resistencia mágica: ventaja en salvaciones frente a magia; ventaja y desventaja se cancelan.
- Inmunidad mágica limitada: bloquea efectos de conjuros de nivel 6 o inferior, salvo aceptación explícita del DM; usa el nivel efectivo del espacio. Da ventaja en salvaciones ante magia.
- Resistencia legendaria: se ofrece después de una salvación fallida. Aceptar consume un uso y convierte el resultado en éxito, sin volver a tirar. Se guarda por criatura. Descansar no repone un recurso diario; el DM confirma un nuevo día.
- Evasión: en efectos de DES con mitad de daño al salvar, el éxito evita todo el daño y el fallo lo reduce a la mitad.
- Regeneración: cantidades por criatura, mínimo de PG, daño que la suspende y condiciones de sol/agua. El fuego o ácido contra un troll suspenden el próximo inicio de turno, incluso si el daño fue absorbido por PG temporales. A 0 PG, si no regenera, queda muerto.
- Implacable: umbrales distintos de jabalí, jabalí gigante y hombre jabalí; un uso entre descansos. No se añade una excepción por crítico que el rasgo no posee.
- Fortaleza de no muerto: CON contra CD 5 + daño sufrido; permite quedar a 1 PG. El daño radiante y los críticos evitan esta salvación.
- Absorción de ácido/fuego/relámpago: convierte ese componente en curación hasta el máximo; conserva otros componentes y PG temporales.
- Armas mágicas, angelicales e infernales: sus ataques con armas cuentan como mágicos. Los dados de daño adicionales ya presentes en la acción no se duplican.
- Tácticas de manada: usa el aliado a 5 pies y no incapacitado confirmado por el DM.
- Frenesí sangriento: ventaja cuerpo a cuerpo contra un objetivo herido.
- Sensibilidad y debilidad solar: usan la luz solar directa confirmada por el DM.
- Enjambre: no recupera PG mediante las acciones de curación conectadas.

## Turnos y guardado

El encuentro tiene un orden explícito, fase de inicio/fin y ronda. No se puede iniciar dos veces el turno activo ni saltar a otra criatura para regenerarla. El orden inicial usa la incorporación de actores; no se anuncia como una tirada de iniciativa automática. Añadir una criatura la incorpora al final.

Los turnos de este cuaderno no simulan tiempo offline ni añaden geometría, sprites o IA. El DM confirma luz solar y agua corriente. Las debilidades completas de vampiro, cambio de forma, daño por aura, muerte explosiva y otros rasgos marcados manuales no se ejecutan por esos controles.

El formato de mapas sigue siendo forest-horror-map-v1. Las fichas anteriores sin estado de rasgos o turnos siguen válidas. El estado nuevo valida saldos, orden y actores referenciados antes de restaurar o escribir.

## Arquitectura

- Datos mecánicos, reglas, textos españoles e interfaz están separados.
- El cálculo de daño tipado es compartido por ataques de criaturas, conjuros y daño explícito del DM. Se mantienen por separado tipo, crítico y propiedades mágicas.
- Las confirmaciones no inventan posiciones ni cambian las reglas de colisión.
- El combate original contra el blanco de entrenamiento conserva su recorrido. Esta entrega automatiza el encuentro del DM, no convierte sus criaturas en enemigos 3D ni habilita multijugador.

## Fuente y atribución

Se normalizaron campos mecánicos del SRD 5.1 a partir de 5e-bits/5e-database, src/2014/en/5e-SRD-Monsters.json, blob 4193e12e8be65e3c97da4787f5591233c4333111. Se contrastaron con el [SRD 5.1 oficial](https://media.wizards.com/2023/downloads/dnd/SRD_CC_v5.1.pdf). Los nombres españoles y resúmenes de interfaz son adaptación propia; las descripciones inglesas no se copiaron al catálogo.

This work includes material taken from the System Reference Document 5.1 (“SRD 5.1”) by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

## Comprobación

Pruebas específicas: 28/28 aprobadas, incluidos los recorridos anteriores de conjuros/bestiario y los nuevos de rasgos. Batería D&D/portal: 267/268 aprobadas; permanece el fallo previo de la aserción del catálogo opcional del editor en dnd-medieval-editor-catalog.test.cjs.

Revisión A: validación, límites, usos, cancelaciones, no duplicación de daño, inmunidad, supervivencia y guardado. Revisión B: reglas comunes sin duplicar geometría ni crear otra fuente de daño. PASS en los comportamientos descritos y probados; NEEDS WORK en los 132 tipos de rasgo señalados como resolución del DM y en los rasgos de personaje pendientes.

Revisión en Chrome: trol a 64/84 PG sin regeneración tras fuego, 74/84 en su siguiente turno, recarga conservando PG y fase activa; dragón rojo adulto con salvación fallida, decisión de Resistencia legendaria y dos usos restantes tras aceptarla. Se corrigió el selector parcial de daño para mostrar los trece tipos y propiedades de plata/adamantina.
