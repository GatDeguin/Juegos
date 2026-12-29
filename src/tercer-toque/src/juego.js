import * as THREE from 'three';
import {gradas} from './grada.js'
import { Partido, SEDES, NIVEL, clamp, lerp, hyp, predecir, azar, R as RB, G } from './logica.js';
import { Cuerpo, aVector, NP, MI, MD, PI_, PD, geoCuerpo } from './cuerpo.js';
import * as Mu from './mundo.js';
import {motas,actualizarMotas} from './motas.js'
import {arena,sombrilla,horizonte} from './restinga.js'
import {vidrio,emisor} from './luminarias.js'
import {enfocar} from './aire.js'
import {iluminar} from './luces.js'
import {preparar,trasElPunto,plataforma} from './actitud.js'
import {avanzar,proyectar,encuadre} from './repeticion.js'
import { Sonido } from './sonido.js';
import { Webcam } from './webcam.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], V3 = THREE.Vector3, RAD = Math.PI / 180, esp = ms => new Promise(r => setTimeout(r, ms));
// ------------------------------------------------- datos incrustados
async function crudo(id) { const e = document.getElementById('d-' + id); const b = await (await fetch('data:;base64,' + e.textContent.trim())).arrayBuffer(); return b }
async function gun(b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() }
const TI = { uint8: Uint8Array, int8: Int8Array, uint16: Uint16Array, uint32: Uint32Array, float32: Float32Array };
async function pack(id) { const a = await gun(await crudo(id)), n = new DataView(a).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))), b = {}; for (const k in h.b) { const [o, m, t] = h.b[k]; b[k] = new TI[t](a, 4 + n + o, m) } return { meta: h.meta, b } }
const json = async id => JSON.parse(document.getElementById('d-' + id).textContent);
async function tex(id, srgb = true, rep = true) { const im = new Image(); im.src = 'data:image/webp;base64,' + document.getElementById('d-' + id).textContent.trim(); await im.decode(); const t = new THREE.Texture(im); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t }
// ------------------------------------------------- preferencias
const CLAVE = 'tercer-toque-1'; const pref = { nombre: 'VOS', numero: 7, piel: 'media', cuerpo: 'm1', kit: 0, zurdo: false, cinta: true, nivel: 0, ayuda: 1, efectos: 1, calidad: 'auto', estable: false, lento: true, vol: .8, mus: .5, sentado: false, ganadas: [], todas: false, rec: {}, tuto: false, est: {}, logros: [] }; try { Object.assign(pref, JSON.parse(localStorage.getItem(CLAVE) || '{}')) } catch { } if(!(pref.vol>0))pref.vol=.8; const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(pref)) } catch { } };
const PIEL = { clara: [.62, .36, .25], media: [.50, .27, .17], oliva: [.40, .215, .125], morena: [.25, .125, .07], oscura: [.105, .05, .03] };
const KITS = { casa: { b: '#efe6d2', s: '#8c1a2b', n: '#8c1a2b', sh: [.12, .008, .018] }, darsena: { b: '#0d5560', s: '#0a3a44', n: '#f3c64b', sh: [.004, .022, .028] }, andina: { b: '#1d2a6b', s: '#101742', n: '#ffffff', sh: [.010, .014, .060] }, playa: { b: '#f06a4d', s: '#d9502f', n: '#fff3dc', sh: [.10, .02, .012] }, playa2: { b: '#1f8f8a', s: '#157a75', n: '#fff3dc', sh: [.008, .06, .06] }, libero: { b: '#e2952a', s: '#8c1a2b', n: '#241016', sh: [.12, .008, .018] } }; const KIT_VOS = ['casa', 'darsena', 'playa', 'andina'];
function camiseta(k, num, nom, club) { const K = KITS[k], c = document.createElement('canvas'); c.width = 1024; c.height = 435; const g = c.getContext('2d'); g.scale(.5, .5); const mitad = (x, at) => { const m = x + 512; g.fillStyle = K.b; g.fillRect(x, 0, 1024, 870); g.fillStyle = K.s; g.fillRect(x, 0, 266, 870); g.fillRect(x + 758, 0, 266, 870); g.fillStyle = K.n; g.fillRect(x + 262, 0, 7, 870); g.fillRect(x + 755, 0, 7, 870); g.textAlign = 'center'; if (!at) { g.strokeStyle = K.n; g.lineWidth = 13; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(m - 150 + i * 26, 300); g.lineTo(m - 168 + i * 26, 378); g.stroke() } g.font = "900 66px Truculenta"; g.fillText(club, m, 470); g.font = "800 150px 'Saira Extra Condensed'"; g.fillText(num, m, 600) } else { g.font = "900 58px Truculenta"; g.fillText(nom, m, 272); g.font = "800 330px 'Saira Extra Condensed'"; g.fillText(num, m, 560) } }; mitad(0, 0); mitad(1024, 1); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
// ------------------------------------------------- estado general
const J = { P: null, modo: 'menu', cam: 0, dt: 0, ctl: 'mouse', pausa: false, sede: null }; const son = new Sonido(); const mouse = { x: 0, y: 0, ax: 0, ay: 0, d: false, der: false, t: 0 }, tecla = {}; let R3, img, esc, cam, W = 1, H = 1, D = {}, HU, POS = {}, comun, web, pov, eq = [], pel, red, part, conf, sol, mira3, estela, cinta, blobs, sombraMano, MD_, reloj = 0, fps = 60, marcos = [], tiempoMs = [];
const vista = { p: -4, y: 0, r: 0, sac: 0, px: 0, py: 0, pz: 1.7 };
// ------------------------------------------------- manos en espacio de cámara (los mismos valores de las capturas)
const hv = (pos, fing, palm, curl = [10, 14, 14, 16, 18], spread = 6, thumb = [0, 0], pole) => ({ pos, fing, palm, curl, spread, thumb, pole });
const esp_ = h => { const m = a => [-a[0], a[1], a[2]]; return { ...h, pos: m(h.pos), fing: m(h.fing), palm: m(h.palm), pole: h.pole && m(h.pole) } }; const par = r => ({ R: r, L: esp_(r) });
const MANOS = {
  idle: par(hv([.24, -.36, .40], [-.16, .30, .94], [-.6, -.55, .2], [14, 26, 30, 32, 34])), listo: par(hv([.23, -.25, .42], [-.18, .42, .9], [-.62, .1, .55], [10, 22, 24, 26, 28], 7)),
  rec0: par(hv([.21, -.20, .44], [-.18, -.05, .98], [-.55, .80, .05], [6, 20, 24, 28, 30])), rec: par(hv([.030, -.205, .52], [-.06, -.16, .98], [-1, .05, .1], [4, 27, 33, 37, 39])), rec2: par(hv([.030, -.14, .55], [-.06, -.02, .99], [-1, .05, .1], [4, 27, 33, 37, 39])),
  arm0: par(hv([.15, .00, .38], [-.24, .88, .36], [-.5, .1, .8], [18, 24, 22, 22, 26], 12, [-10, 0])), arm: par(hv([.135, .02, .45], [-.22, .86, .42], [-.45, 0, .85], [16, 20, 18, 18, 22], 12, [-10, 0])), arm2: par(hv([.15, .15, .50], [-.16, .90, .38], [-.35, -.25, .9], [6, 8, 8, 8, 10], 12, [-10, 0])),
  car: { L: hv([-.22, .04, .54], [.12, .72, .66], [.25, -.62, .74], [14, 8, 22, 28, 34], 6), R: hv([.42, .14, .22], [.02, .96, -.10], [-.10, .05, .98], [10, 12, 12, 14, 18], 7) }, gol: { L: hv([-.36, -.25, .34], [.45, .45, .62], [.6, -.55, -.4], [16, 26, 30, 34, 38]), R: hv([.19, .13, .52], [-.08, .84, .52], [-.08, -.52, .84], [8, 10, 9, 9, 12], 11, [-14, 0]) }, sig: { L: hv([-.33, -.33, .34], [.45, .3, .7], [.6, -.55, -.4], [16, 26, 30, 34, 38]), R: hv([.02, -.24, .50], [-.25, -.35, .9], [-.2, -.9, -.2], [10, 16, 18, 20, 24], 8) },
  blo: par(hv([.21, .04, .46], [.06, .93, .35], [-.12, -.30, .95], [4, 6, 6, 6, 8], 13, [-16, 0])), saq0: { L: hv([-.10, -.31, .50], [.10, .12, .98], [.05, .98, -.1], [10, 18, 18, 20, 24], 8), R: hv([.24, -.22, .40], [-.3, .5, .8], [-.6, -.1, .7], [10, 20, 22, 24, 26]) }, saq1: { L: hv([-.18, .02, .54], [.10, .62, .78], [.15, .78, -.60], [6, 14, 12, 14, 18], 9), R: hv([.42, .10, .28], [-.10, .97, .05], [-.30, -.05, .95], [12, 14, 14, 16, 20], 8) },
  pla: { L: hv([-.34, -.30, .30], [.1, -.2, .97], [.1, -.98, .1], [10, 14, 16, 18, 20]), R: hv([.08, -.27, .58], [-.03, -.06, 1], [0, -1, -.05], [3, 3, 3, 3, 4], 7) }, fes: par(hv([.34, .02, .46], [.05, .93, .32], [-.25, -.3, .92], [8, 12, 12, 14, 16], 12, [-10, 0]))
}; const aHV = h => { const p = h.pole || [Math.sign(h.pos[0]) * .8, -.8, -.1]; return new Float32Array([...h.pos, ...h.fing, ...h.palm, ...p, ...h.curl, h.spread, ...h.thumb]) }; const MV = Object.fromEntries(Object.entries(MANOS).map(([k, v]) => [k, { L: aHV(v.L), R: aHV(v.R) }]));
// ------------------------------------------------- arranque
async function cargar() {
  const pg = (t, k) => { $('#car-t').textContent = t; $('#car-b').style.width = k + '%' }; await document.fonts.ready; await Promise.all(["900 60px Truculenta", "800 60px 'Saira Extra Condensed'", "600 20px 'Archivo Narrow'"].map(f => document.fonts.load(f, 'AÑ7'))); pg('Preparando la cancha', 8);
  R3 = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); R3.shadowMap.enabled = true; R3.shadowMap.type = THREE.PCFShadowMap; R3.toneMapping = THREE.NoToneMapping; R3.outputColorSpace = THREE.LinearSRGBColorSpace; R3.info.autoReset = false; img = new Mu.Imagen(R3); esc = new THREE.Scene(); cam = new THREE.PerspectiveCamera(60, 1, .035, 900); cam.up.set(0, 0, 1);
  HU = await json('huesos'); const pj = await json('poses'); const def = aVector(pj.parado); for (const k in pj) POS[k] = aVector(pj[k], def); pg('Vistiendo a los equipos', 18);
  for (const k of ['pov', 'm1', 'm2', 'm3', 'm4', 'f1', 'f2', 'f3']) { D[k] = await pack('g_' + k); await esp(0) } pg('Llenando la tribuna', 42); D.gente = []; for (let i = 0; i < 12; i++) D.gente.push(await pack('p_' + i)); pg('Lustrando el piso', 52);
  D.tx = {}; for (const k of ['parquet', 'ladrillo', 'yeso', 'chapa', 'tabla', 'concreto']) D.tx[k] = await tex(k); D.tx.ojo = await tex('ojo', true, false); comun = { tDet: { value: ruido() }, tOjo: { value: D.tx.ojo } };
  pov = new Cuerpo(D.pov, HU, comun, optVos(), true); pov.st = { L: MV.idle.L.slice(), R: MV.idle.R.slice(), v: POS.base.slice() }; pov.malla.receiveShadow = true; esc.add(pov.g); eq = []; pel = new THREE.Mesh(Mu.pelotaGeo(), Mu.cueroPelota()); pel.castShadow = true; pel.receiveShadow = true; pel.matrixAutoUpdate = false; pel.frustumCulled = false; esc.add(pel); part = new Mu.Particulas(); esc.add(part.o); conf = new Mu.Confeti(); esc.add(conf.o); hacerAyudas(); sol = new THREE.DirectionalLight(0xffffff, 5); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); esc.add(sol, sol.target); web = new Webcam(async () => { const o = {}; for (const [k, i, t] of [['js', 'mpjs', 'text/javascript'], ['loader', 'mploader', 'text/javascript'], ['wasm', 'mpwasm', 'application/wasm'], ['pose', 'mppose', 'application/octet-stream']]) o[k] = new Blob([await gun(await crudo(i))], { type: t }); return o }); web.corte = () => { if (J.modo === 'juego') { pausar(true); aviso('Se desconectó la cámara. Reconectala o seguí con mouse y teclado.') } }; web.zurdo = pref.zurdo; web.sentado = pref.sentado; pg('Encendiendo las luces', 66); await ponerSede('galpon'); pg('Entrando en calor', 88); medir(); await esp(0); portada3D(); calidad(pref.calidad === 'auto' ? autoCal() : pref.calidad); try { await R3.compileAsync(esc, cam) } catch { } cuadro(performance.now()); pg('Listo', 100); await esp(60); $('#carga').classList.add('ido'); pantalla('portada'); R3.setAnimationLoop(cuadro); window.__listo = true
}
function ruido() { const n = 256, d = new Uint8Array(n * n * 4), r = azar(9), g = (k) => { const a = new Float32Array(k * k).map(() => r()); return (x, y) => { x = x / n * k; y = y / n * k; const i = x | 0, j = y | 0, u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), q = (a, b) => A[(b % k) * k + a % k]; const A = a; return lerp(lerp(q(i, j), q(i + 1, j), s), lerp(q(i, j + 1), q(i + 1, j + 1), s), t) } }, o = [8, 16, 32, 64, 128].map(g), o2 = [6, 13, 27, 55].map(g), f = g(128), f2 = g(200); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 255 * (o[0](x, y) * .5 + o[1](x, y) * .25 + o[2](x, y) * .15 + o[3](x, y) * .1); d[i + 1] = 255 * (o2[0](x, y) * .5 + o2[1](x, y) * .25 + o2[2](x, y) * .15 + o2[3](x, y) * .1); d[i + 2] = 255 * (f(x, y) * .6 + f2(x, y) * .4); d[i + 3] = 255 * r() } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }
const optVos = () => { const k = KITS[J.sede === 'playa' ? 'playa' : KIT_VOS[pref.kit]]; return { piel: PIEL[pref.piel], camiseta: camiseta(J.sede === 'playa' ? 'playa' : KIT_VOS[pref.kit], pref.numero, (pref.nombre || 'VOS').toUpperCase().slice(0, 10), SEDES[J.sede || 'galpon'].local), short: k.sh, pelo: [.03, .018, .01] } };
// ------------------------------------------------- equipos
const VIS = { vos: () => [pref.cuerpo, pref.piel, [.03, .018, .01], pref.numero, pref.nombre], soler: () => ['m4', 'media', [.05, .028, .014], 4, 'SOLER'], ibarra: () => ['f2', 'oliva', [.02, .012, .01], 11, 'IBARRA'], toro: () => ['m2', 'morena', [.02, .013, .01], 9, 'TORO'], paz: () => ['f3', 'clara', [.30, .17, .06], 14, 'PAZ', 'libero'], vera: () => ['f1', 'clara', [.12, .05, .02], 1, 'VERA'] }; const RIV = [['m4', 'clara', [.10, .045, .018], 13, 'FUNES'], ['m3', 'oscura', [.012, .009, .008], 17, 'BLANCO'], ['f3', 'media', [.05, .03, .02], 3, 'RÍOS'], ['m1', 'oliva', [.025, .015, .01], 8, 'MOLINA'], ['m2', 'media', [.06, .03, .015], 10, 'ACOSTA'], ['f2', 'oliva', [.02, .012, .01], 6, 'LUNA']];
let apariencia=''
function vestirEquipos(){
  const clave=JSON.stringify([J.sede,pref.calidad==='Eco'||J.cal==='Eco',pref.cuerpo,pref.piel,pref.numero,pref.nombre,pref.kit,pref.cinta])
  // La geometría y las texturas ya están en la GPU. Al reiniciar la misma
  // sede sólo cambian los jugadores del partido y su estado de animación.
  if(apariencia===clave&&eq.length===J.P.J.length){
    eq.forEach((c,i)=>{
      c.j=J.P.J[i]
      c.g.visible=true
      c.poner(0,0,0,c.j.e?Math.PI:0)
      c.fase=Math.random()*6
      c.ps=c._z=undefined
      c.cola.fill(0)
      c.u.uCola.value.set(0,0,0)
      c.u.uTela.value.set(0,0,0,0)
      c.u.uSudor.value=.3
      c.tela.set(0,0,0)
      c.v.set(POS.base)
      c.aplicar()
    })
    return
  }
  apariencia=clave
  eq.forEach(c => { esc.remove(c.g); c.cara?.liberar(); c.malla.material.dispose(); c.pelo?.material.dispose(); c.u.tCam.value.dispose(); c.esq.dispose() }); const S = SEDES[J.sede], pl = J.sede === 'playa', rk = pl ? 'playa2' : J.sede === 'estadio' ? 'andina' : 'darsena', lk = pl ? 'playa' : KIT_VOS[pref.kit] === rk ? 'casa' : KIT_VOS[pref.kit]; eq = J.P.J.map(j => { const [g, p, h, n, nom, k2] = j.e ? RIV[j.i] : VIS[j.id](), k = j.e ? rk : k2 || lk; const c = new Cuerpo(D[g], HU, comun, { detalle:pref.calidad!=='Eco'&&J.cal!=='Eco', modelo:g, visitante:j.e, numero:j.i, borde:KITS[k].s, piel: PIEL[p], pelo: h, short: KITS[k].sh, camiseta: camiseta(k, n, (nom || '').toUpperCase().slice(0, 10), j.e ? S.rival : S.local), zapa: pl ? [.03, .03, .035] : j.e ? [.02, .09, .10] : [.80, .78, .72], zapa2: pl ? [.05, .05, .055] : j.e ? [.85, .55, .10] : [.35, .01, .03], rod: [.02, .02, .022] }); if (pl) for (const q of [4, 7, 14]) c.u.pal.value[q].set(.03, .03, .035, .8); c.j = j; c.v.set(POS.base); c.yaw = j.e ? Math.PI : 0; c.aplicar(); esc.add(c.g); return c }); const o = optVos(); if (pov.u.tCam.value !== o.camiseta) pov.u.tCam.value?.dispose?.(); pov.u.tCam.value = o.camiseta; pov.u.pal.value[0].set(...o.piel, .45); pov.u.pal.value[2].set(...o.short, .72); pov.u.pal.value[11].set(...(pref.cinta ? [.86, .84, .78] : o.piel), .8) }
// ------------------------------------------------- sedes
const AMB = {
  galpon: { sol: [27, -78, 9.0, [1, .72, .42]], ex: 1.42, env: 1, cin: [.3, .2, .1], cout: Mu.COL.pet, mad: 1, br: .22, cielo: [.72, .95, 1.35], suma: 1, est: 1, tin: [1.03, 1, .96], cols: [Mu.COL.gr, [.32, .26, .18], [.22, .22, .22], [.06, .07, .09], [.02, .14, .16], [.45, .2, .04], [.26, .29, .34]] },
  playa: { sol: [11, -34, 13.0, [1, .55, .26]], ex: 1.18, env: .60, suma: 1, tin: [1.02, 1.01, .93], cols: [[.50, .10, .05], [.5, .43, .31], [.04, .20, .24], [.45, .28, .05], [.4, .4, .38]] },
  terraza: { sol: [58, -40, 1.9, [1, .84, .64]], ex: 1.65, env: 1.25, cin: [.40, .085, .050], cout: [.022, .060, .075], br: .16, tin: [1, 1, 1.03], cols: [[.30, .03, .04], [.05, .06, .08], [.4, .34, .25], [.03, .12, .15], [.10, .10, .11], [.42, .20, .03]] },
  estadio: { sol: [76, 20, 4.2, [1, .94, .86]], ex: 1.12, env: 1, cin: [.008, .070, .135], cout: [.115, .006, .015], br: .15, tin: [1, 1, 1.02], cols: [...Array(4).fill([.26, .012, .025]), ...Array(3).fill([.45, .39, .3]), ...Array(3).fill([.02, .035, .13]), [.05, .05, .06], [.30, .32, .36], [.35, .16, .03]] }
};
async function ponerSede(k) {
  if (J.sede === k) return; J.sede = k; const A = AMB[k], S = SEDES[k]; const viejo = J.mundo; D.s ??= {};
  if (!D.s[k]) { const w = { g: new THREE.Group(), oc: [] }, d = await pack('s_' + k), m = d.meta, b = d.b; const e = new Uint16Array(await gun(await crudo('env_' + k))), et = new THREE.DataTexture(e, 256, 128, THREE.RGBAFormat, THREE.HalfFloatType); et.mapping = THREE.EquirectangularReflectionMapping; et.magFilter = et.minFilter = THREE.LinearFilter; et.needsUpdate = true; const pm = new THREE.PMREMGenerator(R3); w.env = pm.fromEquirectangular(et).texture; et.dispose(); pm.dispose(); w.bg = new THREE.Color(...(A.cielo || [.01, .012, .022])); const add = (g, mat, c = false) => { const x = new THREE.Mesh(g, mat); x.frustumCulled = false; x.castShadow = c; w.g.add(x); return x }, at = (g, n, a, s, no) => g.setAttribute(n, new THREE.BufferAttribute(a, s, no));
    if (b.bp) { const g = new THREE.BufferGeometry(); at(g, 'position', b.bp, 3); at(g, 'normal', b.bn, 3, true); at(g, 'aL', b.bu, 2, true); at(g, 'aC', new Float32Array(b.bc), 1); add(g, Mu.materialPared(D.tx, await tex('lmw_' + k, false, false), m.wall), false) } if (b.sp) { const g = new THREE.BufferGeometry(); at(g, 'position', b.sp, 3); at(g, 'aCo', b.sc, 3, true); at(g, 'aK', new Float32Array(b.sk), 1); add(g, Mu.materialChico(D.tx, m.small), !!A.est) }
    if (b.gp) { const g = new THREE.BufferGeometry(); at(g, 'position', b.gp, 3); add(g,vidrio(g,comun.tDet)) }
    if (k !== 'playa') { const g = new THREE.BufferGeometry(), f = m.fr; at(g, 'position', new Float32Array([f[0], f[1], 0, f[2], f[1], 0, f[2], f[3], 0, f[0], f[3], 0]), 3); at(g, 'normal', new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3); g.setIndex([0, 1, 2, 0, 2, 3]); w.piso = add(g, Mu.materialPiso(D.tx, { lm: await tex('lmf_' + k, false, false), sc: m.floor, fr: f, w: S.w, l: S.l, cin: A.cin, cout: A.cout, madera: A.mad, sol: A.suma, brillo: A.br })); w.piso.receiveShadow = true }
    else w.piso=arena(b,m,S,comun.tDet,w)
    if (m.fondo) { const ft = await tex('fondo_' + k, false, false); ft.wrapS = THREE.RepeatWrapping; ft.generateMipmaps = false; ft.minFilter = THREE.LinearFilter; const cr = k === 'playa' ? 1500 / 2048 : 1240 / 2048; const g = new THREE.SphereGeometry(500, 48, 32); const x = add(g, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: ft }, k: { value: m.fondo }, cr: { value: cr } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec3 d; uniform sampler2D t; uniform float k,cr; ${horizonte} void main(){ vec3 q=normalize(d); vec2 u=vec2(.5+atan(q.x,q.y)/6.2831853,.5-asin(q.z)/3.14159265); vec3 c=${k==='playa'?'costa':'panorama'}(u); gl_FragColor=vec4(c*c*k,1.); }` })); x.renderOrder = -10; w.fondo = x }
    w.led = []; for (const q of m.img || []) { const n = q.m.split('/').pop().split('.png')[0]; if (n.startsWith('pantalla')) { w.pan ??= pantallaTV(); add(cuad(q.p), w.pan.m); continue } const id = 'im_' + n.normalize('NFD').replace(/[^\w]/g, ''); if (!document.getElementById('d-' + id)) continue; w.im ??= {}; const t = w.im[id] ??= await tex(id); const led = n.startsWith('led'), ne = n.startsWith('neon'); const x = add(cuad(q.p, q.uv), led||ne ? emisor(t,led?2.15:5,led) : new THREE.MeshBasicMaterial({ map:t, transparent:true, side:THREE.DoubleSide, color:new THREE.Color().setScalar(.16) })); if (n === 'cartel') x.material.color.setRGB(.26, .22, .18); if (led) { x.material.userData.t = t; w.led.push(t) } }
    extras(k, w, A, S); red = null; w.red = new Mu.Red(S, k === 'playa'); w.g.add(w.red.g); D.s[k] = w
  }
  const w = D.s[k]; if (viejo) esc.remove(viejo.g); esc.add(w.g); J.mundo = w; red = w.red; esc.environment = w.env; esc.environmentIntensity = A.env; esc.background = w.fondo ? null : w.bg; const [el, az, it, c] = A.sol, d = [Math.cos(el * RAD) * Math.sin(az * RAD), Math.cos(el * RAD) * Math.cos(az * RAD), Math.sin(el * RAD)]; iluminar(k); sol.color.setRGB(...c); sol.intensity = it; sol.target.position.set(0, 0, 1); sol.position.set(d[0] * 45, d[1] * 45, 1 + d[2] * 45); const q = sol.shadow.camera; q.up.set(0, 0, 1); { const f = V => { const l = Math.hypot(...V); return V.map(x => x / l) }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], zz = d, xx = f(cr([0, 0, 1], zz)), yy = cr(zz, xx), [bx, by, bz] = { galpon: [11.8, 17.9, 9], playa: [9, 12, 4.4], terraza: [9.4, 14.4, 4.6], estadio: [8.5, 14, 4.6] }[k]; let m = [1e9, -1e9, 1e9, -1e9]; for (const x of [-bx, bx]) for (const y of [-by, by]) for (const z of [-.2, bz]) { const p = [x, y, z - 1], u = p[0] * xx[0] + p[1] * xx[1] + p[2] * xx[2], v = p[0] * yy[0] + p[1] * yy[1] + p[2] * yy[2]; m = [Math.min(m[0], u), Math.max(m[1], u), Math.min(m[2], v), Math.max(m[3], v)] } q.left = m[0]; q.right = m[1]; q.bottom = m[2]; q.top = m[3] } q.near = 5; q.far = 90; q.updateProjectionMatrix(); sol.shadow.bias = -.0006; sol.shadow.normalBias = .035; sol.shadow.radius = 2; const f = img.fin.uniforms; f.ex.value = A.ex; f.tin.value.set(...A.tin); son.sede(k); f.sat.value = k === 'playa' ? 1.16 : 1.10
}
const cuad = (p, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.flat()), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv.flat()), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g };
function pantallaTV() { const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t, m: emisor(t,2,true) } }
function pintarTV() { const w = J.mundo, P = J.P; if (!w?.pan || !P) return; const g = w.pan.c.getContext('2d',{willReadFrequently:true}), S = P.S; g.fillStyle = '#7d0f20'; g.fillRect(0, 0, 512, 576); g.fillStyle = '#16225c'; g.fillRect(512, 0, 512, 576); g.textAlign = 'center'; g.fillStyle = '#fff2d6'; g.font = "900 92px Truculenta"; g.fillText(S.local, 256, 140); g.fillText(S.rival, 768, 140); g.font = "800 340px 'Saira Extra Condensed'"; g.fillText(P.pts[0], 256, 460); g.fillText(P.pts[1], 768, 460); const m = Math.max(...P.pts); if (m >= P.o.hasta - 1 && P.pts[0] !== P.pts[1]) { g.fillStyle = '#ffb627'; g.fillRect(312, 486, 400, 66); g.fillStyle = '#1a0a06'; g.font = "900 50px Truculenta"; g.fillText('PUNTO DE PARTIDO', 512, 536) } w.pan.t.needsUpdate = true }
function extras(k, w, A, S) {
  const r = azar(7), P = []; const g = w.g; const mesh = (ge, m) => { const x = new THREE.Mesh(ge, m); x.frustumCulled = false; g.add(x); return x };
  if (k === 'galpon') { w.motas=motas(); g.add(w.motas); { const O = [], q4 = (a, b, c, d) => O.push(...a, ...b, ...c, ...a, ...c, ...d), X = -11.21, C = [-13.6, -8.2, -2.75, 2.75, 8.2, 13.6]; q4([X, -18, -.5], [X, 18, -.5], [X, 18, 1.76], [X, -18, 1.76]); q4([X, -18, 4.74], [X, 18, 4.74], [X, 18, 5.6], [X, -18, 5.6]); [-18, ...C.map(c => c + 1.35)].forEach((a, i) => q4([X, a, 1.7], [X, i < 6 ? C[i] - 1.35 : 18, 1.7], [X, i < 6 ? C[i] - 1.35 : 18, 4.8], [X, a, 4.8])); for (const c of C) for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI / 2, b = (i + 1) / 6 * Math.PI / 2, p = t => [c + s * 1.35 * Math.cos(t), 4.0075 + .7425 * Math.sin(t)]; const [y0, z0] = p(a), [y1, z1] = p(b); q4([X, y0, z0], [X, y1, z1], [X, y1, 4.8], [X, y0, 4.8]) } for (const s of [-1, 1]) for (const [t0, t1] of [[-.02, .525], [.695, 1.01]]) { const p = t => [s * 11.5 * (1 - t), 5.17 + 3.55 * t], [x0, z0] = p(t0), [x1, z1] = p(t1); q4([x0, -18, z0], [x1, -18, z1], [x1, 18, z1], [x0, 18, z0]) } for (const s of [-1, 1]) for (let y = -17; y < 17; y += 2.8) { const p = t => [s * 11.5 * (1 - t), 5.17 + 3.55 * t], [x0, z0] = p(.51), [x1, z1] = p(.71); q4([x0, y - .12, z0], [x1, y - .12, z1], [x1, y + .12, z1], [x0, y + .12, z0]) } const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(new Float32Array(O), 3)); const oc = mesh(og, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); oc.castShadow = true; oc.material.shadowSide = THREE.DoubleSide; }
    for (let f = 0; f < 3; f++) for (const s of [1, -1]) for (let y = -9.1; y < 9.2; y += .6) if (r() < .72) {
      // El tablón está 42 cm detrás del apoyo para los pies.
      const sentado = r() < .67
      P.push([s*(8.45 + f*.78 - (sentado ? .02 : .42)), y, .06 + f*.40, s*90, sentado])
    }
  }
  if (k === 'terraza') { for (const s of [-1, 1]) for (let y = -10; y < 11; y++) if (r() < .72) P.push([s * (7.2 + r() * 1.4), y, 0, s * 90, false]); for (let x = -7; x < 7.1; x += .9) if (r() < .7) P.push([x, 12.2 + r() * 1.4, 0, 180, false]);
    const pt = [], ln = []; for (const [a, b] of [[-13.5, -6], [-6, 1], [1, 8], [8, 14]]) for (const s of [1, -1]) { let q0; for (let i = 0; i < 34; i++) { const t = i / 33, q = [-9.4 * s + 18.8 * s * t, a + (b - a) * t, 5.1 - 1.15 * 4 * t * (1 - t) * .62]; if (q0) ln.push(...q0, ...q); q0 = q; if (i % 2 && i < 33) pt.push(q) } } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ln), 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x020202 }))); const bu = new THREE.InstancedMesh(new THREE.SphereGeometry(.045, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(26, 15.5, 7) }), pt.length), M = new THREE.Matrix4(); pt.forEach((q, i) => bu.setMatrixAt(i, M.makeTranslation(q[0], q[1], q[2] - .07))); bu.frustumCulled = false; g.add(bu);
    const al = (a, b) => { const L = hyp(b[0] - a[0], b[1] - a[1]), ge = cuad([[a[0], a[1], .9], [b[0], b[1], .9], [b[0], b[1], 5.1], [a[0], a[1], 5.1]], [[0, 0], [L, 0], [L, 4.2], [0, 4.2]]); const x = mesh(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u; void main(){ vec2 q=vec2(u.x+u.y,u.x-u.y)/.17; vec2 f=abs(fract(q)-.5),w=fwidth(q); vec2 l=clamp((f-(.5-.022))/max(w,1e-4)+.5,0.,1.)*min(vec2(1.),.05/max(w,.05)); float a=max(l.x,l.y); if(a<.02) discard; gl_FragColor=vec4(vec3(.055,.06,.07),a*.85);}` })); x.renderOrder = 1 }; al([-9.4, 14.4], [9.4, 14.4]); al([-9.4, -14.4], [-9.4, 14.4]); al([9.4, -14.4], [9.4, 14.4]) }
  if (k === 'playa') { for (let y = -8; y < 9; y += 1.05) {
    const x = 6.8 + r() * 2.2
    P.push([x, y, w.alt(x, y), 90 + r() * 24 - 12, false])
  } const s2=(x,y,c)=>sombrilla(w,x,y,c); s2(8.6, 10.5, Mu.COL.gr); s2(11.5, 3, [.04, .30, .30]); s2(10.5, -6, [.72, .33, .05]); s2(-8.5, 11.5, [.04, .30, .30]) }
  if (k === 'estadio') {
    gradas(g)
    function espectador(x,y,z,giro,f) {
      const sentado = r()<.45 && f!==0 && f!==11
      // En la grada continua el espectador sentado ocupa el borde del
      // escalón. De pie, pisa la misma fila en la que espera el punto.
      const frente = sentado ? .32 : 0
      P.push([x-frente*Math.sin(giro*RAD),y+frente*Math.cos(giro*RAD),z-.375-(sentado?.395:0),giro,sentado])
    }
    for (let f = 0; f < 22; f++) { const z = .9 + f * .46 + (f > 10 ? 1.6 : 0), d = 11.2 + f * .82 + (f > 10 ? .8 : 0); for (const s of [1, -1]) { const e = d + 5.4, pk = f > 12 ? .8 : 1; for (let y = -16.8 - f * .4; y < 17 + f * .4; y += .64 / pk) if (Math.abs(Math.abs(y) - 8.5) > .7 && r() < .9) espectador(s*d,y,z,s*90,f); for (let x = -10.6 - f * .4; x < 10.8 + f * .4; x += .64 / pk) if (!(Math.abs(x) < 2.1 && f < 7) && r() < .9) espectador(x,s*e,z,s>0?180:0,f) } }
  }
  w.pub = new Mu.Publico(D.gente, P, A.cols, r); g.add(w.pub.g); w.oc.push(w.pub.g)
}
// ------------------------------------------------- ayudas visuales
function hacerAyudas() {
  const ge = new THREE.PlaneGeometry(1, 1); mira3 = new THREE.Mesh(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new V3(1, .70, .22) }, a: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a; void main(){ float r=length(u); float k=smoothstep(.70,.76,r)*(1.-smoothstep(.90,.98,r))+(1.-smoothstep(.10,.16,r)); if(k<.02) discard; gl_FragColor=vec4(c*3.2,k*a); }' })); mira3.renderOrder = 4; mira3.visible = false; esc.add(mira3);
  const n = 40, g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 === 0 ? (i / 4) / (n - 1) : i % 4 === 1 ? 0 : i % 4 === 2 ? ((i - 2) / 4) / (n - 1) : 1), 2)); const ix = []; for (let i = 0; i < n - 1; i++)ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g2.setIndex(ix); cinta = new THREE.Mesh(g2, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new V3(1, .6, .15) }, a: { value: 0 }, T: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a,T; void main(){ float e=1.-pow(abs(u.y*2.-1.),2.); float d=.55+.45*step(.35,fract(u.x*9.-T*2.)); gl_FragColor=vec4(c*3.4,a*e*d*(1.-u.x*.5)); }' })); cinta.frustumCulled = false; cinta.renderOrder = 4; esc.add(cinta); const g3 = g2.clone(); estela = new THREE.Mesh(g3, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; void main(){ float e=1.-pow(abs(u.y*2.-1.),2.); gl_FragColor=vec4(vec3(1.,.93,.80)*1.2,a*e*pow(1.-u.x,1.8)*.42); }' })); estela.frustumCulled = false; estela.renderOrder = 4; esc.add(estela); estela.h = []
}
function tira(m, pts, an) { const p = m.geometry.attributes.position, n = p.count / 2, c = cam.position; for (let i = 0; i < n; i++) { const q = pts[Math.min(i, pts.length - 1)], s = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)], d = [s[0] - b[0], s[1] - b[1], s[2] - b[2]], v = [c.x - q[0], c.y - q[1], c.z - q[2]]; let x = d[1] * v[2] - d[2] * v[1], y = d[2] * v[0] - d[0] * v[2], z = d[0] * v[1] - d[1] * v[0]; const l = Math.hypot(x, y, z) || 1, w = (typeof an === 'function' ? an(i / n) : an) / l; x *= w; y *= w; z *= w; p.setXYZ(i * 2, q[0] + x, q[1] + y, q[2] + z); p.setXYZ(i * 2 + 1, q[0] - x, q[1] - y, q[2] - z) } p.needsUpdate = true }
// ------------------------------------------------- calidad
const CAL = { Eco: { ref: 0, esc: .62, som: 1024, bloom: 0, gente: .35 }, Medio: { ref: 0, esc: .82, som: 1536, bloom: 1, gente: .6 }, Alto: { ref: 1, esc: 1, som: 2048, bloom: 1, gente: 1 }, Ultra: { ref: 1, esc: 1.35, som: 4096, bloom: 1, gente: 1 } };
const autoCal = () => { const g = R3.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? String(g.getParameter(e.UNMASKED_RENDERER_WEBGL)) : ''; return /swiftshader|llvmpipe|software|basic render/i.test(n) ? 'Eco' : /intel|mali|adreno|powervr/i.test(n) ? 'Medio' : 'Alto' };
function calidad(k) { J.cal = k; Object.assign(img.q, CAL[k]); const s = CAL[k].som; if (sol.shadow.mapSize.x !== s) { sol.shadow.mapSize.set(s, s); sol.shadow.map?.dispose(); sol.shadow.map = null } for (const w of Object.values(D.s)) w.pub.calidad(CAL[k].gente); img.tam(W, H) }
function medir() { const d = Math.min(devicePixelRatio || 1, 2); W = innerWidth * d | 0; H = innerHeight * d | 0; R3.setSize(W, H, false); img.tam(W, H); cam.aspect = W / H; part.u.uH.value = H * .9 } addEventListener('resize', () => R3 && medir());
// ------------------------------------------------- animación de los equipos
const T_ = new Float32Array(NP); const mez = (a, b, t) => { for (let i = 0; i < NP; i++) T_[i] = a[i] + (b[i] - a[i]) * t; return T_ }; const suav = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) };
function animar(c, dt) {
  const j = c.j, P = J.P, t = P.t, rel = j.tc - t, sp = hyp(j.vx, j.vy), B = P.B; let obj = POS.base, k = 9, pies = true; const a = j.a;
  if (a === 'listo' || a === 'mira') obj = POS.listo; else if (a === 'corre') { obj = POS.base } else if (a === 'rec') { if (rel < .38) { obj = POS.recep; k = 13 } else obj = POS.listo } else if (a === 'arm') { obj = POS.armado; k = rel < .1 ? 18 : 8; if (rel > .5) obj = POS.base; if (rel < -.5) obj = POS.base } else if (a === 'rem') { if (rel > .52) obj = POS.base; else if (rel > .055) { obj = POS.rem_carga; k = 11; pies = j.z < .02 } else { obj = POS.rem_golpe; k = 30; pies = false } } else if (a === 'blo') { if (j.z > .01 || (rel < .42 && rel > -.2)) { obj = POS.bloqueo; k = 14; pies = j.z < .02 } else obj = POS.base } else if (a === 'saq') { if (rel > .62) obj = POS.parado; else if (rel > .05) { obj = POS.saque; k = 9 } else if (rel > -.5) { obj = POS.rem_golpe; k = 24 } } else if (a === 'pla') { if (rel < .20 && rel > -.55) { obj = POS.planch; k = 12; pies = false } } else if (a === 'fes') { obj = (t - j.tc) > .15 + (j.i * .11) && (t - j.tc) < 2.2 ? POS.festejo : POS.base; k = 8 } else if (a === 'pena') { obj = POS.parado; k = 4 }
  T_.set(obj); if (a === 'arm' && rel < 0 && rel > -.45) { T_[MI + 2] += .10; T_[MD + 2] += .10 } if (a === 'rec' && rel < 0 && rel > -.3) { T_[MI + 2] += .14; T_[MD + 2] += .14; T_[2] += .06 } if (a === 'saq' && rel > .62) { T_[MI] = -.10; T_[MI + 1] = .42; T_[MI + 2] = 1.12; T_[MI + 3] = .1; T_[MI + 4] = .9; T_[MI + 5] = .1; T_[MI + 6] = 0; T_[MI + 7] = 0; T_[MI + 8] = 1 } if (a === 'fes' && obj === POS.festejo) {
    const type=j.variante??j.i%4, rhythm=t*(5.1+.41*j.i)+j.i
    const lift=.5+.5*Math.sin(rhythm), strong=j.i%2?MI:MD, other=strong===MI?MD:MI
    T_[2]+=.043*lift
    T_[7]+=Math.sin(rhythm*.63)*4
    T_[8]+=Math.cos(rhythm*.76)*9
    if(type===0||type===2){
      T_[other]=(other===MI?-.26:.26)
      T_[other+1]=.225
      T_[other+2]=type===0?1.13:.87
      T_[strong+2]-=.18*(1-lift)
      if(type===0)for(let i=12;i<17;i++)T_[strong+i]=64
    }else if(type===1){
      for(const h of [MI,MD]){
        T_[h]=(h===MI?-1:1)*(.052+.17*lift)
        T_[h+1]=.43
        T_[h+2]=1.4+.06*lift
        T_[h+3]=0;T_[h+4]=.48;T_[h+5]=.87
        T_[h+6]=h===MI?1:-1;T_[h+7]=T_[h+8]=0
      }
    }
  }
  if(a==='base'||a==='listo'||a==='mira'||a==='corre')preparar(T_,P,j,sp)
  const caida=t-(j.aterriza??-9)
  if(caida<.31){
    const peso=Math.sin(Math.PI*caida/.31)**2
    T_[2]-=.121*peso
    T_[6]+=10*peso
  }
  if(j.salto&&!j.vuelo&&rel>0&&rel<.55){
    const impulso=Math.sin(Math.PI*clamp((.55-rel)/.205,0,1))**2
    T_[2]-=.107*impulso;T_[6]+=7*impulso
  } if(a==='pena')trasElPunto(T_,P,j)
  // piernas en carrera, con largo de paso según velocidad
  const ya = c.yaw, vx = Math.cos(ya) * j.vx + Math.sin(ya) * j.vy, vy = -Math.sin(ya) * j.vx + Math.cos(ya) * j.vy; if (pies && sp > .25 && j.z < .02 && a !== 'pla') { const am = clamp(sp * .105, .05, .46), w = sp / Math.max(am, .08) * .95; c.fase += w * dt; const f = c.fase, dx = vx / sp, dy = vy / sp, s = Math.sin(f), q = Math.cos(f); T_[PI_] += dx * am * s; T_[PI_ + 1] += dy * am * s; T_[PI_ + 2] += Math.max(0, q) * am * .42; T_[PD] -= dx * am * s; T_[PD + 1] -= dy * am * s; T_[PD + 2] += Math.max(0, -q) * am * .42; T_[PI_ + 4] = Math.max(0, -s) * am * 70; T_[PD + 4] = Math.max(0, s) * am * 70; T_[2] += Math.abs(q) * am * .06 - .02; T_[3] += dy * am * 22; T_[6] += dy * am * 26; T_[7] += dx * am * 16; if (a === 'base' || a === 'corre' || a === 'listo' || rel > .5) { T_[MI + 1] -= s * am * .5; T_[MD + 1] += s * am * .5 } const ps = Math.floor(f / Math.PI); if (ps !== c.ps) { c.ps = ps; if (J.modo === 'juego') { const d = dist(j.x, j.y); if (P.S.arena&&pref.efectos) part.rafaga([j.x, j.y, .05+J.mundo.alt(j.x,j.y)], 5, 1.1, [.62, .43, .27], .02, .5, [0, 0, 1], .8); else if (sp > 3.2 && Math.random() < .20) son.suela(pano(j.x, j.y), d) } } k = Math.max(k, 14) } else { const r = t * 1.7 + j.i * 1.3; T_[8] += Math.sin(r) * 1.2; T_[2] += Math.sin(r * 1.9) * .006; T_[0] += Math.sin(r * .63) * .018 }
  if(P.fase==='punto'&&j.z<.01&&caida>.31){
    const libre=suav(1.5,.16,sp)*suav(.01,.31,t-j.tc)
    const alto=c.sk.alturaDePie(T_)
    const sube=libre*Math.max(0,alto-Math.max(T_[2],.966))
    T_[2]+=sube
    T_[MI+2]+=sube
    T_[MD+2]+=sube
  }
  if (J.P.S.arena) T_[2] -= .015; // mira
  const cc = Math.cos(ya), ss = Math.sin(ya), dx = B.p[0] - j.x, dy = B.p[1] - j.y; if (a !== 'pla' && a !== 'pena' && B.viva) { T_[9] = cc * dx + ss * dy; T_[10] = Math.max(.5, -ss * dx + cc * dy); T_[11] = B.p[2] - j.z }
  // brazos persiguen la pelota real en el contacto
  if (rel < .16 && rel > -.02 && ['rem', 'arm', 'rec'].includes(a) && B.viva) { const lx = cc * dx + ss * dy, ly = -ss * dx + cc * dy, lz = B.p[2] - j.z, s = suav(.16, .02, rel) * .7, esc_ = 1 / c.sk.k; if (a === 'rem') { T_[MD] = lerp(T_[MD], lx * esc_ + .0, s); T_[MD + 1] = lerp(T_[MD + 1], ly * esc_ - .12, s); T_[MD + 2] = lerp(T_[MD + 2], (lz - .10) * esc_, s) } else if (a === 'arm') for (const [o, g] of [[MI, -1], [MD, 1]]) { T_[o] = lerp(T_[o], lx * esc_ + g * .13, s); T_[o + 1] = lerp(T_[o + 1], ly * esc_ - .04, s); T_[o + 2] = lerp(T_[o + 2], (lz - .16) * esc_, s) } else for (const [o, g] of [[MI, -1], [MD, 1]]) { T_[o] = lerp(T_[o], lx * esc_ + g * .03, s); T_[o + 1] = lerp(T_[o + 1], ly * esc_ + .05, s); T_[o + 2] = lerp(T_[o + 2], (lz - .12) * esc_, s) } }
  if(a==='rec'&&obj===POS.recep)plataforma(c.sk,T_,suav(.42,.12,rel))
  const e = 1 - Math.exp(-dt * k), ep = 1 - Math.exp(-dt * 26); for (let i = 0; i < NP; i++) c.v[i] += (T_[i] - c.v[i]) * (i >= PI_ && sp > .25 && pies ? ep : i > 8 && i < 12 ? 1 - Math.exp(-dt * 7) : e);
  let y = Math.atan2(-(B.p[0] - j.x), B.p[1] - j.y); const fr = j.e ? Math.PI : 0; if (a === 'rem' || a === 'blo' || a === 'saq') y = fr + (a === 'rem' && rel > .1 ? .25 * (j.e ? 1 : 1) : 0); else if (a==='fes'&&j!==P.yo){
    const x=j.e?0:P.yo.x, fy=j.e?3.1:P.yo.y
    y=Math.atan2(-(x-j.x),fy-j.y)
    const sigue=1-Math.exp(-dt*8)
    c.v[9]+=(cc*(x-j.x)+ss*(fy-j.y)-c.v[9])*sigue
    c.v[10]+=(Math.max(.4,-ss*(x-j.x)+cc*(fy-j.y))-c.v[10])*sigue
    c.v[11]+=(1.64-c.v[11])*sigue
  } else { const d = Math.atan2(Math.sin(y - fr), Math.cos(y - fr)); y = fr + clamp(d, -1.25, 1.25) } if (a === 'pla') y = Math.atan2(-(j.tx - j.x) || -dx, (j.ty - j.y) || dy); let d = Math.atan2(Math.sin(y - c.yaw), Math.cos(y - c.yaw)); c.yaw += d * (1 - Math.exp(-dt * 8)); const z = P.S.arena ? J.mundo.alt(j.x, j.y) : 0; c.poner(j.x, j.y, j.z + z - (j.z > .02 && pies === false ? .08 * 0 : 0), c.yaw); const sx = c._x ?? j.x, vz = (j.z - (c._z ?? j.z)) / Math.max(dt, .001); c._z = j.z; for (const [i, q] of [[0, -(vx) * .035], [1, vy * .045], [2, clamp(-vz * .04, -.12, .16)]]) c.cola[i] += (q - c.cola[i]) * Math.min(1, dt * 6); c.u.uCola.value.set(...c.cola); c.u.uSudor.value = .25 + Math.min(.6, t / 400); c.moverTela(dt,vx,vy,vz,t); c.aplicar(t)
}
const dist = (x, y) => hyp(x - cam.position.x, y - cam.position.y), pano = (x, y) => { const e = cam.matrixWorld.elements, dx = x - cam.position.x, dy = y - cam.position.y; return clamp((dx * e[0] + dy * e[1]) / 7, -.9, .9) };
// ------------------------------------------------- primera persona
const hL = new Float32Array(20), hR = new Float32Array(20); const cop = (o, a) => o.set(a); const mz = (o, b, t) => { for (let i = 0; i < 20; i++) o[i] += (b[i] - o[i]) * t };
function elegirManos(dt) {
  const P = J.P, a = P.acc, me = P.yo, t = P.t; let L = MV.idle.L, Rr = MV.idle.R, k = 8; const pon = (x, q) => { L = MV[x].L; Rr = MV[x].R; k = q }; const B = P.B; if (P.fase === 'juego') pon('listo', 7);
  const g = J.gesto, dg = t - (g?.t ?? -9); if (g && dg < g.dur) { pon(g.k, g.v || 20) } else if (a) { const r = a.t - t; if (a.k === 'rec' || a.k === 'lib') pon(r < .55 ? 'rec' : 'rec0', r < .55 ? 12 : 7); else if (a.k === 'pla') pon(r < .45 ? 'pla' : 'rec0', 12); else if (a.k === 'arm') pon(r < .45 ? 'arm' : 'arm0', 10); else if (a.k === 'rem') pon(r < .62 ? 'car' : 'listo', 9); else if (a.k === 'blo') pon(me.z > .01 || J.manosArriba ? 'blo' : 'arm0', 14); else if (a.k === 'saq') pon(a.est === 'aire' ? 'saq1' : 'saq0', 8) } else if (P.fase === 'punto' && P.excita > .5 && P.J[0].a !== 'pena') pon('fes', 6);
  if (pref.zurdo && (['car', 'gol', 'sig', 'saq0', 'saq1', 'pla'].some(x => MV[x].L === L))) { const e = v => { const o = v.slice(); for (const i of [0, 3, 6, 9]) o[i] *= -1; return o }; const q = L; L = e(Rr); Rr = e(q) } return [L, Rr, k]
}
function mundoPOV(dt, dr) {
  const P = J.P, me = P.yo, a = P.acc, B = P.B, t = P.t, st = pov.st, z0 = P.S.arena ? J.mundo.alt(me.x, me.y) : 0; const kk = a?.k; let cuerpo = POS.base; if (kk === 'rec' || kk === 'lib') cuerpo = mez(POS.base, POS.recep, .85); else if (kk === 'arm') cuerpo = POS.armado; else if (kk === 'rem' && me.z > .02) cuerpo = POS.rem_carga; else if (kk === 'pla') cuerpo = mez(POS.recep, POS.recep, 1); else if (me.z > .02) cuerpo = POS.bloqueo; else if (P.fase === 'juego') cuerpo = POS.listo;
  T_.set(cuerpo); if (kk === 'pla') T_[2] = .34; const sp = hyp(me.vx, me.vy); if (sp > .3 && me.z < .02) { const am = clamp(sp * .10, .05, .42); pov.fase += sp / Math.max(am, .08) * dt; const s = Math.sin(pov.fase), q = Math.cos(pov.fase); T_[PI_ + 1] += am * s; T_[PD + 1] -= am * s; T_[PI_ + 2] += Math.max(0, q) * am * .4; T_[PD + 2] += Math.max(0, -q) * am * .4; T_[2] += Math.abs(q) * am * (pref.estable ? 0 : .10) } const e = 1 - Math.exp(-dt * 9); for (let i = 0; i < NP; i++) st.v[i] += (T_[i] - st.v[i]) * e;
  // mirada
  const ojo0 = [me.x, me.y, me.z + z0 + st.v[2] + .80]; const dx = B.p[0] - ojo0[0], dy = B.p[1] - ojo0[1], dz = B.p[2] - ojo0[2], dh = hyp(dx, dy); let py = -Math.atan2(-dx, Math.max(dy, .15)) / RAD, pp = Math.atan2(dz, Math.max(dh, .5)) / RAD, yw = clamp(py * .55, -46, 46), pi = clamp(pp * .6, -22, 22), k = 5; if (P.fase === 'saque' && P.sacador?.e) { yw = clamp(py * .8, -30, 30); pi = -3 } if (dy < 0 && !a) { yw = clamp(-Math.atan2(-dx, .8) / RAD * .6, -50, 50) }
  if (a) { const r = clamp((a.t - t) / .9, 0, 1); k = 7; if (kk === 'rec' || kk === 'lib') { yw = clamp(py * lerp(.5, .9, r), -40, 40); pi = lerp(-15, clamp(pp * .75, -12, 26), r * r) } else if (kk === 'pla') { yw = clamp(py * .8, -45, 45); pi = lerp(-33, pp * .6, r); k = 9 } else if (kk === 'arm') { yw = clamp(py * .5, -35, 35); pi = lerp(39, clamp(pp * .85, 0, 38), r * r); k = 10 } else if (kk === 'rem') { const q = suav(.9, .25, a.t - t); yw = lerp(clamp(py * .75, -60, 60), mouse.ax * 7, q); pi = lerp(clamp(pp * .85, 0, 34), 12 - 3 * mouse.ay, q); k = 8 } else if (kk === 'blo') { const j = a.at; const ax = j.x - me.x, ay = j.y - me.y; yw = clamp(Math.atan2(ax, ay) / RAD, -28, 28); pi = lerp(18,clamp(pp*.75,9,31),r); k=10 } else if (kk === 'saq') { yw = mouse.ax * 8; pi = a.est === 'aire' ? 17 : 1 } } else if (P.fase === 'saque' && P.saca === 0) { pi = -2 } if (P.fase === 'punto') { pi = clamp(pi, -8, 6); yw = clamp(yw, -30, 30) }
  if (J.ctl === 'mouse' && !a) { yw += mouse.ax * 9; pi += mouse.ay * 6 } if (J.menuCam) return; vista.y += (yw - vista.y) * (1 - Math.exp(-dr * k)); vista.p += (pi - vista.p) * (1 - Math.exp(-dr * k)); const la = clamp((me.vx) * .5, -1.6, 1.6) * (pref.estable ? 0 : 1); vista.r += (la - vista.r) * (1 - Math.exp(-dr * 5)); vista.sac *= Math.exp(-dr * 9);
  const A = vista.y * RAD, Bp = (vista.p + vista.sac * (pref.estable ? .3 : 1)) * RAD, f = [Math.sin(A) * Math.cos(Bp), Math.cos(A) * Math.cos(Bp), Math.sin(Bp)], r = [Math.cos(A), -Math.sin(A), 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; const sk = pov.sk, h = sk.k; st.v[9] = f[0] * 6; st.v[10] = f[1] * 6; st.v[11] = 1.6 + f[2] * 6;
  const [L, Rr, kh] = elegirManos(dt); mz(st.L, L, 1 - Math.exp(-dt * kh)); mz(st.R, Rr, 1 - Math.exp(-dt * kh)); cop(hL, st.L); cop(hR, st.R); // control: mouse o webcam
  if (J.ctl === 'cam' && web.s.ve) { const s = web.s, w = 1 * (J.gesto && t - J.gesto.t < J.gesto.dur ? .25 : kk === 'saq' && a.est !== 'aire' ? .45 : .82); for (const [o, c] of [[hL, s.L], [hR, s.R]]) { o[0] = lerp(o[0], clamp(c[0], -.55, .55), w); o[1] = lerp(o[1], clamp(c[1], -.42, .34), w); o[2] = lerp(o[2], clamp(c[2], .26, .60), w) } if (s.juntas) { const m = (hL[0] + hR[0]) / 2, n = (hL[1] + hR[1]) / 2; hL[0] = m - .03; hR[0] = m + .03; hL[1] = hR[1] = n; for (let i = 3; i < 20; i++) { hL[i] = lerp(hL[i], MV.rec.L[i], .8); hR[i] = lerp(hR[i], MV.rec.R[i], .8) } } else for (const [o, q, g] of [[hL, s.dyL, 'L'], [hR, s.dyR, 'R']]) if (q > .15) for (let i = 3; i < 20; i++) o[i] = lerp(o[i], MV.arm[g][i], .6) } else { const m = kk === 'rec' || kk === 'lib' || kk === 'arm' || kk === 'blo' ? .07 : .02; for (const o of [hL, hR]) { o[0] += mouse.ax * m; o[1] += mouse.ay * m * .6 } } if (!pref.estable) { const q = t * 1.6; hL[1] += Math.sin(q) * .004; hR[1] += Math.sin(q + .7) * .004 }
  if (a && a.k !== 'blo' && a.k !== 'saq' && J.ojo && B.viva) { const r_ = (J.pend ? J.pend.en : a.t) - t, w = suav(.15, .0, r_) * (r_ > -.06 ? .9 : 0) * suav(1.15, .75, hyp(B.p[0] - J.ojo[0], B.p[1] - J.ojo[1], B.p[2] - J.ojo[2])) * (kk === 'rem' && !J.pend ? 0 : 1); if (w > 0) { const q = [B.p[0] - J.ojo[0], B.p[1] - J.ojo[1], B.p[2] - J.ojo[2]], pr = e => q[0] * e[0] + q[1] * e[1] + q[2] * e[2], bx = pr(r), by = pr(u), bd = pr(f), ll = (o, x, y, z) => { o[0] = lerp(o[0], clamp(x, -.55, .55), w); o[1] = lerp(o[1], clamp(y, -.5, .42), w); o[2] = lerp(o[2], clamp(z, .26, .64), w) }; if (kk === 'rem') ll(pref.zurdo ? hL : hR, bx + (pref.zurdo ? -.03 : .03), by - .10, bd - .10); else if (kk === 'arm') { ll(hL, bx - .13, Math.min(by - .13, .24), bd - .12); ll(hR, bx + .13, Math.min(by - .13, .24), bd - .12) } else if (kk === 'pla') ll(pref.zurdo ? hL : hR, bx, by - .12, bd - .06); else { ll(hL, bx - .028, by - .15, bd - .02); ll(hR, bx + .028, by - .15, bd - .02) } } }
  if(kk==='blo'&&J.ctl!=='cam'){
    const press=suav(.48,.075,a.t-t)*suav(.015,.51,me.z)
    for(const hand of [hL,hR]){
      hand[0]=lerp(hand[0],(hand===hL?-.145:.145)+me.hx*.74,press)
      hand[1]+=.067*press
      hand[2]+=.076*press
    }
  }
  sk.pose(st.v); const ol = sk.ojo, o = [-ol[0] + f[0] * .02, -ol[1] + f[1] * .02 + .02, ol[2]]; const v = st.v; for (const [q, b] of [[hL, MI], [hR, MD]]) { for (let i = 0; i < 3; i++) { v[b + i] = (o[i] + r[i] * q[0] + u[i] * q[1] + f[i] * q[2] - (i === 2 ? sk.sole : 0)) / h; for (const s of [3, 6, 9]) v[b + s + i] = r[i] * q[s] + u[i] * q[s + 1] + f[i] * q[s + 2] } for (let i = 12; i < 20; i++) v[b + i] = q[i] }
  const juntas=suav(.33,.115,hR[0]-hL[0])*suav(.64,.86,hL[6])*suav(.64,.86,-hR[6])
  if(J.ctl!=='cam'||web.s.juntas)plataforma(sk,v,juntas)
  pov.v = st.v; pov.aplicar(); // Keep the shoulders and the eye on the same damped trajectory. Reduce
  // the lag when reaching for the ball, and reset on a change of server.
  const close = a && (a.t-t < .28 || kk === 'saq')
  if (st.player !== me || Math.hypot(me.x-st.x,me.y-st.y)>2) {
    st.player=me; st.x=me.x; st.y=me.y; st.step=0
  }
  const near=a?.k==='saq'?1:a?suav(.52,.095,a.t-t):0
  const follow=1-Math.exp(-dt*(11+near*23))
  const landing=t-(me.aterriza??-9)
  st.x+= (me.x-st.x)*follow; st.y+= (me.y-st.y)*follow
  const stride=Math.floor(pov.fase/Math.PI)
  if (stride!==st.step && me.z<.02 && sp>2.4 && !P.S.arena && J.cam===0) son.suela(stride%2?.14:-.14,2.5)
  st.step=stride
  const sway=pref.estable||me.z>.02||close ? 0 : .021*Math.sin(pov.fase)*clamp(sp/5,0,1)
  // Limitar el retroceso del ojo sin separar la cámara de los guantes.
  // La fuerza del paso se amortigua al orientar las manos hacia la pelota.
  const lag=Math.max(1,Math.hypot(st.x-me.x,st.y-me.y)/.216)
  let px=me.x+(st.x-me.x)/lag+sway
  let fondo=me.y+(st.y-me.y)/lag
  // Margen alrededor de la cabeza al cruzarse un compañero que está en carrera.
  for(let i=1;i<P.S.por;i++){
    const j=P.J[i],dx=px+o[0]-j.x,dy=fondo+o[1]-j.y
    const r=Math.hypot(dx,dy)
    if(r<.92){
      const bloque=me.a==='blo'&&j.a==='blo'
      const radio=bloque?.68:.805
      const delta=.5*(radio-r+Math.hypot(radio-r,.058))/Math.max(.08,r)
      px+=delta*dx;fondo+=delta*dy
    }
  }
  const dRed=fondo+o[1]+.575
  const retroceso=.5*(dRed+Math.hypot(dRed,.074))
  const flex=landing<.33&&!pref.estable?.046*Math.sin(Math.PI*landing/.33)**2:0
  const pz=me.z+z0-flex
  pov.poner(px,fondo-retroceso,pz,0); pov.u.uGolpe.value *= Math.exp(-dr * .5); pov.u.uSudor.value = .25 + Math.min(.6, t / 400);
  J.ojo = [px+o[0],fondo-retroceso+o[1],pz+o[2]]; J.ejes = { r, u, f }; vista.px = J.ojo[0]; vista.py = J.ojo[1]; vista.pz = J.ojo[2]
}
const mira = new V3(); let camS = null;
function camara(dr) {
  const P = J.P, me = P.yo, B = P.B; const c = cam, vert = h => 2 * Math.atan(Math.tan(h * RAD / 2) / Math.max(c.aspect, 1.25)) / RAD; let fov; if (J.rep || J.foto || J.menuCam) { (J.foto ? camFoto : J.rep ? camRep : J.menuCam)(dr); return } const V = J.cam; if (V === 0) { if (!J.ejes) return; const { f, u } = J.ejes, rr = vista.r * RAD; c.position.set(...J.ojo); c.up.set(u[0] * Math.cos(rr) + J.ejes.r[0] * Math.sin(rr), u[1] * Math.cos(rr) + J.ejes.r[1] * Math.sin(rr), u[2] * Math.cos(rr)); c.lookAt(J.ojo[0] + f[0], J.ojo[1] + f[1], J.ojo[2] + f[2]); fov = vert(P.acc?.k==='blo'?102:P.acc?.k === 'rem' ? 98 : 92) } else { c.up.set(0, 0, 1); let p, q; if (V === 1) { p = [me.x * .75 + 1.1, Math.max(me.y - 4.3, -16), 2.75 + me.z * .4]; q = [lerp(me.x, B.p[0], .4), lerp(me.y + 3, B.p[1], .3), 1.6 + B.p[2] * .18]; fov = vert(72) } else if (V === 2) { p = [J.sede === 'galpon' ? -7.0 : -8.4, clamp(B.p[1] * .35, -3, 3) - 1.5, 3.4]; q = [B.p[0] * .3 + .4, B.p[1] * .72, 1.35 + B.p[2] * .12]; fov = vert(78) } else { const pz = J.sede === 'galpon' ? 4.95 : 13; p = [-.02, J.sede === 'galpon' ? -6 : 0, pz]; q = [0, J.sede === 'galpon' ? 2.5 : .01, 0]; if (J.sede !== 'galpon') c.up.set(1, 0, 0); fov = vert(J.sede === 'galpon' ? 96 : 78) } if (!camS || camS.V !== V) camS = { V, p: p.slice(), q: q.slice() }; const e = 1 - Math.exp(-dr * 5); for (let i = 0; i < 3; i++) { camS.p[i] += (p[i] - camS.p[i]) * e; camS.q[i] += (q[i] - camS.q[i]) * e } c.position.set(...camS.p); c.lookAt(...camS.q) } if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, dr * 8); c.updateProjectionMatrix() }
}
// ------------------------------------------------- entrada del jugador
function puntoMouse() { return [mouse.ax, mouse.ay] }
function gesto(k, dur, v) { J.gesto = { k, t: J.P.t, dur, v } }
function golpear(o = {}) { // botón principal
  const P = J.P, a = P?.acc; if (!P || J.pausa || J.rep || J.foto) return; if (!a) return; const t = P.t, [ax, ay] = puntoMouse();
  if (a.k === 'saq') { if (a.est === 'listo') { a.est = 'aire'; a.t0 = t; a.car = 0; son.ui(); P.yo.a = 'saq'; P.yo.tc = t + .62 } return } if (a.usado) return; const dt = t - a.t; if (dt < -.62 * Math.max(1, P.vent)) return; if (a.k === 'blo') { saltarBloqueo(); return } if (a.k === 'rem' && P.yo.z < .05 && dt < -.5) return; a.usado = true;
  const u = { ok: true, dt, ax, ay, f: 1, suave: !!o.suave }; if (a.k === 'rec' || a.k === 'lib') gesto('rec2', .24, 22); if (a.k === 'arm') gesto('arm2', .32, 24); if (a.k === 'pla') gesto('pla', .4, 24); J.pend = { u, a, en: Math.max(t + (a.k === 'rem' ? .05 : .02), a.t - .025) }; if (a.k === 'rem') { gesto('gol', Math.max(.12, J.pend.en - t + .09), 75); J.seg = J.pend.en + .09;  }
}
function saltarBloqueo() { const P = J.P, me = P.yo; if (me.a !== 'blo' || me.salto || me.z > 0) return; me.salto = .62; me.tc = P.t + Math.sqrt(2 * .62 / G); J.manosArriba = true; P.e('salta', { j: me }) }
function soltarSaque() { const P = J.P, a = P?.acc; if (!a || a.k !== 'saq' || a.est !== 'aire' || P.t - a.t0 < .12) return; const f = a.car, [ax, ay] = puntoMouse(); pegarSaque(f, 1 - clamp(Math.abs(f - .85) * 1.7, 0, 1), ax, ay) }
function pegarSaque(f, q, ax, ay) { const P = J.P, a = P.acc; gesto('gol', .16, 40); J.seg = P.t + .16; vista.sac = 1.4; P.humano({ ok: true, ax, ay, f, q, tipo: a.tipo, dt: 0 }) }
function controles(dt) {
  const P = J.P, a = P.acc, me = P.yo, t = P.t; if (J.seg && t > J.seg) { J.seg = 0; gesto('sig', .30, 14) } if (J.pend) { const q = J.pend; if (P.acc !== q.a) J.pend = null; else if (t >= q.en) { J.pend = null; P.humano(q.u) } } if (!a || a.k !== 'blo') J.manosArriba = false;
  const k = c => tecla[c] ? 1 : 0; let mx = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), my = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown'); if (J.pad) { mx += J.pad.x; my += J.pad.y } if (J.ctl === 'cam' && web.s.ve && Math.abs(web.s.lado) > .22) mx += web.s.lado * 1.3; if (P.fase === 'juego' && (mx || my) && me.z < .02) { const v = a && a.k !== 'blo' ? .9 : 3.4; me.tx = clamp(me.tx + mx * v * dt, -P.S.w - 1, P.S.w + 1); if (!a || a.k !== 'blo') me.ty = clamp(me.ty + my * v * dt, -P.S.l - 1.5, -.5) } if (a?.k === 'blo') { me.hx = (J.ctl === 'cam' && web.s.ve ? (web.s.L[0] + web.s.R[0]) * .5 : mouse.ax * .28); } else me.hx = 0; if (a?.k === 'rem' && !me.salto && me.z <= 0) { me.salto = P.S.arena ? .58 : .72; me.tc = a.t }
  if (a?.k === 'saq' && a.est === 'aire' && J.ctl !== 'cam') { a.car = Math.min(1.15, (t - a.t0) / .92); P.B.p = [me.x - .02, me.y + .62, 1.45 + 2.6 * (t - a.t0) * 1.55 - .5 * 5.4 * (t - a.t0) ** 2]; if (a.car >= 1.15) pegarSaque(1, .25, mouse.ax, mouse.ay) } if (J.ctl === 'cam') gestosCam(a, P, me, t)
}
function gestosCam(a, P, me, t) {
  const s = web.s; if (!s.ve || !a) return; const now = s.t, prom = (s.L[0] + s.R[0]) / 2; const D = pref.zurdo ? 'L' : 'R', sg = pref.zurdo ? -1 : 1; if (a.k === 'rec' || a.k === 'lib') { if (t >= a.t - .03 && !a.usado) { const vy = s.empuje, cerca = s.dyL < .5 && s.dyR < .5 && Math.abs(s.L[0] - s.R[0]) < .34; if (s.plataforma || cerca) { a.usado = true; P.humano({ ok: true, dt: s.plataforma ? Math.max(0, .10 - (now - s.tPlat)) : .20, ax: clamp(prom * 2.4 + (s.dyL - s.dyR) * .8, -1, 1), ay: 0, f: 1, brusco: clamp((vy - 1.5) / 2.5, 0, 1) }); gesto('rec2', .22, 20) } } }
  else if (a.k === 'arm') { if (s.arriba && t > a.t - .30 && !a.usado && (s.empuje > .55 || t >= a.t)) { a.usado = true; const lat = clamp((s.vL[0] + s.vR[0]) * .28 + prom * 2.1, -1, 1); const u = { ok: true, dt: s.empuje > .4 ? t - a.t : .10, ax: lat, ay: 0, f: 1, asim: Math.abs(s.dyL - s.dyR) * 1.4 }; J.pend = { u, a, en: Math.max(t, a.t - .03) }; gesto('arm2', .3, 22) } }
  else if (a.k === 'rem' || a.k === 'pla') { if (a.k === 'pla') { if (t > a.t - .06 && !a.usado && (s.abajo || s.plataforma)) { a.usado = true; gesto('pla', .4, 22); P.humano({ ok: true, dt: s.abajo ? .02 : .16, ax: clamp(prom * 2, -1, 1), ay: 0, f: 1 }) } return } const g = s.golpe; if (g && now - g.t < .28 && g.t !== J.ug && t > a.t - .40) { J.ug = g.t; a.usado = true; const f = clamp((g.v - 1.6) / 4.2, 0, 1), giro = clamp((g.x) * 1.5 + g.lat * .16, -1, 1); const u = { ok: true, dt: (t - a.t) * .8, ax: giro, ay: clamp(.9 - f * .5 + (s['dy' + D] > .5 ? .2 : -.4), -1, 1), f: .45 + .55 * f, suave: f < .13 }; J.pend = { u, a, en: Math.max(t, a.t - .035) }; gesto('gol', .13, 40); J.seg = t + .13 } }
  else if (a.k === 'blo') { if (s.arriba && t > a.t - .75) { J.manosArriba = true; if (!me.salto && t > a.t - .46) saltarBloqueo() } }
  else if (a.k === 'saq') { if (a.est === 'listo') { if (s.otraArriba && now - (a.tm ?? 0) > .2) { a.est = 'aire'; a.t0 = t; a.car = 0 } } else { const d = t - a.t0; a.car = d / .85; P.B.p = [me.x - .02, me.y + .62, 1.45 + 4.0 * d - 2.6 * d * d]; const g = s.golpe; if (g && g.t !== J.ug && now - g.t < .2 && d > .22) { J.ug = g.t; const f = clamp((g.v - 1.4) / 4.4, .35, 1); pegarSaque(f, clamp(1 - Math.abs(d - .78) * 1.5, .15, 1), clamp(g.x * 1.3 + g.lat * .14, -1, 1), clamp(f * 1.2 - .4, -1, 1)) } else if (d > 1.6) { a.est = 'listo'; a.tm = now } } }
}
// ------------------------------------------------- sucesos -> sonido, efectos e interfaz
const CL = (q) => q > .82 ? 'Limpia' : q > .55 ? 'Bien' : q > .25 ? 'Desviada' : 'Se escapó';
function sucesos() {
  const P = J.P, ev = P.ev.splice(0); for (const e of ev) {
    if (e.k === 'toque') {
      J.toque={yo:e.j===P.yo,kind:e.kind,id:e.j.id,f:e.f}
      const j = e.j, mio = j === P.yo, d = dist(e.p[0], e.p[1]), pa = pano(e.p[0], e.p[1]), kd = { rec: 'rec', lib: 'rec', pla: 'rec', suave: 'arm' }[e.kind] || e.kind; son.golpe(kd, e.f, d, mio ? 0 : pa, mio); const pl = P.S.arena ? [.62, .43, .27] : [.95, .97, 1]; const full = pref.efectos === 2
    if (pref.efectos && e.kind !== 'arm') part.rafaga(e.p, full ? (mio ? 26 : 10) : 5, 2.4 * e.f + .4, pl, mio ? .0052 : .008, full ? .5 : .22, [0, .3, .4], 1, 9.8, full ? .9 : .23)
    if (full && (e.kind === 'remate' || e.kind === 'bloqueo')) part.rafaga(e.p, 9, 1.1, [.9, .88, .84], .09, .55, [0, 0, .3], 1, .6, .16); estela.on = P.t; estela.h = []; if (mio) { vista.sac = { rec: -1.6, arm: -.7, remate: -2.6, bloqueo: -2.2, pla: -1.5 }[e.kind] || -.8; navigator.vibrate?.(e.kind === 'remate' ? 35 : 15); if (kd === 'rec') { pov.u.uGolpe.value = .9 * e.f + .2; const S = pov.sk, m = S.h[S.ix['lowerarm02.R']]; pov.u.uGolpeP.value.set(...m) } } if (j.e === 0 && ['rec', 'pla', 'arm', 'remate', 'suave', 'lib'].includes(e.kind)) son.toqueUI(clamp(P.toques, 0, 2), e.q ?? .6) }
    else if (e.k === 'calidad') { const u = P.toques; J.cali = e; if (e.kind === 'rec' || e.kind === 'pla') pista(e.kind === 'pla' && e.q > .2 ? '¡Viva!' : CL(e.q), e.q > .82 ? P.S.por > 2 ? 'Vera puede armar a los dos lados.' : 'Ibarra la tiene servida.' : e.q > .55 ? 'Alcanza para atacar.' : e.q > .25 ? 'Apuntá los brazos hacia ' + (P.S.por > 2 ? 'Vera.' : 'la red.') : 'Esperala con los brazos quietos.', 1.3); else if (e.kind === 'arm') pista(e.q > .8 ? 'Pelota perfecta' : e.q > .5 ? 'Buena pelota' : 'Quedó corta', { toro: 'Para Toro, por la punta.', ibarra: 'Para Ibarra, por atrás.', soler: 'Para Soler, por el centro.' }[P.S.por > 2 ? e.a : ''] || 'Para Ibarra.', 1.2); else if (e.kind === 'rem') { J.tot = e.tot; J.vkm = e.v } }
    else if (e.k === 'tuya') { const [a, b] = { rec: ['Recibila', J.ctl === 'cam' ? 'Juntá las manos y estirá los brazos.' : P.S.por > 2 ? 'Clic cuando llega. Apuntá hacia Vera.' : 'Clic cuando llega, con los brazos hacia la red.'], pla: ['¡Abajo!', J.ctl === 'cam' ? 'Estirá una mano hacia abajo. Sin tirarte.' : 'Clic justo antes del piso.'], arm: ['Armala', J.ctl === 'cam' ? 'Manos sobre la frente y empujá.' : P.S.por > 2 ? 'Clic arriba. Izquierda Toro, derecha Ibarra.' : 'Clic arriba. Mandala a la izquierda o a la derecha.'], rem: ['Rematá', J.ctl === 'cam' ? 'Brazo atrás y golpe arriba.' : 'Buscá el hueco y hacé clic.'], blo: ['Bloqueá', J.ctl === 'cam' ? 'Las dos manos arriba cuando salta.' : 'Clic o Espacio cuando salta el rematador.'] }[e.kind]; if (pref.ayuda > 0 || J.tuto) pista(a, b, 1.6) }
    else if (e.k === 'tuSaque') { son.silbato(); pista('Tu saque', J.ctl === 'cam' ? 'Subí la otra mano para lanzar y pegale arriba.' : 'Mantené el clic para lanzar y soltá arriba. 1, 2 y 3 cambian el efecto.', 4) } else if (e.k === 'silbato') son.silbato(); else if (e.k === 'piso') { son.piso(e.f, dist(e.p[0], e.p[1]), pano(e.p[0], e.p[1]), P.S.arena); if (P.S.arena) { J.mundo.surcos.pique(e) } else if (pref.efectos) part.rafaga(e.p, 10, .8, [.8, .75, .66], .06, .5, [0, 0, .5], 1, 1, pref.efectos === 2 ? .12 : .03) } else if (e.k === 'red') { son.red(e.v, pano(e.p[0], e.p[1])) } else if (e.k === 'cae') { son.cae(pano(e.j.x, e.j.y), dist(e.j.x, e.j.y)); if (P.S.arena&&pref.efectos) part.rafaga([e.j.x, e.j.y, .05+J.mundo.alt(e.j.x,e.j.y)], 26, 1.6, [.62, .43, .27], .016, .7, [0, 0, .9]); if (e.j === P.yo) vista.sac = -1.8 } else if (e.k === 'falla') { J.cali = null; const m = { rec: 'No llegaste a cerrar los brazos.', arm: 'Se te pasó el armado.', rem: 'El brazo llegó tarde.', pla: 'Picó antes de tu mano.' }[e.kind]; if (m) pista('Se escapó', m, 1.5) }
    else if (e.k === 'punto') alPunto(e); else if (e.k === 'fin') J.desenlace={t:P.t+2.6,gana:e.gana}; else if (e.k === 'set') aviso(e.gana ? 'Set para ustedes' : 'Set para ' + P.S.rival)
  }
}
function nombreToque(j){
  if(!j)return ''
  if(j===J.P.yo)return 'vos'
  return tit(j.e?RIV[j.i][4]:VIS[j.id]()[4])
}
function alPunto(e) {
  const P = J.P, mio = e.m, g = e.e === 0; son.silbato(); if (g) son.ovacion(mio ? 1 : .7); else son.suspiro(); pintarTV(); marcador(true); const T = { remate: ['¡Punto tuyo!', J.vkm ? Math.round(J.vkm) + ' km/h. Tercer toque: ' + J.tot : ''], bloqueo: ['¡Bloqueo!', 'Leíste al rematador.'], saque: ['¡Saque directo!', e.limpio ? 'Nadie la tocó.' : 'La recepción no pudo con ella.'] }[mio] || (g ? ['Punto para ' + tit(P.S.local), e.por === 'fuera' ? 'La tiraron afuera.' : ''] : e.por === 'fuera' ? (P.ult === P.yo ? ['Afuera', 'Bajá la mira un poco.'] : ['Punto de ' + tit(P.S.rival), 'La pelota se fue.']) : e.por === 'bloqueo' ? ['Te bloquearon', 'Buscá la línea o el hueco entre las manos.'] : ['Punto de ' + tit(P.S.rival), '']); if(!mio&&e.por!=='fuera'&&P.ult){
    const nombre=nombreToque(P.ult)
    const contacto={bloqueo:'Bloqueo',remate:'Remate',saque:'Saque',rec:'Recepción',arm:'Armado',suave:'Toque suave',pla:'Defensa'}[P.contacto]
    if(e.por==='bloqueo')T[0]=g?'¡Bloqueo de '+nombre+'!':'Bloqueó '+nombre
    if(contacto&&P.ult!==P.yo){
      T[1]=contacto+' de '+nombre+'. Cayó en campo '+(g?'rival.':'propio.')
    }else if(!T[1])T[1]=g?'La pelota cayó en campo rival.':'La pelota tocó nuestro piso.'
  }
  pista(...T, 2.1); J.sig = P.t + (mio === 'remate' || mio === 'bloqueo' ? 2.6 : 2.0); if (J.prac) J.prac(e); if (mio && pref.logros) logro({ remate: 'Primer punto de remate', bloqueo: 'Muro', saque: 'Sin escalas' }[mio]); if (P.est.mejor >= 90) logro('Tercer toque de 90'); if (P.est.mejorRacha >= 5) logro('Cinco seguidos'); if ((mio === 'remate' || mio === 'bloqueo') && !J.prac && J.grab.length>1 && P.t-J.grab[0].t>1 && !P.fin && (P.pts[0] + P.pts[1]) % 2 === 0) J.repEn=P.t+1.1
  if(mio==='remate'||mio==='bloqueo')J.ultGrab={fin:P.t+.46,valor:mio==='bloqueo'?92:J.tot||50}
  else if(!J.prac&&g&&P.contacto==='remate')J.ultGrab={fin:P.t+.46,valor:28}
}
const tit = s => s[0] + s.slice(1).toLowerCase(); function logro(t) { if (!t || pref.logros.includes(t)) return; pref.logros.push(t); guardar(); aviso('Logro: ' + t) }
// ------------------------------------------------- interfaz
const TACTO = matchMedia('(pointer:coarse)').matches; let tP = 0; function pista(a, b = '', s = 1.5) { const e = $('#pista'); e.innerHTML = '<b></b><i></i>'; if (TACTO && J.ctl !== 'cam') b = b.replace('Mantené el clic', 'Mantené el dedo').replace(' 1, 2 y 3 cambian el efecto.', '').replace('Clic o Espacio', 'Tocá').replace(/^Clic/, 'Tocá').replace('hacé clic', 'tocá'); e.firstChild.textContent = a; e.lastChild.textContent = b; e.classList.toggle('sin', !b); $('#pistaw').classList.add('ve'); tP = reloj + s } let tA = 0; function aviso(t) { $('#aviso').textContent = t; $('#avisow').classList.add('ve'); tA = reloj + 2.6 }
function marcador(p) { const P = J.P; if (!P) return; const S = P.S; $('#m-a').textContent = S.local; $('#m-b').textContent = S.rival; $('#m-1').textContent = P.pts[0]; $('#m-2').textContent = P.pts[1]; if(p){
    const e=$('#marc')
    e.animate([{transform:'scale(1)'},{transform:'scale(1.16) rotate(-2deg)',offset:.35},{transform:'scale(1)'}],
      {duration:500,easing:'cubic-bezier(.2,1.8,.4,1)'})
  } }
function trazos() { const P = J.P, n = P.fase === 'juego' && P.lado === 0 ? P.toques : P.fase === 'punto' && J.nt ? J.nt : 0; if (P.fase === 'juego') J.nt = P.lado === 0 || P.toques ? P.toques : J.nt; const vis = P.fase === 'juego' && P.lado === 0 ? P.toques : (P.t - (J.t3 ?? -9) < 1.2 ? 3 : 0); if (P.contacto && P.ult?.e === 0 && ['remate', 'suave'].includes(P.contacto) && J.lt !== P.B.t0 + P.contacto + P.est.remates) { J.lt = P.B.t0 + P.contacto + P.est.remates; J.t3 = P.t } son.capas(P.fase === 'juego' && P.lado === 0 ? P.toques + 1 : 0); if (vis !== J.vt) { J.vt = vis; $$('#traz path').forEach((p, i) => p.classList.toggle('on', i < vis)) } }
function pantalla(k) { J.pant = k; $$('.pan').forEach(p => p.classList.toggle('ve', p.id === 'p-' + k)); $('#hud').classList.toggle('ve', k === 'juego'); document.body.classList.toggle('jug', k === 'juego'); if (k !== 'juego') setTimeout(() => $(`#p-${k} button:not([disabled])`)?.focus({ preventScroll: true }), 60) }
// ------------------------------------------------- flujo
function nuevo(o) { J.mundo.surcos?.iniciar(); J.marcasRep=null; red.tejido.reiniciar(); J.mundo.pub.reiniciar(); part.L.fill(0); J.P = new Partido({ alt:J.mundo.alt, nivel: pref.nivel, ayuda: pref.ayuda, zurdo: pref.zurdo, semilla: Math.random() * 1e9 | 0, ...o }); J.grab = []; J.guard = []; J.toque=J.ultGrab=J.desenlace=null; J.gesto = J.pend = null; J.rep = J.foto = null; J.repEn = 0; J.sig = 0; J.prac = null; vestirEquipos(); marcador(); pintarTV() }
// Preparar los pases reales durante la transición. compileAsync no carga las
// texturas de las expresiones, los VAO del festejo ni las variantes de sombra.
async function prepararSaque(){
  const w=J.mundo,gl=R3.getContext()
  const volver=[]
  function cambiar(o,key,valor){
    if(!o||o[key]===valor)return
    volver.push([o,key,o[key]])
    o[key]=valor
  }
  const v=cam.clone()
  v.position.set(0,-10,2)
  v.lookAt(0,0,1.75)
  const extras=[mira3,cinta,estela,part.o]
  if(w.motas)extras.push(w.motas)
  try{
    for(const c of [...eq,pov]){
      cambiar(c.g,'visible',true)
      for(const o of c.g.children)cambiar(o,'frustumCulled',false)
    }
    for(const q of w.pub.L){
      cambiar(q.im,'visible',q.n>0)
      cambiar(q.im,'count',q.n)
    }
    for(const o of [...extras,conf.o,w.surcos?.granos]){
      cambiar(o,'visible',true)
      cambiar(o,'frustumCulled',false)
    }
    enfocar(img,v,J,sol,comun.tDet.value,pref.efectos)
    // No avanzar el reloj, la física, el audio ni las entradas en la carga.
    await R3.compileAsync(esc,v)
    img.dibujar(esc,v,w.piso.material.userData.u?w.piso:null,extras,w.pub)
  }finally{
    for(const [o,k,v] of volver)o[k]=v
  }
  // Esperar al trabajo enviado sin bloquear el hilo del navegador.
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(sync){
    gl.flush()
    try{
      while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED&&!gl.isContextLost())
        await new Promise(requestAnimationFrame)
    }finally{gl.deleteSync(sync)}
  }
}
async function jugar(sede,o={}){
  $('#velo').classList.add('ve')
  await esp(260)
  J.preparando=true
  try{
    J.menuCam=null
    if(sede!==J.sede){await ponerSede(sede);calidad(J.cal)}
    nuevo({sede,hasta:sede==='estadio'?15:11,sets:sede==='estadio'?3:1,...o})
    J.modo='juego';J.pausa=false;J.cam=0;conf.fie=false;J.fiesta=false
    pantalla('juego')
    son.menu=false
    $('#bcam').classList.toggle('ve',J.ctl==='cam')
    J.P.sacar()
    // Preparar la misma capa animada que se usa al marcar el primer punto.
    marcador(true)
    await prepararSaque()
  }finally{
    J.preparando=false
    $('#velo').classList.remove('ve')
  }
}
function practica(k, fin) { return jugar(J.sede === 'playa' ? 'galpon' : J.sede, { modo: k, hasta: 999 }).then(() => { let n = 0, b = 0; J.prac = e => { n++; const P = J.P; J.pracN = n; if (fin) fin(e, n) }; J.dar = k; J.P.dar(k); $('#marc').classList.add('oc') }) }
function tutorial() { const pasos = [['recepcion', 2, 'Primer toque: recepción'], ['armado', 2, 'Segundo toque: armado'], ['remate', 3, 'Tercer toque: remate']]; let i = 0; J.tuto = true; const ses = J.ses = (J.ses || 0) + 1; const va = () => { if (J.ses !== ses || !J.tuto) return; if (i >= pasos.length) { J.tuto = false; pref.tuto = true; guardar(); aviso('Ya sabés jugar'); setTimeout(() => J.ses === ses && jugar('galpon'), 1600); return } const [k, m, t] = pasos[i++]; practica(k, (e, n) => { if (n >= m) { J.dar = null; setTimeout(va, 1500) } }).then(() => aviso(t)) }; va() }
const TU = { js: ['Vos', 'Caro'], i: 0 }; function duelo() { const L = TU.js.map(n => ({ n, p: 0, b: 0 })); const ses = J.ses = (J.ses || 0) + 1; J.duelo = { L, i: 0, k: 0, por: 5, ronda: 0 }; const pinta = () => { $('#tabla').innerHTML = ''; L.forEach((q, i) => { const d = document.createElement('div'); d.className = i === J.duelo.i ? 'on' : ''; const a = document.createElement('span'), b = document.createElement('span'); a.textContent = q.n; b.textContent = q.p; d.append(a, b); $('#tabla').append(d) }); $('#tablaw').classList.add('ve') }; const turno = () => { const q = L[J.duelo.i]; pinta(); J.dar = null; J.espera = true; $('#t-n').textContent = 'Turno de ' + q.n; $('#t-s').textContent = 'Cinco pelotas para rematar. ' + (J.ctl === 'cam' ? 'Ponete frente a la cámara y levantá las manos.' : 'Tomá el mouse.'); pantalla('turno') }; J.turnoYa = () => { J.espera = false; pantalla('juego'); if (J.ctl === 'cam') web.calibrar(); J.dar = 'remate'; J.duelo.k = 0; J.P.dar('remate') }; practica('remate', e => { const D_ = J.duelo; if (!D_ || J.espera) return; const q = L[D_.i]; D_.k++; if (e.e === 0) q.p += e.m === 'remate' && e.limpio ? 2 : 1; pinta(); if (D_.k >= D_.por) { J.dar = null; setTimeout(() => { if (J.ses !== ses) return; if (D_.i + 1 < L.length) { D_.i++; turno() } else finDuelo(L) }, 1900) } }).then(() => { J.P.fase = 'espera'; J.P.acc = J.P.plan = null; turno() }) } function finDuelo(L) { const o = L.slice().sort((a, b) => b.p - a.p); J.duelo = null; $('#tablaw').classList.remove('ve'); $('#d-t').textContent = o.length > 1 && o[0].p === o[1].p ? 'Empate' : 'Ganó ' + o[0].n; $('#d-l').innerHTML = ''; o.forEach(q => { const d = document.createElement('div'); d.className = 'fila'; const a = document.createElement('span'), b = document.createElement('b'); a.textContent = q.n; b.textContent = q.p; d.append(a, b); $('#d-l').append(d) }); J.fiesta = true; son.ovacion(1); pantalla('duelofin') }
function finPartido(g) { const P = J.P, E = P.est; J.fiesta = g; if (g) { if (!pref.ganadas.includes(J.sede)) pref.ganadas.push(J.sede); son.ovacion(1) } for (const k of ['puntosRemate', 'bloqueos', 'saques']) pref.est[k] = (pref.est[k] || 0) + E[k]; pref.rec.toque = Math.max(pref.rec.toque || 0, E.mejor); guardar(); const F = g && J.sede === 'estadio'; if (F) logro('Campeones'); $('#f-t').textContent = F ? 'Campeones' : g ? 'Ganaron' : 'Perdieron'; $('#f-s').textContent = `${tit(P.S.local)} ${P.o.sets > 1 ? P.sets[0] : P.pts[0]}, ${tit(P.S.rival)} ${P.o.sets > 1 ? P.sets[1] : P.pts[1]}. ${P.S.n}.`; $('#f-e').innerHTML = [['Remates ganados', E.puntosRemate + ' de ' + E.remates], ['Bloqueos', E.bloqueos], ['Saques directos', E.saques], ['Recepciones limpias', E.recepBien + ' de ' + E.recep], ['Tu mejor tercer toque', E.mejor]].map(([a, b]) => `<div class="fila"><span>${a}</span><b>${b}</b></div>`).join(''); $('#b-rep').hidden = !J.guard?.length; J.menuCam = dr => { J.ang = (J.ang || 0) + dr * .10; const c = cam; c.up.set(0, 0, 1); c.position.set(Math.sin(J.ang) * 5.2 + P.yo.x * .3, -4.2 - Math.cos(J.ang) * 4.6, 1.9); c.lookAt(P.yo.x * .4, -3.4, 1.35); c.fov = 44; c.updateProjectionMatrix() }; pantalla('fin') }
function pausar(v) { if (J.modo !== 'juego' || J.pant === 'fin' || J.pant === 'turno') return; J.pausa = v; if (v) { son.lento(0); pantalla('pausa') } else pantalla('juego') }
function alMenu() { J.ses = (J.ses || 0) + 1; J.pausa = false; J.dar = null; J.prac = null; J.duelo = null; J.tuto = false; J.fiesta = false; J.rep = J.foto = null; $('#tablaw').classList.remove('ve'); $('#marc').classList.remove('oc'); $('#bcam').classList.remove('ve'); web.cerrar(); J.ctl = 'mouse'; son.lento(0); (async () => { $('#velo').classList.add('ve'); await esp(250); await ponerSede('galpon'); calidad(J.cal); portada3D(); pantalla('portada'); $('#velo').classList.remove('ve') })() }
function portada3D() { nuevo({ sede: 'galpon', modo: 'menu' }); J.modo = 'menu'; son.menu = true; const P = J.P, me = P.yo; P.fase = 'espera'; me.x = me.tx = 1.45; me.y = me.ty = -9.9; me.a = 'menu'; P.B.p = [me.x + .40, me.y + .10, .98]; P.B.viva = false; J.menuCam = dr => { J.ang = (J.ang || 0) + dr; const s = Math.sin(J.ang * .16), v = J.pant === 'vestuario', c = cam; c.up.set(0, 0, 1); J.mp ??= [-.35, -13.4, .95, .1, -5, 1.62, 32]; const t = v ? [me.x + .05 + Math.sin(J.giro || 0) * 3.3, me.y + Math.cos(J.giro || 0) * 3.3, 1.30, me.x + (innerWidth > innerHeight * 1.2 ? .80 * innerWidth / innerHeight : 0) * Math.cos(J.giro || 0), me.y - (innerWidth > innerHeight * 1.2 ? .80 * innerWidth / innerHeight : 0) * Math.sin(J.giro || 0), innerWidth > innerHeight * 1.2 ? .98 : .45, 40] : [-.35 + s * .35 + mouse.ax * .12, -13.4, .95 + s * .06 + mouse.ay * .05, .1, -5, 1.62, 34]; for (let i = 0; i < 7; i++) J.mp[i] += (t[i] - J.mp[i]) * (1 - Math.exp(-dr * 3)); c.position.set(J.mp[0], J.mp[1], J.mp[2]); c.lookAt(J.mp[3], J.mp[4], J.mp[5]); c.fov = J.mp[6]; c.updateProjectionMatrix() } }
// ------------------------------------------------- repetición y foto
function instante() {
  const P=J.P
  return {t:P.t, marcas:J.mundo.surcos?.historia, red:P.tejido.y.slice(), b:[...P.B.p,P.B.apl],q:pel.quaternion.toArray(),n:P.B.apln.slice(),
    c:eq.map(c=>[c.g.position.x,c.g.position.y,c.g.position.z,c.yaw,new Float32Array(c.v),c.j.a,c.u.uTela.value.toArray()])}
}
function grabar(){
  const g=J.grab,t=J.P.t,ant=g[g.length-1]
  if(ant&&t-ant.t<1/90&&!J.toque)return
  const f=instante()
  f.toque=J.toque;J.toque=null
  g.push(f)
  while(g.length>1&&g[0].t<t-5.6)g.shift()
  if(J.ultGrab&&t>=J.ultGrab.fin){
    const corte=g.filter(x=>x.t>=J.ultGrab.fin-4.6)
    if(corte.length>1){
      J.guard.push({g:corte,v:J.ultGrab.valor})
      J.guard.sort((a,b)=>b.v-a.v)
      J.guard.length=Math.min(3,J.guard.length)
    }
    J.ultGrab=null
  }
}
const giro=new THREE.Quaternion(),telaGrabada=new THREE.Vector4()
function pose(f,s=f,t=f.t){
  const u=f===s?0:clamp((t-f.t)/Math.max(.00001,s.t-f.t),0,1)
  eq.forEach((c,i)=>{
    const q=f.c[i],r=s.c[i]
    if(!q||!r)return
    const rot=r[3]-q[3]
    c.poner(lerp(q[0],r[0],u),lerp(q[1],r[1],u),lerp(q[2],r[2],u),q[3]+u*Math.atan2(Math.sin(rot),Math.cos(rot)))
    for(let j=0;j<NP;j++)c.v[j]=lerp(q[4][j],r[4][j],u)
    if(q[6])c.u.uTela.value.fromArray(q[6]).lerp(telaGrabada.fromArray(r[6]),u)
    c.aplicar(t,q[5])
  })
  J.marcasRep=f.marcas
  if(f.red)red.tejido.forma(f.red,s.red,u)
  const B=J.P.B
  B.p=f.b.slice(0,3).map((v,i)=>lerp(v,s.b[i],u));B.apl=lerp(f.b[3],s.b[3],u)
  B.apln=(u<.5?f:s).n.slice()
  pel.quaternion.fromArray(f.q).slerp(giro.fromArray(s.q),u)
}
function repetir(g,fin){
  if(!g?.length)return fin?.()
  J.rep=proyectar(g,fin,instante())
  pose(J.rep.g[J.rep.i])
  const toque=g.find(f=>f.t===J.rep.impacto)?.toque
  const jugador=toque&&J.P.J.find(j=>j.id===toque.id)
  const texto=toque&&({remate:'Remate',bloqueo:'Bloqueo',arm:'Armado',saque:'Saque',rec:'Recepción',pla:'Defensa'})[toque.kind]
  $('#rotulo b').textContent='Repetición'+(texto&&jugador?' · '+texto+(toque.yo?'':' de '+nombreToque(jugador)):'')
  $('#rotulo').classList.add('ve')
  $('#pistaw').classList.remove('ve')
}
function camRep(dr){encuadre(J.rep,cam,dr)}
function abrirFoto() { if (!J.grab.length || J.modo !== 'juego') return; J.foto = { volver:instante(),g: J.grab.slice(), i: J.grab.length - 1, a: .8, e: .12, d: 3.6, f: 42, h: 1.7 }; J.pausa = true; $('#s-mom').max = J.foto.g.length - 1; $('#s-mom').value = J.foto.i; pantalla('foto') } function camFoto() { const f = J.foto; f.i = +$('#s-mom').value; f.f = +$('#s-len').value; f.d = +$('#s-dis').value; f.h = +$('#s-alt').value; const g = f.g[f.i | 0]; pose(g); const y = g.c[0], c = cam, x = lerp(y[0], g.b[0], .3), z = lerp(y[1], g.b[1], .3); c.up.set(0, 0, 1); c.position.set(x + Math.sin(f.a) * Math.cos(f.e) * f.d, z + Math.cos(f.a) * Math.cos(f.e) * f.d, Math.max(.15, f.h + Math.sin(f.e) * f.d)); c.lookAt(x, z, f.h); c.fov = f.f; c.updateProjectionMatrix() }
function bajar(b, n) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) } function sacarFoto() { J.captura = true } let mrec = null; function grabarClip() { const g = J.foto?.g; if (!g || mrec || !window.MediaRecorder) return aviso('Este navegador no permite grabar video.'); const s = $('#c').captureStream(30), t = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find(x => MediaRecorder.isTypeSupported(x)); if (!t) return aviso('Este navegador no permite grabar video.'); const ch = []; mrec = new MediaRecorder(s, { mimeType: t, videoBitsPerSecond: 12e6 }); mrec.ondataavailable = e => ch.push(e.data); mrec.onstop = () => { bajar(new Blob(ch, { type: t }), 'Tercer-Toque.' + (t.includes('mp4') ? 'mp4' : 'webm')); mrec = null; aviso('Clip guardado') }; mrec.start(); aviso('Grabando la jugada'); pose(J.foto.volver); J.foto = null; repetir(g, () => { mrec?.stop(); abrirFoto() }) }
// ------------------------------------------------- cuadro
const _m = new THREE.Matrix4(), _e = new THREE.Matrix4();
function pelota(){
  const B=J.P.B
  pel.material.userData.piso.value=J.mundo.alt?.(B.p[0],B.p[1])||0
  if(!J.rep&&!J.foto)pel.quaternion.fromArray(B.q)
  const a=B.viva||J.rep?clamp(B.apl,0,1)*.165:0
  _m.makeRotationFromQuaternion(pel.quaternion)
  const M=_m.elements
  M[12]=B.p[0];M[13]=B.p[1];M[14]=B.p[2]
  if(a>.001){
    // Aplastar según la normal de entrada, también al reproducir en cámara
    // lenta. Mantener el volumen y acercar el parche a la superficie.
    const n=B.apln,s=1-a,k=1/Math.sqrt(s),E=_e.identity().elements
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)E[j*4+i]=(i===j?k:0)+(s-k)*n[i]*n[j]
    _m.premultiply(_e)
    for(let i=0;i<3;i++)M[12+i]=B.p[i]-RB*a*n[i]
  }
  pel.matrix.copy(_m)
  pel.matrixWorldNeedsUpdate=true
}
function ayudas(dr) {
  const P = J.P, a = P.acc, B = P.B, m = mira3, S = P.S; const ver = J.modo === 'juego' && !J.pausa && !J.rep && !J.foto; m.visible = false; cinta.material.uniforms.a.value *= Math.exp(-dr * 10); cinta.visible = cinta.material.uniforms.a.value > .02; const aro=img.fin.uniforms.aro.value; aro.z=0;
  if (ver && a) { if ((a.k === 'rem' || a.k === 'saq') && !a.usado && (a.k === 'saq' || a.t - P.t < .85)) { const sv = a.k === 'saq', x = mouse.ax * (sv ? 4.0 : 4.35), y = sv ? lerp(3.2, 8.6, clamp(.62 + mouse.ay * .38, 0, 1)) : lerp(3.6, 8.75, clamp(.55 + mouse.ay * .45, 0, 1)); let c = [1, .70, .22]; if (J.ctl !== 'cam') { m.visible = true; const z = S.arena ? J.mundo.alt(x, y) + .028 : .012; m.position.set(x, y, z); const s = .8 + .06 * Math.sin(reloj * 7); m.scale.set(s, s, 1) } if (a.k === 'rem' && pref.nivel < 2 && a.t - P.t < .45) { const b = J.ctl === 'cam' ? [clamp((pref.zurdo ? web.s.L[0] + .19 : web.s.R[0] - .19) * 3.2, -1, 1) * 4.35, 6.8] : [x, y], p = a.p, k = p[1] / (p[1] - b[1]), xr = lerp(p[0], b[0], k), bl = P.J.some(j => j.e && j.a === 'blo' && Math.abs(j.x - xr) < .31); c = bl ? [.95, .10, .10] : [1, .62, .16]; const pts = []; for (let i = 0; i < 40; i++) { const t = i / 39; pts.push([lerp(p[0], b[0], t), lerp(p[1], b[1], t), lerp(p[2], .1, t) + .30 * t * (1 - t)]) } tira(cinta, pts, .014); cinta.material.uniforms.c.value.set(...c); cinta.material.uniforms.a.value = lerp(cinta.material.uniforms.a.value, .85, .3); cinta.material.uniforms.T.value = reloj; cinta.visible = true } m.material.uniforms.c.value.set(...c) }
    if (a.k !== 'saq' && pref.ayuda > 0 && J.cam === 0) { const r = a.t - P.t; if (r > -.05 && r < .9) { const q = new V3(B.p[0], B.p[1], B.p[2]); if (a.k === 'blo'&&r>.14) { const j = a.at; const w=suav(.14,.44,r); q.lerp(new V3(j.x,j.y,j.z+2.55),w) } q.project(cam); if (q.z < 1 && Math.abs(q.x) < 1.05 && Math.abs(q.y) < 1.05) { const d = 74 + clamp(r, 0, .9) * 210, pf = Math.abs(r) < .17 * P.vent * .6; const px=R3.domElement.width/innerWidth
        aro.set((q.x*.5+.5)*R3.domElement.width,(q.y*.5+.5)*R3.domElement.height,d*px*.5,pf?-px:px)
      }
    }
  }
  }
  const ps = $('#pot'); if (ver && a?.k === 'saq' && J.ctl !== 'cam') { ps.classList.add('ve'); $('#pot i').style.transform = 'scaleX('+clamp((a.car||0)/1.15,0,1)+')'; $$('#pot span').forEach((s, i) => s.classList.toggle('on', i === (a.tipo | 0))) } else ps.classList.remove('ve');
  const h = estela.h, alpha = estela.material.uniforms.a
  // Limit the trail in court metres rather than frames, including slow motion.
  estela.visible = false
  if (B.viva && !J.rep && !J.foto && pref.efectos) {
    const full = pref.efectos === 2
    h.unshift(B.p.slice())
    let length = 0
    for (let i = 1; i < h.length; i++) {
      const p = h[i-1], q = h[i], segment = Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])
      const left = (full ? 6 : 1.25) - length
      if (segment > left) {
        h[i] = p.map((v,j) => lerp(v,q[j],left/segment))
        h.length = i+1
        break
      }
      length += segment
    }
    if (h.length > 40) h.length = 40
    const intensity = clamp((Math.hypot(...B.v)-9)/10,0,1) * (full ? 1 : .32)
    alpha.value += (intensity-alpha.value) * (1-Math.exp(-dr*15))
    if (h.length > 1 && alpha.value > .02) {
      tira(estela,h,t => (full ? .075 : .042)*Math.max(0,1-t*40/(h.length-1)))
      estela.visible = true
    }
  } else { h.length = 0; alpha.value = 0 }
}
function contactos() {
  const datos=J.mundo.piso.material.userData,u=datos.u||datos.contactos
  if(!u)return
  const q=u.uCont.value,e=u.uSuela.value,B=J.P.B
  const distancia=Math.max(0,B.p[2]-RB-(J.mundo.alt?.(B.p[0],B.p[1])||0))
  q[0].set(B.p[0],B.p[1],.109+distancia*.26,.89*Math.exp(-distancia*3.25))
  let n=1
  for(let i=0;i<eq.length;i++){
    const c=i||J.cam||J.rep||J.foto||J.menuCam?eq[i]:pov
    if(!c?.g.visible)continue
    const sk=c.sk
    for(const lado of 'LR'){
      const hueso='foot.'+lado
      const a=sk.hueso(hueso),r=sk.Rg[sk.ix[hueso]],h=sk.c[lado].ank+sk.sole
      const largo=-sk.c[lado].piv[1]
      // Proyectar por separado talón y antepié. Una pierna en vuelo pierde
      // primero la sombra ceñida, luego la más amplia y difusa.
      const suelo=y=>c.mundo([a[0]+r[1]*y-r[2]*h,a[1]+r[4]*y-r[5]*h,a[2]+r[7]*y-r[8]*h])
      const talon=suelo(largo*.16),punta=suelo(-largo*1.15)
      const dx=punta[0]-talon[0],dy=punta[1]-talon[1],d=Math.max(.001,Math.hypot(dx,dy))
      const arena=J.mundo.alt?.(talon[0],talon[1])||0
      const z=Math.max(0,Math.min(talon[2],punta[2])-arena)
      q[n].set((talon[0]+punta[0])*.5,(talon[1]+punta[1])*.5,.073*sk.k+z*.48,Math.exp(-6.4*z))
      if(J.mundo.surcos&&!J.rep&&!J.foto&&J.modo==='juego'&&!J.pausa){
        const j=J.P.J[i]
        J.mundo.surcos.pisar(2*i+(lado==='R'?1:0),J.P.t,q[n].x,q[n].y,dx/d,dy/d,z,hyp(j.vx,j.vy))
      }
      e[n++].set(dx/d,dy/d,d*.5,clamp((talon[2]-punta[2])*7.4,-1,1))
    }
  }
  for(;n<q.length;n++)q[n].w=0
  const h=J.mundo.surcos
  if(h)h.ver(J.rep&&J.marcasRep||h.historia,J.rep?.t??J.P.t,pref.efectos)
}
let ant = 0, prom = 16, malos = 0; function cuadro(now) {
  if(J.preparando){ant=now;return}
  const dr = clamp((now - ant) / 1000, .001, .1); if (ant) { tiempoMs.push(now - ant); if (tiempoMs.length > 600) tiempoMs.shift(); prom += (now - ant - prom) * .04; if (pref.calidad === 'auto' && J.modo === 'juego' && !J.pausa) { malos = prom > 27 ? malos + dr : Math.max(0, malos - dr); if (malos > 4) { const o = ['Ultra', 'Alto', 'Medio', 'Eco'], i = o.indexOf(J.cal); if (i < 3) { calidad(o[i + 1]) } malos = 0; prom = 16 } } } ant = now; reloj += dr; const P = J.P; if (!P) return; mandoPad(); const s = 1 - Math.exp(-dr * 16); mouse.ax += (mouse.x - mouse.ax) * s; mouse.ay += (mouse.y - mouse.ay) * s; if (J.ctl === 'cam') { web.sondear(now); if (J.pant === 'juego' || J.pant === 'calibra') web.dibujar(J.pant === 'juego' ? $('#mini') : $('#grande')) } if (J.pant === 'calibra') calibraPaso(dr);
  let dt = 0; if (J.foto) { } else if (J.rep) { const r=J.rep
    if(!avanzar(r,dr)){
      const f=r.fin
      pose(r.guardar)
      J.rep=null; $('#rotulo').classList.remove('ve'); f?.(); if (!f && P.fase === 'punto') P.t = Math.max(P.t, J.sig) }else{
      pose(r.g[r.i],r.g[r.i+1],r.t)
      if(!r.sono&&r.t>=r.impacto){
        const f=r.g.find(f=>f.t===r.impacto)
        if(f?.toque)son.golpe(f.toque.kind,f.toque.f??.6,3,clamp(f.b[0]*.14,-.68,.68),false)
        r.sono=true
      }
    } } else if (!J.pausa) {
    if (J.modo === 'juego' && J.pant !== 'turno' && J.pant !== 'fin' && J.pant !== 'duelofin') { const a = P.acc; let ob = 1; if (a?.k === 'rem' && pref.lento && !a.usado) { const cal = (P.cali[0] + P.cali[1]) / 2, le = .075 + .13 * cal; const r = a.t - P.t; if (r < le + .02 && r > -.03) ob = .2 } J.lento = (J.lento || 0) + ((ob < 1 ? 1 : 0) - (J.lento || 0)) * (1 - Math.exp(-dr * 14)); P.ts += (ob - P.ts) * (1 - Math.exp(-dr * 26)); son.lento(ob < 1 ? 1 : 0); controles(dr * P.ts); P.paso(dr); dt = dr * P.ts; sucesos(); if (P.fase === 'punto' && !P.fin && P.t > J.sig) { if (J.dar) P.dar(J.dar); else if (!J.prac) P.sacar(); J.sig = 1e9; if (P.fase !== 'punto') { J.sig = 0 } } if(J.desenlace&&P.t>=J.desenlace.t){
        finPartido(J.desenlace.gana)
        J.desenlace=null
      } } else { P.t += dr; dt = dr }
    eq.forEach(c => { if (J.modo === 'menu') menuPose(c, dt); else animar(c, dt) }); if (J.modo === 'juego') { mundoPOV(dt, dr); if (P.fase==='saque'&&J.anterior!=='saque')J.grab.length=0;J.anterior=P.fase } if (P.fase === 'saque' && J.modo === 'juego') { const q = P.sacador, c = q === P.yo ? null : eq[P.J.indexOf(q)]; if (c) { const r = (q.tc - P.t); if (r > .60) { const h = c.mundo(c.sk.hueso('finger3-1.L')); P.B.p = [h[0], h[1], h[2] + .12] } else { const u = .60 - r, h = c.mundo(c.sk.hueso('finger3-1.L')); P.B.p = [q.x + (q.e ? -.18 : .18), q.y - Math.sign(q.y) * .35, 1.35 + 4.4 * u - 4.9 * u * u + .15] } } else if (P.acc?.est === 'listo' && J.ejes) { const h = pov.mundo(pov.sk.hueso('finger3-1.L')); P.B.p = [h[0] + .02, h[1] + .05, h[2] + .115] } } }
  if(J.repEn&&P.t>=J.repEn&&!J.pausa&&!J.rep&&!J.foto){
    J.repEn=0
    repetir(J.grab.slice())
  }
  $('#marc').style.opacity = $('#traz').style.opacity = J.rep ? 0 : ''; const terc = J.cam !== 0 || !!J.rep || !!J.foto || !!J.menuCam; pov.g.visible = !terc && J.pant !== 'turno' && J.pant !== 'duelofin'; if (eq[0]) eq[0].g.visible = terc; 
  camara(dr); pelota()
  if(J.modo==='menu')red.paso(dt)
  else if(!J.rep&&!J.foto&&(P.tejido.viento||P.tejido.activo||red.ondulando)){
    red.tejido.forma(P.tejido.y)
    red.ondulando=P.tejido.activo>0
  }
  if(J.modo==='juego'&&!J.rep&&!J.foto&&dt>0&&J.pant==='juego'&&P.fase!=='espera')grabar()
  ayudas(dr); part.paso(dt,J.mundo.alt); part.o.visible=!!pref.efectos&&!J.rep&&!J.foto; conf.paso(dr, J.fiesta); const w = J.mundo; w.led?.forEach((t, i) => { if (t) t.offset.x = reloj * .035 }); w.pub.paso(dr, J.fiesta ? 1 : clamp(P.excita, 0, 1)); son.publico(clamp(P.excita, 0, 1)); contactos(); if (J.modo === 'juego') trazos();
  const f = img.fin.uniforms; f.lento.value = J.modo === 'juego' && !terc ? J.lento || 0 : 0; f.T.value = reloj % 97; f.rad.value = terc ? 0 : clamp((J.lento || 0) * 1.1 + (P.yo.z > .1 ? .35 : 0) + (J.gesto?.k === 'gol' ? .8 : 0), 0, 1.6) * (pref.estable ? .3 : 1) * (pref.efectos===2 ? 1 : pref.efectos*.35); if (tP && reloj > tP) { tP = 0; $('#pistaw').classList.remove('ve') } if (tA && reloj > tA) { tA = 0; $('#avisow').classList.remove('ve') } R3.info.reset()
  enfocar(img,cam,J,sol,comun.tDet.value,pref.efectos)
  if(w.motas)actualizarMotas(w.motas,sol,img,J.rep?.t??P.t,pref.efectos)
  img.dibujar(esc, cam, w.piso.material.userData.u ? w.piso : null, [mira3, cinta, estela, part.o, ...(w.motas?[w.motas]:[])], w.pub); if (J.captura) { J.captura = false; $('#c').toBlob(b => { bajar(b, 'Tercer-Toque.png'); aviso('Foto guardada') }, 'image/png') } J.n = (J.n || 0) + 1
}
function menuPose(c, dt) { const j = c.j, me = J.P.yo; if (c !== eq[0]) { c.g.visible = false; return } const v = J.pant === 'vestuario'; T_.set(POS.parado); T_[MD] = .36; T_[MD + 1] = .10; T_[MD + 2] = 1.02; T_[MD + 3] = -.55; T_[MD + 4] = .35; T_[MD + 5] = -.75; T_[MD + 6] = -.75; T_[MD + 7] = -.1; T_[MD + 8] = .35; T_[MD + 9] = .9; T_[MD + 10] = -.8; T_[MD + 11] = 0; for (const [i, x] of [16, 22, 22, 24, 28].entries()) T_[MD + 12 + i] = x; T_[MD + 17] = 8; if (v) { T_[9] = -.3 + mouse.ax * .8; T_[10] = 4; T_[11] = 1.7; T_[MI] = -.30; T_[MI + 1] = .02; T_[MI + 2] = 1.08; T_[MI + 3] = .75; T_[MI + 4] = .35; T_[MI + 5] = -.55; T_[MI + 6] = .4; T_[MI + 7] = .25; T_[MI + 8] = .9; T_[MI + 9] = -1; T_[MI + 10] = -.35; T_[MI + 11] = -.1; for (const [i, x] of [30, 60, 70, 75, 75].entries()) T_[MI + 12 + i] = x } else { T_[9] = -.6; T_[10] = 8; T_[11] = 2 } const t = reloj; T_[2] += Math.sin(t * 1.5) * .004; T_[6] += Math.sin(t * 1.5) * .7; T_[0] += Math.sin(t * .5) * .015; const e = 1 - Math.exp(-dt * 5); for (let i = 0; i < NP; i++) c.v[i] += (T_[i] - c.v[i]) * e; c.yaw += ((v ? 0 : .07) - c.yaw) * e; c.poner(me.x, me.y, 0, c.yaw); c.aplicar(); const h = c.mundo(c.sk.hueso('finger3-1.R')), a = c.yaw; J.P.B.p = [h[0] - .02 * Math.cos(a), h[1] + .055, h[2] + .085] }
// ------------------------------------------------- calibración
let cq = 0; function calibraPaso(dr) { if (!web.ok) return; const s = web.s, v = s.vis, ok = (id, x) => $(id).classList.toggle('ok', !!x); ok('#c1', s.ve && v.cabeza > .5); ok('#c2', s.ve && v.brazos > .5); ok('#c3', pref.sentado || (s.ve && v.cadera > .5)); const m = s.ve && v.manos > .5 && s.arriba; ok('#c4', m); const listo = m && v.brazos > .4 && (pref.sentado || v.cadera > .4); cq = listo ? cq + dr : Math.max(0, cq - dr * 2); $('#c-b').style.width = clamp(cq / 1, 0, 1) * 100 + '%'; $('#c-m').textContent = !s.ve ? 'Buscándote en la imagen' : v.manos < .5 ? 'No veo tus dos manos' : !s.arriba ? 'Levantá las manos sobre la cabeza' : 'Quedate ahí un segundo'; if (cq > 1) { cq = 0; web.calibrar(); son.ovacion(.4); aviso('Listo, ya te tengo'); const f = J.trasCal; J.trasCal = null; f?.() } }
async function conCamara(f) { J.trasCal = f; J.ctl = 'cam'; pantalla('calibra'); $('#c-m').textContent = 'Esperando permiso'; $('#c-e').textContent = ''; try { await web.abrir(t => $('#c-m').textContent = t) } catch (e) { $('#c-e').textContent = e.message; $('#c-m').textContent = 'Sin cámara'; J.ctl = 'mouse' } }
// ------------------------------------------------- eventos
function mandoPad() { const g = navigator.getGamepads?.()[0]; if (!g) { J.pad = null; return } const z = v => Math.abs(v) > .18 ? v : 0; J.pad = { x: z(g.axes[0]), y: -z(g.axes[1]) }; if (Math.abs(g.axes[2]) > .1 || Math.abs(g.axes[3]) > .1) { mouse.x = clamp(g.axes[2] * 1.05, -1, 1); mouse.y = clamp(-g.axes[3] * 1.05, -1, 1) } const b = i => g.buttons[i]?.pressed, p = J.pb || {}; const ed = (i, f, u) => { if (b(i) && !p[i]) f(); if (!b(i) && p[i]) u?.(); p[i] = b(i) }; if (J.pant === 'juego') { ed(0, () => golpear(), () => soltarSaque()); ed(1, () => golpear({ suave: 1 })); ed(3, () => J.cam = (J.cam + 1) % 4); ed(9, () => pausar(true)) } else { ed(0, () => document.activeElement?.click?.()); ed(12, () => foco(-1)); ed(13, () => foco(1)); ed(9, () => J.pausa && pausar(false)) } J.pb = p } function foco(d) { const L = $$('.pan.ve button:not([disabled]),.pan.ve input,.pan.ve select').filter(x => x.offsetParent), i = L.indexOf(document.activeElement); L[(i + d + L.length) % L.length]?.focus() }
const cv = $('#c'); addEventListener('pointermove', e => { mouse.x = clamp((e.clientX / innerWidth * 2 - 1) * 1.15, -1, 1); mouse.y = clamp((1 - e.clientY / innerHeight * 2) * 1.2, -1, 1); if (J.foto && mouse.d) { J.foto.a -= e.movementX * .006; J.foto.e = clamp(J.foto.e + e.movementY * .004, -.3, 1.2) } if (J.pant === 'vestuario' && mouse.d) J.giro = (J.giro || 0) - e.movementX * .008 }); addEventListener('pointerdown', e => { if (e.target.closest('button,input,.pan.ve .hoja')) return; mouse.d = true; if (J.rep) { J.rep.i = 1e9; return } if (J.pant === 'juego') { if (e.pointerType === 'touch') { mouse.x = clamp((e.clientX / innerWidth * 2 - 1) * 1.15, -1, 1); mouse.y = clamp((1 - e.clientY / innerHeight * 2) * 1.2, -1, 1); mouse.ax = mouse.x; mouse.ay = mouse.y } golpear({ suave: e.button === 2 || e.shiftKey }) } }); addEventListener('pointerup', () => { mouse.d = false; if (J.pant === 'juego') soltarSaque() }); addEventListener('contextmenu', e => { if (J.modo === 'juego') e.preventDefault() });
addEventListener('keydown', e => { if (e.target.matches?.('input[type=text]') && e.code !== 'Escape') return; const n = !tecla[e.code]; tecla[e.code] = 1; if (!n) return; if (J.pant === 'juego') { if (J.rep) { J.rep.i = 1e9; return } if (e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); golpear() } else if (e.code === 'KeyQ') golpear({ suave: 1 }); else if (e.code === 'KeyC') { J.cam = (J.cam + 1) % 4; aviso(['Primera persona', 'Cámara de seguimiento', 'Cámara lateral', 'Pizarra'][J.cam]) } else if (e.code === 'Tab') { e.preventDefault(); J.cam = J.cam === 3 ? 0 : 3 } else if (e.code === 'KeyP') abrirFoto(); else if (e.code === 'Escape') pausar(true); else if (/Digit[123]/.test(e.code) && J.P.acc?.k === 'saq') J.P.acc.tipo = +e.code[5] - 1; if (e.code.startsWith('Arrow')) e.preventDefault() } else if (e.code === 'Escape') { if (J.foto) { cerrarFoto() } else if (J.pausa) pausar(false); else if (['gira', 'vestuario', 'ajustes', 'practica', 'turnos', 'como', 'calibra'].includes(J.pant)) $(`#p-${J.pant} [data-atras]`)?.click() } else if (['ArrowDown', 'ArrowUp'].includes(e.code) && !e.target.matches?.('input,select')) { e.preventDefault(); foco(e.code === 'ArrowDown' ? 1 : -1) } }); addEventListener('keyup', e => { tecla[e.code] = 0; if ((e.code === 'Space' || e.code === 'KeyE') && J.pant === 'juego') soltarSaque() }); addEventListener('blur', () => { for (const k in tecla) tecla[k] = 0; if (J.pant === 'juego' && !window.__prueba) pausar(true) }); document.addEventListener('visibilitychange', () => { if (document.hidden && J.pant === 'juego') pausar(true) }); addEventListener('pagehide', () => web?.cerrar());
function cerrarFoto() { if(J.foto)pose(J.foto.volver); J.foto = null; pantalla('pausa') } let elegido = 'mouse';
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b) return; son.iniciar(); son.volumen(pref.vol); son.musica(pref.mus); son.ui(1); const a = b.dataset.a, v = b.dataset.v; const ir = f => elegido === 'cam' && !web.ok ? conCamara(f) : (J.ctl = elegido === 'cam' ? 'cam' : 'mouse', f());
  ({ cam: () => { elegido = 'cam'; pintaGira(); pref.tuto ? pantalla('gira') : ir(tutorial) }, mouse: () => { elegido = 'mouse'; J.ctl = 'mouse'; pintaGira(); pref.tuto ? pantalla('gira') : tutorial() }, ir: () => { if (v === 'gira') pintaGira(); if (v === 'vestuario') pintaVest(); if (v === 'ajustes') pintaAj(); if (v === 'turnos') pintaTur(); J.giro = 0; pantalla(v) }, sede: () => ir(() => jugar(v)), prac: () => ir(() => practica(v)), tuto: () => ir(tutorial), duelo: () => { TU.js = $$('#t-l input').map(x => x.value.trim().slice(0, 12)).filter(Boolean); if (!TU.js.length) TU.js = ['Vos']; ir(duelo) }, sumar: () => { if (TU.js.length < 6) { TU.js = $$('#t-l input').map(x => x.value); TU.js.push(''); pintaTur() } }, ctl: () => { elegido = v; pintaGira(); pintaTur(); $$('[data-a=ctl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === elegido)) }, turno: () => J.turnoYa(), pausaT: () => pausar(true), sigue: () => pausar(false), reinicia: () => { const o = J.P.o; J.tuto = false; if (J.duelo) return duelo(); if (J.dar) return practica(J.dar); jugar(o.sede) }, revancha: () => jugar(J.P.o.sede), otra: () => duelo(), menu: alMenu, foto: abrirFoto, nofoto: cerrarFoto, saca: sacarFoto, clip: grabarClip, rep: () => { const L = J.guard.slice(); const m = J.menuCam; J.menuCam = null; pantalla('nada'); const s = () => L.length ? repetir(L.shift().g, s) : (J.menuCam = m, pantalla('fin')); s() }, sinCam: () => { web.cerrar(); elegido = 'mouse'; J.ctl = 'mouse'; const f = J.trasCal; J.trasCal = null; f ? f() : pantalla('portada') }, recal: () => { J.pausa = false; const f = () => pantalla('juego'); if (web.ok) { J.trasCal = f; pantalla('calibra') } else conCamara(f) }, set: () => { const [k, x] = v.split(':'); pref[k] = isNaN(+x) ? (x === 'si' ? true : x === 'no' ? false : x) : +x; guardar(); web.zurdo = pref.zurdo; web.sentado = pref.sentado; if (k === 'calidad') calidad(x === 'auto' ? autoCal() : x); if (J.P && J.pant === 'ajustes') { J.P.o.lento = pref.lento } if (J.pant === 'vestuario') { vestirEquipos(); pintaVest() } else pintaAj() }, llena: () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.() }, todas: () => { pref.todas = true; guardar(); pintaGira() } })[a]?.()
}); document.addEventListener('input', e => { const k = e.target.dataset?.p; if (!k) return; if (k === 'numero') pref.numero = clamp(parseInt(e.target.value) || 0, 0, 99); else if (k === 'nombre') pref.nombre = e.target.value.slice(0, 10); else { pref[k] = +e.target.value; son.volumen(pref.vol); son.musica(pref.mus) } guardar(); if (k === 'nombre' || k === 'numero') { clearTimeout(J.tv); J.tv = setTimeout(vestirEquipos, 250) } });
const ORD = ['galpon', 'playa', 'terraza', 'estadio']; function pintaGira() { const n = pref.ganadas; $('#g-l').innerHTML = ORD.map((k, i) => { const ab = pref.todas || i === 0 || n.includes(ORD[i - 1]); return `<button class="foto" data-a="sede" data-v="${k}" ${ab ? '' : 'disabled'} style="--r:${[-2, 1.5, 1.2, -1.6][i]}deg"><span class="im" style="background-image:var(--f-${k})"></span><span class="pie"><b>${SEDES[k].n}</b><i>${n.includes(k) ? 'ganada' : ab ? ['a 11 puntos', 'dos contra dos', 'de noche', 'tres sets'][i] : 'ganá en ' + SEDES[ORD[i - 1]].n}</i></span></button>` }).join(''); $$('[data-a=ctl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === elegido)); $$('[data-niv]').forEach(x => x.setAttribute('aria-pressed', +x.dataset.niv === pref.nivel)) }
const op = (k, L) => `<div class="ops">${L.map(([v, t]) => `<button data-a="set" data-v="${k}:${v}" aria-pressed="${String(pref[k]) === String(v === 'si' ? true : v === 'no' ? false : v)}">${t}</button>`).join('')}</div>`, fil = (t, x) => `<div class="fila"><span>${t}</span>${x}</div>`;
function pintaVest() { $('#v-l').innerHTML = fil('Nombre', `<input type="text" id="v-n" data-p="nombre" maxlength="10" value="">`) + fil('Número', `<input type="text" id="v-u" data-p="numero" inputmode="numeric" maxlength="2" value="">`) + fil('Cuerpo', op('cuerpo', [['m1', 'A'], ['m4', 'B'], ['m3', 'C'], ['m2', 'D'], ['f2', 'E'], ['f1', 'F']])) + fil('Piel', `<div class="ops col">${Object.entries({ clara: '#e0a98d', media: '#c98f70', oliva: '#ab7f5e', morena: '#87614a', oscura: '#5b4031' }).map(([k, c]) => `<button data-a="set" data-v="piel:${k}" aria-label="Piel ${k}" aria-pressed="${pref.piel === k}" style="background:${c}"></button>`).join('')}</div>`) + fil('Camiseta', `<div class="ops col">${[['#efe6d2', '#8c1a2b'], ['#0d5560', '#f3c64b'], ['#f06a4d', '#fff3dc'], ['#1d2a6b', '#fff']].map(([a, b], i) => `<button data-a="set" data-v="kit:${i}" aria-label="Camiseta ${i + 1}" aria-pressed="${pref.kit === i}" style="background:linear-gradient(115deg,${a} 50%,${b} 50%)"></button>`).join('')}</div>`) + fil('Mano hábil', op('zurdo', [['no', 'Derecha'], ['si', 'Izquierda']])) + fil('Cinta en los dedos', op('cinta', [['si', 'Sí'], ['no', 'No']])); $('#v-n').value = pref.nombre; $('#v-u').value = pref.numero }
function pintaAj() { $('#a-l').innerHTML = fil('Rival', op('nivel', [[0, 'Barrio'], [1, 'Liga'], [2, 'Federal']])) + fil('Ayuda', op('ayuda', [[2, 'Mucha'], [1, 'Media'], [0, 'Ninguna']])) + fil('Estela y destellos', op('efectos', [[0, 'Sin'], [1, 'Suaves'], [2, 'Plenos']])) + fil('Cámara lenta', op('lento', [['si', 'Sí'], ['no', 'No']])) + fil('Cámara estable', op('estable', [['no', 'No'], ['si', 'Sí']])) + fil('Jugar sentado', op('sentado', [['no', 'No'], ['si', 'Sí']])) + fil('Imagen', op('calidad', [['auto', 'Auto'], ['Eco', 'Eco'], ['Medio', 'Medio'], ['Alto', 'Alto'], ['Ultra', 'Ultra']])) + fil('Sonido', `<input type="range" id="a-v" aria-label="Sonido" data-p="vol" min="0" max="1" step=".05" value="${pref.vol}">`) + fil('Música', `<input type="range" id="a-m" aria-label="Música" data-p="mus" min="0" max="1" step=".05" value="${pref.mus}">`) }
function pintaTur() { const l = $('#t-l'); l.innerHTML = ''; TU.js.forEach((n, i) => { const x = document.createElement('input'); x.type = 'text'; x.maxLength = 12; x.value = n; x.id = 't' + i; x.setAttribute('aria-label', 'Jugador ' + (i + 1)); x.placeholder = 'Nombre'; l.append(x) }); $('#t-s2').hidden = TU.js.length >= 6 }
window.TT = { J, pref, mouse, tecla, get web() { return web }, get cam() { return cam }, calidad, jugar, practica, tutorial, golpear, soltarSaque, repetir, abrirFoto, pantalla, ponerSede, tiempoMs, get eq() { return eq }, get pov() { return pov }, get r() { return R3 }, get img() { return img }, paso: n => cuadro(n), get esc() { return esc }, duelo, TU, finPartido, conCamara, alMenu };
cargar().catch(e => { console.error(e); $('#car-t').textContent = 'No se pudo iniciar: ' + (e.message || e) + '. Probá en Chrome o Edge con aceleración gráfica.' });
