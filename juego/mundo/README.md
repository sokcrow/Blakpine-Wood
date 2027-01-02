# El mundo de Lumen (motor de mapa sin cuadrícula)

Prueba en vivo: `juego/mundo/index.html`. Todo se mide en metros. Lo que se ve, lo que se toca y lo que tapa la vista sale de la misma pieza: no hay casillas ni mapas de colisión aparte.

| Archivo | Qué hace |
|---|---|
| `fh-mundo-carta-datos.js` y `fh-mundo-carta.js` | La carta: se consulta solo con un mapa en el inventario. Lo no andado queda en negro; el HEX de junto, al 50 % y sin poblados. El de zona enseña su zona; el continental, tierra y mar; el geológico suma biomas; el de locaciones, ciudades y pueblos; quien dirige puede revelar zonas. Especies en `data/worlds/eirden/especies.json`. Aún sin conectar al juego |
| `fh-mundo-bioma.js` | Relieve, agua, plantas y caminos de cada bioma desde los datos de Eirden; `zona(i, j)` da un cuadro de 96 m y `dato(q, r)` lo que sabrán las criaturas. Aún sin conectar al juego |
| `fh-mundo-abierto.js` | El mundo a pie (`?mapa=mundo`): una ventana de 4 km que se llena alrededor de quien juega y se rearma al alejarse 1.5 km de su centro. Guarda la posición en metros del mundo (`lumen.mundo.pos`). El poblado que quede a menos de 1 km entra completo, donde marca su nodo; sin drenaje todavía |
| `fh-mundo-caballos.js` | Los caballos que se venden: razas de D&D, pelajes, tamaño y precio según sus estadísticas. Las carretas del camino (`carromato`, `coche_noble`, `carro_militar`) están en `fh-mundo-cosas.js`. En el mundo a pie, el establo del poblado los vende y cada uno espera donde lo dejas |
| `fh-mundo-carretas.js` | Los carros del camino con ruedas que giran y puestos para manejar y viajar. Carga, caravana, nobles y militar |
| `fh-mundo-carreta.js` | La carreta en el juego: subir, manejar, llevar gente y pasar las riendas. Se compra en el establo |
| `fh-mundo-campamento.js` | Una fogata por grupo y una casa de campaña por jugador (menú de Descanso, al aire libre). Montar no descansa: hay que dormirse |
| `fh-mundo-forma.js` | Piezas sólidas (caja, poste, viga, roca, prisma), espacio, rayos, suelo, techo y empujes |
| `fh-mundo-paso.js` | Caminar, saltar, pasar, trepar, colgarse, escalar, escaleras de mano, ventanas, puertas, agacharse, equilibrio y sigilo |
| `fh-mundo-sitio.js` | Mide por dónde cabe un cuerpo, los huecos a ras del suelo y desde dónde se puede asomar |
| `fh-mundo-puerta.js` | Puertas con bisagra: la hoja frena, tapa la vista y gira de verdad |
| `fh-mundo-bulto.js` | El volumen del cuerpo con su ropa, medido sobre la malla |
| `fh-mundo-funda.js` | Dónde va cada arma guardada y su funda, medida sobre la hoja |
| `fh-mundo-gente.js` | Lo que los demás ven, oyen y opinan |
| `fh-mundo-cuerpo.js` | Pies y manos que se acomodan (IK) sobre la animación del Motor de personajes |
| `fh-mundo-gesto.js` | Gestos sueltos (frío, lluvia, calor, plática, esperar), dedos, qué tan abrigado va cada quien y la mano que toma cosas |
| `fh-mundo-arnes.js` | Las doce armaduras como cosas: precio, peso, quién las sabe usar, minutos de cambiárselas y CA. El lugar «Armadura» de la hoja Ropa las prueba, compra, pone y quita; lo que no cabe queda a los pies. Cada quien guarda la suya en `lumen.armadura`, y la cara se toma siempre de la ficha de nacimiento (`same`). `armaduras.webp` son sus fotos (`herramientas/fotos-armadura.cjs`) |
| `fh-mundo-ropero.js` | Catálogo de prendas: nombre, precio, tamaño doblada, cómo viste, qué aporta y sus encantos. Solo usa lo que deja pasar `personajes/candado.js`. El menú está en `fh-mundo-mochila.js` (hoja «Ropa») |
| `fh-mundo-marcha.js` | Campanas, faros y molinos que funcionan: sus horas, el sitio desde donde se mueven a mano y lo que viaja entre jugadores |
| `fh-mundo-pozo.js` | Pozos: de dónde les llega el agua (río, río subterráneo o lluvia), nivel que baja y se repone, y la soga con su cubeta |
| `fh-mundo-arado.js` | El arado de caballo: recorrido, surcos que salen conforme se avanza, tiros y quién lo guía. El campo va en `arado` del mapa y el sitio se llama `arado` |
| `fh-mundo-doblez.js` | La ropa doblada de verdad: toma la malla de la prenda del Motor y la dobla. `doblado.webp` son sus fotos para la mochila; se rehacen con `herramientas/doblar-ropa.cjs` al cambiar el ropero o el Motor |
| `tryOn` (en `fh-mundo-juego.js`) | El probador de la hoja Ropa: otro cuerpo, sin salir al mundo, con la prenda que se mira. Uno a la vez; se suelta al cerrar |
| `fh-mundo-abrigo.js` | Prendas contra el clima, lo que gana quien las trae y cuánto frío o calor se siente (el medidor se dibuja en `fh-mundo-cabeza.js`) |
| `fh-mundo-calor.js` | Todo lo que calienta (fogatas, braseros, fraguas, chimeneas, conjuros de fuego): cuánto abriga, cuánta nieve derrite y dónde se ponen las manos |
| `fh-mundo-muebles.js` | Muebles y piezas grandes con forma propia: mostrador, mesa, cama, chimenea, escalera, altar, fragua, lancha, pino… |
| `fh-mundo-aldea.js` | villas que se levantan solas según el clima. De una receta (`aldea-nieve-chica-7`: zona, tamaño y número) sale siempre el mismo lugar, así que solo se guarda o se manda ese nombre. Cada villa tiene un presupuesto y compra en orden: lo que ahí hace falta para vivir y, si sobra, lo bonito. Los grados de la zona deciden ese orden, la distancia entre casas, los techos, las ventanas, la leña, la sombra y lo que vende la tienda. Usa los planos de `fh-mundo-villa.js`; las casas sin dueño las llena `fh-mundo-vecinos.js`. |
| `fh-mundo-poblado.js` | Traza un poblado completo, de hamlet a metrópolis: calles, muralla, lotes, edificios, campos, pozos y drenaje |
| `fh-mundo-censo.js` | La gente de un poblado trazado: quién vive en cada casa, en qué trabaja y dónde anda a cada hora |
| `fh-mundo-campo-vision.js` | Cargar por vista en cualquier lugar: qué se dibuja según lo que alcanza a ver la cabeza |
| `fh-mundo-gremios.js` | Qué edificios de oficio y especiales lleva cada tipo de poblado: probabilidad, cuántos, qué aportan y dónde duerme su gente |
| `fh-mundo-edificios.js` | Planos y piezas de esos edificios: herrería, herbolario, capilla, iglesia, catedral, cementerio, talleres… |
| `fh-mundo-casas.js` | El motor de casas: piezas (muros, techos, ventanas, remates) y plano completo de una casa desde su semilla |
| `fh-mundo-lugar.js` | Terreno, casas y cosas a partir de una lista de datos |
| `fh-mundo-vista.js` | Dibujo, vista del personaje, carga por visión, casas que se abren, cámara |
| `fh-mundo-ruta.js` | Por dónde llega un personaje que no maneja nadie: busca el camino según su hoja y mueve el mismo cuerpo que quien juega |
| `fh-mundo-vida.js` | Qué quiere cada quien (rutina, casa, ruido, persecución) y sus hojas del SRD |
| `fh-mundo-cielo.js` | Hora, clima, luz en cada punto y lo que cambian en las reglas. No dibuja |
| `fh-mundo-clima.js` | Lluvia, nieve, charcos y luz de faroles, en la tarjeta gráfica |
| `fh-mundo-taberna.js` | Planos de las tabernas y posadas, su gente, la carta que pides sentado y los cuartos en renta |
| `fh-mundo-vajilla.js` | Platos con su comida, tazas con su bebida, quién las sirve y cómo se come y se bebe de ellas |
| `fh-mundo-grimorio.js` | Qué conjuros tiene cada quien (clase, nivel, linaje), para qué sirven fuera de pelea, a quién alcanzan |
| `fh-mundo-lanzar.js` | Conjurar fuera de pelea: lista, blanco (tocando o «Al frente»), aviso si es ataque, gasto del espacio; luz y puertas |
| `fh-mundo-alarma.js` | En poblado, cuando atacas a alguien: testigos que ayudan, avisan, huyen o se esconden; la guardia llega caminando y pide que te rindas |
| `fh-mundo-saber.js` | Trae al duelo los conjuros de daño y curación de `juego/rules/dnd` y las 334 criaturas del bestiario; un `stats` de encuentro puede nombrar cualquiera |
| `fh-mundo-efectos.js` | Conjuros y golpes: forma y color según el daño, chocan con lo que tocan los cuerpos |
| `fh-mundo-rutina.js` | El día de cada quien, las calles y el mercado (existencias, caja y precios). Puras cuentas |
| `fh-mundo-vecinos.js` | Quién vive en las casas, quién entra al pueblo cada día (`crowd`) y a quién le toca cuerpo según dónde andas |
| `fh-mundo-gentio.js` | Mucha gente sin que se trabe: figuras de lejos, turnos para acomodar cuerpos y el aforo que mide la fluidez |
| `fh-mundo-villa.js` | Datos de la ciudad «Vado del Sauce», con sus 17 vecinos. |
| `fh-mundo-campo.js` | Datos del campo de pruebas: 20 zonas con letrero |
| `fh-mundo-juego.js` | Controles, botones, panel y letreros |
| `fh-mundo-juntos.js` | Varios teléfonos en el mismo mapa: qué se manda, cómo se suaviza y qué pasa si falla la red |

## Un mapa es una lista

```js
{name: 'Aldea', spawn: [0, 0], land: {size: 60, seed: 3, wave: .5, marks: [{kind: 'camino', w: 2, points: [[0, -20], [0, 20]]}]},
 things: [{kind: 'casa', x: 6, z: 4, yaw: .3, w: 7, d: 5, floors: 2, seed: 1, doors: [{side: 2, at: .5}], windows: [{side: 1, at: .5}]},
          {kind: 'fence', points: [[-3, 2], [-6, 5]]}, {kind: 'tree', x: -8, z: 0, h: 6, seed: 2}], signs: [], people: []}
```

## Reglas

- Salto largo: tantos pies como la Fuerza; salto alto: 3 + modificador. Sin carrera, la mitad (reglas 2014).
- Lo que llega al pecho se pasa o se sube sin tirar. Lo que alcanzan las manos se trepa. Lo demás pide salto o de dónde agarrarse.
- Escalar es Atletismo: escalera 0, hiedra y red 5, tronco y roca 10, muro 15, casi liso 20. Si 10 + Atletismo alcanza, no se tira; si no, una tirada por pared. (Las CD son de la casa: el manual las deja al DM.)
- Caída: 1d6 por cada 10 pies. Instinto: nadie camina ni corre hacia una caída que lastima; frena (`me.ledge`) y, si se insiste, se descuelga (`script.rev`, trepar al revés) y baja escalando o se suelta si ya no lastima. Para lanzarse, saltar.
- La Destreza da soltura: hace más ágil el paso, el trepar y el equilibrio.
- Agachado hay un andar propio (`fh-mundo-cuerpo.js`): rodillas dobladas, manos listas al frente y cada pie quieto en el suelo mientras carga el peso. Bajo un techo, el cuerpo se dobla lo que pida `me.roof`; hasta los muy altos pasan. Al cambiar de animación, `fh-dnd-actors.js` mezcla desde la animación sola, sin lo que acomoda `rig.pose`.
- Ningún brinco, trepada o agarre se ofrece si el camino cruza algo sólido (`reachable` en `fh-mundo-paso.js`). El arma gira desde el puño para no meterse en paredes, puertas ni techos (`apart` en `fh-mundo-cuerpo.js`); bajo un techo bajo, lo largo se lleva tendido.
- Solo se agacha solo si el techo bajo cubre el camino y detrás hay por dónde seguir (`beneath`). Esquinas, repisas, bordes de ventana y mesas se rodean de pie, y chocan aunque sean una tabla delgada (`push(…, thin)`).
- Sigilo: agachado, con la mitad del cuerpo cubierta o entre pasto alto, hay ventaja automática. Media cobertura +2 y tres cuartos +5 de CA se informan aparte. (La ventaja es regla de la casa.)

- Ritmo al escalar: cuesta el doble, así que la base es la mitad de la velocidad (15 pies por turno con 30). Con velocidad de trepar se usa esa completa. Regla de la casa: encima va la soltura, `0.7 + 0.04 × (10 + Atletismo − CD)`, de 0.5 a 1.7; en escalera suma 0.03 por punto de Destreza. Está en `traits().pace(agarre)`.
- Puerta con llave: Atletismo contra su CD, o Destreza con herramientas de ladrón para quien las usa. Si 10 + bono alcanza, no se tira. Se puede reintentar.

## Caber, arrastrarse y asomarse

- `traits({girth: {wide, deep, pack}})`: hombros, grosor de lado y lo que abulta un arma a la espalda. `girth(cuerpo)` lo mide sobre la malla con su ropa. Sin medidas, se estiman por la altura.
- Paso angosto (`me.tight`, `me.slim`): si no hay holgura para los hombros, pasa de lado y a media velocidad. Si solo estorba el arma de la espalda (`armed.back`), la lleva en la mano y la cuelga al salir. Si no cabe el cuerpo, no pasa y avisa con medidas. Apretado no hay espacio para golpear ni conjurar (regla de la casa; el manual da desventaja).
- Pecho a tierra (`me.lie()`, `me.prone`): choca con cabeza, centro y pies, avanza a la mitad, no se cae de orillas y no se levanta sin lugar. El arma va atravesada sobre los antebrazos y se ladea si el hueco es angosto (`st.across`).
- Asomarse (`input.peek`, `input.look`, `me.nook`, `me.lean`): los pies no se mueven; sale la cabeza por la orilla o se alza sobre la barda. `cover` mide el cuerpo ladeado (`me.shift()`), y de ahí sale ½ o ¾. Puntería y vista parten de ese ojo. Cuenta como sigilo.
- Golpe contra un muro: `bar_` detiene la mano, `apart` gira la hoja, y `me.clank` dice dónde topó.

## Escaleras, puertas y ventanas

- `{kind: 'ladder', x, z, y, h, yaw}`: es un riel. Se sube y se baja, no hay lados. Al empujar contra ella te subes; desde arriba, camina hacia ella y te das la vuelta. Correr hacia abajo desliza. Las manos van por los largueros y los pies por los peldaños; todo sale de la altura del cuerpo, así que siempre encaja.
- `doors: [{side, at, lock: 15}]` en una casa, o `{kind: 'puerta', x, z, yaw, w, h, lock}` suelta. Gira 90 grados hacia los dos lados; con `opens: 'dentro'` o `'fuera'` (casa) u `only: 1 | -1` (suelta), solo hacia uno.
- Se toma la manija de la cara en que se está (`door.face`), desde donde se esté. Un toque la abre o cierra por completo; andando contra ella, se empuja, o se jala si solo abre hacia uno. El cuerpo nunca cambia de lado de la hoja. Al empujar se queda en su sitio y la mano se desliza por ella (`hold`). Si la hoja viene hacia él, sale de su arco hacia afuera (`aside`, `arc`), le pasa por delante y vuelve a donde estaba; pegado a la bisagra, al abrir, retrocede con ella. Solo quien va andando la acompaña y cruza (`k.carry`).
- Quien camina hacia una entrada y toparía con el marco se corre lo justo (`funnel`, `steer`); a lo largo del muro nadie lo desvía.
- Con la manija tomada también se camina (`lead`): topar con la hoja la empuja, alejarse la jala, y si ya no da más y se insiste, se suelta. El dedo la mueve a la vez.
- Escalar va por ciclos (`me.beat`, `me.armful`): al subir guía la mano, sigue el pie contrario y las piernas empujan; al bajar guía el pie. El avance va a tirones, pero su promedio es la velocidad de la hoja. En el cuerpo: `rhythm`, `TURN`, `grab`.
- El hueco en los muros (`fhGap`) solo se abre cuando algo tapa de veras al personaje.
- Puerta a mano: con el botón apretado, `input.swing` (radianes por paso) mueve la hoja y la mano no suelta la manija. Pasada `FLING` (4.2 rad/s), o si se suelta a medio tirón, se avienta y sigue sola. `din(velocidad)` dice a cuántos metros se oye, y `space.noise(e)` lo avisa: despacio 1.5 m, de golpe hasta 20.
- `leaf: false` deja el hueco sin hoja. `space.bodies` dice a quién no debe atravesar.
- Las ventanas no se declaran como tales: se busca el hueco en las piezas. Caminando se pasa con cuidado; corriendo, de un salto. Si afuera no hay piso cerca, caminando quedas colgado del borde.
- Bardas: se saltan de lado, con una mano encima, si hay lugar a ese costado (`script.plant`); si no, de frente. Por las ventanas, siempre de frente. De lado no se frena (`script.arc`): se apoya la mano contraria a la funda, la pelvis gira hacia donde van las piernas y cada cadera tiene tope de apertura; los pies suben antes de cruzar la piedra. El arma en la mano va en alto.
- Orillas: colgado, el cuerpo queda a la altura que dan sus brazos (`me.grasp`, medido del esqueleto). Al subir (`script.seat`), las manos no sueltan hasta que un pie está plantado arriba.
- `left(n)` es la izquierda de quien mira a una pared. Todo lo que ponga manos o pies en un muro sale de ahí; invertirla cruza los brazos.

## El arma: guardada o en la mano

`andador.armed = {side, two, time, focus}`; `sheathe()` la saca o la guarda y `draw` va de 0 a 1. Las hojas van a la cintura, del lado contrario a la mano. Al sacarlas, la otra mano ladea la funda y la hoja sale por su eje; en las largas, la boca va abierta por el canto y por ahí libra el último tramo. Hachas y mazas cuelgan de una anilla; astas, arcos y mazos, de una correa a la espalda.

Agarre (todo por IK; la animación solo pone el vaivén):

- `HOLD`, en `fh-mundo-cuerpo.js`, dice cómo se lleva cada familia quieta, caminando y corriendo. Las de dos manos y las de asta van con las dos; quieta, el asta se planta en el suelo; el bastón va dando pasos.
- Al golpear, la animación mueve el arma y el IK pone la otra mano sobre el mango.
- `clear_` saca el arma del cuerpo y del suelo con el volumen de `fh-mundo-bulto`; `elbow` busca un codo que no cruce ni el arma ni el tronco.
- La mano al puño del arma guardada es una advertencia (`me.warn`): solo parado y frente a una amenaza. Andando, agachado o con las manos ocupadas, no. Hachas y mazas van por detrás de la cadera.

Reglas de la casa:

- Con el arma en la mano, la escalera se sube con una sola: 20 % más lento. Bajar, 5 %. Una barda, 20 % más lento.
- Escalar o trepar pide las dos manos: el arma se guarda antes.
- Quien usa bastón o báculo como foco lo necesita en la mano para conjurar. Si lo trae guardado, lo saca primero.

## La gente

- La vista sale de la cabeza (`yaw + gaze`), no de los pies: clara hasta 56° a cada lado, y hasta 85° solo para lo que corre cerca. Fuera de eso no hay tirada de Sigilo.
- Un ruido llega a su radio; cada pared le quita 38 %. Quien lo oye voltea.
- Hablar tira Persuasión. Con el arma a la vista la CD sube 5; tras guardarla, 2 por un rato; sin haberla visto, baja 2. En pantalla no se explica. Un bastón de mago no asusta.

## Tiempo, clima y luz

- Un solo reloj: `GameState.clock` con `fh-dnd-clock` (andar 30 pies o actuar son 6 segundos; quieto no pasa) y el clima por estación de `fh-weather-core`. `cielo.tempo = 'corre'` lo deja correr a un minuto por segundo. `cielo.wait(min)` y `cielo.until(minuto)` lo adelantan a la vista.
- `cielo.kind`: `auto` o los mismos nombres que `state.weather.kind` (`clear`, `rain`, `storm`, `snow`, `fog`) más `cloudy`. `cielo.save()` devuelve lo que se guarda.
- `cielo.level()` es la luz del cielo: `clara`, `tenue` u `oscura`; con luna casi llena y despejado, la noche es tenue. `levelAt(lugar, luces, nivel, punto)` suma los faroles, que una pared corta.
- `rules()`: lluvia o nieve fuerte y niebla ligera, desventaja en Percepción; viento fuerte, desventaja a distancia; niebla cerrada, 20 pies. De la casa: `space.slick` sube la CD de escalar (2 mojado, 5 hielo), `space.mire` frena a la mitad en nieve honda, y con lluvia el ruido llega menos lejos.
- Quien vigila resta 5 a su Percepción pasiva si te ve en luz tenue o con mal clima, y a oscuras no te ve, salvo con visión en la oscuridad.
- Luces: `{kind: 'farol', x, z, yaw}`; cada casa trae un farol por puerta y una lámpara por piso (`place.lamps`). Se dibujan las 6 más cercanas. En la gente, `lantern: true`.
- `canopy(lugar)` mide a qué altura topa la lluvia; de ahí salen gotas, charcos y nieve. Los personajes llevan la luz pintada, así que se tiñen (`tint`).

## Vista

Un abanico de 256 rayos desde los ojos decide qué se carga. Lo ya cargado que dejas de ver se suelta después; el terreno no visto queda en penumbra. Los troncos delgados no tapan.

**Caricatura.** La luz cae en escalones (`SKIN.fire`, en `fh-mundo-clima`), las texturas de `PAINT` son manchas planas sin grano, y cada arista lleva un trazo oscuro con grosor. El agua tiene tres tonos según el fondo, espuma de borde limpio y destellos dibujados. `ink: false` quita el trazo de una pieza: úsalo donde dos trozos del mismo muro se tocan.

**Sin parpadeos.** Dos caras de distinto color no deben quedar en el mismo plano. En una casa, la riostra sobresale menos que el poste y el poste menos que el travesaño.

## Hasta dónde se ve y cuánto se recuerda

`fh-mundo-ojos.js` hace la cuenta para todos: jugador, NPC y carga del mapa. Las constantes están juntas al principio del archivo.

- **Alcance:** 10 pies por punto de Percepción pasiva (10 → 100 pies), con tope de 60 m. Luz tenue, lluvia fuerte o niebla ligera: −5 a la pasiva. Niebla cerrada: 20 pies.
- **Oscuridad:** sin visión en la oscuridad, 2 pies. Lo que tiene luz se ve de lejos y a color. Con visión en la oscuridad se ve hasta su alcance (60 pies los de siempre; una ficha puede traer `darkvision` en metros), pero en grises.
- **Memoria:** lo que se deja de ver queda en gris apagado. A una criatura se la recuerda un minuto con INT 10; cada +1 de modificador lo duplica y cada −1 lo parte a la mitad. Un lugar, diez veces más. Son segundos reales. La figura gris se queda donde se la vio por última vez y se borra al mirar ahí y no encontrarla.
- **Carga:** cada 140 ms `memo.look` marca en un plano de un metro lo que se ve. Una pieza solo se arma si se ve, o si se recuerda y cae dentro del alcance; lo demás se suelta a los 5 s. El mismo plano lleva pintada la luz de los faroles fijos, así que alumbran todos a la vez.
- **NPC:** usan el mismo alcance y la misma memoria (`mind.memory`). Al perder a alguien buscan primero donde lo vieron, luego hacia donde iba y luego a los lados: de uno a cinco lugares según INT. Le avisan a otro guardia a menos de 14 m, y si lo vieron solo un momento van a ver. El DM ve la lista en «Quién te recuerda».

## Efectos

`efectos.cast(conjuro, {hand, to, foot, hit})`. Un conjuro es `{tone, shape, radius}`; `plan({damage, area, size, attack, heal})` lo saca de los datos del manual. Todo va en un solo dibujo de hasta 1100 cuadros y baja de cantidad si el teléfono va justo. `hit(punto, radio)` avisa cuándo llega, para mostrar el daño en ese momento.

El cuerpo acompaña: `andador.cast = {to, t, dur}` lleva la mano libre hacia el blanco y `andador.jolt = {d, t, k}` dobla a quien recibe el golpe.

## La gente se mueve como quien juega

Los personajes del mapa usan el mismo cuerpo (`fh-mundo-paso`) y los mismos controles. `fh-mundo-ruta` revisa desde cada sitio qué se podría hacer (andar, abrir, saltar una barda, entrar por la ventana, escalar, usar la escalera, descolgarse, brincar), lo compara con la hoja y toma lo más rápido. Nunca elige una caída que haga daño.

- **Con calma** se camina, se abren puertas (y se cierran) y se usan escaleras; lo demás cuesta mucho y casi no se elige.
- **Con necesidad** (perseguir, huir) cuenta solo el tiempo: también se saltan bardas, se entra por la ventana y se escala.
- **Regla de la casa, sin tirar:** se compara 10 + el mejor de Atletismo y Acrobacias con `MOVES` (barda 8, trepar o ventana 10, descolgarse o saltar 12, alcanzar un borde 13); con necesidad, +2. Escalar usa la CD de la pared y solo Atletismo; con necesidad se atreve hasta 4 por debajo, y ahí sí tira.
- Una puerta con llave la abre quien vive ahí. Otros solo la fuerzan con necesidad.
- Si algo falla (se atora, le estorban), descarta ese paso 45 s y busca por otro lado.

En el mapa, cada persona de `people` acepta: `sheet` (cambia la hoja de su `beingId`), `home` (número de casa: vuelve de noche o con lluvia), `watch` (vigila, persigue, va a ver los ruidos), `path` (ronda; el tercer número es desde qué altura se busca el piso), `brisk` (hace su ronda corriendo y con parkour) y `hands: false` (solo camina).

## La ciudad y sus rutinas

El mapa por omisión es Beinn Odhar; `?mapa=villa` y `?mapa=campo` (o Partida, en el panel) abren los otros dos.

- El día se escribe como texto: `'6:30 come casa'`, `'18:00 guardia puerta'`. `ACTS`, en `fh-mundo-rutina`, dice qué postura lleva cada cosa. El lugar puede ser una casa, un sitio de `spots`, un grupo de bancas o una ronda. Cada vecino se adelanta o atrasa siempre lo mismo, hasta 12 minutos.
- `worker`, en `fh-mundo-vida`, lo lleva hasta allá por las calles y aparta asiento o cama. Ver algo, huir o perseguir lo interrumpe; después retoma. Con lluvia fuerte todos se meten menos los guardias.
- **Relevo:** quien está de guardia espera a que llegue el siguiente, hasta hora y media.
- Si se deja pasar el tiempo de golpe, cada quien aparece donde le toca (`settle`).
- **Comercio:** los vecinos y quien juega compran de las mismas existencias; se resurte a las 5:00. Precios del SRD 5.1; fruta, pescado, huevos y pastel son de la casa. También son reglas de la casa el 10 % menos si le caes bien y el 20 % más con el arma en la mano.
- **Gente en la calle.** No hay tope de cuerpos. Además de quienes viven en las casas, entra gente del resto del pueblo (`crowd` en `fh-mundo-vecinos`: 5.5 % de `settlement.people`, hasta 88): llega por la mañana, pasea, compra y platica, y de noche se va por la orilla. No tienen cama, despensa ni bolsa. Con lluvia se van. Quienes trabajan en casa también salen a pasear dos veces al día.
- **Pasear** (`pasea` en `ACTS`): de esquina en esquina por `streets`, más seguido cerca de las bancas de la plaza o del patio, y nunca a menos de 14 m de una emboscada (`promenade`). `wander` dice por dónde anda quien no tiene cuerpo.
- **Quién tiene cuerpo:** en la calle, a menos de 40 m; dentro de una casa, a menos de 24. Se sueltan a los 58 (o a los 30 si ya entraron a una casa) y solo si no los ves. Los nuevos aparecen en una esquina que no estás mirando y llegan caminando.
- **Aforo** (`aforo` en `fh-mundo-gentio`): con menos de 34 cuadros por segundo ya no entra nadie y los de lejos se simplifican; con menos de 27, se sueltan los más lejanos. Nunca baja de 14 en teléfono ni de 24 en PC, lo que cabía antes. Los primeros 8 segundos no cuentan (el aparato está cargando) y, si el navegador dice tener menos de 8 GB, caben unos 22 vecinos por GB.
- **De lejos** cada quien cambia a una figura de unas 5,000 caras y luego de 2,500 (la completa tiene unas 13,000), cuando la diferencia ya mide menos de 2 puntos de pantalla. Su cuerpo se acomoda cada 2 a 5 cuadros; el paso no se detiene. En pelea o hablando contigo, siempre completo.
- **Arquitectura:** `casa` acepta `vuelo` (el piso de arriba sale sobre la calle), `buhardas`, `cumbre: 'z'`, `roseton`, `contrafuertes` y `postigos`. Hay también `muralla`, `torre`, `porton` y `campanario`. La muralla solo ofrece agarre `liso` (CD 20): se sube por la escalera de piedra.

## Lo que cada quien piensa

- **Necesidades** (`fh-mundo-mente`): hambre, sueño, trato, fe y calma, de 0 a 1. Cuando una pasa de .7, la persona cambia un rato libre por lo que la quita. Los ratos con obligación no se tocan.
- **Director:** ve todo y le sopla a cada quien tantas pistas como su Inteligencia permite. Antes de mirar, encarar, avisar, chismear o dejar su puesto, `prudent` pesa lo que gana contra lo que arriesga.
- **Atención:** `notice` dice cuántos segundos le roba un ruido. Los pasos no distraen a quien trabaja, y lo repetido deja de importar.
- **Sentidos** (`fh-mundo-gente`): se ve desde los ojos. `rango` (0 a 3) y la percepción pasiva alargan la vista y el oído.
- **Identidad:** el jugador ve el oficio. El nombre aparece cuando se lo dicen; oírlo en una plática no dice de quién es.
- **Rumores** (`fh-mundo-rumor`): usa la historia viva de Blakpine (`rules/dnd/fh-dnd-story`). Solo hablan los que están cerca y despiertos. Si no alcanzas a oír, ves «…».

## El tiempo entre varios

`fh-mundo-tiempo`: sin hacer nada, un día dura 4 horas reales. Quien espera o descansa está ocupado; con parte del grupo ocupada, el reloj corre hasta 4 veces más aprisa para los demás; con todos ocupados, hasta que el primero termine. Con peligro vuelve al paso normal. El DM lo detiene, lo baja a la mitad o lo sube a ×2 y ×4. Las proporciones son reglas de la casa. Todavía no hay red: los compañeros se simulan desde el panel del DM.

## El mundo como modelo

`fh-mundo-eirden` guarda los tamaños de aldea, villa y ciudad, el comercio y el consumo diario según los datos de Eirden. `settle` da casas, puestos, guardias y leva de una población; `extract`, qué parte dibuja el mapa.

## Agua

- Un río es una marca `rio` del terreno. Se vadea con el agua a la cintura; más hondo, se nada a la mitad de la velocidad. Se sale por la orilla, un muelle o una escalera.
- El aire dura 1 minuto más el modificador de Constitución (mínimo 30 s). En tormenta el agua es brava: Atletismo CD 10 cada 6 s.
- Regla de la casa: caer en agua honda perdona los primeros 20 pies y una salvación CD 15 deja el resto a la mitad.
- Quien no maneja nadie cruza por el puente; solo nada si le urge.

## Agua: de dónde viene

`fh-mundo-agua.js` dibuja toda el agua del mundo con un solo estilo plano: azules lisos, líneas blancas, espuma en la orilla y ondas donde algo la toca.

- **Origen.** El manantial del norte baja por una canaleta y un tubo hasta la fuente; lo que sobra va al río. Los pozos llegan a la capa de agua (`table`), que depende del río más cercano. Cada estanque lleva su `why`, y el jugador lo lee la primera vez que se acerca.
- **Pozos.** Son huecos de verdad (`holes`): se puede caer, nadar en el fondo y salir por los peldaños. Dentro, la cámara mira desde la boca y el tejadillo se oculta.
- **Salpicar.** Entrar, caminar o nadar mueve el agua; también cuando lo hace un NPC.

## Descansar y dormir

`fh-mundo-sueno.js` lleva las cuentas y no toca la pantalla.

- **Posturas.** Sentado y acostado el tiempo corre más aprisa. De pie se descansa la mitad: un descanso corto toma 2 horas en vez de 1.
- **Dormirse.** Acostado y cómodo, primero cabecea y luego se duerme; con más sueño tarda menos. Hacen falta 6 horas para un descanso largo.
- **Comodidad** (`comfort`). No se puede con frío, calor, lluvia, nieve, suelo o ropa mojados, pendiente o peligro. Cama y techo ayudan.
- **Dormido.** Pantalla a oscuras. Despiertan el peligro, la incomodidad, los pasos cercanos, un guardia en la calle o el botón.
- **Sin dormir.** Da sueño a las 12 horas. Desde las 24, cada hora pide Constitución CD 10 +1 por hora; si falla, cae dormido.

La visión se calcula desde la cabeza, así que al subir una escalera se ve el piso de arriba en cuanto los ojos lo pasan.

## Quitarse la armadura para dormir

`fh-mundo-equipo.js` son las reglas y `fh-mundo-alcoba.js` las une con el mundo (pregunta, tiempo, cuerpo, montones).

- El equipo son tres piezas: `peto`, `resto` (casco, hombreras, brazos y piernas) y `armas` (con el escudo). Cada una está puesta o en **un solo lugar**: mapa, punto y forma de dejarla. No hay lista aparte, así que no se pierde ni se duplica.
- Antes de acostarse se pregunta cómo dormir (**cómodo**, **preparado**, **con toda la armadura**) y dónde dejar las cosas. Las armas siempre se sueltan. `place.stores` son los baúles, soportes y mesas; `spots()` solo ofrece puntos a los que se puede llegar a pie.
- Minutos de poner y quitar, del SRD 5.2.1 (iguales en 2014): ligera 1 y 1, media 5 y 1, pesada 10 y 5. Las armas y el escudo, una acción.
- **De la casa**: partir ese tiempo entre el peto y el resto, la CA de media armadura, los minutos de cada lugar y cuánto rinde el sueño con armadura (`ease` en `sueno.pass`).
- Nada se pone solo. El cambio se hace de una vez al terminar el tiempo; si algo interrumpe, todo sigue como estaba. Con peligro cerca solo se pueden tomar las armas.
- Se guarda en `lumen.equipo`, por personaje. Si el mapa cambió y el punto ya no existe, el equipo aparece en el inicio.
- El cuerpo se vuelve a hacer con la misma ficha, con menos encima (`outfit`). Los vecinos con armadura o arma hacen lo mismo al dormir.
- **La ropa va aparte de la armadura.** `clothes()` dice cuál es (estilo y dos colores); si no se elige, es la humilde. Va siempre debajo de la armadura y es lo que se ve al quitársela. Quien no usa armadura la trae bajo su atuendo. Se elige en el panel del personaje, «Elegir su ropa», y se guarda en `lumen.ropa` por nombre.
- **Lo que se deja son las prendas propias**, no figuras. El taller entrega `parts` (cada prenda y sus cuadros) y `fh-mundo-prenda.js` corta esas mallas con su textura y las acomoda: tela, malla y pieles se aplastan y se doblan; lo rígido se queda parado o rueda; en el soporte se arma como en el cuerpo. El arma es la misma, con su funda si es de hoja, y el escudo se recarga de frente. `room` junta las cosas si el pasillo es angosto.
- Provisional: no hay animación de vestirse, y la ropa solo se elige aquí, no en el creador del juego principal.

Lo chico y lo blando (`LOOSE` en `fh-mundo-cosas.js`) no choca, y una prueba revisa que las calles queden libres.

## Objetos, herramientas y oficios

- **Objetos** (`fh-mundo-cosas.js`). Pocas caras y una lámina pintada (`texture('cosas')`): la pintura da las tablas, los aros y las sombras. Un mismo barril o caja cambia de tapa y contenido con `tipo`. Lo que se ve es adorno; lo que choca es un bloque sencillo.
- **Muebles** (`fh-mundo-muebles.js`). Usan la misma lámina pintada. Lo que choca es un bloque oculto (`hidden`) con las medidas de siempre; lo que se ve va encima y no estorba (`ghost`). `build(clase, molde)` guarda el mueble armado y junta sus trozos en una sola pieza (`melt`), así que repetirlo casi no cuesta. Un mueble nuevo va aquí; `fh-mundo-lugar` lo toma solo.
  - `banca` con `respaldo: true` es la de capilla. `{kind: 'tree', tipo: 'pino'}` es un pino, para tierra fría.
  - La chimenea va a la izquierda de la puerta; `hogar: {x, z, yaw}` en una casa la pone en otro lado (el fuego mira hacia +x girado `yaw`). Su tiro sigue en los pisos de arriba si no hay muebles en medio.
  - Una prueba revisa que nada de la calle quede dentro de una casa y que la chimenea no atraviese muebles.
- **Herramientas** (`fh-mundo-forja.js`). Se esculpen por piezas, en centímetros y con filo biselado, como las armas del Motor.
- **Oficios** (`fh-mundo-oficios.js`). `TOOLS` dice qué es cada una y cómo se lleva; `MOVES`, el movimiento de cada tarea; `JOBS`, qué puede hacer el jugador con ella. Las manos llegan al mango con IK, en cualquier cuerpo.
- **En pelea** (`attack`). Improvisada: 1d4 más Fuerza, sin bono de competencia. La hoz, el martillo (1d4) y el hacha (1d6) son armas del manual y sí lo suman.
- **El jugador** (`labor`, en `fh-mundo-faena.js`). Toma la herramienta de una percha (`herramientas`), va al sitio que pide y trabaja una hora: tira Atletismo o Supervivencia y lo que consigue va a la bolsa. Tecla H.
- **Los vecinos.** `tasks` de la ciudad dice qué hace cada quien y dónde. De camino llevan la herramienta, salvo dentro de las casas.

## Las tabernas y posadas

- **Planos** (`fh-mundo-taberna.js`). `meson(id, {chico, guest})` y `refugio(id)` devuelven una casa con `tabiques` (muros de adentro con sus puertas) y `rooms`. Las villas usan el mesón, las chicas la versión chica y las de nieve el refugio.
- **Quién atiende.** `gente()` da cocina, turno de mañana y turno de tarde. Quien está en `<casa>.mesas` toma el pedido (`pide`), recoge en `pase` o `pase2` y sirve. El posadero se ocupa del hospedaje y no toma pedidos.
- **Pedir.** Al sentarte viene alguien y se abre la carta; el botón Pedir (P) lo vuelve a llamar. Se paga al pedir y se devuelve si te levantas antes.
- **Cuartos.** `cuarto` y `cuarto_lujo` se rentan al hablar con el posadero. El diálogo permite consultar disponibilidad, renovar la misma habitación y devolver la llave antes de salir. Al pagar recibes la llave y la hora de salida. Se guarda en `lumen.<mapa>.cuarto` y se avisa a la partida con el hecho `r<mapa>.<cuarto>`. La cama de un cuarto ajeno no se puede usar.
- **Barandal.** Un sólido con `barandal: true` no lo brincan los vecinos.

## La vajilla y el servicio de la posada

- **Diseños** (`fh-mundo-vajilla.js`). `PLATOS` y `TAZAS`: cada uno se dibuja según lo que queda, de lleno a vacío. Para agregar uno, basta otra entrada con `make(cuánto queda)` y ponerlo en `CARTA`, que dice qué se sirve en cada región y a qué hora.
- **Quién pide qué** (`order`). Sale de quién es: no cambia de taza, y el plato va por día y hora. En casa se come lo que hay en la despensa.
- **El lugar en la mesa** (`lay`). Se mide sobre la mesa de verdad: el plato al frente y la taza hacia la orilla, donde alcanza quien sirve. En una silla suelta, el plato va en las piernas.
- **El servicio** (`create`). El cliente pide; quien atiende arma la charola en la barra, sirve la bebida, la lleva, la deja, rellena con la jarra y recoge lo vacío. `fh-mundo-vida.js` solo lo lleva de un lado a otro. Lo que nadie ve se sirve solo, sin mandar a nadie.
- **Las manos** (`arm`). Dicen adónde va cada mano con el cubierto, el bocado o el asa; `fh-mundo-cuerpo.js` las lleva con IK. El plato y la taza bajan de verdad con cada bocado y cada trago.

## Crear personaje

- `fh-mundo-creador.js`. Abre en «Listos»: 16 personajes hechos, uno por clase al menos, para jugar sin tocar nada. Lo demás es opcional. Mientras está abierto no hay botones del mundo a la vista.
- «Desde una imagen» recibe la ficha que arma la app Motor de personajes. Toma aspecto y ropa; clase, kit y números salen del reglamento. El juego todavía no lee imágenes por su cuenta: haría falta un servidor.
- El kit sale de la clase y el trasfondo (las tablas de equipo de `rules/dnd`); la armadura, el arma y el escudo puestos tienen que estar en él.
- `fh-mundo-razas.js`: rasgos de cada raza. `live` ya funciona en el mundo (visión, nado, vuelo, aire, suerte); `table` lo resuelve la mesa.

Incluye material del System Reference Document 5.1 y 5.2.1 de Wizards of the Coast LLC, con licencia Creative Commons Attribution 4.0 (https://creativecommons.org/licenses/by/4.0/legalcode). Lanae, Moonfae, Elnae y Undae son pueblos propios de este mundo; las razas que no están en ese documento llevan rasgos y diseño de la casa.

## La pantalla (HUD)

La pantalla es del mundo: controles en las orillas y nada en medio. `fh-mundo-marco.js` guarda los dibujos, los avisos, las fichas de estado y las pestañas; `fh-mundo.css` los viste con la identidad de la página (negro y dorado, rosetón y papel; ver `portal/DESIGN.md`) y con sus mismas letras.

- **Cada botón lleva ícono y palabra.** `face(doc, botón, ícono, nombre, tecla, palabra)` pone los tres. Los íconos son figuras llenas con remate en cuña, no líneas sueltas: uno nuevo va en `DRAW` con `P`, `S` u `O`.
- **Sobre las cabezas** (`fh-mundo-cabeza.js`), y no en las orillas, sale lo que pasa con cada quien, y se va solo:
  - *La vida* (`life`): la barra aparece cuando cambia y al empezar tu turno. El rojo cae de una vez y lo perdido se queda claro un momento; al curar, lo ganado se pinta primero. De los demás se ve cuánto les queda, sin números. La vida fija está en la hoja (`still`).
  - *Las tiradas* (`check`): `say(texto, tono, {die: {n, dc, ok, name}})` hace caer un d20 sobre tu personaje con Éxito o Fallo y el nombre de la prueba. La cuenta completa queda en el Diario.
  - *Los ojos* (`gaze`, `eyes`): quien vigila trae un ojo que se llena de oro mientras te nota y se pone rojo cuando te vio. La pupila mira hacia tu personaje; si está fuera de cuadro, el ojo se queda en la orilla y lo señala. Junto a tu retrato, `.m-sigilo` lo resume.
  - *Los globos* (`over`, `pages`): el único lugar donde se lee lo que alguien dice. La hoja de la plática trae solo las opciones, y ahí irá después el renglón para escribirle. Lo largo va en varias hojas del mismo globo. `trato.hold(p, texto)` deja un globo puesto mientras haya una hoja abierta (tienda, guardia, asaltantes). Con grupo, lo que un vecino te contesta viaja (`party.say`) y a los demás les sale en su globo.
- El rosetón de la derecha junta los controles del pulgar; su centro se enciende (`data-luz`) solo cuando hay algo que hacer enfrente.
- **Papel es para decidir**: pláticas, tratos y órdenes de la guardia, con el retrato de quien habla. Lo elegido se marca con el listón rojo.
- **Quién ve qué**: `start({mesa: {salir, solo, dirige}})`. Dirigir, Clima y Ritmo solo le salen a quien dirige, a quien juega solo y al banco de pruebas.
- **Con una hoja abierta** los controles se guardan (`.abierto`), y el toque que la abrió no cuenta para lo que quedó debajo del dedo.
- **En el celular, siempre acostada y completa** (`fh-mundo-pantalla.js`). El mapa vive en un marco: lo pone `portal/`, o `pantalla.html` si se abre suelto. El mismo toque que entra pide pantalla completa y fija la orientación; donde no se puede, el marco se dibuja girado y el juego no se entera, porque el navegador le entrega los toques ya acomodados. Por eso las medidas de la pantalla baja (`max-height:480px`) son las del celular. Si se pierde al cambiar de app, el siguiente toque la recupera; se puede apagar en Partida → Controles. Lo que se escribe va en un renglón derecho, fuera del marco. `--corte-a|d|b|i` traen la muesca de la cámara.
- **El índice** (`.m-indice`): con cualquier hoja abierta, Mochila, Hoja, Conjuros, Diario, Descanso y Partida quedan a un toque, siempre en la orilla derecha. En pantalla baja las hojas salen a un lado y la vista se corre (`aside`) para no tapar a quien tienes enfrente.
- **Avisos**: se ve uno a la vez, arriba al centro, y dura 3.4 s cuando mucho. Se enseñan los de tono `good`, `bad` o `ya` (respuesta a lo que tocaste); sin tono, `say(texto)` va directo al Diario. `short` es lo que cabe en pantalla; con `die` la tirada sale sobre la cabeza y la franja solo se usa si también hay `short`. El texto entero siempre queda en la hoja, en Diario.
- **Botón principal**: su dibujo sale de `forAct(acción)` y la palabra siempre lo acompaña. Una acción nueva necesita su línea en `ACTS`; la prueba avisa si falta.
- **Agacharse** es un toque; mantenerlo es pecho a tierra. Asomarse, herramientas, farol y equipo aparecen solo cuando sirven.
- **Descansar**: tocar la hora abre Descanso (corto, dormir, comer, sentarse), Esperar y, para quien dirige, Clima y Ritmo. No hay botón fijo para sentarse o acostarse; junto a una silla o una cama lo ofrece el botón principal, y si hay alguien enfrente gana Hablar.
- Con ratón y teclado el mando es una barra baja con la tecla de cada ícono; los paneles se abren a un lado.

## El alma y la charla

Los jugadores se crean con las reglas de 2024. Un NPC usa el flujo de 2014 (trasfondo, dos rasgos con d8, ideal, vínculo y defecto con d6), con textos propios.

- **`rules/dnd/fh-dnd-soul.js`**: `attach(p, {saved, give, seed})` le pone a alguien `p.soul` (lo que se guarda: solo identificadores y números) y `p.nature` (lo que se deduce: temperamento, temas, necesidades, costumbres). Los dados caen siempre igual para el mismo `id`; `give` fija piezas sueltas. Al crear un NPC nuevo basta llamar `attach` y guardar `p.soul`.
- **En qué se nota**: cada cuánto necesita platicar, rezar, comer o dormir; si prefiere la posada o la plaza; qué tan puntual es; si se le escapa un chisme frente a un extraño, y cuánto lo distrae un ruido.
- **`rules/dnd/fh-dnd-talk.js`**: arma lo que dicen. El Director (`common`, `theme`) compara los temas de los dos y lo que pasa alrededor, y sopla uno. La opinión sale del oficio y los rasgos; la forma, del temperamento, la INT y el CAR; lo que nota, de la SAB. El otro apoya, discute, pregunta o esquiva. Recuerdan de qué hablaron y cómo se cayeron.
- **Para darles más de qué hablar** se agregan ideas sueltas a `TOPICS`: oraciones completas en minúscula y, tras «|», a quién le son propias. No hay que escribir diálogos. Es una gramática, no un modelo de lenguaje: dice lo que esas ideas permiten.
- **Con el jugador**: apoyar, discutir o preguntar por qué cambia la confianza; con ella cuentan su pasado y lo que les preocupa. «Fijarte en cómo es» tira Perspicacia y deja anotado lo que descubriste.
- **Vista del DM** (la hoja, en Dirigir): el alma completa de cada vecino, volver a tirarla, y de qué platican y por qué.
- Los guiones del DM (`guiones`) siguen con las frases de `fh-dnd-story-text.js`: ahí manda la historia.

## Agua, despensa y tiendas a la vista

- **`fh-mundo-hogar.js`** (puro): cada casa tiene su tinaja (44 litros) y su despensa (12 lugares). El agua se gasta sola en cocinar y lavar, y cada quien bebe de ahí. La comida se come por orden de caducidad; el pescado y la carne se salan si hay sal, y lo pasado se tira. Se guarda en `lumen.<mapa>.hogar`.
- **Sed**: es una necesidad más en `fh-mundo-mente.js`. Con agua en casa toma ahí; si no, va a la fuente o a la posada.
- **Acarrear** (`acarrea <casa>` en el día de alguien, o por su cuenta si la tinaja baja de 28 %): toma la cubeta vacía, va al pozo o a la fuente más cercana (`wells` del mapa), la llena, regresa y la vacía. Con la cubeta en la mano no cambia de plan hasta terminar el viaje. En la fuente la hunde; en el pozo jala la soga.
- **Compras**: escoge lo que falta en su casa (`wants`), lo carga y lo guarda al llegar.
- **En el mapa**: `tinaja` más un `sitio` llamado `<casa>.agua`, y un `estante` con `despensa: true`.
- **`fh-mundo-tienda.js`**: un `estante`, `mostrador`, `mesa_venta` o `puesto` con `vende: [productos]` y `tienda: id` enseña su mercancía. Se escoge ahí mismo y quien atiende contesta desde su lugar. Lo vendido desaparece de la repisa; los puestos de la calle se levantan al cerrar. Un producto nuevo necesita su figura en `FIG` (hay prueba que lo revisa).
- Hablar con quien atiende sirve para vender y para ganarse la rebaja, que dura ese día.

## La mochila

- `fh-mundo-carga.js` son las cuentas, sin pantalla: cada cosa tiene tamaño en cuadros, peso y cuántas se apilan. Mochila (espalda, 5×6, 30 lb), morral (hombro, 4×4, 15), bolsa (cintura, 3×2, 6), costal (una mano, 5×5, 30) y cinto (6×2, 15, solo lo que cuelga). Tope 15× Fuerza; desde 5× se camina 10 pies menos y desde 10×, 20 menos. Orco y goliat cargan el doble. Lo puesto pesa la mitad.
- `fh-mundo-mochila.js` es la pantalla (botón, B o I): lo escogido gira a un lado; se arrastra o se toca el cuadro; R gira, X deja, flechas mueven. Mientras está abierta el mundo sigue, pero no se dibuja.
- Lo que se deja queda en el piso y se recoge, también una bolsa entera con lo suyo. Lo que no cabe al comprar no se cobra; lo que sobra por otra vía cae a los pies. Con el costal en la mano, sacar el arma lo suelta.
- Las bolsas puestas se dibujan en el cuerpo. Su lugar y los tirantes se miden sobre la malla, así sirven para cualquier raza y armadura.
- `fh-mundo-macuto.js` es el modelo de la mochila, hecho con curvas y sin descargar nada. `figure()` da tres versiones: la fina (espalda y pantalla), la ligera (`fina: false`, para las repisas) y la `sencilla` (vista sin tarjeta de video). `mia` le pone el listón rojo. `tirantes()` la amarra al cuerpo que la trae y `estorbo()` la separa de lo que se guarda en la espalda. Morral, bolsa y costal siguen en `FIG`, en `fh-mundo-tienda.js`.
- `fh-mundo-talabarte.js` son las demás bolsas (zurrón, mochila de carga, morral, cartera, bolsa, bolsita, estuche y carcaj) y las flechas. `BAGS`, `SLOTS` y `KITS` de `fh-mundo-carga.js` dicen cuánto cabe, dónde va cada una y con cuáles empieza cada clase (una sola vez por personaje).
- `fh-mundo-viveres.js` son los artículos sueltos (comida, velas, leña, herradura…). Las armas y el escudo guardados no llevan figura aparte: en la mochila sale el mismo modelo del Motor que va en la mano (`forged()` en `fh-mundo-mochila.js`).
- Las flechas y los virotes se gastan de uno en uno. Al ganar se recoge la mitad de lo tirado; sin ninguno, el arco solo pega de cerca (`armOf`, `loosed` y `pickUp` en `fh-mundo-combate.js`).
- `market.bag` sigue siendo la cuenta de lo que se trae; `sync()` la empata con los cuadros.

## Un cachito completo: Beinn Odhar (lumen105)

- `fh-mundo-odhar.js`: el mapa. La fortaleza, su gente con oficio y rutina, el camino al norte y el paso del Hjalrok con sus asaltantes. `encounters` dice dónde se pelea, cuánto cobran, qué dejan, a dónde huyen, quién paga y qué se cuenta después. `chill` son los grados que se le quitan al clima por estar en lo alto.
- `fh-mundo-duelo.js`: las reglas del combate por turnos, sin pantalla y sin depender del mapa. Los números de las criaturas se comparan con el bestiario SRD en `tests/mundo-duelo.test.cjs`. Crítico de la casa: el máximo de los dados más otra tirada.
- `fh-mundo-combate.js`: el combate en el mismo mapa. Mide pies y coberturas de verdad, mueve a cada quien con su ruta, y pinta la fila de turnos, el mando y los números. Perder no acaba la partida: despiertas en `map.refuge` con media vida y sin monedas.
- `fh-mundo-partida.js`: lo guardado. Cada lugar guarda solo lo que cambió (`lumen.<mapa>.partida`: posición, destinos, encuentros y sucesos con testigos) y la vida va en `lumen.vida`. El cartucho junta todo `lumen.*` en un archivo con suma de comprobación; si está dañado se rechaza sin tocar la partida.
- Rutas: con calma nadie usa ventanas, bardas ni saltos; con prisa o peligro, sí. Si alguien está encerrado, sale por donde pueda.
- Mapas: `?mapa=odhar` (el de entrada), `villa`, `campo`.

## Dinero y derrota (lumen106)

- `fh-mundo-botin.js`: qué hacen los que te vencen. Con el GOAP de los monstruos comparan robar, secuestrar y rematar, en piezas de cobre; pesan lo que traes, tu nivel, qué tan conocido eres, a cuántos les tumbaste, si hay guardia cerca y el carácter de quien manda (`bent`). Rematar no borra la partida: despiertas con 1 PG.
- Lo robado queda en `estado.stash` y se recupera al vencerlos. Preso (`estado.captive`) puedes soltarte, convencerlos o esperar el rescate, que se vuelve deuda (`estado.debt`) con quien pagó (`map.ransom`).
- `fh-mundo-encargos.js`: trabajo pagado (`map.jobs`). Los encargos se entregan completos, una vez al día, y deben caber en una mochila. El medio jornal paga lo del SRD: 1 pp sin oficio, 1 po con oficio.

## Jugar juntos (teléfonos y PC)

`juntos.html` pide personaje y abre Beinn Odhar con quien tenga la misma página. `node tools/armar-prueba-juntos.cjs <carpeta>` junta sus archivos para subirla como página privada, que debe declarar `room: {topics: {ficha: 'interact', pide: 'interact'}}`.

- **Qué viaja:** la posición y postura propias (una lista de enteros, unos 60 caracteres) hasta 10 veces por segundo y solo si cambió; cada 2.5 s, un aviso de que se sigue ahí. La ficha va una vez al llegar alguien (`ficha`) y se vuelve a pedir si se perdió (`pide`). El mapa no viaja.
- **Cómo se ve:** cada quien calcula solo a su personaje. A los demás se les dibuja unos 160 ms tarde para que el paso salga parejo; si la red anda a saltos, hasta 600 ms.
- **Orden:** el de abrir la página, igual para todos (`rank`). De ahí salen el lugar de aparición, el número de los nombres repetidos (`label`) y quién lleva el clima (`host`). La hora es la de quien va más adelante.
- **Caballos:** quien monta manda también su caballo (cuál, dónde y a qué aire) y los demás mueven el mismo de su mapa (`saddle` en `fh-mundo-juego.js`). Queda donde lo deje, y si dos montan el mismo se lo queda quien entró primero. Quien llega después lo ve en su lugar de origen hasta que alguien lo monte.
- **Hechos:** lo que alguien cambia y ya quedó así (una puerta, un encuentro resuelto) viaja como `[clave, valor, cuenta, quién]`. Gana la cuenta más alta. Quien entró primero lo repite todo, para quien llegue después.
- **Puertas:** mientras alguien mueve una, los demás llevan su hoja al mismo lugar en cuanto no haya nadie en medio (`hinges`). Las que abren los vecinos siguen siendo de cada aparato.
- **Peleas:** un solo aparato la lleva a la vez: el de quien tiene el turno; a las criaturas las mueve el último que jugó. Tira los dados y publica la hoja entera (`snap` en `fh-mundo-duelo.js`) con los últimos golpes; los demás copian (`restore`) y los ven. Entran todos los que estén a 44 m, también a media pelea. Si quien la lleva se queda sin señal 4 s, la toma quien entró antes; si alguien no juega su turno en 60 s, se pasa. El botín se reparte (`share`) y al perder corren la misma suerte. «Curar» llega al compañero herido que tengas al lado.
- **Aún por aparato:** vecinos, tiendas, tomar lo ajeno, carretas y la recompensa de quien ofreció el trabajo.
- **Solo lectores:** quien entra sin permiso para mandar avisos lleva su ficha y sus pedidos dentro de su propio paso (`F` y `q`), y se juega igual.
- **Límite:** no hay tope de jugadores. Los vecinos ya no tienen un número fijo: si con más compañeros baja la fluidez, entran menos. Probado con cinco simulados.
- **Todavía es de cada teléfono:** puertas, vecinos, tiendas, combate, objetos y monturas (quien va a caballo se ve a pie).
- **Por dónde viaja:** `session(room)` recibe cualquier objeto con `emit`, `on`, `presence`, `peers`, `onPeers`, `connected` y `onConnection`. La página privada usa la sala de claude.ai, porque ahí el navegador no permite conexión directa entre teléfonos (WebRTC). La conexión directa con el DM de anfitrión entraría como otra sala con esas mismas funciones.

## Seguridad doméstica y denuncias

Las viviendas particulares con residentes cierran postigos y cortinas al quedar vacías y entre las 20:00 y las 06:00. El postigo entra en el índice de colisiones. La puerta espera a que se despeje el paso antes de cerrar. Los vecinos usan la llave de su casa y, en interiores compartidos, la de su dormitorio. Desde dentro se puede quitar el cerrojo.

Al revisar sus bienes, un vecino que detecta un faltante busca a un guardia o se dirige al cuartel. En el panel del Director se pueden consultar las denuncias. Pasar por la zona no identifica al ladrón. Una declaración directa o presentar mercancía robada a su dueño permite identificarlo. La noticia tarda una hora del mundo en llegar al resto de la guardia. Después de tres días sin pruebas, el cuartel archiva el caso y envía un aviso. Tras un asalto, el viajero puede denunciarlo al hablar con un guardia.

## Cocina y agua

En la posada, la cocina recibe las comandas que contienen un plato. Quien cocina prepara los ingredientes, trabaja al fogón y deja el plato en el pase. El mesero recoge el plato y sirve la bebida. Fuera de la vista se simplifica el servicio de los demás comensales. Inspeccionar la tinaja muestra los litros que quedan y su porcentaje sobre 44 litros.

Las pruebas de estas mecánicas están en `tests/mundo-resguardo.test.cjs`, `tests/mundo-taberna.test.cjs` y `tests/mundo-vajilla.test.cjs`.

## Edificios que funcionan

`fh-mundo-casas.js` no deja bultos cerrados: campanario, torre de catedral, faro y cripta son casas con puerta, y se suben por dentro (`K.torre({tipo: 'campanas' | 'faro' | 'vigia'})`).
Cada casa devuelve `usos` (campana, faro o molino) y `moviles` (campana, aspas, noria y piedra); `Lugar.place` los junta y `fh-mundo-marcha.js` los mueve.
La campana da sus toques (`TOQUES`), el faro se prende al anochecer y el molino muele de día (`TURNO`). Una orden a mano vale hasta el siguiente cambio. Los sitios son `.cuerda`, `.fuego` y `.freno`.
Entre jugadores viaja un dato por orden (prefijo `f`), como las puertas. Lo íntimo va detrás de puerta o cortina: lo cuida `expuestos` en `tests/ayuda/casas.cjs`, y `estorbos` cuida que cada mueble se pueda usar.
El campanario de Vado ya es de estos.

## Los poblados dentro del juego
Al abrir un HEX del mapa de viaje que tiene villa, pueblo, puerto o ciudad, `hexPlace` pregunta a `FHMundoPobladoSitio.busca` y el lugar sale del motor de poblados. Las fortalezas y los lugares hechos a mano no cambian.
- **Un solo lugar:** todas las casillas de una ciudad son un lugar, cada casilla es un distrito con su nombre, y se pasa de una a otra caminando, sin pantalla de carga.
- **Por vista:** `fh-mundo-poblado-obrero.js` traza el poblado y levanta cada pieza en otro hilo; `vida` las pide hasta 74 m hacia donde miras y 42 m atrás, y las suelta al alejarte. El interior de una casa llega a 24 m. `place.levanta` y `place.tumba` las ponen y quitan; `view.suma` y `view.quita` las dibujan.
- **`land.porVista`:** la memoria de lo visto, el techo y el suelo siguen al jugador en una ventana de 256 m. Sirve para cualquier lugar grande. `land.malla: {Y, tone}` da un terreno ya calculado.
- **Abajo:** en cada registro sale «Bajar»; se camina por el drenaje y se sube por cualquier otro.
- **Gente:** `transeuntes` da cuerpo a quien el censo pone cerca a esa hora, hasta donde aguante el aparato.
- **Parques:** vienen en la tabla de gremios y los levanta `fh-mundo-parques.js`; `plan.parques` lista sus lotes.
- Falta: el rastrillo no baja solo en las ciudades, y nada de lo que pase adentro se guarda al salir (igual que en los demás HEX).

## Murallas que se recorren
`FHMundoMurallas.cerco({id, puntos, cerrada, centro, puertas: [{at, id, turno}], tipo, suelo | y, clima, pueblo})` arma la muralla sobre una línea quebrada; el trazo lo da quien llama.
- `tipo`: `piedra` (adarve a 5 m) o `empalizada` (a 3.7 m). Ancho del muro 2 m; torre de 5.2 m de lado, centrada 1.6 m hacia afuera de la línea. Deja 6.6 m libres para cada puerta (5.1 de paso) y 5.2 a cada lado para sus torres.
- Devuelve `{ok, avisos, things, puntos, ronda, puertas, torres}`. Si una puerta no cabe o una esquina hacia adentro es muy cerrada, lo dice en `avisos`: hay que mover el trazo.
- Con `suelo` sigue la pendiente: cada lienzo va parejo y los peldaños lo unen a la torre.
- El rastrillo cierra de 21:00 a 5:00 salvo `turno: false` (Vado, Beinn Odhar y las villas: solo lo baja alguien en el torno). Cerrado, se pasa por el portillo, con llave.
- Un punto de ronda con tercer número (`[x, z, 5.6]`) se pisa arriba del muro: así la guardia camina el adarve.

## Edificios militares
En `fh-mundo-edificios.js`: `cuartel`, `barracas`, `prision`, `garita`, `tiro`, `arsenal`, `alcazar` y `atalaya`; cuántos lleva cada poblado, en `fh-mundo-gremios.js`. El lote del cuartel creció a 26 x 14 por su patio.
`recinto: {lado, w, d, h, calle, cosas}` en un plano le pega un patio con muro; si no cabe en el lote se quita, y se quita su puerta. Las camas con `preso: true` no cuentan para el personal.

## Parques
`FHMundoCasas.arma({uso: 'parque', variante, frente, fondo, …})`, con `variante`: `plazuela`, `jardin`, `alameda`, `estanque` o `huerto` (`fh-mundo-parques.js`; lo más chico en que caben, en `MEDIDAS`).
Cuántos lleva cada poblado, de pueblo para arriba, en `fh-mundo-gremios.js`. Además de `things` y `puntos` devuelve `paseo` (por dónde pasear) y `marcas` (los senderos, para `land.marks`).
El nivel del suelo sale de `suelo`; con más de 14 % de pendiente contesta `{ok: false, reason: 'pendiente'}`.

## Recintos bajo tierra

`fh-mundo-recintos.js` arma criptas, sótanos de mansión y minas por semilla, cada uno en su propio mapa, como las cuevas. `place({tipo, seed, size, level, done})` da la misma ficha de lugar que `fh-mundo-cuevas`; `tipo` es `cripta`, `sotano` o `mina`. La misma semilla da el mismo mapa en todos los aparatos.

- **Módulos:** cada sala es un renglón de `MODULOS` con su tamaño, su altura y sus muebles. Para sumar una sala se agrega un renglón. Los muebles se miden solos; el que no cabe, tapa una puerta o cierra el paso no se pone.
- **Formas:** una sala puede llevar `dibujos`, su planta casilla por casilla (`#` es piso). `CRUCES` son los nudos de pasillo: sin gente ni marcos, de ahí salen vueltas y callejones.
- **Tamaños:** chica 8 a 10 salas en 2 pisos; mediana 12 a 16 en 2 o 3; grande 18 a 24 en 3 o 4. Los cruces no cuentan como sala.
- **La cámara:** se queda adentro. Las piezas con `obra: true` (muros, techos, dinteles) la detienen, y no hay corte de casa de muñecas.
- **Plano:** con `cartografia` en la mochila, `fh-mundo-plano.js` dibuja las salas que pisas y cada pasillo hasta donde lo caminaste. Se guarda en `lumen.planos`.
- **Quién vive ahí:** `QUIEN` pesa los renglones de `fh-mundo-encuentros` por lugar y por nivel.
- **Cómo se entra:** un HEX con `lugar.cueva = {seed, tipo, at, out, yaw}` abre su recinto; sin `tipo`, su cueva. Todavía ningún HEX lleva `tipo`: que salgan solos en el mundo queda para después.
- **Trampas:** `fh-mundo-trampas.js`. El mapa dice dónde van (`cave.traps`) y ese archivo dice qué pasa. En todos: `losa`, `dardos`, `reja` y `aguja` (en un cofre), más las `fosa` del trazo. Cripta: `hoja`, `techo` y `gas`. Sótano: `runa` y `podrido`. Mina: `derrumbe` y `vagoneta`. Salen unas 6, 10 o 14 según el tamaño, sin contar fosas. Se notan con Percepción pasiva y se desarman con el botón de acción. De las que avisan (techo, derrumbe, vagoneta, gas, podrido) uno se salva corriendo. La reja caída se levanta con Atletismo CD 12, las veces que haga falta. Cada aparato lleva sus trampas: en una partida juntos todavía no se comparten.
- **Fosas:** solo donde hay un piso abajo. La casilla cae al piso siguiente y de ahí un túnel lleva a una sala; la sala de arriba siempre se cruza sin pisarla.
- **Llave:** la última sala está cerrada (`cave.llave`). La trae quien manda en otra sala, de otro piso si se puede (en una cripta, siempre un zombi, una momia, un ghoul o un esqueleto), y esa persona lleva `trae: ['llave']`. Al registrar su cuerpo se llama `trampas.tomaLlave()`. Mientras `combate.registrable(id)` no exista o diga que no, la llave queda en el piso junto a donde estaba, así que no se pierde al recargar. También se puede forzar la puerta, CD 22.
- **Muertos:** esqueleto, zombi, ghoul y momia usan el cuerpo y la ficha del Motor de personajes (`juego/personajes/motor/fichas.js`, SRD 5.2.1). En `fh-mundo-duelo.js`: `weak` duele el doble, `immune` no hace nada, `grit` es la fortaleza de muerto viviente. Estados de la pelea: `held` (la garra del ghoul paraliza un turno; no a los elfos), `afraid` (la mirada de la momia) y `cursed` (su puño: no se recuperan PG). En el manual la maldición pide un conjuro; aquí se quita al dormir la noche, porque todavía no hay quien la quite. El renglón `momias` lleva `bajo: true`: solo sale en recintos, no en cuevas.
- **Peso para el teléfono:** las peñas de los muros y el escombro usan `bulto` y `guijarro`, de 16 caras en vez de 68.
- **Pruebas:** `node tools/recintos-test.cjs [semillas] [primera] [tipo] [con cuerpo]`. La página de muestra se arma con `node tools/armar-prueba-recintos.cjs <carpeta>`.

## Si una versión nueva llega a medias
`fh-mundo-arranque.js` va primero: si falta un archivo o no hay primer cuadro, avisa «Lumen se está actualizando», lo vuelve a pedir y recarga hasta tres veces.

## Qué edificios lleva cada poblado
`FHMundoGremios.kit({tipo, gente, seed, clima, mar, agua})` dice qué edificios de oficio y especiales levantar. La tabla `EDIFICIOS` es la única fuente: cambiar un número ahí basta.

```js
const k = FHMundoGremios.kit({tipo: 'villa', gente: 320, seed: 7, clima: 'nieve', agua: true});
for (const e of k.edificios) { // {id, n, de, nombre, variante, uso, oficio, tam, duerme, gente, lote: [frente, fondo], sitio, cerca, lejos}
  const q = FHMundoCasas.arma({id: e.id + e.n, uso: e.uso, oficio: e.oficio, variante: e.variante, tam: e.tam, duerme: e.duerme, frente: e.lote[0], fondo: e.lote[1], seed, x, z, yaw, suelo, clima, pueblo});
}
// k.hay: cuántos de cada uno · k.servicios: lo que ofrece el poblado · k.aparte: cuánta gente trabaja ahí y necesita casa en otro lado
```

- **Tipos:** `hamlet`, `villa`, `puerto`, `pueblo`, `ciudad_chica`, `ciudad_grande`, `metropolis`. Cada edificio lleva por tipo `{cien, min, max}`: de cada 100 poblados, cuántos lo tienen, y lo menos y lo más que habrá. Entre esos dos manda la gente: uno por cada `cada` personas.
- **Dónde duerme:** `arriba`, `atras` (un cuarto del mismo edificio), `turno` (guardia y enfermos) o `aparte` (vive en otra casa). `duerme(id, tipo)` da el que toca en cada poblado.
- **Quién trabaja:** `gente` (cuántos), `horario` `{abre, cierra, ronda}` en horas de 24 (`ronda`: turnos todo el día) y `puestos`, los sitios donde se paran: están en `puntos` de la casa como `<id>.<puesto>`. Las camas de quien duerme ahí van en la misma casa; los de `aparte` se reparten en casas cercanas.
- **Dónde va:** `cerca` y `lejos`, por orden de importancia. `sitio: 'tienda'` cabe en el bajo de una casa de la calle; `'propio'` pide lote.
- Un edificio nuevo en la tabla no cambia el sorteo de los demás.

## El motor de casas
`FHMundoCasas.arma({...})` da una casa completa desde su semilla. La misma semilla da la misma casa en cualquier aparato.

```js
const q = FHMundoCasas.arma({id: 'casa-7', seed: 41, uso: 'casa', tam: 'mediana', clima: 'nieve', pueblo: 'loma-fria', n: 7,
  x, z, yaw, frente: 9, fondo: 8, suelo: (x, z) => land.ground(x, z).y});
if (q.ok) things.push(...q.things); // fichas `casa` normales: fh-mundo-lugar las levanta con puertas, camas, escaleras y colisiones
```

- **uso:** `casa`, `alta` (dos pisos), `rica`, `hilera` (de ciudad, 2 a 4 pisos), `granja` (con granero pegado), `tienda`, `taller`, `almacen`, `granero`, `establo`, `posada`. **tam:** `chica`, `mediana`, `grande`.
- **clima:** `nieve`, `templado`, `calor`, `costa`. **cultura** (si no va con el clima): `norte`, `vega`, `llano`, `costa`. **pueblo:** el mismo texto en todas las casas de un lugar, para que se parezcan; **n:** su número ahí, para que la de junto salga distinta.
- **Lote:** la puerta mira hacia +z girado `yaw`. `frente` y `fondo` son lo más que cabe; si el plano no cabe, baja a uno menor. `huella.x` y `huella.z` dicen cuánto ocupa, con alero y frente.
- **Pegadas:** `pegada: [1, 3]` quita ventanas y alero de ese lado (1, el de +x; 3, el de −x). `pisos` manda en `hilera`; `negocio` es lo que vende el mostrador.
- **Pendiente:** con `suelo`, el piso queda al ras de lo más alto, el pie baja hasta lo más bajo y la puerta lleva peldaños. Más de 1.9 m de desnivel: `{ok: false, reason: 'pendiente'}`.
- **Rutinas:** `puntos` trae los sitios (`<id>.agua`, `<id>.mostrador`, `<id>.frente`); en un establo, `<id>.pesebre1…`, `<id>.comedero1…` y `<id>.entrada` (`lugares`: cuántos animales). `camas` y `puerta` completan la ficha.
- **Edificios:** `uso` también es `herreria` (oficio `armero`), `panaderia`, `molino` (variante `viento` o `agua`), `herbolario`, `hospital`, `banos`, `obrador` (oficio `sastre`, `zapatero`, `orfebre`, `cerero`, `escribano`, `carnicero`, `carpintero`, `tonelero`, `alfarero`, `cantero`, `curtidor`), `cuartel`, `concejo` (oficio `gremio` o `aduana`), `academia`, `mercado` (oficio `pescado`), `ermita`, `capilla`, `iglesia`, `catedral`, `cementerio` (variante `campo`, `muro` o `criptas`) y `faro`. `duerme`: `arriba`, `atras` o `aparte`. `things` trae además el patio, las torres y las tumbas; en un cementerio sin casita, `casa` es `null`. Con `frente` y `fondo`, el edificio se recorre para que su patio quepa en el lote. Entre casas pegadas, un taller que no cabe pasa a `hilera` con su letrero.
- **Una casa que ya existe:** `viste(ficha, {clima, pueblo, n})` cambia muros, techo y adornos sin mover puertas, camas ni sitios. Sin `traje`, la casa se dibuja como antes.

## Trazar un poblado
```js
const plan = FHMundoPoblado.plan({type: 'ciudad_chica', seed: 7, terrain: {ground: (x, z) => ({y}), water: (x, z) => nivel, flow}, cells, roads, climate: 'templado'});
for (const L of plan.lots) { const q = FHMundoPoblado.raise(plan, L, FHMundoCasas, (x, z) => y); if (q?.ok) things.push(...q.things); }
```
- Los edificios de oficio salen de `fh-mundo-gremios`; cada lote trae `use`, `oficio`, `horario`, `puestos`, `gente` y `duerme`. Pozo, puesto de guardia, teatro y astillero no los hace el motor de casas: `raise` da `null`.
- Un lote con `fall` mayor de 1.7 m se levanta sobre su terraza: el terreno de ese lote se empareja a `L.y`.
- Prueba: `node tools/poblados-test.cjs [semillas] [tipo] [todo]`. Muestra: `node juego/mundo/herramientas/muestra-poblados/armar.cjs <carpeta>`.

## La gente de un poblado
```js
const censo = FHMundoCenso.create(plan); censo.apunta(700); // de a poco, hasta que dé 1
censo.donde(i, minuto);                 // {act, at, rumbo, anda, dentro}: el punto exacto, sin simular
censo.alrededor(x, z, 150, minuto, 200); // quién está en la calle cerca de ti
```
- **Tres tamaños:** dato (todos, siempre), figura (quien anda en la calle y cae en tu vista) y persona (los más cercanos, los que diga `FHMundoGentio.aforo`). Al acercarse, el cuerpo entra donde `donde()` dice, a medio camino o a medio trabajo.
- Es una cuenta, no una simulación: misma semilla y misma hora, mismo lugar en todos los aparatos. Si una pelea o un trato saca a alguien de su día, manda el cuerpo que lleva quien tiene la partida, y al soltarlo vuelve a su renglón.
- `persona(i)`: edad, oficio, casa, lote donde trabaja y turno. `dia(i)`: su día, con los actos de `fh-mundo-rutina`.

## Cargar por vista
```js
const v = FHMundoCampoVision.create(); v.relieve(FHMundoCampoVision.deLugar(place)); // o relieve({caja, suelo, solidos, puntas})
if (v.mira({ojo, yaw, fov, aspect, alto, paso})) for (const [cuadro, [nivel, lejos, enfrente]] of v.want) …
v.enCono(x, z); v.asoma(ojo, x, y, z); // para gente y cosas que se mueven
```
Solo decide lo que dibuja ese aparato. Peleas, animales, GOAP y rutinas son de quien lleva la partida y nunca se apagan por aquí.

## Nada flota

`FHMundoPoblado.raise(plan, lote, FHMundoCasas, suelo)` asienta cada casa: el piso queda al ras del punto más alto, el cimiento (`hondo`) baja hasta el más hondo y devuelve `baja(x, z)`, que se pasa a `FHMundoLugar.house` para que la puerta lleve peldaños hasta la tierra. `suelo` debe ser la misma malla que se dibuja y se pisa: con dos suelos distintos algo queda en el aire.

`fh-mundo-silueta.js` da la misma casa en pocas piezas, para lejos: `FHMundoSilueta.casa(t, {nivel})` y `grandes(things, FHMundoLugar)` para torres y campanarios. Así la casa no cambia de forma ni de color al acercarse. Lo cuida `tests/mundo-poblado-asiento.test.cjs`.

## Bajo la calle

`fh-mundo-drenaje.js` vuelve caminable el drenaje del plano, solo en ciudad chica, ciudad grande y metrópolis: `FHMundoDrenaje.create(plan, {suelo, agua})`. Colectores donde se va de pie, ramales, pasos angostos donde hay que agacharse, una cámara con registro en cada cruce, gradas donde la calle cae y bocas al río o al mar. `cerca(x, z, metros)` dice qué se alcanza andando por los túneles: es lo único que hay que cargar abajo. Sale igual para todos con la misma semilla. Lo cuida `tests/mundo-drenaje.test.cjs`.

dibuja como antes.

## Pelear con quien no era enemigo

Antes de lanzar en pelea se apunta: el círculo, abanico o línea se dibuja en el suelo, dice a quién alcanza (tú incluido) y se mueve tocando; lo de un solo blanco se apunta como un ataque a distancia.

**Caer y morir** (`fh-mundo-duelo`, igual para cualquiera): a 0 PG se cae inconsciente; si el daño que sobra iguala el máximo, muere. Inconsciente tira salvaciones contra la muerte (tres bien: estable; tres mal: muere; 20: se levanta) o lo estabilizan con Medicina CD 10, en su turno o a su lado fuera de pelea. El cuerpo cae como muñeco de trapo (`fh-mundo-trapo`). En poblado, matar se apunta como delito mayor.

Golpear o hechizar a una persona pregunta primero («Mejor no» queda bajo el dedo). Si atacas, empieza una riña por turnos (`combate.brawl`): se puede guardar el arma o alejarse, y se puede matar (abajo, «Caer y morir»). En poblado (`map.city`) responde `fh-mundo-alarma` y el delito se guarda en `fh-mundo-ley`; fuera de poblado no llega nadie.
