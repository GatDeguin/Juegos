import * as T from 'three'
import {v,group,add,box,rod,disk,ring,batch,surface,metal,lit,silver,ivory,steel,dark,black,orange,gold} from './hardware.js'
import {clamp,smooth,mix,sites} from './game.js'
import {noiseGLSL} from './ocean.js'
const pi=Math.PI
const range=(f,a,b)=>smooth(clamp((f-a)/(b-a)))
const lamp=lit(0xc6ebff),warning=lit(0xff4408),go=lit(0x42efbc)
const wrap=metal(0xe1dfcf,.04,.76,{side:T.DoubleSide})
const rubber=metal(0x1f2b38,.22,.58,{side:T.DoubleSide})
function label(g,x,y,z,w,h,text,color='#e1edf3'){
 const map=surface(512,96,c=>{
  c.fillStyle='#121f29';c.fillRect(0,0,512,96)
  c.font='bold 62px Consolas,monospace';c.textAlign='center'
  c.fillStyle=color;c.fillText(text,256,69,476)
 })
 add(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}),x,y,z)
}
function bore(g,r,z,h,m=wrap){
 add(g,new T.CylinderGeometry(r,r,h,64,1,true),m,0,0,z).rotation.x=pi/2
}
function flange(g,r,out,z,m=wrap){
 add(g,new T.RingGeometry(r,out,64),m,0,0,z)
 for(const [rad,d,s] of [[r,.06,steel],[r+.08,.036,silver],[r+.14,.022,black],[out,.04,silver]])ring(g,s,0,0,z,rad,d)
 for(let j=0;j<32;j++){
  const a=j*pi/16
  disk(g,j%4?steel:gold,(r+.206)*Math.cos(a),(r+.206)*Math.sin(a),z,.023,.069,6)
 }
}
function hatch(g,z,sign,skin){
 const hinge=group(g,-.91,0,z),door=group(hinge,.91,0,0)
 for(const [r,d,m] of [[.854,.12,steel],[.783,.16,ivory],[.655,.188,dark],[.617,.203,silver],[.54,.21,ivory],[.186,.27,black],[.158,.31,steel]])
  disk(door,m,0,0,0,r,d,64)
 // Both handles drive the same through spindle. Keep the moving assembly
 // out of the fixed batch, including the reverse side seen during repress.
 const wheel=group()
 for(const side of [1,-1]){
  const face=group(door),handle=group(wheel,0,0,.212*side)
  if(side<0)face.rotation.y=handle.rotation.y=pi
  for(const [lo,hi,depth] of [[.186,.54,.106],[.655,.783,.081]]){
   const band=new T.RingGeometry(lo,hi,64),p=band.attributes.position
   for(let i=0;i<p.count;i++)band.attributes.uv.setXY(i,.5+p.getX(i)/1.6,.5+p.getY(i)/1.6)
   add(face,band,skin,0,0,depth)
  }
  ring(handle,orange,0,0,0,.323,.035)
  ring(face,rubber,0,0,.102,.541,.008)
  ring(face,silver,0,0,.108,.516,.006)
  for(let i=0;i<6;i++){
   const part=group(face);part.rotation.z=(i+.5)*pi/3
   for(const d of [-1,1]){
    const y=.453,x=.054*d
    disk(part,steel,x,y,.108,.016,.012,12)
    disk(part,silver,x,y,.117,.009,.008,6)
    disk(part,dark,x,y,.122,.004,.004,6)
   }
   box(part,steel,0,.274,.119,.032,.107,.023,.008)
   box(part,gold,0,.307,.132,.022,.027,.006)
   add(handle,new T.TorusGeometry(.323,.0359,12,12,.27),rubber).rotation.z=i*pi/3-.135
  }
  for(let j=0;j<6;j++){
   const spoke=group(handle);spoke.rotation.z=j*pi/3
   box(spoke,steel,0,.163,0,.042,.32,.036)
   box(spoke,silver,0,.193,.018,.019,.158,.006)
   disk(spoke,black,0,.316,.026,.027,.04,10)
   disk(spoke,silver,0,.316,.049,.016,.009,6)
   disk(spoke,silver,0,.086,.072,.009,.01,6)
   if(!j)box(spoke,gold,0,.326,.034,.012,.038,.009)
  }
  disk(handle,steel,0,0,0,.106,.14,24)
  disk(handle,black,0,0,.073,.068,.011,16)
  disk(handle,gold,0,0,.083,.056,.034,6)
  disk(handle,steel,0,0,.101,.026,.008,6)
 }
 for(let j=0;j<12;j++){
  const rib=group(door);rib.rotation.z=j*pi/6
  box(rib,steel,0,.719,0,.087,.213,.191)
  box(rib,silver,0,.35,0,.028,.36,.24)
  box(rib,dark,0,.63,0,.107,.061,.21)
  for(const side of [-1,1]){
   disk(rib,dark,0,.694,.097*side,.025,.024,8)
   disk(rib,silver,0,.694,.113*side,.016,.012,6)
   box(rib,j%3?steel:gold,0,.788,.099*side,.057,.034,.009)
  }
 }
 for(const y of [-.43,.43]){
  rod(door,steel,[-.91,y-.135,0],[-.91,y+.135,0],.076)
  box(door,dark,-.786,y,0,.24,.16,.23,.02)
  for(const s of [-1,1]){
   rod(door,silver,[-.91,y+s*.088,0],[-.91,y+s*.121,0],.081)
   box(door,steel,-.775,y,s*.12,.163,.118,.016)
   disk(door,silver,-.743,y,s*.128,.026,.022,6)
  }
 }
 label(door,0,.535,.13,.66,.096,sign)
 label(door,0,-.502,.132,.47,.068,'UNLOCK  >','#ffaa38')
 if(z===0){
  const back=group(door);back.rotation.y=pi
  label(back,0,.535,.13,.66,.096,'QUEST   /   EVA')
  label(back,0,-.502,.132,.47,.068,'AIRLOCK SIDE','#ffaa38')
 }
 batch(door);batch(wheel);door.add(wheel)
 return (turn,open)=>{hinge.rotation.y=-1.83*open;wheel.rotation.z=-pi*1.55*turn}
}
function airlock(scene){
 // One pair of maps for all three bulkheads. Paint the contact shadows
 // of the fixed ribs and fasteners, leaving the spindle free to turn.
 function lining(frame){
  const map=surface(1024,1024,c=>{
   const r=frame?1.69:.8
   c.translate(512,512);c.scale(512/r,512/r)
   const shade=c.createRadialGradient(0,0,0,0,0,r)
   const stops=frame?[[0,'#575c60'],[1.01,'#808688'],[1.16,'#e3e1d6'],[1.39,'#d1d0c9'],[1.63,'#a09f94'],[1.69,'#454952']]:
    [[0,'#1c2431'],[.18,'#343841'],[.23,'#b3b2ae'],[.41,'#e3ded1'],[.52,'#c6c4ba'],[.548,'#6d6f6f'],[.655,'#797970'],[.707,'#e8e2d5'],[.779,'#888984']]
   for(const [at,color] of stops)shade.addColorStop(at/r,color)
   c.fillStyle=shade;c.fillRect(-r,-r,2*r,2*r)
   const n=frame?32:12
   for(let i=0;i<n;i++){
    c.save();c.rotate(2*pi*i/n)
    if(frame){
     c.fillStyle='#414651';c.beginPath();c.arc(0,1.064,.034,0,2*pi);c.fill()
     if(i%2===1){
      c.fillStyle='#4b535864';c.fillRect(-.005,1.01,.01,.68)
      c.fillStyle='#fff7';c.fillRect(.005,1.01,.007,.68)
      for(let k=0;k<13;k++)c.fillRect(-.021,1.1+k*.04,.007,.022)
     }
    }else{
     const seam=c.createLinearGradient(-.064,0,.064,0)
     for(const [at,col] of [[0,'#10182100'],[.5,'#101821b8'],[1,'#10182100']])seam.addColorStop(at,col)
     c.fillStyle=seam;c.fillRect(-.064,.182,.128,.61)
     c.rotate(pi/12)
     c.fillStyle='#444b50';c.textAlign='center'
     c.scale(.001,.001);c.font='bold 24px monospace';c.fillText(String(i+1).padStart(2,'0'),0,-700)
     c.fillRect(-42,-677,84,4)
    }
    c.restore()
   }
   // Quilt follows the pressure blanket. Keep scale in the surface,
   // including the stitches, fabric bias and wrinkles near the clamps.
   let seed=1476
   const rand=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
   for(let i=0;i<(frame?32:12);i++){
    c.save();c.rotate(i*2*pi/(frame?32:12))
    const y=frame?1.064:.702
    const occlusion=c.createRadialGradient(0,y,0,0,y,frame?.129:.087)
    occlusion.addColorStop(0,'#20190dd9');occlusion.addColorStop(1,'#48352200')
    c.fillStyle=occlusion;c.fillRect(-.14,y-.14,.28,.28)
    for(let j=0;j<9;j++){
     const d=rand()-.5
     c.beginPath();c.moveTo(.031*d,y)
     c.quadraticCurveTo(d*.117,y+.061,d*.21,y+.069+rand()*.166)
     c.lineWidth=.003+.007*rand();c.strokeStyle=j%2?'#20190e17':'#fff2';c.stroke()
    }
    c.restore()
   }
   c.resetTransform()
   const src=c.getImageData(0,0,1024,1024),data=src.data
   for(let j=0;j<1024;j++)for(let i=0;i<1024;i++){
    const k=4*(i+j*1024)
    const corrugation=frame?5*Math.sin(i*.062+1.46*Math.sin(.062*j))*Math.cos(.107*j):0
    const n=(rand()-.5)*19+corrugation+((i+j)%4===0?2:-1)
    data[k]+=n;data[k+1]+=n;data[k+2]+=n
   }
   c.putImageData(src,0,0)
  })
  return metal(0xffffff,.19,.69,{map,normalMap:ivory.normalMap,normalScale:new T.Vector2(.067,.067),roughnessMap:ivory.roughnessMap,side:frame?T.DoubleSide:T.FrontSide})
 }
 const cladding=lining(true),skin=lining(false)
 const diffuser=metal(0xbac5c9,.09,.6,{emissive:0x98cffd,emissiveIntensity:.78})
 const root=group(scene,0,6,34),hull=group(root)
 bore(hull,1.64,-2.1,4.2)
 bore(hull,1.48,-15.55,4.3,rubber)
 for(let j=0;j<6;j++)ring(hull,steel,0,0,-13.6-.67*j,1.442,.057)
 for(const z of [0,-4.2,-13.4]){
  // Fixed fittings on the pressure side, clear of the swept door.
  const id=z===0?'EV 01':z===-4.2?'IV 02':'AP 03'
  for(const side of [-1,1]){
   const plate=group(hull,side*1.071,.352,z+.046)
   plate.rotation.z=-side*.29
   box(plate,steel,0,0,0,.177,.125,.032,.01)
   label(plate,0,.023,.019,.147,.043,side<0?id:'O₂','#fff4cc')
   for(const x of [-.042,0,.042]){
    disk(plate,black,x,-.026,.017,.017,.018,12)
    disk(plate,x===0?go:silver,x,-.026,.029,.011,.008,12)
   }
   const line=new T.CatmullRomCurve3([[1.061,.41],[1.127,.49],[1.04,.582],[.827,.671],[.763,.817],[.518,.946]].map(([x,y])=>v(x*side,y,z+.052)))
   add(hull,new T.TubeGeometry(line,28,.014,8),side<0?steel:gold)
   for(const t of [.18,.43,.68,.91]){
    const p=line.getPoint(t)
    disk(hull,dark,p.x,p.y,z+.042,.025,.064,10)
    disk(hull,silver,p.x,p.y,z+.076,.014,.011,6)
   }
  }
  flange(hull,.858,1.69,z,cladding);ring(hull,dark,0,0,z,.87,.052)
  for(const sign of [-1,1]){
   const x=sign*1.23
   for(const y of [-.47,.47]){
    disk(hull,steel,x,y,z,.097,.099,16)
    disk(hull,silver,x,y,z,.064,.26,14)
   }
   for(const side of [-1,1]){
    rod(hull,orange,[x,-.47,z+side*.11],[x,.47,z+side*.11],.037)
    for(const y of [-.37,.37])rod(hull,dark,[x,y-.027,z+side*.11],[x,y+.027,z+side*.11],.041,10)
   }
   box(hull,dark,0,sign*1.186,z,.89,.208,.095,.018)
   box(hull,diffuser,0,sign*1.186,z,.74,.088,.116)
   for(const x of [-.404,.404])disk(hull,silver,x,sign*1.186,z,.018,.115,6)
   for(const s of [-1,1]){
    const bay=group(hull,s*1.032,sign*.727,z)
    bay.rotation.z=s*sign*.59
    box(bay,steel,0,0,0,.185,.322,.05)
    box(bay,rubber,0,0,0,.141,.282,.072)
    for(let i=-2;i<=2;i++)box(bay,silver,0,i*.044,0,.114,.018,.088)
    box(bay,gold,0,.123,0,.107,.015,.078)
   }
  }
 }
 for(let j=0;j<12;j++){
  const g=group(hull);g.rotation.z=j*pi/6
  box(g,rubber,0,1.51,-2.1,.79,.135,4)
  // Group the lights, air returns, stowage and lines into separate bays.
  // Keep the central clearance and the approach to CLOSE unobstructed.
  for(let k=0;k<5;k++){
   const z=-.51-k*.795
   box(g,j%3?ivory:steel,0,1.42,z,.702,.082,.731)
   for(const x of [-.286,.286])box(g,silver,x,1.374,z,.018,.013,.731)
   if(j%3===0){
    box(g,black,0,1.357,z,.248,.052,.655)
    box(g,diffuser,0,1.329,z,.155,.017,.596)
    for(const x of [-.097,.097])box(g,silver,x,1.323,z,.014,.024,.622)
   }else if((j+k)%4===0){
    box(g,steel,0,1.359,z,.473,.066,.496)
    box(g,black,0,1.321,z,.405,.016,.408)
    for(let i=-4;i<=4;i++)box(g,silver,0,1.309,z+i*.044,.392,.028,.014).rotation.x=.43
   }else if(j===2||j===8||j===10){
    box(g,wrap,0,1.334,z,.51,.102,.625,.039)
    for(const x of [-.164,.164]){
     box(g,steel,x,1.281,z,.046,.016,.615)
     box(g,silver,x,1.273,z+.151,.069,.027,.077)
    }
    box(g,dark,0,1.28,z+.182,.201,.016,.069)
    box(g,silver,.025,1.27,z+.182,.128,.003,.042)
   }else if(k%2===1){
    box(g,rubber,0,1.354,z,.486,.066,.55)
    box(g,steel,0,1.314,z,.443,.033,.516)
    for(const x of [-.136,0,.136]){
     rod(g,black,[x,1.306,z+.11],[x,1.267,z+.11],.05,8)
     rod(g,silver,[x,1.268,z+.11],[x,1.25,z+.11],.033,6)
     box(g,x?diffuser:go,x,1.289,z-.129,.067,.021,.032)
    }
   }
  }
  rod(g,j%3?silver:orange,[.313,1.286,-.22],[.313,1.286,-3.98],.024)
  for(const z of [-.226,-2.1,-3.974]){
   box(g,steel,.313,1.342,z,.06,.125,.049)
   rod(g,dark,[.313,1.286,z-.042],[.313,1.286,z+.042],.031,8)
  }
  if(j===1||j===5||j===7||j===11){
   for(const offset of [-.02,.02]){
    const x=-.247+offset
    const path=new T.CatmullRomCurve3([[x+.088,1.41,-.24],[x,1.326,-.41],[x,1.325,-2.1],[x,1.326,-3.79],[x+.088,1.41,-3.96]].map(p=>v(...p)))
    add(g,new T.TubeGeometry(path,18,.018,6),offset>0?gold:dark)
   }
   for(let k=0;k<4;k++)box(g,silver,-.247,1.342,-.914-.795*k,.092,.09,.053)
  }
 }
 // Eight equipment bays around a continuous, open passage.
 bore(hull,1.64,-8.8,9.2)
 for(let j=0;j<8;j++){
  const wall=group(hull);wall.rotation.z=j*pi/4
  box(wall,dark,0,1.47,-8.8,1.22,.13,9.17)
  for(let k=0;k<6;k++){
   const z=-5.005-1.516*k
   if(j%2){
    box(wall,ivory,0,1.366,z,1.09,.129,1.48,.034)
    box(wall,dark,0,1.271,z,.23,.09,1.33)
    box(wall,lamp,0,1.22,z,.156,.023,1.23)
    for(const x of [-.39,.39])rod(wall,silver,[x,1.19,z-.75],[x,1.19,z+.75],.045)
   }else{
    for(const sign of [-1,1]){
     const x=sign*.26
     box(wall,ivory,x,1.32,z,.503,.16,1.44,.028)
     box(wall,(j+k)%3?steel:dark,x,1.23,z-.24,.409,.05,.746)
     for(let n=0;n<6;n++)box(wall,black,x,1.201,z-.52+n*.044,.318,.016,.019)
     box(wall,go,x-.145,1.197,z+.042,.052,.024,.034)
     box(wall,warning,x-.055,1.197,z+.042,.052,.024,.034)
     rod(wall,dark,[x-.124,1.17,z+.5],[x+.124,1.17,z+.5],.023)
     for(const dx of [-.124,.124])rod(wall,silver,[x+dx,1.17,z+.5],[x+dx,1.26,z+.5],.019)
    }
    rod(wall,orange,[.538,1.1,z-.69],[.538,1.1,z+.69],.029)
    box(wall,steel,.538,1.2,z+.655,.066,.25,.064)
   }
  }
 }
 const control=group(hull,1.057,-.16,-.108);control.rotation.y=pi
 box(control,dark,0,0,0,.278,.382,.096,.018)
 disk(control,silver,0,0,.077,.108,.048)
 disk(control,warning,0,0,.108,.078,.051)
 label(control,0,-.139,.06,.253,.042,'CLOSE')
 for(const x of [-.109,.109])for(const y of [-.115,.155])disk(control,silver,x,y,.05,.012,.015,6)
 box(hull,black,0,1.186,-.063,.792,.114,.014)
 batch(hull)
 const indicator=group(root,0,1.186,-.082)
 // A single draw for the gauge. Only the number of filled bars changes.
 const gauge=new T.MeshBasicMaterial({toneMapped:false,vertexColors:true})
 for(let i=0;i<14;i++)box(indicator,gauge,(i-6.5)*.055,0,0,.043,.055,.021)
 batch(indicator)
 const strip=indicator.children[0].geometry
 const colors=new T.BufferAttribute(new Float32Array(strip.attributes.position.count*3),3)
 strip.setAttribute('color',colors)
 let filled=-1
 function setPressure(value){
  const count=Math.floor(14*value)
  if(filled===count)return
  filled=count
  const threshold=count*colors.count/14
  for(let i=0;i<colors.count;i++)(i<threshold?go:warning).color.toArray(colors.array,i*3)
  colors.needsUpdate=true
 }
 setPressure(0)
 const outer=hatch(root,0,'QUEST   /   EVA',skin),inner=hatch(root,-4.2,'ISS   /   NODE 1',skin),dock=hatch(root,-13.4,'APOGEO   /   01',skin)
 const keys=['return','hatch','enter','seal','pressure','station','board','cross']
 return {root,pose(cam,q){
  const n=keys.indexOf(q.segment),f=q.progress,u=q.u
  const open=n===2?range(f,0,.25):n===3?1:n===4?1-range(f,0,.22):0
  outer(n===1?u:n>=2&&n<=4?1-range(n===4?f:0,.22,.38):0,open)
  inner(1,n===5?range(f,0,.19):+(n>5))
  dock(n===6?u:+(n>6),n===7?range(f,0,.33):0)
  const pressure=n===4?range(f,.23,.72):+(n>4)
  setPressure(pressure)
  if(!n)return
  let z=2.48,yaw=0
  if(n===2){z=mix(z,-2.41,range(f,.18,.81));yaw=pi*range(f,.62,1)}
  if(n===3||n===4){z=-2.41;yaw=pi*(n===4?1-range(f,.71,1):1)}
  if(n>=5)z=n===5?mix(-2.41,-11,range(f,.15,1)):n===6?-11:-11-5*range(f,.26,1)
  cam.position.set(0,n===7?-.1*range(f,.29,1):0,z).add(root.position)
  cam.rotation.set(0,yaw,0,'YXZ')
  if(n===3)return v(1.057,-.16,-.216).add(root.position)
  if(n===1||n===6)return v(0,0,n===1?.32:-13.08).add(root.position)
 }}
}
import {starts,dockEye} from './approach.js'
export {starts}
export function transit(cam,q,side){
 const home=q.segment==='return',i=home?3:q.index-1,s=sites[i],u=q.u
 const from=dockEye(i,side)
 const to=home?v(0,6,36.48):v(...starts[q.index])
 const a=v(...s.pos);a.y+=.126
 const b=home?v(0,6,34):v(...sites[q.index].pos).lerp(v(0,2,5),[.68,.23,.22,.26][q.index])
 const arc=Math.sin(pi*u)
 cam.position.copy(from).lerp(to,u).add(v(0,12*arc,(home?21:11)*arc))
 cam.lookAt(a.lerp(b,u));cam.rotateZ((home?0:-.176*u)-.09*arc)
}
export function stationReturn(scene){
 const air=airlock(scene)
 return {root:air.root,pose(cam,q,side){
  const point=air.pose(cam,q)
  if(q.segment==='return')transit(cam,q,side)
  return point
 }}
}

import {orbitalHeight} from './dynamics.js'
// Instrument faces are geometry in the pod. They remain visible with
// the visor hidden, in helmet photographs and in recorded gameplay.
function instruments(frame,side){
 const bank=group(frame,.974*side,.061,.283)
 bank.rotation.y=-side*.41
 box(bank,black,0,0,.008,.407,.675,.066,.029)
 for(const x of [-.178,.178])for(const y of [-.309,.309])disk(bank,steel,x,y,.048,.009,.011,6)
 // Four recessed rails cast a narrow shadow on the flush glass.
 for(const s of [-1,1]){
  box(bank,steel,s*.187,0,.047,.007,.589,.01,.002)
  box(bank,dark,0,s*.296,.049,.37,.009,.012,.002)
  for(let j=-2;j<=2;j++){
   const x=j*.059,y=s*.317
   box(bank,dark,x,y,.046,.049,.025,.014,.004)
   box(bank,steel,x,y,.054,.039,.018,.004,.001)
   box(bank,j===-2?go:black,x,y,.056,.014,.002,.001)
  }
 }
 const map=surface(448,768,()=>{})
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const c=map.image.getContext('2d')
 add(bank,new T.PlaneGeometry(.362,.582),new T.MeshBasicMaterial({map}),0,0,.049)
 const ink='#dcf8ff',cyan='#78d7f9',amber='#ff9751'
 function text(s,x,y,size,color=ink,align='left'){
  c.fillStyle=color;c.font='600 '+size+'px Consolas,monospace';c.textAlign=align
  c.fillText(s,x,y)
 }
 function meter(label,y,value,unit,frac,color){
  text(label,32,y,28,cyan)
  text(value,27,y+68,64,ink)
  text(unit,416,y+64,28,color,'right')
  for(let i=0;i<28;i++){
   c.fillStyle=i<frac*28?color:'#273b4a'
   c.fillRect(32+i*13.9,y+94,10,14)
  }
 }
 const glass=c.createLinearGradient(0,0,448,768)
 for(const [x,a] of [[0,.15],[.18,.046],[.44,.016],[.445,.027],[.8,0],[1,.058]])glass.addColorStop(x,'rgba(136,203,231,'+a+')')
 const glare=c.createRadialGradient(side<0?468:-20,384,0,side<0?468:-20,384,350)
 glare.addColorStop(0,'rgba(255,123,52,.28)');glare.addColorStop(1,'rgba(222,46,10,0)')
 let last=-1,page
 return (q,t)=>{
  if(page===q.segment&&t>=last&&t-last<.085)return
  last=t;page=q.segment
  const flight=q.flight,k=q.segment,d=q.descent
  const landing=!!d||['escape','out'].includes(k)
  const drop=k==='canopy'
  const h=drop?d.height:landing?0:flight?.altitude??orbitalHeight
  const speed=drop?d.speed:landing?0:flight?.speed??7650
  const heat=flight?.heat||0
  c.fillStyle='#04121d';c.fillRect(0,0,448,768)
  c.fillStyle='#18344a';c.fillRect(0,0,448,75)
  text(side<0?'APG   /   NAV':'APG   /   SYS',29,51,36)
  text(side<0?'01':'02',413,50,28,cyan,'right')
  c.fillStyle='#1d3d51'
  for(const y of [139,328]){
   for(let j=0;j<=28;j++)c.fillRect(31+13.9*j,y+113,2,j%7?5:12)
   c.fillRect(30,y+127,389,2)
  }
  const progress=clamp(q.progress||0)
  c.fillStyle='#37677e';c.fillRect(0,74,448,3)
  c.fillStyle=cyan;c.fillRect(0,73,448*progress,4)
  const lit=heat>.24?amber:cyan
  if(side<0){
   meter('ALTITUD',138,h<1000?h.toFixed(1):(h/1000).toFixed(1),h<1000?'M':'KM',Math.sqrt(h/(landing?99:orbitalHeight)),cyan)
   meter('VELOCIDAD',327,speed>150?speed.toFixed(0):speed.toFixed(1),'M/S',Math.sqrt(speed/(landing?24:7650)),lit)
   const angle=drop?d.swing:flight?.load*.021||0
   c.save();c.translate(219,577)
   c.beginPath();c.arc(0,0,101,0,Math.PI*2);c.clip()
   c.rotate(angle);c.fillStyle='#21608a';c.fillRect(-141,-125,285,128)
   c.fillStyle='#884729';c.fillRect(-135,3,280,135)
   c.fillStyle=ink;c.fillRect(-120,-1,240,4)
   for(let j=-4;j<=4;j++)if(j)c.fillRect(-24,j*20,48,2)
   c.restore()
   c.fillStyle='#ffbe63'
   for(const s of [-1,1])c.fillRect(219+40*s,574,s*47,7)
   c.save();c.translate(219,577);c.rotate(angle)
   for(let j=0;j<36;j++){
    c.fillStyle=j%3?'#54859e':ink;c.fillRect(-1.6,-114,3.2,j%3?6:12)
    c.rotate(pi/18)
   }
   c.restore()
   for(const s of [-1,1]){
    for(let j=-4;j<=4;j++){
     c.fillStyle=j?'#447290':ink
     c.fillRect(219+s*164,576+j*20,s*(j%2?13:26),2)
    }
   }
   const phase=flight?(h>120000?'TRÁNSITO ACELERADO':'REENTRADA'):k==='depart'?'SEPARACIÓN':k==='burn'?'RETROFRENADO':'ÓRBITA'
   text(drop?'PARACAÍDAS':landing?'A FLOTE':phase,224,738,34,ink,'center')
  }else{
   const load=drop?d.load:landing?q.load??1:flight?.load||0
   meter('CARGA',138,load.toFixed(2),'G',load/6,load>3?amber:cyan)
   meter(landing?'VELAS':'FLUJO TÉRMICO',327,String(Math.round(100*(drop?d.fills.reduce((x,y)=>x+y)/3:heat))),'%',drop?.98:heat,lit)
   text('RADIO',32,513,28,cyan)
   const radio=heat<=.24
   text('UHF',416,513,24,lit,'right')
   c.fillStyle='#17394a'
   for(let i=0;i<11;i++)c.fillRect(31+i*38.7,524,2,133)
   for(let j=-2;j<=2;j++)c.fillRect(31,589+j*32,389,2)
   for(let j=0;j<42;j++){
    const n=radio?(.21+.76*Math.sin(j*5+t*13)**2)*(.5+.5*Math.sin(j*.45+t*7)):.018
    c.fillStyle=lit;c.fillRect(32+9.3*j,588-49*n,5,5+98*n)
   }
   text(radio?'ENLACE ACTIVO':'SIN SEÑAL',224,733,34,lit,'center')
  }
  c.fillStyle=glass;c.fillRect(0,0,448,768)
  if(heat){c.globalAlpha=Math.min(1,heat*2.6);c.fillStyle=glare;c.fillRect(0,0,448,768);c.globalAlpha=1}
  map.needsUpdate=true
 }
}
function atmosphere(){
 return new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{time:{value:0},descent:{value:0},heating:{value:0},km:{value:408}},
  vertexShader:`varying vec2 st;
   varying vec3 sight;
   void main(){
    st=uv-.5;
    vec4 eye=modelViewMatrix*vec4(position,1.);
    sight=eye.xyz*mat3(modelViewMatrix);
    gl_Position=projectionMatrix*eye;
   }`,
  fragmentShader:noiseGLSL+`
   uniform float time,descent,heating,km;
   varying vec2 st;
   varying vec3 sight;
   void main(){
    float d=descent;
    vec2 ray=sight.xy/max(.1,-sight.z);
    // The seal is 11 cm in front of this layer. Glass highlights follow
    // the frame while the distant horizon follows the viewing direction.
    vec2 pane=(2.2*st-ray*.11-vec2(0.,.078))/.474;
    float rim=smoothstep(.68,1.,length(pane));
    vec2 p=ray*2.08-vec2(0.,.118)+pane*.011*rim;
    // Match the tangent and height of the orbital sky until the capsule
    // begins pitching into the corridor. Never show two horizons.
    float arc=1.-smoothstep(0.,.44,d);
    p.y+=(.075+.11*arc)*p.x+(.035+.145*smoothstep(4.,280.,km))*p.x*p.x;
    p.y+=.21*smoothstep(95.,394.,km)-arc*(.317+.21*smoothstep(95.,394.,km));
    float h=p.y+.12;
    float low=smoothstep(.45,.94,d);
    vec3 air=mix(vec3(.002,.007,.026),vec3(.055,.31,.67),low);
    air+=vec3(.42,.26,.13)*pow(max(0.,1.-max(h,0.)),4.)*low;
    vec2 path=vec2(p.x,-1.)/(.09+max(0.,-h));
    vec2 clouds=path*(.43+.43*smoothstep(10.,290.,km))+vec2(0.,time*.21);
    float c=fbm(clouds),detail=fbm(clouds*3.3+vec2(0.,time*.038));
    float shadow=fbm(clouds+vec2(.037,-.048));
    vec3 sea=vec3(.018,.114,.245)*(1.-.42*shadow);
    vec3 ground=mix(sea,vec3(.99,.97,.92)*(.54+.64*detail),smoothstep(.39,.74,c+.27*(detail-.5))*(1.-.8*low));
    ground=mix(air*.67+vec3(.045,.12,.22),ground,smoothstep(0.,.12,-h));
    vec3 col=mix(ground,air,smoothstep(-.023,.022,h));
    vec3 limb=mix(vec3(.32,.57,.86),vec3(1.17,.33,.082),arc);
    col+=limb*exp(-abs(h)*(34.-19.*low));
    col+=arc*exp(-abs(h)*9.)*vec3(.36,.091,.026)*smoothstep(-.38,.53,p.x);
    // Broad, slower flow behind faster wisps close to the pane. Keep a
    // view of the cloud deck through the cooler middle of the wake.
    vec2 wind=mat2(.906,-.423,.423,.906)*p;
    float r=length(p);
    vec2 stream=vec2(wind.x*2.6+.78*wind.y*wind.y,wind.y*1.53-time*1.45);
    float roll=fbm(stream*1.45+time*.51);
    stream.x+=.83*roll+.197*sin(3.*wind.y+time);
    float burn=heating;
    float eddy=fbm(stream+roll*1.48);
    vec2 wake=wind*vec2(12.,4.)+pane*.81-vec2(0.,time*6.4);
    float trails=smoothstep(.43,.83,fbm(wake+vec2(2.7*eddy,roll)));
    float flame=burn*smoothstep(.25,1.34,r*.84+eddy+.37*trails-.18*p.y);
    col*=1.-.73*flame;
    col+=vec3(1.58,.27,.053)*flame+vec3(1.16,.91,.47)*flame*flame*trails;
    float gleam=.21+.79*pow(max(0.,dot(pane,vec2(.60,.78))),6.);
    col=mix(col,col*.58+vec3(.087,.173,.234)*gleam+flame*vec3(.38,.16,.047),rim);
    float cloud=smoothstep(.68,.8,d)*(1.-smoothstep(.81,.96,d));
    col=mix(col,vec3(1.2,1.18,1.14),cloud*smoothstep(.18,.64,fbm(p*3.+time*.72)));
    gl_FragColor=vec4(col,1.-smoothstep(136.,408.,km));
   }`
 })
}
// Water retained on the outside of the porthole. Smaller beads cling,
// while larger drops break free and leave short trails under gravity.
function wetGlass(door){
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{age:{value:0}},
  vertexShader:`varying vec2 st;
   void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:noiseGLSL+`
   varying vec2 st;
   uniform float age;
   vec4 drops(vec2 uv, float grid,float drift){
    vec2 p=uv*grid;
    float offset=rand2(vec2(floor(p.x),15.))*8.;
    float slip=max(0.,age-.3-offset*.17);
    p.y+=offset+drift*slip*slip*(.22+offset*.086);
    vec2 id=floor(p);
    float seed=rand2(id+.17);
    vec2 q=fract(p)-.5;
    q.x+=.39*(rand2(id)-.5)+.055*sin(p.y*2.8+offset);
    q.y+=.39*(rand2(id+8.)-.5);
    float radius=mix(.04,.185,seed);
    q.y*=1.-.25*drift;
    float r=length(q)/radius;
    float feather=clamp(fwidth(r),.07,.66);
    float d=1.-smoothstep(1.-feather,1.+feather,r);
    float sparkle=exp(-59.*dot(q/radius+vec2(.33,-.44),q/radius+vec2(.33,-.44)));
    float edge=smoothstep(.51,.93,r);
    float glint=smoothstep(-.025,.04,q.y)*edge;
    vec3 c=mix(vec3(.033,.083,.108),vec3(.9,.72,.48),glint)+vec3(2.8,2.55,2.)*sparkle;
    return vec4(c,d*(.21+.55*edge+.69*sparkle)*smoothstep(.24,.61,seed));
   }
   void main(){
    vec4 a=drops(st,13.,.74),b=drops(st,36.,.11);
    float w=smoothstep(0.,.34,age)*(1.-smoothstep(3.6,7.9,age));
    gl_FragColor=vec4(mix(b.rgb,a.rgb,smoothstep(.01,.21,a.a)),max(a.a,b.a)*w);
   }`
 })
 const glass=add(door,new T.CircleGeometry(.474,72),material,0,0,-.022)
 glass.castShadow=glass.receiveShadow=false
 return q=>{
  const age=q.segment==='splash'?q.age:q.segment==='escape'?q.age+4.6:10
  glass.visible=age<8
  material.uniforms.age.value=age
 }
}
// The same porthole, switch guards and emergency handle survive splashdown.
export function cockpit(scene,afloat=false){
 const root=group(scene),frame=group(root)
 const hinge=group(root,-.62,.078,0),door=group(hinge,.62,0,0)
 frame.position.y=.078
 flange(frame,.627,2.78,0,rubber)
 flange(door,.51,.625,0,wrap)
 flange(frame,.691,1.02,-.041,rubber)
 ring(door,silver,0,0,.058,.494,.016)
 ring(door,black,0,0,.05,.475,.012)
 bore(door,.453,-.014,.104,rubber)
 ring(door,steel,0,0,-.061,.453,.009)
 for(let j=0;j<16;j++){
  const a=(j+.5)*pi/8,x=.553*Math.cos(a),y=.553*Math.sin(a)
  disk(door,steel,x,y,.049,.023,.028,16)
  disk(door,silver,x,y,.068,.014,.011,6).rotateY(a)
  disk(door,black,x,y,.074,.005,.002,6)
 }
 for(let j=0;j<20;j++){
  const g=group(frame);g.rotation.z=j*pi/10
  if(j%5===0)box(g,steel,0,1.419,.022,.18,1.51,.147)
  box(g,dark,0,.799,.041,.211,.254,.083,.016)
  for(let n=0;n<5;n++)box(g,black,0,.728+n*.034,.086,.148,.017,.016)
  box(g,j%5===0?lamp:silver,0,.955,.078,.136,.032,.031)
 }
 for(const sign of [-1,1]){
  const bank=group(frame,.992*sign,-.063,.18)
  bank.rotation.y=-sign*.46
  box(bank,black,0,0,0,.384,1.22,.17,.044)
  for(const j of [0,3]){
   const y=-.43+j*.298
   box(bank,steel,0,y,.085,.341,.254,.014)
   for(let i=-1;i<=1;i++){
    const marks=sign<0?(j?['BUS','BAT','AC']:['IMU','GPS','RCS']):(j?['O2','CO2','CAB']:['VHF','UHF','ANT'])
    box(bank,dark,.09*i,y+.076,.098,.064,.034,.014)
    box(bank,go,.09*i,y+.076,.108,.046,.012,.012)
    label(bank,.09*i,y+.037,.102,.074,.022,marks[i+1])
    for(const dx of [-1,1])disk(bank,silver,.09*i+dx*.034,y-.089,.095,.006,.012,6)
    ring(bank,silver,.09*i,y-.033,.112,.037,.003)
    disk(bank,black,.09*i,y-.033,.116,.036,.05,32)
    disk(bank,steel,.09*i,y-.033,.142,.023,.004,12)
    disk(bank,black,.09*i,y-.033,.146,.017,.006,24)
    for(let k=-3;k<=3;k++){
     const a=k*.46
     box(bank,k===0?ivory:steel,.09*i+.032*Math.sin(a),y-.033+.032*Math.cos(a),.142,.002,.007,.002).rotation.z=-a
    }
    rod(bank,silver,[.09*i,y-.033,.127],[.09*i,y-.01,.179],.011)
   }
  }
  for(const side of [-1,1]){
   for(let i=0;i<6;i++)rod(frame,black,[sign*.71,side*(.083+i*.018),.086],[sign*.71,side*(.091+i*.018),.086],.021)
   const harness=new T.CatmullRomCurve3([[1.089,.456,.131],[1.197,.433,.086],[1.26,.219,.036],[1.405,.166,.042],[1.614,.209,.075]].map(([x,y,z])=>v(x*sign,y*side,z)))
   for(let k=0;k<3;k++)add(frame,new T.TubeGeometry(harness,20,.012,8),[steel,gold,dark][k],0,k*.024,0)
  }
  rod(frame,gold,[sign*.71,-.33,.086],[sign*.71,.318,.086],.019)
  for(const y of [-.33,.318])disk(frame,steel,sign*.71,y,.055,.036,.116)
 }
 box(door,black,0,-.617,.096,1.145,.288,.136,.04)
 box(door,steel,0,-.617,.162,1.091,.239,.032,.018)
 const controls=[]
 for(const [i,name] of (afloat?['PRES','SALIDA','BALSA']:['SEP','RETRO','CHUTE']).entries()){
  const x=(i-1)*.299,y=-.618
  label(door,x,y-.071,.184,.22,.041,name)
  disk(door,dark,x,y+.023,.19,.069,.025)
  ring(door,silver,x,y+.023,.208,.061,.004)
  for(const dx of [-.113,.113])for(const dy of [-.079,.079])
   disk(door,silver,x+dx,y+dy,.185,.008,.016,6)
  const button=disk(hinge,warning,x+.62,y+.023,.222,.048,.049)
  controls.push(button)
  for(const s of [-1,1])box(door,orange,x+s*.084,y+.022,.22,.015,.122,.076)
 }
 batch(door);batch(frame)
 const water=afloat?wetGlass(door):null
 const nav=instruments(root,-1),systems=instruments(root,1)
 const plasma=afloat?null:atmosphere()
 const shield=afloat?null:add(root,new T.PlaneGeometry(2.2,2.2),plasma,0,0,-.11)
 const heat=new T.PointLight(0xff3706,0,3.9)
 heat.position.set(.15,.1,.56);root.add(heat)
 if(shield)shield.castShadow=false
 return {root,pose(cam,q,t,calm){
  const k=q.segment,f=q.progress
  const entry=k==='entry',depart=k==='depart',exit=k==='out'
  const active=k==='undock'?0:k==='burn'?1:k==='chute'?2:k==='escape'?1:-1
  const open=exit?range(f,0,.235):0
  hinge.rotation.y=1.82*open
  const away=k==='undock'?0:depart?q.u:1
  const burn=entry?Math.sqrt(q.flight.heat):0
  const load=entry?q.flight.load:0
  const contact=k==='splash'?Math.exp(-4*q.age):0
  const jolt=calm?0:contact*Math.sin(q.age*23)
  const wobble=calm?0:Math.min(.016,.0022*load+.002*burn+.017*contact)
  nav(q,t);systems(q,t);water?.(q)
  if(shield){
   shield.visible=entry||k==='chute'
   plasma.uniforms.time.value=t;plasma.uniforms.descent.value=q.flight?.descent??0
   plasma.uniforms.km.value=(q.flight?.altitude??orbitalHeight)/1000
   plasma.uniforms.heating.value=burn
   heat.intensity=burn*(2.3+.46*Math.sin(19*t))
   root.position.set(0,6+away*22,66+away*139)
   root.rotation.set(-.07-.045*away,.018+.068*away,-.08+.192*away,'YXZ')
   if(k==='cross'){root.position.set(0,6,16.35);root.rotation.set(0,0,0)}
  }
  for(const [i,b] of controls.entries()){
   b.position.z=.222-(active===i?.032*q.u:0)
   const completed=afloat?(exit?2:active===1?1:0):k==='depart'?1:entry?2:Math.max(0,active)
   b.material=active===i?warning:i<completed?go:dark
  }
  root.updateMatrixWorld(true)
  cam.position.set(wobble*Math.sin(43*t),-.1+wobble*Math.sin(57*t),1.65-(exit?range(f,.195,.62)*3.14:0))
  if(!calm){
   cam.position.z+=load*.009+jolt*.068
   cam.position.y+=.006*Math.sin(t*1.43)-.071*jolt
   cam.position.x+=.007*Math.sin(t*.73)+.012*burn*Math.sin(t*3.14)
  }
  root.localToWorld(cam.position)
  cam.quaternion.copy(root.quaternion)
  if(entry||contact)cam.rotateZ(wobble*1.13*Math.cos(38*t)+jolt*.039)
  if(active>=0)return controls[active].getWorldPosition(v())
 }}
}
