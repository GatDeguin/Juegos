// Node 24. Ejecutar «node informes/pulso/20261221-respuesta/geometria/revisar-kit.mjs».
// --cache reutiliza la prueba Blender si siguen coincidiendo los hashes .blend y .bin.
// BLENDER apunta al ejecutable en otras instalaciones.
import * as T from 'three'
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {registerHooks} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {binaryMeshes,bounds,measure,cross,self,enclosed,classify,skinRows} from './geometria.mjs'

const out=import.meta.dirname,root=resolve(out,'../../../..')
const read=path=>readFileSync(resolve(root,path))
const files=['src/props/esquina.bin','src/props/esquina.blend','tools/pulso-kit/parts.json','src/ring-kit.js',
  'src/boxer.js','src/boxing-arm.js','src/vision/duel.mjs','src/vision/ring.mjs','src/props/ring.bin','src/ring-poses.js']
const hashes=()=>Object.fromEntries(files.map(path=>[path,createHash('sha256').update(read(path)).digest('hex')]))
const versiones=hashes(),bin=read(files[0]),spec=JSON.parse(read(files[2])).parts
if(!process.argv.includes('--cache'))execFileSync(process.env.BLENDER||'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe',
  ['-b','--factory-startup','--disable-autoexec',resolve(root,files[1]),'--python-exit-code','1','-P',resolve(out,'revisar-blend.py')],{stdio:'inherit'})
const blender=JSON.parse(readFileSync(resolve(out,'control-blend.json')))
assert.equal(blender.scene,versiones[files[1]])
assert.equal(blender.binary,versiones[files[0]])
const raw=binaryMeshes(bin)
globalThis.RING_KIT=bin.toString('base64')
// Exportar las dos funciones privadas en memoria. No se sustituyen las matemáticas ni la geometría.
registerHooks({load(url,ctx,next){
  const r=next(url,ctx)
  if(url.endsWith('/src/ring-poses.js'))return {...r,source:r.source.toString()+'\nexport {classic}'}
  return url.endsWith('/src/boxer.js')?{...r,source:r.source.toString()+'\nexport {shorts,joint}'}:r
}})
const {shorts,joint,boxer}=await import('../../../../src/boxer.js')
const {uniform,dressLeg}=await import('../../../../src/ring-kit.js')
const {Duel}=await import('../../../../src/vision/duel.mjs')
const {ringWorld}=await import('../../../../src/vision/ring.mjs')
const {classic}=await import('../../../../src/ring-poses.js')
const V=T.Vector3,vec=(...p)=>new V(...p)
const degrees=v=>Math.acos(-v.y/v.length())*180/Math.PI
const full=m=>({...m.info,...self(m)})
const report={fecha:new Date().toISOString(),node:process.version,three:T.REVISION,versiones,blender:blender.secciones,
  binario:{bytes:bin.length},webLocal:{},poses:[],limites:[],rival:[],jugador:[],caidas:[]}
const uniformity=uniform(0x112233),group=new T.Group()
for(const [key,item] of Object.entries(spec)){
  const name=key.split('_')[1],m=raw[name]
  report.binario[name]={...full(m),...bounds(m,item)}
  const a=measure(uniformity.attach(group,name))
  report.webLocal[name]={...full(a),...bounds(a,item)}
}
const zone=i=>i<320?'forro':i<4000?'exterior':i%2?'tapaSuperior':'tapaInterior'
const deltaAnchor=prepared=>{
  const dst=prepared.geometry.attributes.position
  return Math.max(...raw.Satin.pos.map((p,i)=>p.y>=-110?p.distanceTo(new V().fromBufferAttribute(dst,i).multiplyScalar(1000)):0))
}
const sole=m=>Math.max(...raw.Bota.pos.map((p,i)=>p.y===-121?Math.abs(m.geometry.attributes.position.getY(i)*1000+121):0))
const floor=m=>{
  const pos=m.geometry.attributes.position
  let y=Infinity
  for(let i=0;i<pos.count;i++)y=Math.min(y,vec().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).y*1000)
  return y
}
function inspect(name,rig){
  rig.updateWorldMatrix(true,true)
  const [waist,a1,p1,b1,a2,p2,b2]=rig.children
  assert.equal(waist.name,'Cintura')
  const belt=measure(waist)
  const legs=[[a1,p1,b1],[a2,p2,b2]].map(([a,p,b])=>{
    assert.equal(a.name,'Satin');assert.equal(b.name,'Bota')
    const side=a.scale.x
    const knee=joint(a.position,b.position,.426,vec(side*.45,0,1)),delta=knee.clone().sub(a.position)
    return {a,p,b,side,knee,gradosMuslo:degrees(delta),escala:delta.length()/.604,gradosTibia:degrees(b.position.clone().sub(knee)),
      satin:measure(a),skin:measure(p),boot:measure(b)}
  })
  const [left,right]=legs
  const pair=cross(left.satin,right.satin)
  const result={pose:name,cadera:rig.position.toArray(),turn:rig.rotation.y/.37,
    entrePerneras:classify(pair,(i,j)=>zone(i)+'/'+zone(j)),entrePiernas:cross(left.skin,right.skin).length,
    entreBotas:cross(left.boot,right.boot).length,sueloCintura:floor(waist),lados:[]}
  for(const [ix,{a,p,b,side,knee,gradosMuslo,escala,gradosTibia,satin,skin,boot}] of legs.entries()){
    const other=legs[1-ix]
    const sc=cross(satin,skin),bc=cross(boot,skin),wc=cross(belt,skin)
    const out=wc.filter(hit=>!enclosed(hit,satin))
    const sInfo=full(satin),bInfo=full(boot),pInfo=full(skin)
    // Tubo abierto por los extremos. El volumen no tiene sentido para esta superficie.
    delete pInfo.volumenNoPositivo
    const sat=classify(sc,zone),sOpp=classify(cross(other.satin,skin),zone)
    const entry={side,gradosMuslo,escala,gradosTibia,anclajeMM:deltaAnchor(a),suelaMM:sole(b),
      suelo:{satin:floor(a),piel:floor(p),bota:floor(b)},
      Satin:sInfo,Bota:bInfo,piel:{...pInfo,...skinRows(skin,a.userData.cuff,knee,b.position)},pielVsSatin:sat,pielVsBota:bc.length,
      pielVsSatinOpuesto:sOpp,pielVsBotaOpuesta:cross(other.boot,skin).length,
      pielVsCintura:{pares:wc.length,dentro:wc.length-out.length,noConfirmados:out.length,
         ejemplos:out.slice(0,3).map(h=>[h.f.i,h.g.i,h.segment[0].toArray()])},
      botaVsCintura:cross(boot,belt).length,botaVsSatin:classify(cross(satin,boot),zone),
      botaVsSatinOpuesto:classify(cross(other.satin,boot),zone),
      satinVsCintura:classify(cross(satin,belt),zone)}
    result.lados.push(entry)
    console.log(name,side,'opuestas S/B/P',sInfo.opuestas,bInfo.opuestas,pInfo.opuestas,
      'propios',sInfo.crucesPropios,bInfo.crucesPropios,pInfo.crucesPropios,
      'exterior S/B/C',sat.zonas.exterior?.pares||0,bc.length,out.length,'satin-bota',entry.botaVsSatin.pares,
      'suelo',name==='caida'?'sin transformar':entry.suelo.bota.toFixed(3))
  }
  return result
}

const rig=new T.Group(),apply=shorts(rig,0x112233,new T.MeshBasicMaterial(),[])
for(const [name,height,down] of [['guardia',.99,0],['esquiva',.86545,0],['caida',.99,1]]){
  apply(vec(0,ringWorld([0,height,0])[1],0),0,1,null,down,0)
  const result=inspect(name,rig)
  // La posición del grupo padre en caída solo se conoce al ejecutar el boxeador completo.
  if(down){delete result.sueloCintura;for(const side of result.lados)delete side.suelo}
  report.poses.push(result)
}
for(const reach of [.65,1.18]){
  const leg=uniformity.attach(group,'Satin'),boot=uniformity.attach(group,'Bota')
  const a=58*Math.PI/180
  const start=vec(.143,-.048,0),ankle=vec(.247,.121-ringWorld([0,.99,0])[1],.228)
  const lower=ankle.clone().sub(joint(start,ankle,.426,vec(.45,0,1))).normalize()
  boot.rotation.y=.14
  dressLeg(leg,boot,vec(0,-Math.cos(a),Math.sin(a)).multiplyScalar(.604*reach),lower,1,0,0)
  const entry={gradosMuslo:58,escala:reach,Satin:full(measure(leg)),Bota:full(measure(boot)),anclajeMM:deltaAnchor(leg),suelaMM:sole(boot)}
  console.log('limite',reach,'opuestas',entry.Satin.opuestas,'propios',entry.Satin.crucesPropios)
  report.limites.push(entry)
}

// El rival se ejecuta con el código completo de boxer.pose, Duel.foe y animación de caída.
// Solo se reemplaza la carga de texturas y el dibujo en canvas, sin GPU ni presentación visual.
globalThis.RING_MESH=read('src/props/ring.bin').toString('base64')
globalThis.PROP=read('src/props/pu.glb').toString('base64')
globalThis.RING_SKIN={}
T.TextureLoader.prototype.load=()=>new T.Texture()
globalThis.document={createElement:()=>({getContext:()=>new Proxy({
  getImageData:()=>({data:new Uint8ClampedArray(512*512*4)}),createRadialGradient:()=>({addColorStop(){}})
},{get:(o,k)=>o[k]??(()=>{})})})}
const fighter=boxer(new T.Scene(),false)
const trunks=fighter.root.getObjectByName('Cintura').parent
const f={opts:{rival:0,esquina:1,difficulty:1},frame:0,enemy:{action:'idle',side:1,t:0,duration:60,hp:100,maxHp:100,stamina:100,high:true}}
f.duel=new Duel(f)
for(const [name,t] of [['guardiaRival',0],['esquivaConPaso',0],['caidaMitad',19],['caidaFinal',37]]){
  if(name==='esquivaConPaso'){
    f.duel.slip.x=.15;f.duel.stepX.x=.065
    for(let i=0;i<4;i++){f.frame++;f.duel.foe(f,null)}
  }
  if(t){f.duel.reset(f);f.enemy.action='down';f.enemy.t=t;f.frame=t}
  const pose=f.duel.foe(f,null)
  fighter.pose(pose,f)
  const result=inspect(name,trunks)
  result.pasos=structuredClone(pose.steps)
  report.rival.push(result)
}
const player=boxer(new T.Scene(),true)
const heroTrunks=player.root.getObjectByName('Cintura').parent
f.player={...f.enemy,side:0,duration:24}
f.enemy.action='idle';f.enemy.t=0;f.frame=0;f.duel.reset(f)
for(const [name,action,t] of [['guardiaJugador','guard',0],['esquivaJugador','dodge',12],['caidaMitadJugador','down',19],['caidaFinalJugador','down',37]]){
  Object.assign(f.player,{action,t})
  player.pose(classic(f,f.duel.foe(f,null)),f)
  report.jugador.push(inspect(name,heroTrunks))
}
for(const hero of [false,true]){
  const actor=hero?player:fighter,body=hero?heroTrunks:trunks
  f.duel.reset(f)
  f.player.action=hero?'down':'idle'
  f.enemy.action=hero?'idle':'down'
  const frames=[]
  for(let t=0;t<=37;t++){
    f.frame=t;f.enemy.t=t;f.player.t=t
    const foe=f.duel.foe(f,null)
    actor.pose(hero?classic(f,foe):foe,f)
    body.updateWorldMatrix(true,true)
    const [c,a,p,b,d,q,e]=body.children
    frames.push({t,botas:[floor(b),floor(e)],piel:[floor(p),floor(q)],satin:[floor(a),floor(d)],cintura:floor(c)})
  }
  const minimum=frames.reduce((a,b)=>Math.min(...b.botas)<Math.min(...a.botas)?b:a)
  const bajoCero=frames.filter(x=>Math.min(...x.botas)<-.0001).length
  report.caidas.push({actor:hero?'jugador':'rival',minimum,bajoCero,frames})
  console.log('caída',hero?'jugador':'rival',minimum,bajoCero)
}
const summary=poses=>{
  const legs=poses.flatMap(p=>p.lados)
  const sum=fn=>legs.reduce((n,m)=>n+fn(m),0)
  const mats=legs.flatMap(l=>[l.Satin,l.Bota,l.piel])
  return {lados:legs.length,nulos:mats.reduce((n,m)=>n+m.nulos,0),opuestas:mats.reduce((n,m)=>n+m.opuestas,0),
    crucesPropios:mats.reduce((n,m)=>n+m.crucesPropios,0),paresPielEntrePiernas:poses.reduce((n,m)=>n+m.entrePiernas,0),
    paresPielSatinExterior:sum(l=>l.pielVsSatin.zonas.exterior?.pares||0),paresPielSatinForro:sum(l=>l.pielVsSatin.zonas.forro?.pares||0),
    paresPielSatinTapa:sum(l=>l.pielVsSatin.zonas.tapaInterior?.pares||0),paresPielSatinTotal:sum(l=>l.pielVsSatin.pares),
    paresPielBota:sum(l=>l.pielVsBota),paresPielOpuesto:sum(l=>l.pielVsBotaOpuesta+l.pielVsSatinOpuesto.pares),
    paresPielCintura:sum(l=>l.pielVsCintura.pares),paresPielCinturaDentro:sum(l=>l.pielVsCintura.dentro),
    paresBotaOtraPrenda:sum(l=>l.botaVsSatin.pares+l.botaVsSatinOpuesto.pares+l.botaVsCintura)+poses.reduce((n,m)=>n+m.entreBotas,0),
    separacionMinima:Math.min(...legs.map(l=>l.piel.separacion[0])),radioMaximo:Math.max(...legs.map(l=>l.piel.radioMax)),
    excesoMaximo:Math.max(...legs.map(l=>l.piel.excesoMax)),errorAnclajeMax:Math.max(...legs.map(l=>l.anclajeMM)),errorSuelaMax:Math.max(...legs.map(l=>l.suelaMM))}
}
report.resumen={poses:summary(report.poses),rival:summary(report.rival),jugador:summary(report.jugador)}
const cases=[...report.poses,...report.rival,...report.jugador]
const all=summary(cases)
const garments=cases.flatMap(p=>p.lados.flatMap(l=>[l.Satin,l.Bota])).concat(
  Object.values(report.webLocal),...report.limites.map(l=>[l.Satin,l.Bota]))
const checks={
  exportacion:Object.values(report.blender).every(s=>s.conformeMallaYExportacion),
  ajustes:report.blender.Satin.costuraX>=-156&&report.blender.Cintura.retornoCinturaMM[1]<=1.5&&
    report.blender.Bota.radioBocaMM.every(x=>Math.abs(x-67)<.001)&&all.errorAnclajeMax<.0001&&all.errorSuelaMax<.0001,
  cajasEnReposo:Object.values(report.webLocal).every(s=>s.cabe),
  mallasCerradas:garments.every(m=>!m.aristasAbiertas&&!m.aristasIncoherentes&&!m.volumenNoPositivo.length),
  sinPiezasSueltas:garments.every(m=>!m.componentesSinCruceConBase.length),
  normalesYAreas:garments.every(m=>!m.invalidas&&!m.nulos)&&cases.every(p=>p.lados.every(l=>!l.piel.invalidas&&!l.piel.nulos)),
  sinAutointersecciones:garments.every(m=>!m.crucesPropios)&&!all.crucesPropios,
  sinCrucesInesperados:!all.paresPielEntrePiernas&&!all.paresPielSatinExterior&&!all.paresPielBota&&!all.paresPielOpuesto&&
    !all.paresBotaOtraPrenda&&all.paresPielCintura===all.paresPielCinturaDentro,
  sinInversionDeAnillos:all.separacionMinima>0,
  sinAvisosDeSombreado:garments.every(m=>!m.opuestas)&&!all.opuestas,
  botasSobreLaLona:report.caidas.every(c=>!c.bajoCero)
}
report.pruebas=checks
report.metodo={
 unidades:'Cotas en mm y áreas en mm². Cadera y pasos del juego en metros, turn en radianes. Índices de triángulos desde cero.',
 prueba:'shorts sin paso, frame 0, turno 0, postura 1, altura previa a ringWorld .99, .86545 y .99 m, caída local 0/0/1 para reproducir las medidas anteriores. Límite sintético de 58 grados hacia +Z con 0.65 y 1.18 del muslo, sin piel. Rival 0 con paso de prueba de .065 m y esquiva .15 m. Jugador classic de ring-poses. Caídas de ambos t=0..37 sin golpe previo, con medición del suelo en cada t. Radio referido al eje de cada anillo antes del relieve anatómico.',
 exterior:'Arista contra interior de triángulo en ambos sentidos y dos extremos de un segmento no nulo. Se excluyen tangencias, cruces coplanares y coincidencias exactas de bordes. Sin prueba de visibilidad en cámara. Para la cintura se exige que el segmento no corte el satén y que un rayo desde su centro cruce un número impar de caras.',
 satin:'0–319 retorno y forro. 320–3999 dobladillo y exterior. Desde 4000 las caras pares forman la tapa interior y las impares la superior. Superposiciones entre perneras y con asiento deliberadas, se informan por separado.',
 topologia:'Vértices con coordenadas coincidentes a 0.00001 mm se sueldan. Se descartan caras con vértices compartidos en la prueba de cruces propios. Los contactos entre componentes distinguen apliques cosidos, lengua y cordones del cuerpo principal. La piel es un tubo abierto en sus extremos.',
 normales:'Producto escalar negativo entre la normal de la cara y la suma de las tres normales de vértice. Detecta discrepancias de sombreado. La coherencia del orden de los vértices se prueba por aristas dirigidas y volumen de cada componente cerrada. La simetría X se compensa.',
 alcance:'No evalúa cámara, shaders, brazos, guantes ni torso. La primera tanda de tres poses se refiere al grupo shorts. Las siguientes ejecutan boxer.pose para ambos e incluyen la altura frente a Y=0 en el mundo, con texturas simuladas. Muestreo discreto, no cubre todas las trayectorias.'
}
assert.deepEqual(hashes(),versiones,'Volver a ejecutar, cambiaron los archivos durante el control')
writeFileSync(resolve(out,'control-kit.json'),JSON.stringify(report,(k,x)=>typeof x==='number'?Math.round(x*1e8)/1e8:x,2)+'\n')
console.log(report.resumen,checks)
if(process.argv.includes('--strict')&&!Object.values(checks).every(Boolean))process.exitCode=1
