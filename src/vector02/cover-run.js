// Tres estaciones del mismo frente. La cámara y el trazado de disparos
// comparten la posición del tirador incluso al cambiar de costado.
const unit=x=>Math.min(1,Math.max(0,x))
const ease=x=>unit(x)**2*(3-2*unit(x))
export function postX(g,serial=g.plate.serial){
 if(!serial)return 0
 const sign=g.shelter.slot%2?-1:1
 // Centro, flanco, otro flanco. Cambiar el sentido cada tres puestos
 // deja libre el sector del módulo que cayó.
 return [0,sign,-sign][serial%3]*1.43*(Math.floor(serial/3)%2?-1:1)
}
export function newPlate(){
 return {left:10,serial:0,age:10,from:0,x:0,to:0,duration:0,shock:0,side:0}
}
export function scramble(g){
 const b=g.plate
 b.from=b.x;b.to=postX(g,++b.serial)
 b.age=0;b.left=10
 b.duration=g.reduced?0:.26+Math.abs(b.to-b.from)*.253
 if(!b.duration)b.x=b.to
 g.burst=0;g.blindQueue=0;g.brace=0
}
export function shift(g,dt){
 const b=g.plate
 b.age+=dt
 const p=b.duration?unit(b.age/b.duration):1
 b.shock*=Math.exp(-14*dt)
 b.x=b.from+(b.to-b.from)*ease(p)
 if(p===1)b.x=b.to
 // El acceso a un mecanismo se hace centrado, como en la aproximación.
 if(g.phase==='task'){
   b.x=b.to*(1-ease(g.actionTime/.34))
   if(!g.reduced)g.camera.x+=b.x
 }
 if(g.phase!=='fight')return
 g.camera.x+=b.x
 if(g.reduced)return
 const run=p===1?0:Math.sin(Math.PI*p)**2
 const duck=ease((g.cover-.29)/.71)
 const beats=Math.sin(4.9*g.t+.43*Math.sin(1.76*g.t))
 const jolt=b.shock*duck
 const c=g.camera
 c.y+=duck*(.012*beats+.003*Math.sin(18.7*g.t)-.168)-jolt*.041-run*(.16+.033*Math.cos(15*p))
 c.z+=.088*run
}
// Dirección de hombro fijada antes de bajar la cabeza. Sin buscar enemigos
// ni seguir al puntero, con dispersión elíptica y deriva por retroceso.
export function sweep(g){
 const a=(g.file.shots+1)*2.399963+g.sector.index*1.733
 const reach=.054+.117*Math.sqrt(.5+.5*Math.sin(a*4.7))
 return {x:unit(.5+(g.shoulder-.5)*.8+Math.cos(a)*reach),
         y:.432+Math.sin(a)*reach*.67-.032*g.kick}
}
