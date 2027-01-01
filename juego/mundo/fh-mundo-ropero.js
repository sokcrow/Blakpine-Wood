/* Lumen · mundo sin cuadrícula — el ropero: cada prenda que se compra, se guarda doblada y se pone.
 * Una prenda se escribe una sola vez aquí: su nombre, lo que cuesta, lo que ocupa doblada, cómo se dibuja en el Motor y, si está encantada, qué hace.
 * De aquí toman el mercado (fh-mundo-rutina), la mochila (fh-mundo-carga), los estantes (fh-mundo-tienda) y el clima (fh-mundo-abrigo).
 * Todo se arma con piezas que el Motor de personajes ya tiene. No se toca cuerpo ni cara: solo ropa y accesorios.
 * Encantos: capa de protección, capa y botas élficas, botas invernales, guantes de nadar y trepar y anteojos nocturnos son del manual de 2014. Los marcados «de la casa» son nuestros. */
(function (root, factory) {
  'use strict';
  const api = Object.freeze(factory());
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.FHMundoRopero = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const NONE = {type: 'ninguno'}, GOLD = '#d8b25a', on = g => !!g && !!g.type && g.type !== 'ninguno';
  // Los cinco lugares de la ropa y los cuatro de los accesorios. Una prenda por lugar.
  const WHERE = Object.freeze({cabeza: 'Cabeza', torso: 'Torso', manos: 'Manos', piernas: 'Piernas', pies: 'Pies', hombros: 'Hombros', cuello: 'Cuello', cintura: 'Cintura', cara: 'Cara'}), MAIN = Object.freeze(['cabeza', 'torso', 'manos', 'piernas', 'pies']);
  // Los adornos del Motor que ocupan cada lugar: al ponerse uno, el otro se quita.
  const ADORN = Object.freeze({cabeza: /^(corona|tiara|cinta_pelo|cofia|bonete|diadema|penacho|plumas_pelo)$/, manos: /^(guantes|manoplas|vendas|guantelete|brazales)$/, cuello: /^(medallon|llave|placa|gargantilla|cadena|collar_colmillos|collar_cuentas|gorguera|bufanda)$/, cara: /^(parche|parche_medico|venda_ojo|antifaz|mascara_\w+|lentes|aretes|aretes_barra)$/});
  const clear = (s, slot) => (s.accessories || []).filter(a => !ADORN[slot].test(a.type));
  // Bajo una armadura de placas o malla solo caben camisa y calzas; el peto se queda.
  const plated = s => !!s.armor?.chest && !/^(ninguno|correas)$/.test(s.armor.chest);

  // ---- maneras de vestir. Cada una recibe la ficha y dice qué le cambia.
  const cloth = (type, color, color2, more) => ({type, color, color2, pattern: 'liso', ...more});
  const top = (t, vest = NONE) => s => ({top: t, ...(!plated(s) && {dress: NONE, vest, ...(s.dress && on(s.dress) && !on(s.bottom) && {bottom: cloth('ajustado', '#4a4038', '#555555')})})});
  const gown = (type, color, color2, color3, more) => s => ({dress: cloth(type, color, color2, {color3, sleeve: 'auto', ...more}), vest: NONE, ...(/sobrevesta|faldon/.test(s.over?.type || '') && {over: NONE})});
  const low = (b, more = {legwear: NONE}) => s => ({bottom: plated(s) && /falda|short/.test(b.type) ? {...b, type: 'ajustado'} : b, ...more, ...(s.armor?.legs === 'pieles' && {armor: {...s.armor, legs: 'ninguno'}})});
  const shoe = (type, color, color2) => () => ({shoes: {type, color, color2}, ...(type === 'sandalias' && {legwear: NONE})});
  const adorn = (slot, type, color, color2, more) => s => ({accessories: [{type, color, color2, ...more}, ...clear(s, slot)].slice(0, 5), ...(slot === 'cabeza' && s.armor && {armor: {...s.armor, helmet: 'ninguno'}})});
  // El casco se pinta con los colores de la armadura: sin ella, con los suyos.
  const hat = (helmet, color, color2, color3 = GOLD) => s => { const a = s.armor || {}, bare = !['chest', 'shoulders', 'arms', 'legs', 'hips'].some(k => a[k] && a[k] !== 'ninguno'); return {armor: {...a, helmet, ...(bare && {color, color2, color3})}, accessories: clear(s, 'cabeza')}; };
  const cape = (kind, color, color2, lining = '#33261c') => s => ({outer: {type: 'capa', cape: kind, color, color2, lining}, ...(/esclavina|medio_manto|cuello_piel/.test(s.over?.type || '') && {over: NONE})});
  const over = (type, color, color2, color3 = color2, more) => s => ({over: cloth(type, color, color2, {color3, belt: '#4a3020', emblem: 'ninguno', hem: 'liso', side: 'izquierdo', ...more}), ...(on(s.outer) && {outer: NONE})});
  // Abrigos cerrados, con mangas y forro. El peto queda tapado: deja de verse, no de proteger. band: botones y broches.
  const coat = (type, color, color2, band) => s => ({outer: cloth(type, color, color2, {lining: color2, band}), ...(on(s.over) && {over: NONE}), ...(plated(s) && {armor: {...s.armor, chest: 'ninguno', shoulders: 'ninguno', hips: 'ninguno'}, ...(!on(s.top) && {top: cloth('camisa', '#d8cdb4', '#6a4630', {sleeve: 'recta', neck: 'camisa'})})})});
  const waist = (type, color, color2) => () => ({waist: {type, color, color2}});
  const sash = {sleeve: 'recta', neck: 'v'};

  /* Solo se usa lo que el candado del Motor deja pasar (personajes/candado.js): lo demás no se dibuja.
     [lugar, nombre, precio en cobres, ancho, alto, libras, texto, figura doblada, color, color2, cómo viste, qué gana, encanto] */
  const L = {
    // cabeza
    cofia: ['cabeza', 'Cofia de lino', 10, 1, 1, .3, 'Recoge el pelo y no estorba.', 'gorro', '#efe6d2', '#c9b88f', adorn('cabeza', 'cofia', '#efe6d2', '#c9b88f'), 'Ligera'],
    cinta: ['cabeza', 'Cinta de lana', 40, 1, 1, .3, 'Tejido grueso. Las orejas lo agradecen.', 'cinta', '#7a2f3a', '#d8cdb4', adorn('cabeza', 'cinta_pelo', '#7a2f3a', '#d8cdb4'), 'Abriga las orejas'],
    diadema: ['cabeza', 'Diadema', 300, 1, 1, .2, 'De latón, para los días de fiesta.', 'aro', '#e0b04a', '#7a2f3a', adorn('cabeza', 'diadema', '#e0b04a', '#7a2f3a'), 'De fiesta'],
    plumas: ['cabeza', 'Plumas de cuervo', 60, 1, 1, .1, 'Se amarran al pelo. Cada pueblo les da su sentido.', 'plumas', '#2b2a3a', '#b5413a', adorn('cabeza', 'plumas_pelo', '#2b2a3a', '#b5413a'), 'De viaje'],
    caperuza: ['cabeza', 'Caperuza de lana', 60, 2, 1, 1, 'Cubre cabeza y cuello.', 'gorro', '#5a6b43', '#3a4630', hat('capucha', '#5a6b43', '#3a4630'), 'Abriga la cabeza'],
    gorro_lana: ['cabeza', 'Gorro de lana', 40, 1, 1, .3, 'Tejido, con vuelta sobre las orejas.', 'gorro', '#7a3a34', '#d8cdb4', hat('gorro_lana', '#7a3a34', '#d8cdb4', '#d8cdb4'), 'Abriga la cabeza'],
    gorro_piel: ['cabeza', 'Gorro de piel', 300, 2, 1, 1, 'Paño arriba y piel alrededor.', 'gorro', '#7a2f35', '#8a6a4a', hat('gorro_piel', '#7a2f35', '#8a6a4a', '#d8b25a'), 'Abriga mucho la cabeza'],
    capucha_piel: ['cabeza', 'Capucha forrada', 350, 2, 2, 2, 'La orilla de piel corta el viento en la cara.', 'gorro', '#5b6b52', '#d9c7a6', hat('capucha_piel', '#5b6b52', '#d9c7a6', '#5a3d2c'), 'Abriga cabeza y cuello'],
    sombrero: ['cabeza', 'Sombrero de ala ancha', 100, 2, 2, 1, 'De fieltro y con punta. Da su propia sombra.', 'sombrero', '#4b3f63', GOLD, hat('sombrero_mago', '#4b3f63', '#2b2240'), 'Da sombra'],
    capellina: ['casco', 'Capellina', 500, 2, 2, 4, 'Casco de ala: para la lluvia de flechas y la del cielo.', 'casco', '#aeb4ba', '#5a3d2c', hat('capellina', '#aeb4ba', '#5a3d2c'), 'Da sombra'],
    casco_nasal: ['casco', 'Casco nasal', 300, 2, 2, 4, 'De una pieza, con guarda en la nariz.', 'casco', '#9aa2a8', '#5a3d2c', hat('nasal', '#9aa2a8', '#5a3d2c'), 'De batalla'],
    tiara: ['cabeza', 'Tiara de plata', 2500, 1, 1, .3, 'Fina. Se nota cuando entras a un salón.', 'aro', '#dfe3e8', '#7fb0cf', adorn('cabeza', 'tiara', '#dfe3e8', '#7fb0cf'), 'De gala'],
    // torso
    camisa: ['torso', 'Camisa de lino', 50, 2, 2, 1, 'Fresca y fácil de lavar.', 'camisa', '#e9dfc8', '#8a6a41', top(cloth('camisa', '#e9dfc8', '#8a6a41', sash)), 'Ligera'],
    sin_mangas: ['torso', 'Camisa sin mangas', 30, 2, 1, .5, 'Brazos libres para el trabajo y el calor.', 'camisa', '#b5654a', '#7a3f2c', top(cloth('sin_mangas', '#b5654a', '#7a3f2c', {sleeve: 'ninguna', neck: 'redondo'})), 'Fresca'],
    sueter: ['torso', 'Suéter de lana', 150, 2, 2, 3, 'De cuello alto. Pica un poco y calienta mucho.', 'camisa', '#3f5a6a', '#d8cdb4', top(cloth('sueter', '#3f5a6a', '#d8cdb4', {sleeve: 'recta', neck: 'alto'})), 'Abriga el pecho'],
    sobretunica: ['torso', 'Sobretúnica forrada', 250, 2, 2, 4, 'Dos telas y borra de lana en medio.', 'camisa', '#7a5a3a', '#c9b48c', top(cloth('camisa', '#d8cdb4', '#7a5a3a', {sleeve: 'recta', neck: 'alto'}), cloth('sobretunica', '#7a5a3a', '#c9b48c')), 'Abriga sin estorbar'],
    jubon: ['torso', 'Jubón', 300, 2, 2, 2, 'Ceñido y con botones. De ciudad.', 'camisa', '#7d2430', GOLD, top(cloth('camisa', '#efe6d2', '#7d2430', {sleeve: 'recta', neck: 'camisa'}), cloth('jubon', '#7d2430', GOLD)), 'De ciudad'],
    coleto: ['torso', 'Coleto de cuero', 400, 2, 2, 5, 'Cuero curtido sobre camisa remangada.', 'camisa', '#6a4630', '#c9a05a', top(cloth('camisa', '#d8cdb4', '#6a4630', {sleeve: 'remangada', neck: 'camisa_abierta'}), cloth('coleto', '#6a4630', '#d8cdb4')), 'De camino'],
    casaca: ['torso', 'Casaca cruzada', 200, 2, 2, 2, 'Se cruza al frente y se amarra.', 'camisa', '#4a6b5a', GOLD, top(cloth('cruzada', '#4a6b5a', GOLD, {sleeve: 'holgada', neck: 'v'})), 'Holgada'],
    tunica: ['torso', 'Túnica', 150, 2, 2, 2, 'Hasta la rodilla, con ribete.', 'vestido', '#4f6f9a', '#efe6d2', gown('tunica', '#4f6f9a', '#efe6d2', GOLD), 'De una pieza'],
    vestido: ['torso', 'Vestido de campo', 200, 2, 2, 3, 'Con corpiño y falda amplia.', 'vestido', '#5a7a4a', '#efe6d2', gown('campesina', '#5a7a4a', '#efe6d2', '#a8622f'), 'De una pieza'],
    habito: ['torso', 'Hábito de lana', 100, 2, 2, 4, 'Pesado y sin adornos. Lo que cubre, lo calienta.', 'vestido', '#6b5442', '#4f3826', gown('habito', '#6b5442', '#8a6a3a', '#4f3826'), 'De una pieza'],
    sayo_piel: ['torso', 'Sayo de pieles', 700, 2, 2, 6, 'Piel por fuera y por dentro.', 'vestido', '#8a6a4a', '#d8dadd', gown('pieles', '#8a6a4a', '#4a3020', '#d8dadd'), 'Muy abrigador'],
    toga: ['torso', 'Toga bordada', 1500, 2, 2, 4, 'Seda gruesa con hilo de oro.', 'vestido', '#3b2f6b', GOLD, gown('hechicero', '#3b2f6b', '#8a7ac0', GOLD, {pattern: 'estrellas'}), 'De estudio'],
    corte: ['torso', 'Traje de corte', 3000, 2, 2, 4, 'Terciopelo. No es para lodo.', 'vestido', '#6a1f3a', GOLD, gown('corte', '#6a1f3a', '#efe6d2', GOLD), 'De gala'],
    // piernas
    calzas: ['piernas', 'Calzas', 40, 2, 1, .5, 'Ajustadas: no se atoran en nada.', 'pantalon', '#3b4a63', '#24303f', low(cloth('ajustado', '#3b4a63', '#24303f')), 'Ligeras'],
    pantalon: ['piernas', 'Pantalón de trabajo', 50, 2, 2, 1, 'Recto y resistente.', 'pantalon', '#6b5442', '#4a3a2c', low(cloth('recto', '#6b5442', '#4a3a2c')), 'Aguanta todo'],
    bombachos: ['piernas', 'Bombachos', 80, 2, 2, 1, 'Anchos y frescos.', 'pantalon', '#a34a3e', '#d8b98a', low(cloth('holgado', '#a34a3e', '#d8b98a')), 'Holgados'],
    calzon: ['piernas', 'Calzón corto', 30, 2, 1, .5, 'Arriba de la rodilla.', 'pantalon', '#b8a98a', '#6b5442', low(cloth('short', '#b8a98a', '#6b5442')), 'Fresco'],
    calzas_piel: ['piernas', 'Perneras de piel', 400, 2, 2, 4, 'Calzas forradas y piel amarrada a la pierna.', 'pantalon', '#6a5038', '#d8dadd', s => ({bottom: cloth('ajustado', '#4a3a2c', '#33261c'), legwear: {type: 'vendas_pierna', color: '#8a7a62'}, ...(!plated(s) && {armor: {...s.armor, legs: 'pieles', ...((s.armor?.helmet || 'ninguno') === 'ninguno' && {color: '#8a6a4a', color2: '#3a2519', color3: '#d8dadd'})}})}), 'Abrigan las piernas'],
    falda: ['piernas', 'Falda', 60, 2, 1, 1, 'A media pierna, con vuelo.', 'falda', '#7a3f5a', '#d8b98a', low(cloth('falda_media', '#7a3f5a', '#d8b98a')), 'Fresca'],
    falda_larga: ['piernas', 'Falda larga', 100, 2, 2, 2, 'De paño, hasta el tobillo.', 'falda', '#4a5a6b', '#efe6d2', low(cloth('falda_larga', '#4a5a6b', '#efe6d2')), 'De paño'],
    // manos
    guantes: ['manos', 'Guantes forrados', 100, 1, 1, .5, 'Por fuera cuero, por dentro lana. Agarran aunque haya hielo.', 'guantes', '#6f4e36', '#ece6da', adorn('manos', 'guantes', '#5a4030', '#d8cdb4'), 'Lo mojado y el hielo no estorban al escalar'],
    manoplas: ['manos', 'Manoplas de lana', 80, 1, 1, .5, 'Los dedos juntos se calientan entre ellos.', 'guantes', '#7a3a34', '#d8cdb4', adorn('manos', 'manoplas', '#7a3a34', '#d8cdb4'), 'Lo más tibio para las manos'],
    vendas: ['manos', 'Vendas de manos', 5, 1, 1, .2, 'Tiras de lino para nudillos y muñecas.', 'rollo', '#d8c8a0', '#a89470', adorn('manos', 'vendas', '#d8c8a0', '#a89470'), 'Ligeras'],
    brazales: ['manos', 'Brazales de cuero', 200, 1, 2, 1, 'Protegen del latigazo de la cuerda.', 'guantes', '#7a4a2c', GOLD, adorn('manos', 'brazales', '#7a4a2c', GOLD), 'De arquero'],
    // pies
    botas: ['pies', 'Botas de camino', 100, 2, 2, 3, 'Suela gruesa y caña corta.', 'botas', '#5a3d2c', '#3a2a1e', shoe('bota_medieval', '#5a3d2c', '#8a6a4a'), 'Para andar'],
    botas_altas: ['pies', 'Botas de montar', 300, 2, 2, 4, 'Hasta la rodilla. Brillan si las cuidas.', 'botas', '#4a382c', GOLD, shoe('bota_alta', '#4a382c', GOLD), 'De jinete'],
    mocasines: ['pies', 'Mocasines', 50, 2, 1, 1, 'Suaves y sin tacón.', 'zapatos', '#8a5a36', '#c9a05a', shoe('mocasin', '#8a5a36', '#c9a05a'), 'Ligeros'],
    botas_nieve: ['pies', 'Botas de nieve', 200, 2, 2, 4, 'Forradas y de suela ancha: pisan sobre la nieve, no adentro.', '', '', '', shoe('bota_piel', '#6a5038', '#d8dadd'), 'La nieve honda no te frena'],
    sandalias: ['pies', 'Sandalias', 20, 2, 1, 1, 'Cuero y aire. Para tierra caliente.', '', '', '', shoe('sandalias', '#7a5a3a', '#4a3020'), 'El calor te pega menos'],
    // hombros
    capa: ['hombros', 'Capa encerada', 300, 2, 2, 3, 'Encerada y con capucha. El agua resbala.', '', '', '', cape('capucha', '#4f5a48', '#8a6a41'), 'La lluvia no te cala'],
    manto: ['hombros', 'Manto de piel', 1000, 3, 2, 8, 'Piel de invierno, pesada. Con ella se cruza la sierra.', '', '', '', cape('piel', '#8a6a4a', '#4a3020'), 'Lo que más abriga'],
    pelliza: ['hombros', 'Pelliza', 1200, 2, 2, 8, 'Paño largo forrado de piel, con broches al frente.', 'capa', '#7a2f35', '#d9c7a6', coat('pelliza', '#7a2f35', '#d9c7a6', '#d8b25a'), 'Para el peor invierno'],
    zamarra: ['hombros', 'Zamarra', 800, 2, 2, 6, 'De borrego: el cuero afuera y la lana adentro.', 'capa', '#9a6a42', '#efe4cf', coat('zamarra', '#9a6a42', '#efe4cf', '#4a3020'), 'De pastor de sierra'],
    chaqueta_pieles: ['hombros', 'Chaqueta de pieles', 600, 2, 2, 5, 'Retazos cosidos a mano. Corta, para caminar.', 'capa', '#7d5f45', '#b79a78', coat('chaqueta_pieles', '#7d5f45', '#b79a78', '#4a3020'), 'Muy abrigadora'],
    capa_corta: ['hombros', 'Capa corta', 200, 2, 2, 2, 'Hasta la cintura. No se pisa.', 'capa', '#7d2430', GOLD, cape('corta', '#7d2430', GOLD), 'Abriga la espalda'],
    poncho: ['hombros', 'Poncho', 150, 2, 2, 3, 'Una manta con hoyo para la cabeza.', 'capa', '#a8622f', '#efe0c0', () => ({outer: cloth('poncho', '#a8622f', '#efe0c0', {pattern: 'rayas'}), over: NONE}), 'Cobija de día y de noche'],
    esclavina: ['hombros', 'Esclavina', 120, 2, 1, 1, 'Cubre hombros y pecho.', 'capa', '#4a5a6b', GOLD, over('esclavina', '#4a5a6b', GOLD, GOLD, {hem: 'picos'}), 'Cubre los hombros'],
    cuello_piel: ['hombros', 'Cuello de piel', 500, 2, 1, 3, 'De lobo. Se pone sobre lo que sea, hasta la armadura.', 'capa', '#6a5038', '#d8dadd', over('cuello_piel', '#8a6a4a', '#4a3020', '#d8dadd'), 'Muy abrigador'],
    banda: ['hombros', 'Banda', 100, 2, 1, .3, 'Cruza el pecho con los colores de alguien.', 'cinto', '#2f4f7a', GOLD, over('banda', '#2f4f7a', GOLD), 'De honor'],
    // cuello
    bufanda: ['cuello', 'Bufanda de lana', 50, 2, 1, .5, 'De lana. Tapa el cuello, que es por donde entra el frío.', '', '', '', adorn('cuello', 'bufanda', '#8c3f35', '#d8cdb4'), 'Quita algo de frío'],
    medallon: ['cuello', 'Medallón', 500, 1, 1, .2, 'De latón, con lugar para un retrato.', 'collar', '#e0b04a', '#7a2f3a', adorn('cuello', 'medallon', '#e0b04a', '#333333'), 'Un recuerdo'],
    cuentas: ['cuello', 'Collar de cuentas', 80, 1, 1, .2, 'Barro pintado y semillas.', 'collar', '#4fa08a', '#d8653a', adorn('cuello', 'collar_cuentas', '#4fa08a', '#d8653a'), 'De feria'],
    colmillos: ['cuello', 'Collar de colmillos', 200, 1, 1, .5, 'Uno por cada historia.', 'collar', '#f1e9d6', '#5a3d2c', adorn('cuello', 'collar_colmillos', '#f1e9d6', '#5a3d2c'), 'De cacería'],
    // cintura
    cinturon: ['cintura', 'Cinturón ancho', 80, 2, 1, 1, 'Dos dedos de cuero y buena hebilla.', 'cinto', '#5a3d2c', GOLD, waist('cinturon_ancho', '#5a3d2c', GOLD), 'De cuero'],
    fajin: ['cintura', 'Fajín', 60, 2, 1, .5, 'Tela enrollada, con las puntas sueltas.', 'cinto', '#b5413a', '#d8b98a', waist('fajin', '#b5413a', '#d8b98a'), 'De tela'],
    corse: ['cintura', 'Corsé de cuero', 300, 2, 1, 2, 'Ciñe y endereza.', 'cinto', '#4a2f2a', GOLD, waist('corse', '#4a2f2a', GOLD), 'Ceñido'],
    // cara
    parche: ['cara', 'Parche', 10, 1, 1, .1, 'Tapa un ojo, o finge que hace falta.', 'parche', '#2b2529', '#2b2529', adorn('cara', 'parche', '#2b2529', '#5a3d2c'), 'Da carácter'],
    aretes: ['cara', 'Aretes', 200, 1, 1, .1, 'De latón. Un par.', 'aretes', '#e0b04a', '#e0b04a', adorn('cara', 'aretes', '#e0b04a', '#e0b04a'), 'De diario'],
    // ---- encantadas. tie: piden sintonía; solo se sostienen tres a la vez
    capa_proteccion: ['hombros', 'Capa de protección', 40000, 2, 2, 2, 'El golpe que iba para ti resbala en la tela.', 'capa', '#2f4f7a', '#bfe6ff', cape('clasica', '#2f4f7a', '#bfe6ff', '#16243a'), '+1 a la armadura y a las salvaciones', {ac: 1, save: 1, tie: true}],
    capa_elfica: ['hombros', 'Capa élfica', 40000, 2, 2, 2, 'Con la capucha puesta, los ojos se te resbalan.', 'capa', '#3f6a4a', '#a9c98a', cape('capucha', '#3f6a4a', '#a9c98a', '#24402c'), 'Ventaja en Sigilo', {stealth: true, tie: true}],
    botas_elficas: ['pies', 'Botas élficas', 35000, 2, 2, 2, 'No hacen ruido ni sobre hojas secas.', 'botas', '#4a6b43', '#a9c98a', shoe('bota_alta', '#4a6b43', '#a9c98a'), 'Ventaja en Sigilo', {stealth: true}],
    botas_invierno: ['pies', 'Botas invernales', 35000, 2, 2, 4, 'La escarcha se aparta antes de que pises.', 'botas', '#7fa8c0', '#eef6fb', shoe('bota_piel', '#7fa8c0', '#eef6fb'), 'Ni nieve ni hielo te frenan, y quitan mucho frío', {snow: true, warm: .28, tie: true}],
    guantes_trepar: ['manos', 'Guantes de nadar y trepar', 30000, 1, 1, .5, 'La palma se pega a lo que toca.', 'guantes', '#3f7a7a', '#d8b25a', adorn('manos', 'guantes', '#3f7a7a', '#d8b25a'), 'Trepas y nadas sin perder velocidad', {climb: true, grip: true, tie: true}],
    anteojos_noche: ['cara', 'Anteojos nocturnos', 25000, 1, 1, .3, 'Cristal oscuro que aclara la noche.', 'anteojos', '#3a3a44', '#9fe0c0', adorn('cara', 'lentes', '#c09a52', '#9fe0c0'), 'Ves 60 pies a oscuras, en grises', {dark: 60}],
    bufanda_brasa: ['cuello', 'Bufanda de brasa', 15000, 2, 1, .5, 'Tibia al tacto. Dicen que la tejieron junto a una forja.', 'rollo', '#d8653a', '#ffd98a', adorn('cuello', 'bufanda', '#d8653a', '#ffd98a'), 'Quita mucho frío', {warm: .3, ours: true}],
    camisa_brisa: ['torso', 'Camisa de brisa', 15000, 2, 2, .5, 'Se mueve aunque no haya viento.', 'camisa', '#bfe0e6', '#5d9ab0', top(cloth('blusa', '#bfe0e6', '#5d9ab0', {sleeve: 'campana', neck: 'v'})), 'Quita mucho calor', {cool: .7, ours: true}]
  };
  // Los de 'casco' se venden y se doblan como ropa, pero se ponen con la armadura (fh-mundo-arnes).
  const PIECES = Object.freeze(Object.fromEntries(Object.entries(L).map(([id, [slot, name, cost, w, h, lb, text, fold, color, color2, look, perk, magic = null]]) => [id, Object.freeze({slot, name, cost, w, h, lb, text, fold, color, color2, look, perk, magic, icon: {cabeza: 'casco', torso: 'ropa', manos: 'guante', piernas: 'pantalon', pies: 'bota', hombros: 'capa', cuello: fold === 'collar' ? 'collar' : 'bufanda', cintura: 'cinto', cara: 'antifaz'}[slot]})])));
  // Copos y soles: lo que cada prenda ayuda contra el frío y el calor. Lo que no está aquí da 0.
  const COPOS = Object.freeze({cinta: 1, caperuza: 1, gorro_lana: 1, gorro_piel: 1, capucha_piel: 1, sueter: 1, sobretunica: 1, habito: 1, sayo_piel: 2, calzas_piel: 1, guantes: 1, manoplas: 1, botas_nieve: 1, botas_invierno: 2, capa: 1, capa_corta: 1, poncho: 1, chaqueta_pieles: 1, capa_proteccion: 1, capa_elfica: 1, cuello_piel: 1, manto: 2, pelliza: 2, zamarra: 2, bufanda: 1, bufanda_brasa: 2, guantes_trepar: 1}), SOLES = Object.freeze({sombrero: 1, sin_mangas: 1, calzon: 1, falda: 1, sandalias: 1, camisa_brisa: 2});
  const TIES = 3;

  // Quitar lo que hay en un lugar: así se sabe cuánto aporta, sea comprado o lo que ya traía.
  const STRIP = {cabeza: s => ({armor: {...s.armor, helmet: 'ninguno'}, accessories: clear(s, 'cabeza')}), torso: () => ({dress: NONE, top: NONE, vest: NONE}), manos: s => ({accessories: clear(s, 'manos')}), piernas: s => ({bottom: NONE, legwear: NONE, ...(s.armor?.legs === 'pieles' && {armor: {...s.armor, legs: 'ninguno'}})}), pies: () => ({shoes: {type: 'descalzo'}}), hombros: () => ({outer: NONE, over: NONE}), cuello: s => ({accessories: clear(s, 'cuello')}), cintura: () => ({waist: NONE}), cara: s => ({accessories: clear(s, 'cara')})};
  const strip = (spec, slot) => ({...spec, ...STRIP[slot](spec)});
  // ¿Trae algo ahí de lo suyo?
  const has = (s, slot) => slot === 'cabeza' ? (s.armor?.helmet || 'ninguno') !== 'ninguno' || (s.accessories || []).some(a => ADORN.cabeza.test(a.type)) : slot === 'torso' ? on(s.dress) || on(s.top) || on(s.vest) || plated(s) : slot === 'piernas' ? on(s.bottom) : slot === 'pies' ? on(s.shoes) && s.shoes.type !== 'descalzo' : slot === 'hombros' ? on(s.outer) || on(s.over) : slot === 'cintura' ? on(s.waist) : (s.accessories || []).some(a => ADORN[slot].test(a.type));

  const goods = Object.freeze(Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, Object.freeze({name: p.name, cost: p.cost, wear: true, ...(p.magic && {rare: true})})]))), things = Object.freeze(Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, [p.w, p.h, p.lb, 1, p.text]])));
  /* Lo que vende una tienda según el clima. cold y hot: 0 a 1. seed: la pieza encantada que tiene cada pueblo, siempre la misma. */
  function rack({cold = 0, hot = 0, rich = 0, seed = null} = {}) {
    const n = (v, k = 3) => Math.round(v * k), out = {botas_nieve: n(cold, 4), guantes: n(cold, 5), bufanda: n(cold, 4) + 1, manto: n(cold, 2), cinta: n(cold), manoplas: n(cold, 4), gorro_lana: n(cold, 4), gorro_piel: n(cold, 2), capucha_piel: n(cold, 2), pelliza: n(cold, 1), zamarra: n(cold, 2), chaqueta_pieles: n(cold, 2), caperuza: n(cold), sueter: n(cold), sobretunica: n(cold, 2), sayo_piel: n(cold, 1), habito: n(cold, 2), calzas_piel: n(cold, 2), cuello_piel: n(cold, 2),
      sandalias: n(hot, 5), sombrero: 1 + n(hot, 2), sin_mangas: n(hot), calzon: n(hot), falda: 1 + n(hot, 1), capa: 2, camisa: 2, pantalon: 2, calzas: 1, botas: 2, tunica: 1, vestido: 1, casaca: 1, coleto: 1, bombachos: 1, falda_larga: 1, mocasines: 1, poncho: 1, capa_corta: 1, esclavina: 1, cinturon: 1, fajin: 1, cofia: 1, vendas: 2, brazales: 1, cuentas: 1, parche: 1, aretes: 1,
      jubon: rich, corte: rich, toga: rich, botas_altas: rich, medallon: rich, tiara: rich, diadema: rich, plumas: rich, corse: rich, banda: rich, capellina: rich, casco_nasal: rich};
    if (seed !== null) { const pool = Object.keys(PIECES).filter(k => PIECES[k].magic && !(PIECES[k].magic.warm && hot > .5) && !(PIECES[k].magic.cool && cold > .5)); out[pool[Math.abs(seed) % pool.length]] = 1; }
    return Object.fromEntries(Object.entries(out).filter(e => e[1] > 0));
  }
  return {WHERE, MAIN, PIECES, COPOS, SOLES, TIES, plated, strip, has, goods, things, rack};
});
