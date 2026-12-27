import * as T from 'three'
import {Batch} from './monte.js'
import {dune} from './desierto.js'
import {DESIERTO,seed,grade} from './trayecto.js'
const PI=Math.PI

export function adobe(root,t,glow){
  const place=new T.Group(),rng=seed(97)
  place.position.set(0,dune(DESIERTO),-DESIERTO-7)
  root.add(place)
  const wall=new Batch(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.94}))
  const boards=new Batch(new T.BoxGeometry(),new T.MeshLambertMaterial({map:t.planks}))
  const logs=new Batch(new T.CylinderGeometry(1,1,1,12),new T.MeshLambertMaterial({map:t.bark}))
  const glass=new Batch(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0xffca71}))
  const shadows=new Batch(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:glow,color:0x2a1609,opacity:.9,transparent:true,depthWrite:false}))
  const sand=0xe0b280
  wall.add(0,1.6,-2.17,8.9,3.25,4.34,0,0,0,sand)
  wall.add(-2.98,2.34,-2.57,3.1,4.68,3.95,0,0,0,0xdeae7c)
  wall.add(-2.98,4.71,-2.57,3.38,.16,4.22,0,0,0,0xbc7e50)
  wall.add(2.68,2.3,-2.1,.52,3.97,.66,0,0,0,0xc89164)
  wall.add(0,3.27,-2.1,9.12,.19,4.55,0,0,0,0xb47852)
  for(let j=0;j<13;j++){
    logs.add(-4.12+j*.685,2.92,.14,.094,.51,.094,PI/2,0,0,0x502719)
  }
  for(const x of [-2.68,2.68]){
    boards.add(x,1.58,.064,1.39,1.55,.12,0,0,0,0x623521)
    glass.add(x,1.58,.139,1.16,1.22,.06)
    for(const k of [-1,0,1])boards.add(x+.43*k,1.58,.2,.055,1.3,.098,0,0,0,0x361c10)
    boards.add(x,1.61,.196,1.33,.088,.1)
    wall.add(x,.86,.17,1.51,.14,.36,0,0,0,0xb67b50)
    for(const d of [-1,1])boards.add(x+.886*d,1.59,.105,.4,1.44,.16,0,0,0,0x2c93a9)
  }
  boards.add(0,1.19,.08,1.52,2.38,.17,0,0,0,0x482618)
  for(let j=0;j<7;j++)boards.add(-.557+.186*j,1.15,.18,.178,2.25,.09,0,0,0,0x2c95a9)
  for(const h of [.47,1.82])boards.add(0,h,.26,1.24,.115,.09,0,0,0,0x204551)
  wall.add(0,.084,.53,2.09,.168,.96,0,0,0,0x9e7051)
  for(const x of [-1.43,1.43])logs.add(x,1.22,1.4,.091,2.44,.091,0,0,0,0x99765c)
  for(let j=0;j<14;j++)boards.add(-1.62+j*.25,2.54,.89,.232,.102,1.84,.158,0,0,0x855339)
  boards.add(0,2.3,1.44,3.51,.17,.17,0,0,0,0x614233)
  glass.add(.97,2.06,.34,.195,.34,.19)
  for(const h of [1.83,2.29])boards.add(.97,h,.34,.32,.13,.3)
  const bulb=new T.PointLight(0xff9538,7,5)
  bulb.position.set(.97,2.06,.61);place.add(bulb)
  for(let j=0;j<4;j++){
    const x=3.77-rng()*.62,z=.42+j*.44,h=.4+.53*rng()
    logs.add(x,h*.5,z,.208,h,.208,0,0,0,0x9f5741)
    logs.add(x,h,z,.233,.058,.233,0,0,0,0x643524)
  }
  shadows.add(0,.028,0,22,7,1,-PI/2)
  for(const batch of [wall,boards,glass,logs,shadows])batch.finish(place)
}
export function sign(root,x,s,caption,angle,arid){
  const c=document.createElement('canvas');c.width=512;c.height=128
  const pen=c.getContext('2d')
  pen.fillStyle=arid?'#803825':'#243e33';pen.fillRect(0,0,512,128)
  pen.strokeStyle='#c5aa7e';pen.lineWidth=4;pen.strokeRect(7,7,498,114)
  pen.fillStyle='#ffedc5';pen.font='bold 65px Georgia';pen.textAlign='center'
  pen.fillText(caption,256,86,461)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
  const material=new T.MeshStandardMaterial({map})
  const group=new T.Group();group.position.set(x,arid?dune(s):grade(s),-s);group.rotation.y=angle
  const post=new T.Mesh(new T.BoxGeometry(.135,2.23,.146),new T.MeshStandardMaterial({color:0x5b422b}))
  post.position.y=.97;group.add(post)
  const panel=new T.Mesh(new T.BoxGeometry(2.14,.534,.13),material)
  panel.position.set(0,1.88,.1);group.add(panel)
  root.add(group)
}
