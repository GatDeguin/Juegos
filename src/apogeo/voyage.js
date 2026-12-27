import {trajectory,Descent} from './dynamics.js'
import {clamp,smooth} from './game.js'

export const lines=[
 "Apogeo, acá Control. Estamos entrando en el eclipse.",
 "¡Impacto en la estación! Perdimos cuatro sistemas.",
 "Empezá por los paneles. Estamos con baterías.",
 "Volvió la energía. Ahora hay que enfriar el circuito.",
 "Temperatura estable. Recuperá el enlace de radio.",
 "Te escucho perfecto. Queda una fisura en el casco.",
 "La estación está a salvo. Volvé a la esclusa.",
 "Cerrá la escotilla. Vamos a presurizar.",
 "Ya estás adentro. Tu cápsula está al final del módulo.",
 "Anclajes liberados. Nos vemos en la Tierra.",
 "Vas a perder la señal unos segundos. Te espero del otro lado.",
 "¡Te tengo! Desplegá los paracaídas.",
 "Amerizaje confirmado. Podés salir a la balsa.",
 "La lancha está en camino. ¿Escuchás el mar?",
 "Ya están a tu lado. Cuando quieras, subí a bordo.",
 "Qué bueno tenerte de vuelta en casa, Apogeo.",
 "Nos pegaron micrometeoritos en pleno eclipse.",
 "Del circuito interno me ocupo yo.",
 "Te veo junto a la antena. Ojo con el cable.",
 "Presión estable. Te espero en la cápsula.",
 "Ya estoy adentro. Pasá, yo cierro.",
 "Listos para frenar.",
 "Aguantá. Esa vibración es del escudo.",
 "Tres paracaídas abiertos. Bajamos juntos.",
 "Ahí están. Mirá la proa de la lancha.",
 "Control, salgo a revisar los paneles.",
 "Voy a regular el caudal.",
 "Veo la fisura. Preparo el soldador.",
 "Cuatro sistemas en línea. Regresamos juntos.",
 "Escotilla cerrada. Subiendo la presión.",
 "Control, estamos sujetos.",
 "Te escucho, Control. Voy con los paracaídas.",
 "Sí, se escucha el mar. Estamos en la balsa.",
 "Tengo la lancha a la vista."
]
// Two banks of four-second takes. The original Control track stays intact.
export const crew=[...Array(9).fill('TRIPULANTE'),...Array(9).fill('APOGEO')]
export const evaCalls=[[[.12,16],[3.95,2],[8.1,25]],[[.21,17],[4.36,26]],[],[]]
export const atSite=[null,null,18,27]
// Each numeric destination hands control back to a playable EVA.
// A timed segment never spends oxygen or contributes to the EVA score.
const auto=(area,index,title,seconds,next,radio=[],task='')=>({area,index,title,seconds,next,radio,task})
const hold=(area,title,task,seconds,next)=>({...auto(area,3,title,seconds,next,[],task),manual:true})
const sea='rescue',pod='capsule',lock='lock'
export const strikeTime=4.9
export const chapters={
 eclipse:auto('portrait',5,'Eclipse solar',9.8,0,[[.3,0],[strikeTime,1]]),
 cooling:auto('transfer',1,'Rumbo a Columbus',6.4,1,[[.3,3]]),
 antenna:auto('transfer',2,'Rumbo a Kibō',6.4,2,[[.3,4]]),
 leak:auto('transfer',3,'Rumbo a P3',6.4,3,[[.3,5]]),
 return:auto(lock,3,'Regreso a la ISS',8,'hatch',[[.24,6],[4.4,28]]),
 hatch:hold(lock,'Esclusa Quest','Girá el volante de la escotilla',1.65,'enter'),
 enter:auto(lock,3,'Ingreso a la esclusa',6.8,'seal'),
 seal:hold(lock,'Esclusa Quest','Cerrá la escotilla exterior',1.2,'pressure'),
 pressure:auto(lock,3,'Presurización',7.4,'station',[[1.8,29]]),
 station:auto(lock,3,'De vuelta en la ISS',9,'cupola',[[1.2,8],[5.36,19]]),
 cupola:auto('cupola',6,'Cúpula de la ISS',16,'board'),
 board:hold(lock,'Puerto de atraque','Abrí el paso a la cápsula',1.35,'cross'),
 cross:auto(lock,3,'Embarque',4.5,'undock',[[.4,20]]),
 undock:hold(pod,'Cápsula Apogeo','Liberá los anclajes',1.3,'depart'),
 depart:auto(pod,3,'Separación de la ISS',9,'burn',[[.08,30],[2.57,9],[6.73,21]]),
 burn:hold(pod,'Salida de órbita','Encendé el motor de frenado',1.45,'entry'),
 entry:auto(pod,3,'Reentrada atmosférica',19,'chute',[[.12,10],[4.28,22],[14,11]]),
 chute:hold(pod,'Descenso','Tirá del mando de paracaídas',1.25,'canopy'),
 canopy:auto(sea,3,'Paracaídas desplegados',10.8,'splash',[[.1,31],[4.55,23]]),
 splash:auto(sea,3,'Amerizaje',4.6,'escape'),
 escape:hold(sea,'Cápsula a flote','Destrabá la salida',1.45,'out'),
 out:auto(sea,3,'Salida a la balsa',7.6,'wait'),
 wait:auto(sea,3,'En la balsa',28,'retrieve',[[2,13],[6.2,32],[15.2,24],[19.36,33]]),
 retrieve:hold(sea,'Rescate','Agarrá el salvavidas para subir',1.3,'aboard'),
 aboard:auto(sea,3,'A bordo',6,null,[[.8,15]])
}
chapters.enter.radio=[[2.6,7]]
chapters.splash.radio=[[1,12]]
chapters.wait.radio.push([23.5,14])
export const afterEVA=['cooling','antenna','leak','return']
export const checkpoints=['return','cupola','undock','canopy','escape','wait']
export class Segment{
 constructor(key,previous=null){
  Object.assign(this,chapters[key])
  this.segment=key
  this.phase='story';this.air=1
  this.age=this.progress=0
  if(key==='entry'||key==='chute')this.flight=trajectory(key==='chute'?1:0)
  if(key==='canopy')this.descent=new Descent()
  if(key==='splash'){
   this.descent=previous?.descent||new Descent()
   if(this.descent.height)this.descent.update(15)
   this.inside=previous?.inside||false
  }
 }
 get u(){return smooth(this.progress)}
 get label(){
  return this.segment==='eclipse'?'01   /   ÓRBITA':this.area==='transfer'?'02   /   EVA':
   (this.area===lock||this.area==='cupola')?'03   /   ESTACIÓN':this.area===pod?'04   /   REGRESO':
   ['canopy','splash'].includes(this.segment)?'05   /   DESCENSO':'06   /   RECUPERACIÓN'
 }
 tick(dt,pressed,near,trim=0){
  if(this.stay)return false
  this.age+=dt
  // After contact, the hand travels with the lifebuoy on the moving boat.
  // Releasing the button or losing the tracked hand still lets go.
  const attached=this.segment==='retrieve'&&this.grab
  this.grab=this.manual&&pressed&&(near||attached)
  this.progress=clamp(this.manual?this.progress+(this.grab?dt/this.seconds:-dt*1.75):this.age/this.seconds)
  if(this.segment==='entry')this.flight=trajectory(this.progress)
  if(this.segment==='canopy'){
   this.descent.update(dt,clamp(trim,-1,1))
   this.progress=clamp(this.descent.age/this.seconds)
   return this.descent.height===0
  }
  return this.progress>=1
 }
}
export function sight(camera,point,input){
 if(!point)return
 camera.updateMatrixWorld()
 const aim=point.clone().project(camera)
 const x=(1+aim.x)*innerWidth*.5,y=(1-aim.y)*innerHeight*.5
 const d=Math.hypot((aim.x-input.x)*innerWidth,(aim.y-input.y)*innerHeight)*.5
 return {x,y,aim,near:aim.z<1&&d<Math.max(32,Math.min(innerWidth,innerHeight)*.076)*(input.hand?1.55:1)}
}
