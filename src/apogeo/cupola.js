import * as T from 'three'
import {group,box,add,disk,rod,metal,v,surface,batch} from './hardware.js'
import {finishSurface} from './finishes.js'
import {clamp} from './game.js'

// The hatch frame lies in the local XY plane. All seven apertures are
// open to the same planetary sky. The observer can lean past a mullion.
const pi=Math.PI,tau=pi*2
const material=(color,m=.36,r=.53,finish='panel')=>{
 const mat=metal(color,m,r,{side:T.DoubleSide})
 if(finish)finishSurface(mat,finish)
 if(finish==='panel'){
  mat.normalScale.setScalar(.052)
 }
 if(finish==='fabric')mat.normalScale.setScalar(.17)
 return mat
}
const tube=(parent,mat,points,r)=>add(parent,new T.TubeGeometry(
 new T.CatmullRomCurve3(points.map(a=>v(...a))),34,r,10),mat)
// A rounded fabric cover with a stitched edge and a recessed snap.
// Keep the vertices at the creases shared for smooth diffuse shading.
function cushion(parent,thread){
 const lines=24,rows=16,g=new T.SphereGeometry(1,lines*2,rows*2)
 const p=g.attributes.position
 const shape=(a,n)=>Math.sign(a)*Math.abs(a)**n
 for(let i=0;i<p.count;i++){
  let x=.247*shape(p.getX(i),.29),y=.154*shape(p.getY(i),.29)
  let z=.077*shape(p.getZ(i),.58)
  const sag=Math.exp(-235*((x-.086)**2+(y-.07)**2))
  z+=.009*Math.sin(24*x+4*y)+.005*Math.sin(48*y+7*x)
  z+=.007*Math.sin(103*x+29*y)*Math.abs(y/.154)**5
  if(z>0)z-=.045*sag
  p.setXYZ(i,x+.006*Math.sin(y*32),y+.009*Math.cos(x*18),z)
 }
 g.computeVertexNormals()
 // Follow the displaced cover, including its creases, with the piping.
 for(const row of [9,23]){
  const seam=Array.from({length:lines*2},(_,i)=>v().fromBufferAttribute(p,row*(lines*2+1)+i))
  add(parent,new T.TubeGeometry(new T.CatmullRomCurve3(seam,true),54,.0027,6,true),thread)
 }
 return g
}
function plate(parent,m,outer,hole,z){
 const sheet=new T.Shape(outer)
 sheet.holes.push(hole)
 add(parent,new T.ShapeGeometry(sheet,12),m,0,0,z)
}
function porthole(d){
 const p=new T.Path()
 const a=.332+d,b=.69+d,r=.097+d*.55,y=.202-d,h=.967+d
 p.moveTo(-a+r,y)
 p.lineTo(a-r,y);p.quadraticCurveTo(a,y,a+r*.38,y+r*.8)
 p.lineTo(b-r*.2,h-r*1.4);p.quadraticCurveTo(b+r*.5,h,b-r,h)
 p.lineTo(-b+r,h);p.quadraticCurveTo(-b-r*.5,h,-b+r*.2,h-r*1.4)
 p.lineTo(-a-r*.38,y+r*.8);p.quadraticCurveTo(-a,y,-a+r,y)
 return p
}
function decals(){
 const labels=['CUP 1  M3','CUP 2  M3','CUP 3  M3','CUP 4  M3','CUP 5  M3','CUP 6  M3','CUP 7 • FRM','WTR  /  15','LOCK','UP   ↑','CAUTION','S/N   101']
 const map=surface(512,labels.length*96,(c,w)=>{
  c.textAlign='center';c.textBaseline='middle'
  labels.forEach((s,i)=>{
   c.fillStyle=i===10?'#ec8990':'#efeee7';c.fillRect(0,i*96,w,96)
   c.font='bold 66px monospace';c.fillStyle='#16161b';c.fillText(s,w*.5,i*96+50)
  })
 })
 const m=metal(0xffffff,.08,.69,{map})
 return (g,k,x,y,z,w=.105,rot=0)=>{
  const geo=new T.PlaneGeometry(w,w*.195),uv=geo.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setY(j,1-(k+.947-.894*uv.getY(j))/labels.length)
  add(g,geo,m,x,y,z).rotation.z=rot
 }
}
export function cupola(){
 const root=new T.Group(),shell=group(root),label=decals()
 const iron=material(0x2e2c31,.25,.74),ink=material(0x232127,.24,.63)
 const gasket=material(0x0b0a0f,.05,.86,null),oxblood=material(0x833726,.14,.58)
 const edge=material(0x767179,.72,.36),nickel=material(0xc3b9ad,.65,.29,'metal')
 const pewter=material(0x48474f,.64,.41),blue=material(0x0b568b,.52,.39)
 const nylon=material(0x69cfff,.1,.46),copper=material(0x9b4618,.4,.48)
 const ivory=material(0xe4ddd1,.13,.68),velour=material(0x685752,.04,.9,'fabric')
 const thread=material(0xbc9b89,.02,.77),bolts=group(shell)
 // One geometry per fastener type, merged by finish after placement.
 const forms=new Map()
 function screw(g,x,y,z,r=.012,lock=false){
  for(const [mat,k,h,n] of [[gasket,1.46,0,10],[lock?nickel:edge,1.2,.003,10],[nickel,.89,.008,6],[pewter,.43,.011,6]]){
   const key=r+'-'+k
   if(!forms.has(key))forms.set(key,new T.CylinderGeometry(r*k,r*k,.005,n).rotateX(pi/2))
   add(g,forms.get(key),mat,x,y,z+h)
  }
 }
 function hoop(m,r,z,w){
  add(shell,new T.TorusGeometry(r,w,w<.011?6:8,160),m,0,0,z)
 }
 const circum=.938/Math.cos(pi/6)
 const hex=Array.from({length:6},(_,j)=>new T.Vector2(circum*Math.cos(j*pi/3),circum*Math.sin(j*pi/3)))
 const hole=new T.Path();hole.absarc(0,0,.664,0,tau)
 plate(shell,ink,hex,hole,0)
 for(const [m,r,z,w] of [[nickel,.67,-.034,.011],[gasket,.684,-.016,.014],[oxblood,.701,.003,.016],
  [edge,.72,.021,.009],[nickel,.731,.026,.005],[pewter,.742,.036,.012],[gasket,.761,.035,.01],
  [pewter,.832,.024,.006],[ink,.844,.016,.011]]){
  hoop(m,r,z,w)
 }
 for(const [m,r,h,z] of [[edge,.668,.088,-.033],[pewter,.743,.047,.014],[ink,.83,.032,.012]]){
  add(shell,new T.CylinderGeometry(r,r,h,176,1,true),m,0,0,z).rotation.x=pi/2
 }
 add(shell,new T.RingGeometry(.748,.833,180),iron,0,0,.029)
 for(let j=0;j<84;j++){
  const a=j*tau/84,g=group(bolts,.794*Math.sin(a),.794*Math.cos(a),.031)
  g.rotation.z=-a
  if(j%7===0)box(g,edge,0,0,.004,.046,.056,.01,.004)
  screw(g,0,0,j%7===0?.009:0,j%7===0?.014:.0095,j%7===0)
  if(j%3===0)disk(g,iron,0,.077,-.029,.008,.005,8)
  if(j%14===3)label(g,6,0,-.024,.004,.094)
  if(j%7===2)label(g,8,.03,-.01,.004,.027,pi/2)
  if(j%28===5){
   box(g,copper,0,-.1,.026,.014,.088,.01)
   box(g,copper,0,-.133,.026,.043,.022,.016)
  }
 }
 // Adjacent trapezoids share the two sloping edges of the frustum.
 const tilt=.63,span=1.16,a=.938/Math.sqrt(3),b=a+span*Math.cos(tilt)/Math.sqrt(3)
 const frame=[[-a,0],[a,0],[b,span],[-b,span]].map(p=>new T.Vector2(...p))
 for(let i=0;i<6;i++){
  const base=group(shell);base.rotation.z=i*pi/3
  const pane=group(base,0,.938)
  pane.rotation.x=tilt
  plate(pane,iron,frame,porthole(.014),0)
  for(const [m,d,z,r] of [[nickel,0,-.043,.015],[pewter,.009,-.022,.013],[oxblood,.018,-.005,.012],
   [edge,.027,.007,.009],[nickel,.037,.009,.006],[gasket,.062,.003,.022],[pewter,.083,.003,.006]]){
    const curve=new T.CatmullRomCurve3(porthole(d).getSpacedPoints(90).slice(0,-1).map(p=>v(p.x,p.y,z)),true)
    add(pane,new T.TubeGeometry(curve,112,r,r<.01?6:8,true),m)
  }
  for(const [j,p] of porthole(.124).getSpacedPoints(58).slice(0,-1).entries()){
   if(j%10===2)box(pane,pewter,p.x,p.y,.006,.043,.043,.01)
   screw(pane,p.x,p.y,j%10===2?.011:.002,j%10===2?.012:.0085,true)
  }
  for(const s of [-1,1]){
   rod(pane,ink,[s*a,0,0],[s*b,span,0],.021)
   box(pane,ink,s*.432,.071,.006,.089,.114,.018,.012).rotation.z=s*.55
   screw(pane,s*.432,.071,.018,.015)
   label(pane,11,s*.55,.43,.012,.096,-s*1.13)
  }
  box(pane,gasket,0,1.14,.022,b*2,.078,.084)
  box(pane,ink,0,1.31,.01,b*2.5,.31,.13)
  label(pane,i,0,.117,.011,.121,pi)
  box(pane,copper,0,.194,.025,.012,.094,.014)
  box(pane,copper,0,.235,.025,.04,.018,.018)
  // The shutter hinge sits on the solid lip, below the pressure seal.
  for(const x of [-.232,.232]){
   const joint=group(pane,x,.032,.015)
   box(joint,gasket,0,0,0,.156,.047,.018)
   box(joint,edge,0,0,.012,.144,.04,.014)
   rod(joint,nickel,[-.081,0,.024],[.081,0,.024],.011,8)
   for(const s of [-1,1])rod(joint,pewter,[s*.024,0,.024],[s*.056,0,.024],.016,8)
   box(joint,oxblood,0,0,.033,.011,.017,.006)
  }
  // Paired lines on the lower sill. End the cable runs at recessed
  // connectors, leaving all seven apertures clear even at full lean.
  if(i>=2&&i<=4){
   const loom=group(base,0,.899,.021)
   for(const s of [-1,1]){
    const y=s*.012
    tube(loom,s<0?gasket:copper,[[-.39,y,.013],[-.34,y,.018],[-.21,y,.015],[0,y,.017],[.21,y,.015],[.34,y,.018],[.39,y,.013]],.009)
    for(const end of [-1,1]){
     rod(loom,nickel,[end*.351,y,.017],[end*.377,y,.014],.012,8)
     rod(loom,ink,[end*.377,y,.014],[end*.408,y,.008],.014,8)
    }
   }
   for(const x of [-.207,.207]){
    box(loom,edge,x,0,-.002,.033,.051,.043)
    box(loom,nickel,x,0,.024,.024,.061,.009)
    screw(loom,x,.038,-.005,.008)
   }
   for(const x of [-.412,.412]){
    box(loom,gasket,x,0,-.003,.065,.074,.036)
    box(loom,pewter,x,0,.016,.056,.061,.022)
   }
   if(i===3){
    box(loom,ivory,0,0,.017,.091,.047,.03)
    label(loom,7,0,0,.033,.078,pi)
   }
  }
  const mount=group(base,.52,.895,.023)
  disk(mount,ink,0,0,0,.065,.038)
  screw(mount,0,0,.021,.019,true)
  label(mount,i===3?10:9,-.064,0,.024,.087,pi/2)
  if(i===1||i===4||i===5){
   const handle=group(base,.54,.938,.01);handle.rotation.z=-pi/6
   handle.rotation.x=.57
   for(const y of [.052,.63]){
    rod(handle,nickel,[0,y,0],[0,y,.109],.018)
    disk(handle,pewter,0,y,.01,.044,.026)
   }
   tube(handle,blue,[[0,.052,.083],[0,.09,.119],[0,.31,.128],[0,.59,.119],[0,.63,.083]],.026)
   for(const y of [.14,.522]){
    rod(handle,ink,[0,y,.122],[0,y+.021,.122],.03,12)
    rod(handle,nickel,[0,y+.018,.122],[0,y+.026,.122],.031,12)
   }
  }
 }
 for(const angle of [1.24,2.53,4.73]){
  const g=group(shell,.836*Math.cos(angle),.836*Math.sin(angle),.028)
  disk(g,pewter,0,0,0,.045,.045)
  disk(g,nickel,0,0,.029,.033,.016,12)
  screw(g,0,0,.045,.016,true)
  tube(g,blue,[[0,.026,.035],[.066,.049,.018],[.083,.024,0]],.003)
 }
 // Coolant hose, swaged ferrules, clips and ID sleeves.
 const valve=group(shell,.774,-.284,.058)
 disk(valve,edge,0,0,0,.049,.071,10)
 rod(valve,nickel,[0,0,.036],[0,.074,.036],.023,10)
 tube(valve,nylon,[[0,.059,.036],[.004,.182,.038],[.025,.262,.035],[.103,.31,.041],[.252,.293,.083],[.358,.259,.115]],.013)
 for(const [x,y,z,r] of [[0,.158,.037,0],[.317,.273,.104,-1.86]]){
  const tag=group(valve,x,y,z);tag.rotation.z=r
  box(tag,ivory,0,0,0,.046,.076,.037,.008);label(tag,7,0,0,.021,.067,pi/2)
 }
 for(const [x,y,r] of [[-.139,.797,-.23],[-.618,.6,.53],[.336,.887,-.29]]){
  const pad=group(shell,x,y,.114);pad.rotation.z=r
  add(pad,cushion(pad,thread),velour)
  box(pad,thread,-.145,-.151,.016,.059,.037,.022)
  box(pad,velour,-.145,-.159,.017,.041,.035,.024)
  disk(pad,edge,.086,.07,.035,.012,.017,12)
  disk(pad,ink,.086,.07,.045,.006,.004,12)
 }
 rod(valve,nickel,[.36,.26,.115],[.372,.26,.033],.022,12)
 disk(valve,pewter,.376,.259,.039,.029,.041,10)
 // A radiator and a docking collar pass behind the peripheral panes.
 const wing=group(root,3.19,-1.63,-2.45);wing.rotation.set(-.24,.31,.55)
 box(wing,ivory,.88,0,0,2.03,1.02,.35,.114)
 box(wing,edge,.88,-.47,.135,1.99,.082,.091)
 box(wing,edge,.88,.269,.175,1.96,.006,.004)
 box(wing,pewter,.013,-.318,.179,.043,.125,.014)
 for(let i=0;i<7;i++){
  const x=.12+.25*i
  screw(wing,x,-.4,.18)
  box(wing,edge,x,-.035,.175,.009,.61,.006)
  box(wing,nickel,x+.009,-.035,.178,.007,.61,.006)
  box(wing,pewter,x,.264,.182,.061,.056,.021)
 }
 for(const y of [-.281,.185]){
  rod(wing,edge,[.024,y,.213],[1.72,y,.213],.019)
  for(let i=0;i<4;i++)box(wing,nickel,.134+.476*i,y,.201,.045,.073,.066)
 }
 box(wing,ink,.265,.012,.18,.16,.192,.023)
 box(wing,edge,.265,.012,.195,.128,.154,.023)
 for(const y of [-.03,.045])disk(wing,nickel,.265,y,.22,.024,.036,6)
 // Support the radiator from the outer sill, behind the sloping pane.
 shell.rotation.z=.302
 const footing=x=>v(x,-.48,0).applyQuaternion(wing.quaternion).add(wing.position).toArray()
 const sill=x=>v(x,.938+span*Math.cos(tilt),span*Math.sin(tilt)).applyAxisAngle(v(0,0,1),shell.rotation.z+4*pi/3).toArray()
 const lug=sill(.78)
 for(const x of [.035,1.67]){
  box(wing,pewter,x,-.48,0,.151,.126,.261)
  rod(root,edge,footing(x),lug,.043)
 }
 rod(root,nickel,footing(.035),sill(.18),.026)
 const collar=group(root,0,-3.74,-2.98)
 rod(collar,ivory,[0,-2,0],[0,0,0],.66,48)
 rod(collar,pewter,[0,-.215,0],[0,-.125,0],.675,48)
 for(let i=0;i<12;i++){
  const strut=group(collar);strut.rotation.y=pi*i/6
  box(strut,edge,0,-.052,.661,.072,.131,.033)
  screw(strut,0,-.052,.681,.018)
 }
 // Enclose the observer beyond the six tilted panes even at full zoom.
 add(shell,new T.CylinderGeometry(2.16,2.16,3.2,6,1,true).rotateY(pi/6),ink,0,0,2.27).rotation.x=pi/2
 batch(root)
 // The tall inner liner shouldn't block bounced cabin light.
 for(const part of root.children)if(part.material===ink)part.castShadow=false
 root.quaternion.setFromUnitVectors(v(0,0,-1),v(-.115,-.905,-.414).normalize())
 root.position.set(0,14,53)
 // The observer is braced against the window frame. Only player input
 // moves the eye in station coordinates. Orbit time belongs to the sky.
 let right=0,up=0,back=0
 function pose(cam,control,dt,immediate){
  const follow=immediate?1:1-Math.exp(-dt*18)
  const settle=(a,b)=>Math.abs(b-a)<.0001?b:a+(b-a)*follow
  right=settle(right,clamp(control.yaw,-.68,.68))
  up=settle(up,clamp(control.pitch,-.58,.58))
  back=settle(back,clamp(((control.radius??91)-91)*.009,-.52,.38))
  // Translate across the glass first, then turn slightly toward the
  // side panes. Nearby struts pass faster than the distant Earth.
  cam.position.set(-.081+.76*right,-.191+.68*up,1.79+back)
  cam.position.applyQuaternion(root.quaternion).add(root.position)
  cam.quaternion.copy(root.quaternion)
  cam.rotateY(-.41*right);cam.rotateX(.4*up)
 }
 return {root,pose}
}
