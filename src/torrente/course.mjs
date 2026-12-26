// Coordinates in metres. Downstream is -Z. The centre line carries the boat,
// leaving the player in charge of lateral speed, strokes and race line.
export const length=2400, step=1/120
export const drops=[[320,6],[875,12],[1540,9],[2130,21]]
export const falls=[[38,1,20,9],[168,-1,30,13],[403,1,15,7],[758,-1,26,15],[989,1,26,15],[1250,-1,20,11],[1650,1,29,13],[1820,-1,19,7],[1987,1,21,12],[2269,-1,32,20]]
export const chambers=[[491,694],[1340,1490],[1892,1935]]
export const sections=[[0,'Rápidos del Cóndor'],[245,'Salto del Puma'],[490,'Gruta Azul'],[700,'Garganta del Viento'],[910,'Lago Espejo'],[1150,'Los Torbellinos'],[1340,'Caverna del Hielo'],[1500,'Salto del Zorro'],[1685,'Cañón de las Águilas'],[1940,'Rápidos del Diablo'],[2050,'Gran Cascada'],[2175,'Lago Austral']]
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
export const mix=(a,b,t)=>a+(b-a)*t
export function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const approach=(x,y,rate,dt)=>mix(x,y,1-Math.exp(-rate*dt))
export function rng(n){return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296)}
export const zone=s=>sections.findLastIndex(([at])=>s>=at)
const {sin,cos}=Math
export function cave(s){
 let v=0
 for(const [a,b] of chambers)v+=smooth(a-8,a+10,s)*(1-smooth(b-10,b+7,s))
 return v*(1-.66*(1-smooth(1,9,Math.abs(s-592))))
}
export function lake(s){
 return smooth(886,957,s)*(1-smooth(1065,1175,s))+smooth(2140,2225,s)
}
export function rough(s){
 return (.75+.16*sin(s*.055)+.09*cos(s*.19))*(1-.965*lake(s))
}
export const centre=s=>12*sin(s*.024)+8*sin(s*.043+.55)+19*sin(s*.009-2)
export const tangent=s=>(centre(s+1)-centre(s-1))*.5
export const width=s=>10.3+1.5*cos(s*.044)+1.3*sin(s*.08)+lake(s)*(s<1400?42:76)
export const lane=s=>Math.min(13,width(s)-2)
function base(s){
 // Two reaches of virtually horizontal water, connected by long inclined rapids.
 const inclined=s-Math.max(0,Math.min(246,s-896))-Math.max(0,s-2153)
 return -inclined*.061+.91*cos(.04*inclined)+.38*sin(.025*inclined)
}
export function river(s){
 let y=base(s)
 for(const [lip,h] of drops)y-=h*smooth(lip,lip+5,s)
 return y
}
export function froth(s){
 let v=0
 for(const [lip] of drops)v+=smooth(lip-5,lip+1,s)*(1-smooth(lip+8,lip+29,s))
 return v
}
export const gates=[],rocks=[]
const plan=[[47,0],[118,-4],[188,4],[265,-2.8],[391,4],[466,-3],[542,3],[628,-3.5],[720,4],[801,-4.6],[954,6],[1048,-7],[1149,4],[1228,-4],[1305,2.5],[1392,-3],[1463,4],[1612,-4],[1694,3],[1770,-4],[1855,4],[1954,-4],[2025,2],[2092,-2],[2225,6],[2300,-7],[2380,1]]
for(const [s,u] of plan)gates.push({s,u,w:lake(s)>.5?4.9:3.1})
// Clear at least one boat width around each intended racing line.
const random=rng(210)
for(let i=0;i<plan.length-1;i++){
 const [s,a]=plan[i],[end,b]=plan[i+1]
 if(drops.some(([lip])=>lip>s&&lip<end))continue
 for(const f of [.32,.72]){
  const d=s+(end-s)*f,safe=mix(a,b,f),r=1.13+random()*.92
  const side=f<.5?Math.sign(b-a):Math.sign(a-b)
  const u=clamp(safe+side*(3.9+random()*1.1),-lane(d),lane(d))
  if(Math.abs(u-safe)>r+1.35)rocks.push({s:d,u,r,h:r*(.56+random()*.46)})
 }
}
for(const [s,u,r,h] of [[22,-5.1,1.9,1.4],[31,5.8,2.3,1.7],[294,2.4,1.85,1.4],[364,-3,2,1.8],[838,1.1,2,1.35],[922,-4,2.2,1.4],[1510,-2.6,1.9,1.45],[1584,3,2.2,1.6],[2188,-4,2.3,1.7]])
 rocks.push({s,u,r,h})
rocks.sort((a,b)=>a.s-b.s)
export function fresh(s=0){
 return {s,t:0,u:0,vel:0,speed:15,turn:0,air:null,y:river(s),contact:null,impact:0,crash:0,boost:0,power:0,side:-1,
  effort:1,braking:0,impactSide:0,force:0,streak:0,strokes:0,first:gates.filter(g=>g.s<s).length,next:gates.filter(g=>g.s<s).length,rock:rocks.filter(r=>r.s<s).length,hit:0,passed:0,stroke:0,chain:0,top:0,done:false,zone:zone(s)}
}
export const score=f=>f.t+2*(f.next-f.first-f.passed)
export function advance(f,{turn=0,paddle=false,side=0,strength=1,brake=false},dt,emit=()=>{}){
 if(f.done)return
 f.t+=dt
 const old=f.s,flat=lake(old)
 for(const key of ['impact','crash','boost','stroke'])f[key]=Math.max(0,f[key]-dt)
 f.braking=approach(f.braking,brake&&!f.air?1:0,8,dt)
 if(paddle&&!brake&&!f.air&&!f.stroke){
  f.side=side|| (Math.abs(turn)>.25?-Math.sign(turn):-f.side)
  f.effort=clamp(strength,.6,1.24);f.strokes++
  if(side)f.vel-=f.side*1.3*f.effort
  f.stroke=.63;f.boost=1.1;emit('stroke')
 }
 f.power=approach(f.power,f.boost>0&&!brake?f.effort:0,6,dt)
 const current=17.2+rough(old)*3.8+1.4*sin(old*.034)-flat*4.3+f.power*5.6+Math.min(3,f.chain)*.65-f.braking*7.9
 f.speed=approach(f.speed,current,f.air?.24:.88+f.braking*1.4,dt)
 f.s=Math.min(length,old+dt*f.speed)
 f.turn=approach(f.turn,clamp(turn,-1,1),10,dt)
 const drift=rough(old)*(sin(old*.062)+.66*sin(old*.171))
 f.vel=approach(f.vel,f.turn*10.8+drift,f.air?.65:5.9,dt)
 f.u+=dt*f.vel
 const edge=Math.min(23,width(f.s)-1.55)
 if(Math.abs(f.u)>edge){
  f.u=Math.sign(f.u)*edge
  if(!f.crash&&width(f.s)<25){f.force=.24+.64*clamp(Math.abs(f.vel)/11);f.impactSide=Math.sign(f.u);f.speed*=1-.42*f.force;f.crash=1.15;f.hit++;f.chain=0;emit('bank')}
  f.vel=-Math.sign(f.u)*3.8
 }
 for(const [lip,height] of drops){
  if(old<lip&&f.s>=lip){f.air={lip,height,start:river(lip),t:0};emit('jump',height)}
 }
 if(f.air){
  const a=f.air;a.t+=dt
  f.y=a.start-1.9*a.t-7.6*a.t*a.t
  if(f.s>a.lip+4&&f.y<=river(f.s)){
   f.force=.36+.64*clamp(a.height/21);f.impactSide=0;f.air=null;f.impact=1;f.speed+=2;emit('land')
  }
 }
 if(!f.air)f.y=river(f.s)
 f.top=Math.max(f.top,Math.hypot(f.speed,f.air?1.9+15.2*f.air.t:0))
 const r=rocks[f.rock]
 if(r&&f.s>=r.s-r.r-1.6){
  const clearance=r.r+.89
  if(((r.s-f.s)*.8)**2+(f.u-r.u)**2<clearance**2){
   let dir=f.u>=r.u?1:-1
   if(Math.abs(r.u+dir*clearance)>width(r.s)-1.55)dir=-dir
   f.contact={r,dir,clearance,start:f.s,offset:f.u}
   // Resolve the approaching component along the rock face. Glances
   // preserve more downstream speed than head-on collisions.
   const dz=(r.s-f.s)*.8,dx=r.u-f.u
   const normalSpeed=(dz*f.speed*.8+dx*f.vel)/Math.max(.1,Math.hypot(dx,dz))
   f.force=.22+.78*clamp(normalSpeed/19);f.impactSide=-dir
   f.vel=dir*(3+5*f.force);f.speed*=1-.59*f.force;f.impact=.29+.36*f.force;f.crash=.83;f.hit++;f.rock++;f.chain=0;emit('rock')
  }else if(f.s>r.s+r.r+1)f.rock++
 }
 // A glancing hit pushes the tube around the same side of the stone until
 // the stern clears it. Opposite steering cannot pull the eye inside the rock.
 if(f.contact){
  const {r,dir,clearance,start,offset}=f.contact,d=f.s-r.s
  if(d>clearance)f.contact=null
  else{
   const spread=clearance*Math.sqrt(Math.max(0,1-(Math.max(0,d)/clearance)**2))
   const target=r.u+dir*spread
   const limit=mix(offset,target,smooth(start,Math.max(start+.25,r.s-1.08),f.s))
   if((f.u-limit)*dir<0){f.u=limit;f.vel=dir*Math.max(0,f.vel*dir)}
  }
 }
 const gate=gates[f.next]
 if(gate&&f.s>=gate.s){
  f.next++
  if(Math.abs(f.u-gate.u)<gate.w){
   f.passed++;f.chain++;f.streak=Math.max(f.chain,f.streak);f.speed+=1.15;emit('gate',f.chain)
  }else{f.chain=0;emit('miss')}
 }
 const z=zone(f.s)
 if(z!==f.zone){f.zone=z;emit('zone',z)}
 if(f.s>=length){f.done=true;emit('finish')}
}
