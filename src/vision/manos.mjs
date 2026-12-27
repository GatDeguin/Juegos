// Cámara frontal sin invertir. Los puntos de salida son coordenadas del
// espejo, con la derecha de la persona en la mitad derecha de la pantalla.
const limit=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const empty=side=>({side,seen:-Infinity,x:.5+.225*side,y:.61,vx:0,vy:0,
  roll:0,pinch:0,closed:false,open:false,tag:'',scale:.118,reference:.118,weight:0,
  fingers:[0,0,0,0,0],fresh:false,started:0,stable:0})
export function medida(points,aspect=4/3,category){
  if(!points||points.length!==21||!points.every(p=>Number.isFinite(p.x+p.y)))return null
  const dist=(a,b)=>Math.hypot(aspect*(points[a].x-points[b].x),points[a].y-points[b].y)
  const scale=Math.max(dist(0,9),dist(5,17))
  if(scale<.024||scale>.56)return null
  const pinch=dist(4,8)/scale
  const roll=Math.atan2((points[0].x-points[9].x)*aspect,points[0].y-points[9].y)
  const fingers=[8,12,16,20].map(t=>limit(1.31-1.29*dist(t,t-3)/Math.max(.012,dist(t-3,t-2)+dist(t-2,t-1)+dist(t-1,t))))
  fingers.push(limit(1.33-dist(4,17)/scale))
  const x=1-(points[5].x+points[17].x+points[0].x)*.3333333333
  const y=(points[5].y+points[17].y+points[0].y)/3
  if(x<-.08||x>1.08||y<-.08||y>1.08)return null
  return {x:limit(x),y:limit(y),roll:limit(roll,-1.32,1.32),pinch,scale,fingers,
    tag:category?.score>.74?category.categoryName:''}
}

export function manos(){
 const slots=[empty(-1),empty(1)]
 let calibrated=false
 const reset=()=>{calibrated=false;for(const hand of slots)Object.assign(hand,empty(hand.side))}
 function cost(h,p,now){
  const dt=Math.max(.001,(now-h.seen)*.001)
  const known=dt<.42
  const x=known?h.x+h.vx*Math.min(dt,.085):.5+h.side*.23
  const y=known?h.y+h.vy*Math.min(dt,.085):p.y
  // Conservar la identidad al cruzar las manos sin depender del orden
  // de detección. No inferir que una oclusión sea un nuevo cierre.
  const label=h.tag&&p.tag&&h.tag!==p.tag?(known?.24:.29):0
  return Math.hypot(x-p.x,y-p.y)+label
 }
 function receive(points,time,calibrate=false){
  const views=points.filter(Boolean).slice(0,2)
  if(views.length===1){
   if(cost(slots[0],views[0],time)>cost(slots[1],views[0],time))views.unshift(null)
  }else if(views.length===2){
   const order=(i,j)=>cost(slots[0],views[i],time)+cost(slots[1],views[j],time)
   if(order(0,1)>order(1,0))views.reverse()
  }
  slots.forEach((hand,i)=>{
   const p=views[i]
   if(!p)return
   const dt=limit((time-hand.seen)*.001,.006,.6),lost=dt>.26
   const delta=Math.hypot(p.x-hand.x,p.y-hand.y)
   const gain=lost?1:1-Math.exp(-dt*(17+Math.min(47,224*delta)))
   if(lost){
    hand.vx=hand.vy=0;hand.open=hand.closed=false;hand.started=time
   }else{
    hand.vx=.32*hand.vx+.68*limit((p.x-hand.x)/dt,-2,2)
    hand.vy=.32*hand.vy+.68*limit((p.y-hand.y)/dt,-2,2)
   }
   if(!hand.stable||calibrate){
    hand.reference+=(p.scale-hand.reference)/(1+Math.min(hand.stable++,8))
   }
   hand.seen=time
   if(p.tag&&(!hand.tag||calibrate||lost))hand.tag=p.tag
   for(const k of ['x','y','roll','scale'])hand[k]+=gain*(p[k]-hand[k])
   hand.fingers=hand.fingers.map((v,k)=>v+gain*(p.fingers[k]-v))
   hand.pinch=limit((.64-p.pinch)/.42)
   hand.closed=p.pinch<(hand.closed?.51:.315)
   if(p.pinch>.57)hand.open=true
  })
  if(calibrate&&slots.every(s=>s.stable>=3))calibrated=true
 }
 function sample(now){
  return slots.map(h=>{
   const age=Math.max(0,now-h.seen)
   h.fresh=age<205
   h.weight=limit((now-h.started)/145)*limit((445-age)/275)
   if(!h.fresh)h.open=h.closed=false
   return {...h,confidence:h.weight,depth:limit((h.scale/h.reference-1)*1.51,-.65,.95)}
  })
 }
 return {receive,sample,reset,get calibrated(){return calibrated}}
}

// Un cierre inicia un arrastre. Para otro tirón hay que abrir la pinza.
// Si se corta el seguimiento, jamás completar un movimiento por inferencia.
export function accionManual(){
 let active=-1,origin=0,fired=false,phase,armed=[false,false],previous=[false,false]
 function reset(){active=-1;phase='';armed=[false,false];previous=[false,false];fired=false}
 function sample(hands,c){
  if(c.phase!==phase){reset();phase=c.phase}
  let force=0,tap=0
  for(let i=0;i<2;i++){
   const h=hands[i]
   if(!h?.fresh||!h.closed||!h.open){
    if(i===active){active=-1;fired=false}
    armed[i]=!!(h?.fresh&&h.open);previous[i]=false
    continue
   }
   if(active===-1&&armed[i]&&!previous[i]&&h.open&&!c.stroke&&c.time-c.hit>.24){
    active=i;origin=h.y;armed[i]=false
   }
   previous[i]=true
   if(active===i&&!fired){
    force=limit((h.y-origin)*(phase==='lift'?-1:1)/limit(h.reference*1.07,.082,.165))
    if(force>=1){tap=1;fired=true}
   }
  }
  return {force,tap,active,waiting:fired}
 }
 return {sample,reset}
}
