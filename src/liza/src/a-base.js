'use strict';
/* ============================================================
   LIZA. Duelo medieval en primera persona.
   Ejes locales de cada luchador: x = su derecha, y = arriba, z = adelante.
   ============================================================ */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const $ = s => document.querySelector(s);
const UP = V(0, 1, 0);

/* ---------- Datos: armas, armaduras, rivales ---------- */
const WEAPONS = {
  garrote:  { name: 'Garrote', len: .72, mass: .60, quick: 18, cut: 0,   pierce: .05, blunt: 1.0, note: 'Pesado y romo. Abolla lo que no puede cortar.' },
  mellada:  { name: 'Espada mellada', len: .86, mass: .36, quick: 24, cut: .8, pierce: .8, blunt: .35, note: 'Fue buena hace tres dueños.' },
  bracamarte:{ name: 'Bracamarte', len: .80, mass: .46, quick: 22, cut: 1.25, pierce: .45, blunt: .45, note: 'Un solo filo, ancho. Abre gambesones.' },
  armas:    { name: 'Espada de armas', len: .92, mass: .38, quick: 26, cut: 1.0, pierce: 1.1, blunt: .4, note: 'Rápida y con buena punta.' },
  maza:     { name: 'Maza de aletas', len: .70, mass: .78, quick: 18, cut: .05, pierce: .1, blunt: 1.7, note: 'Hecha para quien viste acero.' },
  mandoble: { name: 'Espada larga', len: 1.10, mass: .52, quick: 23, cut: 1.25, pierce: 1.3, blunt: .55, two: true, note: 'A dos manos. La reina de la media espada.' },
};
const MATS = { // factor que deja pasar cada material
  piel:  { cut: 1.0, pierce: 1.0, blunt: 1.0,  metal: false },
  paño:  { cut: .9,  pierce: .95, blunt: .95,  metal: false },
  acolchado: { cut: .38, pierce: .65, blunt: .6, metal: false },
  malla: { cut: .10, pierce: .45, blunt: .72, metal: true },
  placa: { cut: .03, pierce: .10, blunt: .42, metal: true },
};
const GEAR = {
  nada:       { name: 'Nada', slot: null, tier: 0 },
  cofia:      { name: 'Cofia acolchada', slot: 'head', tier: 1, note: 'Amortigua golpes en la cabeza.' },
  capelina:   { name: 'Capelina', slot: 'head', tier: 2, note: 'Ala de acero. Protege de los tajos altos.' },
  yelmo:      { name: 'Gran yelmo', slot: 'head', tier: 3, note: 'Cabeza y cuello cubiertos. Verás por una ranura.' },
  camisa:     { name: 'Camisa', slot: 'body', tier: 0 },
  gambeson:   { name: 'Gambesón', slot: 'body', tier: 1, note: 'Lino en veinte capas. Frena el filo.' },
  malla:      { name: 'Cota de malla', slot: 'body', tier: 2, note: 'El filo resbala. La punta y la maza no.' },
  coraza:     { name: 'Coraza', slot: 'body', tier: 3, note: 'Placa en el pecho, malla en el vientre.' },
  guanteletes:{ name: 'Guanteletes', slot: 'arms', tier: 2, note: 'Tus manos y brazos dejan de ser el blanco fácil.' },
  grebas:     { name: 'Grebas', slot: 'legs', tier: 2, note: 'Acero de la rodilla para abajo.' },
};
const ZONES = {
  cabeza:   { name: 'la cabeza', hp: 55, vital: 1.7 },
  cuello:   { name: 'el cuello', hp: 30, vital: 2.4 },
  pecho:    { name: 'el pecho', hp: 90, vital: 1.15 },
  vientre:  { name: 'el vientre', hp: 75, vital: 1.25 },
  brazoD:   { name: 'el brazo derecho', hp: 48, vital: .5 },
  brazoI:   { name: 'el brazo izquierdo', hp: 48, vital: .45 },
  piernaD:  { name: 'la pierna derecha', hp: 60, vital: .6 },
  piernaI:  { name: 'la pierna izquierda', hp: 60, vital: .6 },
};
function armorAt(gear, zone) {
  const b = gear.body, h = gear.head;
  switch (zone) {
    case 'cabeza': return h === 'yelmo' || h === 'capelina' ? 'placa' : h === 'cofia' ? 'acolchado' : 'piel';
    case 'cuello': return h === 'yelmo' ? 'malla' : 'piel';
    case 'pecho': return { camisa: 'paño', gambeson: 'acolchado', malla: 'malla', coraza: 'placa' }[b];
    case 'vientre': return { camisa: 'paño', gambeson: 'acolchado', malla: 'malla', coraza: 'malla' }[b];
    case 'brazoD': case 'brazoI': return gear.arms === 'guanteletes' ? 'placa' : { camisa: 'paño', gambeson: 'acolchado', malla: 'malla', coraza: 'acolchado' }[b];
    default: return gear.legs === 'grebas' ? 'placa' : 'paño';
  }
}
const RIVALS = [
  { name: 'Tomé', cuerpo: 'tome', title: 'porquero', says: 'Me dijeron que pagaban por pegar.', skill: .0, scale: 1.0, amb: 'manana', sucio: .75, voz: .9, tint: 0x94805a, hose: 0x6e6654,
    gear: { head: 'nada', body: 'camisa', arms: 'nada', legs: 'nada' }, weapon: 'garrote' },
  { name: 'Bruna', cuerpo: 'bruna', title: 'tonelera', says: 'Parto duelas de roble todos los días.', skill: .16, scale: 1.05, amb: 'nublado', voz: 1.5, tint: 0x8d5a4a, hose: 0x5c5c52, hair: 0x5a2a16, bun: true,
    gear: { head: 'cofia', body: 'gambeson', arms: 'nada', legs: 'nada' }, weapon: 'bracamarte' },
  { name: 'Íñigo', cuerpo: 'inigo', title: 'arquero sin arco', says: 'Lo perdí a los dados. La espada todavía no.', skill: .32, scale: 1.0, amb: 'niebla', tint: 0x69725a, hose: 0x5b4c39,
    gear: { head: 'capelina', body: 'gambeson', arms: 'nada', legs: 'nada' }, weapon: 'armas' },
  { name: 'Fray Anselmo', cuerpo: 'fray', title: 'fraile armado', says: 'No derramo sangre. Rompo huesos.', skill: .46, scale: 1.05, amb: 'lluvia', voz: .82, tint: 0x6e5f4e, hose: 0x3b342c,
    gear: { head: 'cofia', body: 'malla', arms: 'nada', legs: 'nada' }, weapon: 'maza' },
  { name: 'Lope', cuerpo: 'lope', title: 'escudero', says: 'Si te venzo, me hacen caballero.', skill: .60, scale: 1.0, amb: 'nieve', voz: 1.12, tint: 0x466a8a, hose: 0x6b6350,
    gear: { head: 'capelina', body: 'malla', arms: 'guanteletes', legs: 'nada' }, weapon: 'mandoble' },
  { name: 'Micer Odón', cuerpo: 'odon', title: 'cobrador de peajes', says: 'Todo el que cruza, paga.', skill: .76, scale: 1.07, amb: 'noche', voz: .78, tint: 0x99392e, hose: 0x33302c,
    gear: { head: 'yelmo', body: 'coraza', arms: 'guanteletes', legs: 'nada' }, weapon: 'maza' },
  { name: 'La Condestable', cuerpo: 'condestable', title: 'dueña de la liza', says: 'Buscá las juntas. No vas a llegar.', skill: .95, scale: 1.12, amb: 'ocaso', voz: 1.42, tint: 0x3a4452, hose: 0x343a44,
    gear: { head: 'yelmo', body: 'coraza', arms: 'guanteletes', legs: 'grebas' }, weapon: 'mandoble' },
  { name: 'Bastián', cuerpo: 'tome', title: 'esquilador', says: 'Hasta el más bravo agacha la cabeza cuando oye la tijera.', skill: .08, scale: .96, amb: 'ocaso', voz: 1.09, sucio: .38, tint: 0x647978, hose: 0x533f37,
    temper: { ag: 1.15, gu: .24, fi: 0, co: .21, ne: .75 }, fav: ['derecha','derecha','reves'], stance: [.02,-.09,-.26],
    gear: { head: 'nada', body: 'camisa', arms: 'nada', legs: 'nada' }, weapon: 'bracamarte' },
  { name: 'Alda', cuerpo: 'bruna', title: 'guardia del puente', says: 'La última vez que me apuré me cosieron la ceja.', skill: .24, scale: .99, amb: 'lluvia', voz: 1.28, tint: 0x36546a, hose: 0x495653,
    temper: { ag: .76, gu: .83, fi: .17, co: .13, ne: .42 }, fav: ['estoque','estoque','reves'], stance: [-.07,.045,-.24],
    gear: { head: 'cofia', body: 'gambeson', arms: 'nada', legs: 'nada' }, weapon: 'armas' },
  { name: 'Mateu', cuerpo: 'inigo', title: 'cazador de jabalíes', says: 'Ese paso largo te va a costar una rodilla.', skill: .39, scale: 1.055, amb: 'nieve', voz: .88, tint: 0xa37438, hose: 0x443139,
    temper: { ag: 1.22, gu: .43, fi: .13, co: .41, ne: .37 }, fav: ['pierna','pierna','derecha'], stance: [.015,-.13,.16],
    gear: { head: 'capelina', body: 'gambeson', arms: 'nada', legs: 'nada' }, weapon: 'bracamarte' },
  { name: 'Beltrán', cuerpo: 'fray', title: 'portador del estandarte', says: 'El baluarte cayó. La bandera volvió conmigo.', skill: .53, scale: .98, amb: 'noche', voz: 1.03, tint: 0x78414d, hose: 0x383440,
    temper: { ag: .87, gu: .86, fi: .38, co: .25, ne: .08 }, fav: ['reves','reves','estoque'], stance: [-.085,.082,-.1],
    gear: { head: 'cofia', body: 'malla', arms: 'nada', legs: 'nada' }, weapon: 'armas' },
  { name: 'Ferrán', cuerpo: 'lope', title: 'maestro de fragua', says: 'Con tres golpes le doy forma a una chapa. Contalos.', skill: .68, scale: 1.09, amb: 'manana', voz: .84, tint: 0x3c6159, hose: 0x473833,
    temper: { ag: 1.27, gu: .56, fi: .16, co: .68, ne: .16 }, fav: ['alto','alto','derecha'], stance: [.01,.11,.23],
    gear: { head: 'capelina', body: 'malla', arms: 'guanteletes', legs: 'nada' }, weapon: 'maza' },
  { name: 'La Vigía', cuerpo: 'condestable', title: 'capitana de la muralla', says: 'La Condestable me enseñó a mirar los pies. Ya sé por dónde venís.', skill: .86, scale: 1.02, amb: 'niebla', voz: 1.18, tint: 0x633040, hose: 0x534943,
    temper: { ag: .99, gu: .98, fi: .62, co: .4, ne: .07 }, fav: ['pierna','estoque','estoque'], stance: [-.068,.04,-.19],
    gear: { head: 'yelmo', body: 'coraza', arms: 'guanteletes', legs: 'grebas' }, weapon: 'armas' },
];
// Los índices históricos también identifican adversarios en Maestro y Turnos.
const TOUR = [0,7,1,8,2,9,3,10,4,11,5,12,6]


const Opc = { sangre: true, estable: false, perfil: 'auto', fov: 70, lefty: false, vol: .8 };
const hash = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
function vnoise(x, y, p) { const xi = Math.floor(x), yi = Math.floor(y), a = x - xi, b = y - yi, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), m = q => ((q % p) + p) % p; return lerp(lerp(hash(m(xi), m(yi)), hash(m(xi + 1), m(yi)), u), lerp(hash(m(xi), m(yi + 1)), hash(m(xi + 1), m(yi + 1)), u), v); }
