export const goal=9, maxAir=70, rangeX=3.8, rangeY=2.35
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const damp=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
export const zones=['Jardín de coral','Arcos azules','Fosa luminosa']
const gates=[
  [.25,-.14],[-.62,.24],[.52,.54],[-.26,-.65],[.78,.06],[-.68,.52],
  [.23,-.68],[-.84,-.16],[.56,.66],[-.08,.18],[.78,-.45],[-.42,.62],
  [.12,-.72],[-.72,.12],[.84,.3],[-.36,-.42],[.22,.58]
]

export function newDive(route='classic'){
  const calm=route==='calm',expert=route==='current'
  const objects=[]
  // Distances in metres down the reef, X positive to the right, Y positive up.
  for(let i=0;i<38;i++){
    const [a,b]=gates[i%gates.length],z=13+i*16
    const x=a*rangeX*(expert?-1:calm?.82:1),y=b*rangeY*(expert?-1:calm?.88:1)
    objects.push({kind:'pearl',x,y,z,phase:i})
    if(i>0){
      const side=Math.sign(x)
      objects.push({kind:'jelly',x:x-side*2.8,y:-.48*y,z:z-3.5,phase:i+.5})
      if(!calm&&i>(expert?2:4))objects.push({kind:'jelly',x:x-side*.6,y:y>0?-1.76:1.85,z:z-7,phase:i+3})
    }
    if(i%4===2)objects.push({kind:'air',x:x*.7,y:y*.68,z:z+6.4,phase:i})
  }
  return {route,radius:calm?1.36:expert?.84:1.06,cruise:calm?.88:expert?1.16:1,
    time:0,remainder:0,chain:0,longest:0,misses:0,stings:0,refills:0,perfect:0,points:0,
    distance:0,x:0,y:0,vx:0,vy:0,air:maxAir,pearls:0,zone:0,
    speed:0,depth:6,immune:0,objects,result:null}
}
export function height(o,t){
  return o.y+Math.sin(t*(o.kind==='jelly'?1.45:1.1)+o.phase)*(o.kind==='jelly'?.41:.12)
}
export function update(g,dt,control,emit){
  if(g.result||dt<=0)return
  g.time+=dt
  g.immune=Math.max(0,g.immune-dt)
  const move=(key,limit)=>{
    const next=damp(g[key],control[key]*limit,7.5,dt)
    g['v'+key]=damp(g['v'+key],(next-g[key])/dt,6,dt)
    g[key]=next
  }
  move('x',rangeX)
  move('y',rangeY)
  const zone=Math.min(2,Math.floor((g.distance+2)/48))
  if(zone!==g.zone){g.zone=zone;emit('zone')}
  const cruise=(3.15+zone*.35)*g.cruise
  g.speed=damp(g.speed,cruise*(control.fast?1.52:1),3,dt)
  g.distance+=g.speed*dt
  g.depth=6+.105*g.distance-g.y
  g.air=Math.max(0,g.air-dt)
  for(const o of g.objects){
    if(o.done||o.z-g.distance>2)continue
    const ahead=o.z-g.distance
    const offset=Math.hypot(g.x-o.x,g.y-height(o,g.time))
    if(ahead<-.24){
      o.done=true
      if(o.kind==='pearl'){g.chain=0;g.misses++;emit('miss',o)}
    }else if(o.kind==='jelly'){
      if(ahead<.86&&offset<.89&&!g.immune){
        o.done=true
        g.immune=2
        g.stings++;g.chain=0
        g.air=Math.max(0,g.air-8)
        emit('sting',o)
      }
    }else if(ahead<1.72&&offset<(o.kind==='air'?Math.max(1.06,g.radius):g.radius)){
      o.done=true
      g.pickup={x:o.x,y:height(o,g.time),kind:o.kind,time:g.time}
      if(o.kind==='pearl'){
        g.pearls++;g.chain++
        g.longest=Math.max(g.longest,g.chain)
        o.perfect=offset<.38
        if(o.perfect)g.perfect++
        o.value=100+(g.chain-1)*15+(o.perfect?35:0)
        g.points+=o.value
        emit('pearl',o)
      }else{
        o.value=Math.min(maxAir-g.air,7)
        g.air+=o.value
        g.refills++
        emit('air',o)
      }
    }
  }
  if(g.pearls>=goal)g.result='won'
  else if(!g.air)g.result='lost'
}

// 180 steps per second. Limiting the catch-up window avoids a single long
// stall consuming the diver's remaining air when a tab returns to focus.
const step=1/180
export function advance(g,delta,control,emit,keys){
  g.remainder+=clamp(delta,0,.12)
  while(g.remainder>=step-1e-10&&!g.result){
    if(keys)keys(step)
    update(g,step,control,emit)
    g.remainder-=step
  }
}
export function resultFor(g,name){
  return {name,won:g.result==='won',time:g.time,points:g.points,pearls:g.pearls,
    chain:g.longest,perfect:g.perfect,air:g.air}
}
export function ranking(a,b){
  return b.pearls-a.pearls||b.points-a.points||Math.round(a.time*100)-Math.round(b.time*100)
}
