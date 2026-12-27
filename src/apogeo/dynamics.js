// Fixed-step guided EVA. Units here are fractions of the measured arc, per
// second. The retrojets only fire inside the stopping distance of the port.
const bound=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export class Backpack{
 constructor(index){
  this.rate=[.225,.202,.204,.227][index]
  this.speed=this.distance=this.thrust=0
  this.lean=this.rateLean=this.pitch=this.ratePitch=0
  this.docking=false
 }
 step(h,boost,docked){
  const left=1-this.distance
  const accel=.218,brake=.186
  // Include this step's travel before applying the braking envelope. Releasing
  // the grip in open flight produces zero thrust, regardless of elapsed time.
  const margin=brake*h*.5
  const safe=Math.max(0,Math.sqrt(Math.max(0,margin*margin+2*brake*(left-this.speed*h*.5)))-margin)
  const target=Math.min(safe,boost?this.rate:this.speed)
  const a=bound((target-this.speed)/h,-brake,accel)
  const speed=Math.max(0,this.speed+h*a)
  this.distance=bound(this.distance+h*(this.speed+speed)*.5)
  this.speed=speed
  this.thrust=docked?0:a/(a<0?brake:accel)
  this.docking=this.thrust<-.0001
  if(this.distance>.99996&&!docked){
   this.distance=1;this.rateLean-=.092;this.ratePitch+=.11
   this.speed=this.thrust=0;this.docking=false
  }
  // Torso lag in the harness and the rebound as the wrist catches the rail.
  this.rateLean+=h*(62*(.035*this.thrust-this.lean)-10*this.rateLean)
  this.lean+=h*this.rateLean
  this.ratePitch+=h*(116*(.026*this.thrust-this.pitch)-11*this.ratePitch)
  this.pitch+=h*this.ratePitch
 }
}
// An abridged entry corridor. Integrate speed along the trajectory once
// and then sample it by altitude. Wall-clock playback compresses the coast.
function entryTable(){
 const table=[]
 let speed=7650,peak=0
 for(let i=0;i<=1168;i++){
  const altitude=120000-i*100
  const density=1.225*Math.exp(-altitude/7250)
  const drag=density*speed*speed/(2*385)
  const heat=Math.sqrt(density)*speed**3
  const glide=.038+.918/(1+Math.exp((speed-745)/166))
  const gravity=9.81*(6371000/(6371000+altitude))**2
  const weight=gravity-speed**2/(6371000+altitude)
  table.push({altitude,speed,heat,load:drag/9.81})
  speed=Math.sqrt(Math.max(1,speed**2+200*(weight-drag/glide)))
  peak=Math.max(heat,peak)
 }
 for(const row of table)row.heat/=peak
 return table
}
const entry=entryTable()
export const orbitalHeight=408000,transferFraction=.2
export function trajectory(progress){
 // Fit the coast into the first fifth of the same 19 s sequence. Match
 // both altitude and on-screen descent rate at the 120 km interface.
 const t=Math.abs(progress-transferFraction)<1e-12?transferFraction:bound(progress),start=entry[0]
 if(t<transferFraction){
  const w=t/transferFraction
  const slope=(start.altitude-entry.at(-1).altitude)*1.28*transferFraction/(1-transferFraction)
  const altitude=orbitalHeight-(orbitalHeight-start.altitude)*w*w*(3-2*w)+slope*w*w*(1-w)
  // A short retro impulse gives way to free fall. Use the same gravity,
  // density scale and entry speed as the atmospheric part of the game.
  const r=6371000,mu=9.81*r*r,k=bound(w/.16)
  const potential=2*mu*(1/(r+start.altitude)-1/(r+altitude))
  const speed=Math.sqrt(start.speed**2-potential*k*k*(3-2*k))
  const density=Math.exp((start.altitude-altitude)/7250),ratio=speed/start.speed
  return {altitude,speed,heat:start.heat*Math.sqrt(density)*ratio**3,load:start.load*density*ratio**2,descent:0}
 }
 const u=(t-transferFraction)/(1-transferFraction),p=(entry.length-1)*(1-(1-u)**1.28)
 const i=Math.min(entry.length-2,Math.floor(p)),a=entry[i],b=entry[i+1],f=p-i
 const sample=k=>a[k]+(b[k]-a[k])*f
 return {altitude:sample('altitude'),speed:sample('speed'),heat:sample('heat'),load:sample('load'),descent:u}
}
// Last approach below the cloud deck. Three independently reefed canopies,
// quadratic drag, and a damped pendulum under a gusting suspension point.
export class Descent{
 constructor(){
  this.age=this.acc=this.swingRate=this.load=0
  this.speed=21;this.height=99
  this.swing=.087;this.wind=.78;this.drift=-2.35
  this.fills=[.22,.18,.16]
  this.rates=[0,0,0]
 }
 update(dt,trim=0){
  this.acc+=dt
  const h=1/120
  while(this.acc>=h-1e-9&&this.height>0){
   this.acc-=h
   this.age+=h
   const t=this.age
   this.wind=.51+.85*Math.sin(.79*t+.5)+.46*Math.sin(1.94*t)
   let area=0,asymmetry=0
   for(let j=0;j<3;j++){
    const open=bound((t-.15*j)/1.35)
    const demand=.21+.76*open+.034*Math.sin(2.5*t+j*2)+.019*this.wind
    this.rates[j]+=h*(22*(demand-this.fills[j])-5.8*this.rates[j])
    this.fills[j]=bound(this.fills[j]+h*this.rates[j],.14,1.04)
    const extension=this.fills[j]**2
    area+=extension/3;asymmetry+=(j-1)*extension
   }
   this.load=(this.speed/7.35)**2*(.035+area)
   this.speed+=9.81*(1-this.load)*h
   this.height=Math.max(0,this.height-this.speed*h)
   const torque=.087*this.wind+.26*asymmetry+.10*trim
   this.swingRate+=h*(torque-.97*Math.sin(this.swing)-.54*this.swingRate)
   this.swing+=this.swingRate*h
   this.drift+=h*(.35*this.wind+.18*trim)
  }
 }
}
