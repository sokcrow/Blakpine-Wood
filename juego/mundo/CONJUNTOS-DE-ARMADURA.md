# Lumen · Conjuntos de armadura, vestirse y la mochila

Documento de diseño. **Hecho:** la parte 1 de la sección 15 (CA, Fuerza, Destreza, Sigilo y tiempos por pieza, con su desglose). Y la parte 2 (copos y soles por pieza; la ropa quita un sol por cada dos copos). Y la parte 3 (monedas en bolsas: peso, topes, mover, dejar, dar a otra persona, y el asalto que se lleva una sola bolsa). De la 3 faltan: el botín que sobra en el montón, las monedas en cofres y el ratero con Juego de Manos contra Percepción. Y la parte 4: los 36 conjuntos existen, hacen algo y se venden. Algunos se adaptaron a lo que el juego ya simula: Rastreador (Supervivencia al pescar y juntar hierbas; no hay huellas), Corte (primera Persuasión con nobles y gremios), Torneo (te saludan; primera plática con cada vecino), Estandarte (un aliado repite cualquier salvación fallida, porque aún no hay miedo), Jinete (monta en la mitad; aún no hay caídas del caballo), Marcha (aguantar despierto; no hay marcha forzada). Para Muralla hay una regla nueva de la casa: un crítico cuerpo a cuerpo empuja 5 pies si no aguantas con Atletismo o Acrobacias. Falta porque el juego no lo tiene: registros (Contrabandista), derrumbes (Mina) y óxido (Ribera). En Viajero, Leva y Articuladas, la mitad del tiempo cuenta pieza por pieza. El Resguardo va como dice la sección 4, hasta que Sok decida. Y la parte 5: la mochila ya no compra; se compra con quien atiende o en el maniquí, una pieza o las cinco, para guardar o salir con eso puesto (con ayuda, la mitad del tiempo). Entre varios, cada quien pone su parte. Cada tienda trae dos conjuntos por semana. De la sección 10 faltan: los oficios por separado (sastre, tenería, zapatero, armería), llevárselo en la mano (parte 6). Las armaduras base se siguen vendiendo siempre. Y la parte 6: la mochila va puesta, en una mano o en el suelo; estorba en los pasos apretados y pregunta antes; pecho a tierra se empuja o se jala; la que quedó lejos se puede marcar. La ajena la abre cualquiera que esté cerca, también los NPC ladrones (decisión de Sok: «Lo realista»); en el suelo sin tirada, puesta con Juego de manos contra la Percepción pasiva; se toma una cosa a la vez, y al ladrón se le alcanza para recuperarla (`fh-mundo-ratero.js`). Los ladrones no tocan las monedas y los guardias todavía no los persiguen. Cualquiera la puede cargar y el aparato del dueño decide quién la tomó primero. De la 12 faltan: pasos apretados de verdad en los mapas (la grieta de 50 cm y el angosto de 40 van en las cuevas, rama `claude/hex-motor-normal`), que empujarla quite vista y toque primero las trampas, quitársela al acostarse (parte 7), la marca en el mapa (por ahora es un letrero en el mundo) y meter cosas en la ajena. Si el dueño se va, su mochila deja de verse hasta que vuelve. Y la parte 7: cada pieza se pone y se quita con su propio movimiento, cambia cuando las manos ya la tapan, y la animación se puede omitir (`fh-mundo-vestir.js`); si te mueves o te atacan, lo terminado cuenta y la pieza que tenías en las manos cae al suelo; quien atiende sale a ayudarte; para dormir también se deja la mochila y «Vestirme» pone todo. De la 7 faltan: usar la silla o la pared (por ahora es en cuclillas), dejar las cosas en una silla, que un compañero ayude, y que los demás jugadores vean el movimiento (ven el resultado). Lo demás sigue pendiente. Falta también la desventaja por usar algo sin saber: hoy el juego no deja ponérselo. Y la parte 8: lo que una tienda no tiene se encarga (mitad al pedir, resto al recoger, a los 3, 7 o 14 días); una pieza de conjunto que te dio o que tomaste de otra persona no cuenta para el bono hasta ajustarla por el 10 % de su precio (lo que ya tenías se toma como propio); quien esté cerca, vecino o jugador, ayuda a vestirse en la mitad del tiempo, y a un jugador se le pregunta antes; el herrero dice dónde hacen armaduras. Tiendas por oficio: en Vado del Sauce, sastrería, zapatería y tenería; en Beinn Odhar, armería y peletería; las herrerías venden anillas y cota de malla; cada quien vende, encarga y ajusta solo su material. De la 8 faltan: teñir, forrar, cambiar remaches y correas, y reforzar suelas (falta decidir qué efecto tienen); el orfebre; y tiendas que funcionen en los poblados hechos con `kit()`. Dinero, después de la 8: si una compra entre varios no se hace, a cada quien se le devuelve lo que puso; lo apartado para alguien que no lo ha recibido se puede recuperar (si ya se le había anunciado, solo cuando su aparato confirma que no lo tomó). Siguen faltando el botín que sobra en el montón, las monedas en cofres y que los ladrones tomen monedas de la mochila ajena.

- **[Sok]** marca lo que él pidió. Lo demás es propuesta y se puede cambiar.
- Las reglas de D&D salen de la tabla de armaduras del SRD 5.1, el manual de 2014 que ya usa el juego.

## 1. Lo que se busca

- **[Sok]** Cada pieza da CA, sin romper la regla de 10 + Destreza.
- **[Sok]** Traer el conjunto completo da un bono, al estilo de los juegos donde la ropa te prepara para el lugar.
- **[Sok]** La Fuerza que se pide para no tener desventaja sube con cada pieza pesada.
- **[Sok]** La armadura inicial conserva su nombre y no tiene bono. Las demás sí: espacio, movilidad, clima, un tipo de daño, trato social o exploración.
- **[Sok]** Se hace con todas las armaduras base de D&D. El metal, la técnica y el uso cambian el bono.
- **[Sok]** Se venden en tiendas, para dar valor a sastres, armeros, herreros y los demás que visten el cuerpo. No se compran desde el menú; en la tienda te ayudan a vestirlas.
- **[Sok]** Hay animaciones de vestir y desvestir, sin nada gráfico.
- **[Sok]** Para dormir te quitas la armadura y la mochila, y las dejas en un lugar.
- **[Sok]** Sin decimales. Donde haya que dividir algo, se redondea hacia abajo, como en D&D.
- **[Sok]** Un nivel de frío pide cierto número de piezas. El jugador sabe qué le da cada pieza y qué le cancela la Destreza en su CA.
- **[Sok]** Cada quien trae su dinero en una o varias bolsas de monedas.
- **[Sok]** La mochila estorba acostado y en pasos estrechos. Se puede llevar en una mano, dejar en algún lugar, o empujarla y jalarla pecho a tierra.

## 2. CA por pieza

Hay cinco piezas: pecho, piernas, casco, guantes y botas.

**CA = 10 + Destreza (con su tope) + los puntos de cada pieza.** El escudo suma 2 aparte, como siempre.

Son puntos enteros y las cinco juntas dan justo la CA del manual. No hay nada que redondear.

| Armadura | Tipo | Pecho | Piernas | Casco | Guantes | Botas | Las cinco | CA completa |
|---|---|---|---|---|---|---|---|---|
| Acolchada | ligera | 1 | 0 | 0 | 0 | 0 | 1 | 11 + Des |
| Cuero | ligera | 1 | 0 | 0 | 0 | 0 | 1 | 11 + Des |
| Cuero tachonado | ligera | 1 | 1 | 0 | 0 | 0 | 2 | 12 + Des |
| Pieles | media | 1 | 1 | 0 | 0 | 0 | 2 | 12 + Des (máx. 2) |
| Camisa de malla | media | 2 | 1 | 0 | 0 | 0 | 3 | 13 + Des (máx. 2) |
| Escamas | media | 2 | 1 | 1 | 0 | 0 | 4 | 14 + Des (máx. 2) |
| Coraza | media | 2 | 1 | 1 | 0 | 0 | 4 | 14 + Des (máx. 2) |
| Media armadura | media | 2 | 1 | 1 | 0 | 1 | 5 | 15 + Des (máx. 2) |
| Anillas | pesada | 2 | 1 | 1 | 0 | 0 | 4 | 14 |
| Cota de malla | pesada | 2 | 1 | 1 | 1 | 1 | 6 | 16 |
| Bandas | pesada | 3 | 1 | 1 | 1 | 1 | 7 | 17 |
| Placas | pesada | 4 | 1 | 1 | 1 | 1 | 8 | 18 |

Las armaduras ligeras dan muy poca CA en el manual, así que varias de sus piezas dan 0. Esas piezas sirven para otra cosa, y la hoja siempre dice para qué: abrigo, conjunto o ambas.

### Mezclar piezas

- Se suman los puntos de cada pieza.
- El tope de Destreza lo pone la pieza más pesada que traigas. Con un solo guantelete de placas, la Destreza ya no suma.
- Ninguna mezcla da más que la mejor armadura de su tipo: 12 + Destreza en ligera, 15 + Destreza (máx. 2) en media y 18 en pesada. Se revisaron todas las combinaciones de la tabla.
- Mezclar conjuntos distintos da CA, pero no da bono.

### Casos aparte

| Caso | Regla |
|---|---|
| No sabe usar ese tipo | Basta una pieza para tener desventaja en pruebas, salvaciones y ataques de Fuerza y Destreza, y no poder lanzar conjuros. |
| Monje y bárbaro | Cualquier pieza de armadura apaga su defensa sin armadura. La ropa no. |
| Armadura de mago | Termina al ponerse cualquier pieza de armadura. |
| Piel o caparazón de su raza | Se usa el mejor de los dos números, no se suman. |
| Sigilo | Hay desventaja con el pecho, o con dos piezas más, de una armadura que la da en el manual. |

## 3. Fuerza por pieza

Solo piden Fuerza las tres pesadas que la piden en el manual. Se empieza en 8 y cada pieza sube el número.

| Armadura | Pecho | Piernas | Casco | Guantes | Botas | Las cinco |
|---|---|---|---|---|---|---|
| Cota de malla | +1 | +1 | +1 | +1 | +1 | 13 |
| Bandas | +3 | +1 | +1 | +1 | +1 | 15 |
| Placas | +3 | +1 | +1 | +1 | +1 | 15 |

- Ejemplo: peto y grebas de placas piden 8 + 3 + 1 = 12.
- Al mezclar se suma lo de cada pieza. Anillas no pide Fuerza, igual que en el manual.
- Si no llegas, andas 10 pies más lento. A los enanos no les pasa.
- La hoja de Armadura muestra «Pide Fuerza 12, tienes 10» antes de ponértela.

## 4. Bono de conjunto

- Se activa con las cinco piezas **del mismo conjunto** puestas. Al quitarte una se apaga.
- Nunca da CA, ataque ni daño.
- No es mágico y no gasta sintonía, así que se puede usar junto con los encantos que ya existen.
- El menú dice «3 de 5» y cuál pieza falta. El bono se puede leer antes de comprar.
- El color y el dibujo distinguen cada conjunto. Las formas son las que ya tiene el Motor de Personajes.

**Resguardo contra un tipo de daño:** una vez por descanso corto, cuando recibes ese daño, puedes usar tu reacción para bajarlo a la mitad. Es menos que una resistencia normal, que valdría siempre.

**Copos y soles:** son las unidades de frío y calor de la sección 5. Se suman a lo que traes puesto.

**Ventaja social «la primera vez con cada persona»:** el juego recuerda con quién ya se usó, para que no se repita sin fin.

### De dónde sale el bono

Para inventar conjuntos nuevos sin perder coherencia:

| Material o técnica | Empuja hacia |
|---|---|
| Lana, borra, fieltro, piel con pelo | Aguantar frío, a costa del calor |
| Acero calado, lino suelto | Aguantar calor, a costa del frío |
| Cera, sebo, pez, bronce | Agua, lluvia, óxido y ácido |
| Acero acanalado | Perforante |
| Anillo plano y remachado | Cortante |
| Cuero grueso o doble capa | Contundente y derrumbes |
| Esmalte al fuego | Fuego |
| Corcho y cera | Relámpago |
| Pavonado con fieltro | Sigilo |
| Pulido, latón, oro, penacho | Trato social |
| Bolsillos, ganchos, armazón | Espacio y carga |
| Láminas flotantes, corte corto | Movilidad |

## 5. Frío y calor por piezas

**[Sok]** Un nivel de frío ocupa cierto número de piezas. Cada pieza que abriga da **copos** y cada pieza fresca da **soles**, siempre enteros.

| Nivel | Afuera hace | Pide |
|---|---|---|
| Frío 1 | De 13° a 2° | 2 copos |
| Frío 2 | De 1° a −10° | 4 copos |
| Frío 3 | −11° o menos | 6 copos |
| Calor 1 | De 28° a 37° | 2 soles |
| Calor 2 | 38° o más | 4 soles |

- Si falta 1, se siente fresco o templado. Si faltan 2, frío o calor. Si faltan 3 o más, te cala o te sofoca. Son los tres avisos que ya tiene el medidor.
- Estar bajo techo o junto al fuego baja el nivel, como hoy.

Copos de las armaduras de inicio:

| Armadura | Pecho | Piernas | Casco | Guantes | Botas | Las cinco |
|---|---|---|---|---|---|---|
| Acolchada | 1 | 1 | 1 | 0 | 0 | 3 |
| Cuero | 0 | 0 | 0 | 1 | 1 | 2 |
| Cuero tachonado | 0 | 0 | 0 | 1 | 1 | 2 |
| Pieles | 1 | 1 | 1 | 1 | 1 | 5 |
| Camisa de malla | 0 | 0 | 0 | 0 | 0 | 0 |
| Escamas | 0 | 0 | 0 | 0 | 0 | 0 |
| Coraza | 0 | 0 | 0 | 0 | 0 | 0 |
| Media armadura | 0 | 0 | 0 | 0 | 0 | 0 |
| Anillas | 0 | 0 | 0 | 0 | 0 | 0 |
| Cota de malla | 0 | 0 | 0 | 0 | 0 | 0 |
| Bandas | 0 | 0 | 0 | 0 | 0 | 0 |
| Placas | 0 | 0 | 0 | 0 | 0 | 0 |

Ropa: guantes forrados, botas de nieve, gorro, suéter, perneras de piel, bufanda y capa dan 1 copo cada una; un manto de piel da 2. Sandalias, sombrero, camisa sin mangas y calzón corto dan 1 sol cada uno.

- **Por lugar cuenta solo lo más abrigador.** Unos guantes de lana bajo unos guanteletes dan 1 copo, no dos.
- **El metal solo no abriga.** Lo que va debajo sí cuenta: un suéter bajo el peto da su copo.
- Hoy el juego guarda el abrigo como un porcentaje. Un copo equivale a unos 6° más de frío y un sol a unos 5° más de calor, así que la escala de grados se puede conservar en pantalla.

## 6. Que el jugador sepa qué le da cada pieza

**[Sok]** El ejemplo: guantes de cuero, pecho de placas, botas y casco, contra un nivel de frío.

Alguien con Destreza 16 (+3) y Fuerza 13. Afuera hace −4°: Frío 2.

| Lo que trae | CA | Frío | Fuerza | Destreza |
|---|---|---|---|---|
| Base | 10 | | 8 | +3 |
| Guantes de cuero | 0 | 1 copo | | No la toca |
| Peto de placas | +4 | 0 | +3 | **La cancela** |
| Botas de cuero | 0 | 1 copo | | No la toca |
| Casco de placas | +1 | 0 | +1 | **La cancela** |
| **Total** | **15** | **2 de 4** | **Pide 12, tiene 13** | **+3 perdido** |

Así se ve en la hoja de Armadura:

```
CA 15   =  10  +  5 armadura  +  0 Destreza
Tu Destreza daba +3. La cancelan: Peto de placas y Casco de placas.

Frío 2   ❄ ❄ ○ ○   Te faltan 2. Libres: piernas, cuello, hombros.
Fuerza   Pide 12, tienes 13.
Sigilo   Desventaja, por el Peto de placas.
Conjunto Ninguno. De Placas traes 2 de 5.
```

Antes de ponerse o comprar algo, la hoja muestra **antes y después**. Con el mismo ejemplo, cambiando peto y casco de placas por los de Coraza:

| | Antes | Después |
|---|---|---|
| CA | 15 | 15 |
| Destreza que suma | 0 | +2, el tope de las medias |
| Fuerza que pide | 12 | Ninguna |
| Sigilo | Desventaja | Normal |
| Frío | 2 de 4 | 2 de 4 |

- Cada pieza lleva tres datos a la vista: **CA, copos o soles, y qué le hace a tu Destreza**.
- Las tres etiquetas de Destreza son «No la toca», «Tope +2» y «La cancela».
- Si dos piezas cancelan, la hoja nombra las dos. Quitar una sola no devuelve nada, y lo dice: «Aún la cancela: Casco de placas».
- A quien tiene Destreza 10 o menos no se le avisa de una pérdida que no existe.
- Una pieza que da 0 de CA lo dice junto a lo que sí da: «CA 0 · ❄ 1».
- Los botones son grandes y el desglose se abre con un toque en la CA.

## 7. Los conjuntos

Son las 12 armaduras del manual, cada una con 3 conjuntos: 36 en total. Los nombres son propios.

### Acolchada

De inicio: **Acolchada**, 5 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Acolchada de Vela Larga** | Lino con doble capa de borra de lana | Guardias de noche | *Clima.* Suma 2 copos más. Dormir con ella descansa como dormir sin armadura. A cambio: quita 1 sol. | sastre | 30 po |
| **Acolchada de Ballestero** | Lona en rombos, con fundas cosidas en la cadera | Tiradores en muralla | *Espacio.* Llevas 20 flechas o virotes fuera del carcaj y una bolsa más en la cintura. | sastre | 45 po |
| **Acolchada de Paso Quedo** | Lino fino relleno de pelo, costuras por dentro | Vigías y mensajeros | *Movilidad.* Quita la desventaja en Sigilo de la Acolchada. | sastre | 65 po |

### Cuero

De inicio: **Cuero**, 10 po, sin bono.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Cuero de Contrabandista** | Cuero de res con doble forro | Gente que cruza aduanas | *Espacio.* Dos bolsillos ocultos de 2×2, 3 lb cada uno. Ventaja para esconder en ellos algo durante un registro. | curtidor | 60 po |
| **Cuero de Vado** | Cuero curtido con sebo y cera | Barqueros y pescadores | *Exploración.* No se empapa: nadar o la lluvia no te enfrían. Ventaja en Atletismo para nadar. | curtidor | 60 po |
| **Cuero de Risco** | Cuero delgado, con palma y rodilla dobles | Pastores de montaña | *Movilidad.* Trepar no te cuesta movimiento extra. | curtidor | 70 po |

### Cuero tachonado

De inicio: **Cuero tachonado**, 45 po, sin bono.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Cuero tachonado de Heraldo** | Remaches de latón pulido sobre cuero teñido | Mensajeros de la corona | *Social.* Ventaja en la primera prueba de Persuasión con cada guardia, noble o gremio. | curtidor | 105 po |
| **Cuero tachonado de Cobrador** | Remaches negros y hombros anchos | Quien cobra deudas | *Social.* Ventaja en la primera prueba de Intimidación con cada persona. A cambio: desventaja en Persuasión con guardias. | curtidor | 105 po |
| **Cuero tachonado de Rastreador** | Remaches hundidos bajo una tapa de gamuza | Cazadores y guías | *Exploración.* Ventaja en Supervivencia para seguir huellas y no perderte. | curtidor | 105 po |

### Pieles

De inicio: **Pieles**, 10 po, sin bono.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Pieles de Oso** | Piel con el pelo hacia fuera, cosida con tendón | Cruzar la sierra nevada | *Clima.* Suma 2 copos más: con ella sola aguantas cualquier frío. A cambio: quita 2 soles. | sastre (peletero) | 50 po |
| **Pieles de Ciervo** | Piel sin pelo, curtida al humo | Cazadores del bosque | *Exploración.* Los animales te notan a la mitad de distancia. Ventaja en Trato con Animales. | sastre (peletero) | 60 po |
| **Pieles de Jabalí** | Cuero grueso del lomo, con la cerda puesta | Batidas de caza | *Daño.* Resguardo contra contundente. | curtidor | 110 po |

### Camisa de malla

De inicio: **Camisa de malla**, 50 po, sin bono.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Camisa de malla de Viajero** | Anillo fino de acero, remachado | Mercaderes en camino | *Movilidad.* Puesta pesa la mitad y se pone en la mitad del tiempo. | armero | 125 po |
| **Camisa de malla de Corte** | Anillo fino entre dos telas de terciopelo | Nobles con enemigos | *Social.* Pasa por ropa de gala: nadie nota que vas con armadura si no te registra. | armero | 200 po |
| **Camisa de malla de Duelista** | Anillo plano, sin mangas | Maestros de esgrima | *Movilidad.* Levantarte del suelo te cuesta solo 5 pies. | armero | 125 po |

### Escamas

De inicio: **Escamas**, 50 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Escamas de Ribera** | Escama de bronce sobre cuero encerado | Guardias de puerto | *Exploración.* Nadas sin que el peso te hunda y no se oxida. | armero | 125 po |
| **Escamas de Horno** | Escama de acero esmaltada al fuego | Cazadores de dragones y fundidores | *Daño.* Resguardo contra fuego. Suma 1 sol. | armero | 250 po |
| **Escamas de Caravana** | Escama grande, con bolsillos detrás de cada hilera | Escoltas de carretas | *Espacio.* Dos lugares más en la cintura y 15 lb más antes de ir cargado. | herrero | 125 po |

### Coraza

De inicio: **Coraza**, 400 po, sin bono.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Coraza de Jinete** | Acero templado, corta en la cadera | Caballería ligera | *Movilidad.* Montar y desmontar te cuesta 5 pies. Ventaja para no caerte del caballo. | armero | 500 po |
| **Coraza Acanalada** | Acero con canales que desvían la punta | Primera línea contra arqueros | *Daño.* Resguardo contra perforante. | armero | 600 po |
| **Coraza de Estío** | Acero calado sobre lino suelto | Campañas del sur | *Clima.* Suma 2 soles. A cambio: quita 1 copo. | armero | 500 po |

### Media armadura

De inicio: **Media armadura**, 750 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Media armadura de Torneo** | Acero pulido, con penacho y colores | Justas y ferias | *Social.* Ventaja en Interpretación ante público. En los pueblos te reconocen. | armero | 900 po |
| **Media armadura de Ronda** | Acero pavonado, con fieltro entre placas | Guardia nocturna de ciudad | *Movilidad.* Quita la desventaja en Sigilo de la Media armadura. | armero | 1000 po |
| **Media armadura de Estandarte** | Acero con banda y grabado de compañía | Quien manda una tropa | *Social.* Una vez por descanso largo, tus aliados a 30 pies que te oigan repiten una salvación contra miedo. | armero | 950 po |

### Anillas

De inicio: **Anillas**, 30 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Anillas de Leva** | Hierro dulce sobre cuero, con broches grandes | Milicias que se arman de prisa | *Movilidad.* Se pone y se quita en la mitad del tiempo. | herrero | 50 po |
| **Anillas de Mina** | Hierro ennegrecido, hombros y espalda dobles | Mineros | *Daño.* Un derrumbe, una piedra o una caída te hacen la mitad de daño. | herrero | 80 po |
| **Anillas de Yugo** | Hierro sobre cuero crudo, con ganchos de tiro | Boyeros y estibadores | *Espacio.* Cargas, empujas y arrastras como si fueras una talla más grande. | herrero | 80 po |

### Cota de malla

De inicio: **Cota de malla**, 75 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Cota de malla de Marcha** | Acero remachado, con cinturón que pasa el peso a la cadera | Infantería de camino | *Exploración.* Ventaja en las salvaciones por marcha forzada. | herrero | 125 po |
| **Cota de malla de Ventisca** | Acero sobre fieltro grueso | Guarniciones del norte | *Clima.* Suma 3 copos. A cambio: quita 1 sol. Es el único con capucha de malla; las demás mallas llevan casco abierto **[Sok]**. | herrero | 125 po |
| **Cota de malla de Puerta** | Acero de anillo plano, doble en los brazos | Guardias de entrada | *Daño.* Resguardo contra cortante. | armero | 225 po |

### Bandas

De inicio: **Bandas**, 200 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Bandas de Muralla** | Tiras largas de acero, clavadas a la suela | Sostener una brecha | *Movilidad.* Ventaja para que no te empujen ni te tiren. | armero | 275 po |
| **Bandas de Foso** | Tiras barnizadas con pez | Limpiar cloacas y cuevas | *Daño.* Resguardo contra ácido. | armero | 350 po |
| **Bandas de Porteador** | Tiras con armazón en la espalda | Expediciones largas | *Espacio.* La mochila aguanta 15 lb más y no te estorba para sacar el arma. | herrero | 275 po |

### Placas

De inicio: **Placas**, 1500 po, sin bono. Da desventaja en Sigilo.

| Conjunto | Hecho de | Para quién nació | Bono con las cinco piezas | Lo hace | Precio |
|---|---|---|---|---|---|
| **Placas de Gala** | Acero pavonado con filo de oro | Casas nobles | *Social.* Ventaja en la primera prueba de Persuasión o Intimidación con cada noble o soldado. | armero y orfebre | 2000 po |
| **Placas Articuladas** | Láminas flotantes en hombro, codo y rodilla | Caballeros a pie | *Movilidad.* Levantarte te cuesta 5 pies, y se ponen en la mitad del tiempo. | armero | 1900 po |
| **Placas de Tormenta** | Acero forrado de corcho y cera | Torres y barcos | *Daño.* Resguardo contra relámpago. | armero | 1900 po |

## 8. Precios

El precio y el peso de la armadura base son los del manual. El de un conjunto es el de la base más el trabajo especial, que ya viene sumado en las tablas de arriba.

| Armadura | Juego completo | Peso | Pecho | Piernas | Casco, guantes o botas, cada uno |
|---|---|---|---|---|---|
| Acolchada | 5 po | 8 lb | 2 po 5 pp · 4 lb | 1 po · 1 lb | 5 pp · 1 lb |
| Cuero | 10 po | 10 lb | 5 po · 5 lb | 2 po · 2 lb | 1 po · 1 lb |
| Cuero tachonado | 45 po | 13 lb | 22 po 5 pp · 8 lb | 9 po · 2 lb | 4 po 5 pp · 1 lb |
| Pieles | 10 po | 12 lb | 5 po · 7 lb | 2 po · 2 lb | 1 po · 1 lb |
| Camisa de malla | 50 po | 20 lb | 25 po · 10 lb | 10 po · 4 lb | 5 po · 2 lb |
| Escamas | 50 po | 45 lb | 25 po · 24 lb | 10 po · 9 lb | 5 po · 4 lb |
| Coraza | 400 po | 20 lb | 200 po · 10 lb | 80 po · 4 lb | 40 po · 2 lb |
| Media armadura | 750 po | 40 lb | 375 po · 20 lb | 150 po · 8 lb | 75 po · 4 lb |
| Anillas | 30 po | 40 lb | 15 po · 20 lb | 6 po · 8 lb | 3 po · 4 lb |
| Cota de malla | 75 po | 55 lb | 37 po 5 pp · 29 lb | 15 po · 11 lb | 7 po 5 pp · 5 lb |
| Bandas | 200 po | 60 lb | 100 po · 30 lb | 40 po · 12 lb | 20 po · 6 lb |
| Placas | 1500 po | 65 lb | 750 po · 34 lb | 300 po · 13 lb | 150 po · 6 lb |

El precio de un conjunto se reparte igual: la mitad el pecho, la quinta parte las piernas y la décima parte cada una de las otras. 1 po son 10 pp. Lo que sobre al redondear hacia abajo se queda en el pecho.

## 9. Monedas de cada quien

**[Sok]** Una o varias bolsas guardan las monedas, para que cada quien tenga su dinero.

Hoy el juego guarda el dinero como un solo número por aparato, que no está en ningún lugar. Los vecinos y las tiendas ya tienen su propio dinero. La propuesta lo vuelve un objeto:

| Bolsa | Dónde va | Le caben |
|---|---|---|
| Bolsita | Cintura, hasta tres | 150 monedas |
| Bolsa | Cintura | 300 monedas |
| Cofre o mochila | Donde la dejes | Lo que aguante su peso |

- **Peso:** 50 monedas son 1 libra, como en el manual. Se redondea hacia abajo.
- **Clases:** cobre, plata, electro, oro y platino. La bolsa muestra el total en oro y, al abrirla, cada clase.
- **Repartir:** se pueden mover monedas entre tus bolsas, para no llevarlo todo en una.
- **Pagar:** se paga con lo que traes encima, empezando por la cintura. El tendero da cambio. Lo que está en la mochila que dejaste lejos no paga.
- **Dar a otro:** estando cerca, escoges cuánto y la otra persona lo recibe. También puedes dar o soltar la bolsa entera.
- **Pagar por otro o entre varios:** en el mostrador, cada quien pone su parte.
- **Botín:** se reparte en partes iguales, hacia abajo. Lo que sobra queda en el montón para que lo tome quien quiera.
- **Dinero del grupo:** no es un número aparte. Es una bolsa más, y alguien la carga.
- **Robo:** un ladrón se lleva una bolsa, no todo tu dinero. Es una prueba de Juego de Manos contra tu Percepción pasiva. Llevarla bajo la capa o en un bolsillo oculto te da ventaja.
- **Perderla:** si sueltas la bolsa o se cae, queda en el suelo y cualquiera la puede tomar.
- **Tenderos y vecinos:** cada uno tiene su bolsa o su cajón. Si a un tendero no le alcanza, no te puede comprar más ese día.

## 10. Tiendas y oficios

Las claves son las de `fh-mundo-gremios.js`. Lo que vende, hace y ajusta cada oficio está en `TRADES`, en `fh-mundo-arnes.js`; el edificio abierto al público, en `comercio()`, de `fh-mundo-casas.js`.

| Clave | Quién atiende | Vende | También hace |
|---|---|---|---|
| `sastre` | Sastre | Ropa y Acolchada | Ajusta talla, tiñe y forra |
| `sastre`, versión `pieles` | Peletero | Ropa de abrigo y Pieles | Forra para el frío |
| `teneria` | Curtidor | Cuero y Cuero tachonado | Cambia remaches y correas |
| `zapatero` | Zapatero | Botas sueltas de ropa, ligeras y medias; mochilas y cintos | Refuerza suelas |
| `herreria` | Herrero | Anillas, Cota de malla y piezas sueltas de hierro | Ajusta hierro |
| `armeria` | Armero | Medias de metal y pesadas, con sus conjuntos | Hace a la medida |
| `orfebre` | Orfebre | Adornos | Termina Placas de Gala junto con el armero |

- **Poblado chico:** donde no hay armería, la herrería vende solo lo básico y el herrero dice en qué pueblo hay armero.
- **Surtido:** cada tienda tiene una o dos armaduras base y uno o dos conjuntos. Cambia por semana y es igual en todos los aparatos.
- **Encargo:** lo que no está en existencia se pide. Se paga la mitad y se recoge en 3 días la ligera, 7 la media y 14 la pesada.
- **Ajuste:** una armadura encontrada o de otra talla cuesta 10 % de su precio en ajustarse. Hasta entonces no da bono.

### Cómo se compra

1. Hablas con quien atiende, o tocas el maniquí.
2. Escoges una pieza o el conjunto y ves cómo te queda, con el antes y después de la sección 6.
3. Si te la pruebas, quien atiende te ayuda a vestirla frente al espejo.
4. Pagas ahí mismo, con tus monedas. Te la llevas puesta, en la mochila o en la mano.

**[Sok]** El menú de la mochila ya no compra. Queda para ver, ponerse, quitarse, guardar y dejar. Hoy las hojas Ropa y Armadura sí tienen el botón Comprar: hay que quitarlo de ahí y pasarlo al mostrador.

## 11. Vestirse y desvestirse

Debajo siempre quedan camiseta y calzón corto, que no se quitan. Hoy, al quitarse la armadura, el personaje ya queda con su ropa de abajo.

| Tipo | Ponerse, completa | Quitarse, completa | Pecho | Piernas | Casco, guantes o botas, cada uno |
|---|---|---|---|---|---|
| Ligera | 1 min | 1 min | 30 s / 30 s | 12 s / 12 s | 6 s / 6 s |
| Media | 5 min | 1 min | 2 min 30 s / 30 s | 1 min / 12 s | 30 s / 6 s |
| Pesada | 10 min | 5 min | 5 min / 2 min 30 s | 2 min / 1 min | 1 min / 30 s |

Los totales son del manual. El reparto es propuesta.

- **Con ayuda** de un compañero, un vecino o quien atiende, toma la mitad. El manual solo lo dice para quitársela; aquí vale para las dos cosas.
- **Orden:** piernas, botas, pecho, guantes y casco. Para quitarse, al revés.
- **En pantalla** el reloj del mundo corre esos minutos, pero la animación dura entre 1,5 y 3 segundos por pieza. Se puede saltar.

### Animaciones

| Pieza | Movimiento |
|---|---|
| Piernas | Sentado o apoyado, sube una pierna y luego la otra; amarra |
| Botas | Sentado, mete el pie y jala con las dos manos |
| Pecho | Lo pasa por la cabeza o lo cierra por el costado; ajusta correas |
| Guantes | Uno y luego el otro; cierra los dedos |
| Casco | Dos manos, baja derecho; ajusta la barbilla |
| Capa y abrigo | Gira sobre los hombros y cae |
| Mochila | Un tirante, el otro y un brinco corto para acomodarla |
| Ayuda de otro | Se para detrás o a un lado y cierra las correas de la espalda |

- La pieza aparece cuando la mano ya la tapa. Nunca salta de golpe ni atraviesa el cuerpo.
- Nunca se ve menos que la camiseta y el calzón, en ninguna cámara ni persona.
- Quitarse es su propio movimiento, no el de ponerse al revés.
- Sin silla cerca, se hace en cuclillas o recargado en la pared.

### Si te atacan a medias

- Cuentan las piezas que ya terminaste.
- La que tenías en las manos cae al suelo, a tu lado.
- Quitarse o ponerse un escudo sigue siendo una acción.

### Dormir

- **[Sok]** Antes de acostarte te quitas la armadura y la mochila, y eliges dónde dejarlas.
- Lugares: silla, baúl, soporte o maniquí, mesa, a un lado, a la mano o el suelo. Todos ya existen, menos la silla.
- La pantalla «Antes de dormir» ya pregunta si te quedas con todo, con el pecho o con nada. Falta que cuente pieza por pieza y que incluya la mochila.
- Al despertar, «Vestirme» pone todo en orden con un solo botón.

## 12. La mochila en el cuerpo

Hoy el juego solo cuenta el arma larga al medir un paso estrecho. La mochila no estorba: eso es nuevo.

| Cómo la llevas | Acostarte | Paso de lado | Pecho a tierra | Manos | Alcanzas lo de adentro |
|---|---|---|---|---|---|
| Puesta | No, te la quitas antes | Solo si cabe con ella | Solo si el techo lo deja | Libres | Sí, como hoy |
| En una mano | Junto a ti | Sí, va adelante o atrás | Empujándola o jalándola | Una ocupada | Solo si te detienes |
| En el suelo o guardada | Sí | Sí | Sí | Libres | Solo a 5 pies o menos |

- Ponérsela o quitársela con cuidado es una acción. Soltarla es gratis y cae ahí mismo.
- Con una mano ocupada no hay escudo, arma de dos manos ni trepar.
- Lo del cinto, el carcaj y las bolsas de cintura siempre está a la mano.
- Lejos de ella, su hoja sale apagada, con «En el suelo, a 40 pies» y un botón para marcarla en el mapa.

### Pecho a tierra con la mochila

- **Empujarla** la lleva enfrente. Ves menos, y es lo primero que toca una trampa o una orilla.
- **Jalarla** la lleva atrás, con la correa en la mano. Ves bien, pero se puede atorar: una prueba de Atletismo CD 10 la zafa.
- Arrastrarse ya va a la mitad de velocidad. Con la mochila, a un tercio.
- Se cambia de empujar a jalar solo donde haya espacio para girar.

### Medidas que hay que ajustar

Una persona de 1,75 m tendida ocupa unos 40 cm de alto, y la mochila agrega cerca de 19. La grieta de las cuevas mide 78 cm y el paso angosto 56, en la rama `claude/hex-motor-normal`. Con esas medidas se pasa con la mochila puesta. Para que de verdad importe hacen falta dos tamaños:

| Paso | Holgado: cabe con mochila | Apretado: hay que quitársela |
|---|---|---|
| Grieta, pecho a tierra | 78 cm de alto, como hoy | 50 cm de alto |
| Angosto, de lado | 56 cm de ancho, como hoy | 40 cm de ancho |

El juego avisa antes de entrar: «Con la mochila no cabes», con los botones **Llevarla en la mano** y **Dejarla aquí**. Armaduras y mochilas más gruesas se miden con el cuerpo real.

## 13. Varios jugadores, celular y partidas guardadas

- **El host decide** quién se pone qué, cuántas monedas hay en cada bolsa, el surtido y dónde quedó cada mochila. Los demás aparatos lo piden y lo dibujan.
- **Mochila dejada:** la ve todo el grupo. La abre cualquiera que esté cerca, también un ladrón. Cualquiera la puede cargar.
- **Dos a la vez:** gana quien la tomó primero según el host. Al otro le sale «Ya la tiene Nim».
- **Si alguien se desconecta**, su mochila se queda donde estaba.
- **Celular:** botones grandes y una sola decisión por pantalla. Nada depende de pasar el ratón por encima.
- **Partidas guardadas:** quien tenía una armadura de una sola pieza ya trae puestas sus cinco piezas, sin bono y con la misma CA. Su dinero pasa entero a una bolsa en su cintura, aunque rebase lo que le cabe, hasta que lo gaste o lo reparta.

## 14. Cómo guardarlo

```js
// pieza: qué es y de qué conjunto
{base: 'chain-mail', lugar: 'pecho', conjunto: 'ventisca'}   // conjunto: null = la inicial
// persona: lo que trae en cada lugar
{armadura: {pecho, piernas, casco, guantes, botas}}
// monedas: cada bolsa es un objeto con dueño
{tipo: 'bolsita' | 'bolsa', dueño: 'nombre', monedas: {pc, pp, pe, po, ppt}, lugar: 'cintura' | 'mochila' | {mapa, at}}
// mochila
{estado: 'puesta' | 'mano' | 'suelo' | 'arrastre', mano: 'izq' | 'der', modo: 'empuja' | 'jala', lugar: {mapa, at, yaw}, abre: ['nombre']}
```

Dónde toca:

| Archivo | Cambio |
|---|---|
| `fh-mundo-equipo.js`, `fh-mundo-arnes.js` | Puntos, Fuerza, conjuntos y tiempos |
| `fh-mundo-abrigo.js` | Copos, soles y niveles |
| `fh-mundo-rutina.js`, `fh-mundo-combate.js`, `fh-mundo-red.js` | Monedas en bolsas en lugar de un solo número |
| `fh-mundo-mochila.js` | Desglose de la CA, antes y después, quitar Comprar, «3 de 5», estados de la mochila |
| `fh-mundo-tienda.js`, `fh-mundo-gremios.js` | Surtido, probador, encargos |
| `fh-mundo-alcoba.js` | Vestirse por pasos y dormir |
| `fh-mundo-cuerpo.js` | Animaciones |
| `fh-mundo-paso.js`, `fh-mundo-sitio.js` | Que la mochila cuente en pasos estrechos |
| `fh-mundo-juntos.js` | Lo que se manda entre jugadores |

La rama `claude/menu-ropa-pulido` (42cf95a5, sin subir) ya separa las cinco piezas, su hoja y sus fotos. Sirve de base, pero reparte la CA de otro modo y el casco suma 1 extra: eso se cambia por la tabla de la sección 2.

## 15. Orden para construirlo

1. CA, Fuerza y tiempos por pieza, con su desglose en la hoja y las partidas viejas convertidas.
2. Copos y soles por pieza.
3. Monedas en bolsas.
4. Los 36 conjuntos y sus bonos, empezando por clima, espacio y daño.
5. Compra en el mostrador y fuera del menú.
6. Mochila en mano, suelo y pasos estrechos.
7. Animaciones de vestir, desvestir y mochila.
8. Encargos, ajuste de talla y ayuda de otra persona.

Cada parte se puede probar y subir sola.

### Cómo se prueba

- Las 12 completas dan la CA, el peso, el precio y la Fuerza del manual.
- Ninguna de las mezclas pasa del máximo de su tipo.
- Quitar una pieza apaga el bono y devolverla lo enciende.
- El Resguardo funciona una vez y vuelve tras el descanso corto.
- Una partida vieja abre con la misma CA y el mismo dinero que tenía.
- El ejemplo de la sección 6 da CA 15, 2 de 4 copos y Fuerza 12, y nombra las dos piezas que cancelan la Destreza.
- El total del desglose siempre es la CA con la que te pegan.
- Dar, soltar, robar y pagar nunca crea ni borra monedas.
- Con 49 monedas la bolsa no suma peso; con 50 suma 1 libra.
- Desde el menú no se puede comprar nada.
- En un paso apretado no se entra con la mochila puesta, y sí arrastrándola.
- Con la mochila lejos no se saca nada de ella.
- Dos jugadores toman la misma mochila y solo uno se la queda.
- Interrumpir el vestirse deja cada pieza en un solo lugar.
- En celular y computadora, ninguna animación atraviesa el cuerpo ni muestra menos que la camiseta y el calzón.

## 16. Decisiones de Sok

1. **El casco.** La CA del manual ahora lo incluye, así que quien empieza con armadura completa lo traerá puesto y le tapará el pelo. ¿Así, o un botón para no dibujarlo?
2. **La mochila ajena.** Decidido por Sok: la abre cualquiera que esté cerca, también un ladrón.
3. **El Resguardo.** Aquí es una vez por descanso corto. ¿Así, o más fuerte y más caro?

## Fuentes

- Tabla de armaduras, tiempos y reglas de competencia y Fuerza: https://5thsrd.org/adventuring/equipment/armor/
- Medidas, tiendas y estado del juego: ramas `main` (32ec22d6), `claude/casas-pulidas` (8f4e060e) y `claude/hex-motor-normal` (9499de89), leídas el 1 de enero de 2027.
