import * as T from 'three'
import {plane,halo} from './atmosphere.js'
import {guest} from './boxer-presentation.js'

function box(root,material,w,h,d,x,y,z){
  const part=new T.Mesh(new T.BoxGeometry(w,h,d),material)
  part.position.set(x,y,z)
  root.add(part)
  return part
}
function enamel(color,metalness=.19,roughness=.53){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
function sign(text,root,color,bg){
  const c=document.createElement('canvas')
  c.width=1024;c.height=192
  const ctx=c.getContext('2d')
  ctx.fillStyle=bg;ctx.fillRect(0,0,c.width,c.height)
  ctx.strokeStyle=color;ctx.lineWidth=6;ctx.strokeRect(13,13,998,166)
  ctx.font='italic 900 91px Arial'
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(text,512,101,935)
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
  return plane(root,new T.MeshBasicMaterial({map:tex}))
}

// A shallow physical set inside the ring's footprint. Foreground doorway, warm
// backlight and a crowd two metres behind it provide parallax as the door opens.
export function gym(scene){
  const set=new T.Group()
  scene.add(set)
  const wall=enamel(0x336374),oak=enamel(0xe09c26),frame=enamel(0x582d20),inlay=enamel(0xffcb58)
  const group=new T.Group()
  group.position.set(-.65,0,-1.42)
  set.add(group)
  const light=halo(set,0xffb657,3.1)
  light.position.set(.65,1.83,-1.89)
  for(const s of [-1,1]){
    box(set,wall,3.1,4,.17,s*2.19,1.48,-1.55)
    box(set,frame,.09,2.7,.28,s*.68,1.29,-1.5)
    box(set,frame,3.08,.088,.28,s*2.24,1.1,-1.48)
  }
  box(set,wall,1.37,1.21,.17,0,3.1,-1.55)
  box(set,frame,1.54,.11,.28,0,2.51,-1.48)
  box(group,oak,1.29,2.46,.09,.65,1.23,0)
  for(let j=0;j<3;j++){
    box(group,inlay,1.094,.68,.03,.65,.45+j*.79,.054)
    box(group,oak,1.025,.624,.03,.65,.45+j*.79,.071)
  }
  box(group,frame,.103,.257,.06,1.2,1.095,.092)
  box(group,enamel(0xf5bf5a,.7),.204,.039,.038,1.118,1.15,.154)
  const logo=sign('CLUB   PULSO',group,'#ffdc7d','#15253d')
  logo.position.set(.65,1.99,.091);logo.scale.set(1.09,.231,1)
  const banner=sign('¡VAMOS  VEGA!',scene,'#19244b','#ffc330')
  banner.position.set(-.97,2.39,-2.029);banner.scale.set(1.97,.37,1)
  box(set,new T.MeshBasicMaterial({color:0xffe6ae}),7,4,.12,0,1.55,-3.54)
  const friends=[]
  const bench=box(scene,frame,.72,.086,.64,.36,1.312,.82)
  const leg=box(scene,frame,.21,1.31,.31,.36,.65,.82)
  return (w,cut,t,bell,active)=>{
    const end=!!cut?.end
    set.visible=end
    w.arena.root.visible=!end&&!w.inGym
    banner.visible=!w.inGym&&active&&[3,4,5].includes(w.index)
    bench.visible=leg.visible=bell
    if(!end)return
    const p=cut.index===1?T.MathUtils.smoothstep(cut.progress,.06,.54):0
    group.rotation.y=-p*1.34
    light.material.opacity=.73*p
    if(!friends.length){
      for(const [id,x,z,size] of [[0,-.37,-2.23,.86],[7,.32,-2.31,.89],[1,.12,-2.87,1.09],[4,-.64,-2.87,1.11],[12,.78,-2.87,1.02]]){
        friends.push(guest(set,id,x,z,size))
      }
    }
    friends.forEach((friend,i)=>{
      friend(t+.54*i,i%2===0,Math.min(.85,.06+p*.36))
    })
  }
}

export function passengers(train){
  const windows=[]
  for(let i=0;i<5;i++){
    const canvas=document.createElement('canvas')
    canvas.width=204;canvas.height=164
    const ctx=canvas.getContext('2d')
    const texture=new T.CanvasTexture(canvas)
    texture.colorSpace=T.SRGBColorSpace
    const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
    for(const car of train.children){
      const shape=plane(car,mat)
      shape.scale.set(.791,.64,1);shape.position.set((i-2)*1.022,1.74,1.185)
    }
    const person=(t)=>{
      ctx.clearRect(0,0,204,164)
      // Low cadence and broad shapes keep the cutscene silhouette style.
      const phase=t*(1.02+i*.17)+i*2.31
      const nod=Math.max(0,Math.sin(phase*.76))**4
      const x=(i===2?81:101+33*Math.cos(i*3))+5*Math.sin(phase)
      const y=(i===2?98:60+13*Math.sin(i*2.1))+2*Math.cos(phase)+3*nod
      ctx.save()
      ctx.translate(x,y+25)
      ctx.rotate(.08*Math.sin(phase*1.33)+(i%2?-.21:.16)*nod)
      ctx.translate(-x,-y-25)
      ctx.fillStyle='#203246'
      ctx.beginPath()
      ctx.ellipse(x,y,23,28,.08,0,Math.PI*2)
      ctx.ellipse(x-2,y-15,25,18,0,0,Math.PI*2)
      if(i%2)ctx.ellipse(x-22,y-22,12,13,0,0,Math.PI*2)
      ctx.fill()
      ctx.restore()
      ctx.fillStyle='#203246'
      ctx.fillRect(x-10,y+20,20,22)
      ctx.beginPath()
      ctx.ellipse(x,y+85,51,54,0,0,Math.PI*2);ctx.fill()
      if(i===0||i===4){
        // A passenger leans into the glass, another lifts a hand to the brow.
        const dir=i===0?1:-1
        ctx.save()
        ctx.translate(x+dir*41,y+61)
        ctx.rotate(dir*(.82-(i===0?.71:.95)*nod))
        ctx.fillRect(-8,-49,16,69)
        ctx.beginPath();ctx.ellipse(0,-50,10,14,0,0,Math.PI*2);ctx.fill()
        ctx.restore()
      }
      if(i===2){
        ctx.save()
        ctx.translate(134,137);ctx.rotate(.28+.27*Math.sin(6*t))
        ctx.fillRect(-7,-39,14,87)
        ctx.beginPath();ctx.ellipse(0,-40,11,13,0,0,Math.PI*2);ctx.fill()
        for(let f=-2;f<=2;f++)ctx.fillRect(f*4.7-1,-57+Math.abs(f)*2,3,14)
        ctx.restore()
      }
      ctx.fillStyle='#ffffff21'
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(55,0);ctx.lineTo(165,164);ctx.lineTo(132,164);ctx.fill()
      texture.needsUpdate=true
    }
    person(0)
    windows.push(person)
  }
  let last=0
  return t=>{
    const frame=Math.floor(t*15)
    if(frame===last)return
    last=frame
    for(const draw of windows)draw(frame/15)
  }
}

export function sentinel(scene){
  const root=new T.Group()
  scene.add(root)
  const metal=enamel(0x392539,.74,.2)
  for(let j=0;j<3;j++){
    const hoop=new T.Mesh(new T.TorusGeometry(.38-.07*j,.031,12,56),metal)
    root.add(hoop)
  }
  const core=new T.Mesh(new T.IcosahedronGeometry(.174,1),new T.MeshBasicMaterial({color:0xff5838,wireframe:true}))
  const flare=halo(root,0xff3516,1.62,true)
  flare.position.z=.29
  root.add(core)
  return (on,t,voice)=>{
    root.visible=on
    if(!on)return
    root.position.set(.25,2.56+.035*Math.sin(t*4),-1.67)
    core.rotation.set(t,t*.66,0)
    core.scale.setScalar(.75+.67*voice)
    flare.material.opacity=.55+voice*.4
    for(let j=0;j<3;j++)root.children[j].rotation.set(t*(j+.27),Math.sin(t*.77+j),.5*t)
  }
}
