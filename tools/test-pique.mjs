// Pruebas reproducibles de PIQUE. Uso: node tools/test-pique.mjs [archivo.html]
import assert from 'node:assert/strict'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const rq=createRequire(process.env.GAMES_DEPS?path.resolve(process.env.GAMES_DEPS)+'/':import.meta.url),{chromium}=rq('playwright')
const file=process.argv[2]||'docs/Pique.html',ops=process.env.CHROME?{executablePath:process.env.CHROME}:{channel:process.env.CHANNEL||'chrome'}
const b=await chromium.launch({...ops,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),c=await b.newContext({viewport:{width:480,height:270},offline:true}),p=await c.newPage(),err=[]
p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()=='error'&&err.push(m.text()))
await p.goto(pathToFileURL(file).href+'?q=eco');await p.waitForFunction('window.PIQUE&&(PIQUE.listo||PIQUE.error)',null,{timeout:300000});assert.equal(await p.evaluate('PIQUE.error||""'),'')
await p.evaluate(()=>{PIQUE.manual=true;PIQUE.ctl='kb'})
const entra=async f=>{await p.evaluate(f);await p.waitForFunction('PIQUE.modo=="juego"',null,{timeout:120000});await p.waitForTimeout(350)}
// 1. misma entrada, misma física a 30, 60 y 120 Hz de pantalla. Las sueltas .4333 y .7 no se usaron para ajustar.
const R=[];for(const fps of [30,60,120])for(const t of [.4,.5667,.4333,.7]){await entra(()=>PIQUE.inicia('club',()=>{PIQUE.semilla(()=>.5);return new PIQUE.Libres({N:9})}));R.push([fps,t,await p.evaluate(([fps,t])=>{const G=PIQUE;G.avanza(.5,fps);G.In.tira=true;G.avanza(t,fps);G.In.tira=false;G.avanza(2,fps);return [...G.bolas[0].p,G.P.p].map(x=>+x.toFixed(6))},[fps,t])])}
for(const t of [.4,.5667,.4333,.7]){const L=R.filter(r=>r[1]==t).map(r=>r[2].join());assert.equal(new Set(L).size,1,'suelta '+t+' difiere: '+JSON.stringify(L));console.log('30/60/120 Hz idénticos, suelta a',t,'s →',R.find(r=>r[1]==t)[2][3]?'adentro':'afuera')}
// 2. curva de perdón: aciertos según ayuda y momento de suelta, con azar sembrado
for(const ay of [1,.55,.2,0]){const o=[];for(const d of [-.16,-.08,0,.08,.16])o.push(await p.evaluate(([ay,d])=>{const G=PIQUE;G.D.aj.ayuda=ay;let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647;G.semilla(r);const Y=G.yo,B=G.bolas[0];let n=0;for(let i=0;i<40;i++){B.p=[-4.7,.1,2.45];Y.v0=[0,0,0];Y.b=B;const e=Y.alSoltar(.56+d);Y.lanza(B.p,e);for(let k=0;k<700&&B.gol<2;k++){B.paso();B.ev.length=0}if(B.gol==2)n++}return n},[ay,d]));console.log('ayuda',String(ay).padEnd(4),'aciertos de 40 soltando -160/-80/0/+80/+160 ms:',o.join(' '))}
// 3. nada atraviesa la pelota: contacto de yemas en el armado
await entra(()=>PIQUE.inicia('club',()=>new PIQUE.Libres({N:3})));const y=await p.evaluate(()=>{const G=PIQUE;G.avanza(.4);G.In.tira=true;G.avanza(.40);const r=G.yo.a.r,c=G.bolas[0].p;return ['L','R'].flatMap(s=>[1,2,3,4,5].map(f=>{const t=r.tip(s,f);return Math.hypot(t[0]-c[0],t[1]-c[1],t[2]-c[2])-.1205}))});console.log('distancia yema-pelota (mm):',y.map(x=>(x*1000).toFixed(1)).join(' '));assert.ok(y.every(x=>x>.003&&x<.013))
// En las repeticiones y primera persona cambia la visibilidad, no la pose.
const retratos=await p.evaluate(()=>{
 const G=PIQUE,c=G.yo.a.c
 const id=[],pelo=['rapado','corto','rulos','afro']
 for(let perfil=0;perfil<6;perfil++){
  c.perfil('#a06c49',pelo[perfil%4],perfil)
  const r=c.rostro,g=r.mesh.geometry
  if(g.userData.gnm.version!==4||g.userData.gnm.skinVertices!==16620)throw Error('Anatomía incompleta')
  if(r.mesh.skeleton!==c.E||g.morphAttributes.position.length!==5)throw Error('Expresiones o huesos')
  if(g.attributes.position.array.some(x=>!Number.isFinite(x)))throw Error('Puntos no finitos')
  if(c.g.children.filter(m=>m.name==='GNM').length!==1)throw Error('Cabeza duplicada')
  id.push(g.userData.gnm.id)
 }
 c.perfil('#a06c49','corto',0)
 G.cam='tv';G.pinta(.016)
 if(!c.rostro.mesh.visible||!c.rostro.mesh.morphTargetInfluences.every(Number.isFinite))throw Error('Vista TV')
 G.cam='pov';G.pinta(.016)
 if(c.rostro.mesh.visible)throw Error('Primera persona')
 return id
})
assert.equal(new Set(retratos).size,6)
console.log('6 identidades GNM, manos y cámaras OK')
assert.deepEqual(err,[]);console.log('sin errores de consola, sin red');await b.close()
