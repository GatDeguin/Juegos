import * as T from 'three'
import {ringWorld} from './vision/ring.mjs'
import {bootsAt} from './vision/gym-circuit.mjs'

// Athletic tape laid out on the mat. No camera sprites or per-frame
// texture rebuilds. One faded court and two independently placed soles.
function stencil(width,height,draw){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  ctx.strokeStyle=ctx.fillStyle='#ffffff'
  draw(ctx)
  let seed=1993
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  ctx.globalCompositeOperation='destination-out'
  for(let i=0;i<width*height*.048;i++){
    ctx.globalAlpha=r()*.82
    ctx.fillRect(r()*width,r()*height,1+r()*3,.6+r()*1.7)
  }
  const t=new T.CanvasTexture(canvas)
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  return t
}
function ink(map,color,opacity){
  return new T.MeshStandardMaterial({color,map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,opacity,roughness:.78})
}
export function floorDrill(w,rays){
  const group=new T.Group()
  group.name='Club Pulso · pasos';w.scene.add(group)
  const mat=ink(stencil(512,448,c=>{
    c.lineWidth=5
    c.strokeRect(8,8,496,432)
    c.beginPath();c.moveTo(256,8);c.lineTo(256,439)
    c.moveTo(9,225);c.lineTo(503,225);c.stroke()
    c.lineWidth=8
    for(const s of [-1,1]){
      c.save()
      c.translate(256+s*144,164)
      c.rotate(-s*.27)
      c.strokeRect(-101,-91,202,182)
      c.beginPath();c.moveTo(55*s,24);c.lineTo(82*s,0);c.lineTo(55*s,-24);c.stroke()
      c.restore()
    }
    c.lineWidth=4
    c.strokeRect(151,230,210,171)
    c.beginPath();c.moveTo(240,358);c.lineTo(256,374);c.lineTo(272,358);c.stroke()
  }),0xffdd99,.51)
  const board=new T.Mesh(new T.PlaneGeometry(2.25,1.97),mat)
  board.rotation.x=-Math.PI/2;board.position.set(0,.003,1.57)
  board.receiveShadow=true;board.renderOrder=1
  rays.receive(mat);group.add(board)
  const aim=ink(stencil(96,192,c=>{
    c.lineWidth=10
    c.beginPath();c.moveTo(12,58);c.bezierCurveTo(8,-4,82,-12,84,54)
    c.lineTo(76,154);c.bezierCurveTo(73,190,23,197,20,154);c.closePath();c.stroke()
    for(let j=0;j<5;j++)c.fillRect(25,48+j*12,45,5)
    c.fillRect(32,131,34,17)
  }),0xffba3a,.98)
  const shape=new T.PlaneGeometry(.209,.418)
  const marks=[1,-1].map(s=>{
    const foot=new T.Mesh(shape,aim)
    foot.receiveShadow=true;foot.renderOrder=2
    group.add(foot)
    return foot
  })
  let mark,lastStance
  return (c,pov)=>{
    group.visible=!!c?.air
    if(!group.visible)return
    // In the first-person station the marks demonstrate the drill on
    // the next section of the mat, clear of the player's real hands.
    group.position.z=pov?-2.30:0
    const a=c.action
    if(a!==mark||lastStance!==c.southpaw){
      const dir=a==='l'?-1:a==='r'?1:0
      const boots=bootsAt(dir,a==='b',c.southpaw)
      for(let i=0;i<2;i++){
        const {x,z,yaw}=boots[i],side=i?-1:1
        const [u,,v]=ringWorld([x,0,z])
        const angle=-yaw+side*.14
        marks[i].rotation.set(-Math.PI/2,angle,0,'YXZ')
        marks[i].position.set(u-.079*Math.sin(angle),.005,v-.079*Math.cos(angle))
      }
      mark=a;lastStance=c.southpaw
    }
    aim.color.set(c.hold>0?0x6effbf:0xffc242)
    aim.opacity=c.goal?.53:.98
  }
}
