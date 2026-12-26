import {pad} from './ragdoll.js'
import * as T from 'three'
import {clamp} from './route.js'
import {randomSource} from './surfaces.js'

// Un solo atlas para las dos manos. El eje vertical va de la muñeca a los
// nudillos en la mitad superior y de la base a la yema en la inferior.
function gloveTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const c=canvas.getContext('2d'),rng=randomSource(418)
  c.lineJoin=c.lineCap='round'
  function seam(path,color,thickness,dash=[]){
    c.strokeStyle=color;c.lineWidth=thickness;c.setLineDash(dash)
    c.stroke(new Path2D(path))
  }
  function panel(path,color){
    c.fillStyle=color;c.fill(new Path2D(path))
  }
  const leather='#26343e',black='#101920',rust='#b53519',orange='#ed5121',bone='#ffe5ae'
  c.fillStyle=black;c.fillRect(0,0,1024,1024)
  c.fillStyle=leather;c.fillRect(208,0,608,1024)
  // Puño reforzado, ribete y pieza central cosida al dorso.
  c.fillStyle=black;c.fillRect(0,0,1024,158)
  c.fillStyle=rust;c.fillRect(0,62,1024,50)
  c.fillStyle=orange;c.fillRect(0,62,1024,30)
  seam('M0 137 H1024','#9f8870',4,[9,11])
  panel('M186 319 Q500 354 832 302 L816 476 H216 Z',rust)
  panel('M275 331 Q505 371 756 320 L719 476 H323 Z',orange)
  const back='M330 147 Q512 111 702 146 L688 282 Q676 343 510 391 Q360 349 337 304 Z'
  panel(back,'#151e28')
  seam(back,black,17)
  seam(back,'#987259',4.5,[9,10])
  // El mismo doble ángulo de la nariz de la tabla.
  for(const [y,col] of [[189,orange],[248,bone]]){
    panel('M443 '+y+' l69 39 69 -39 v34 l-69 39 -69 -39Z',col)
  }
  for(const x of [298,728]){
    seam('M'+x+' 176 l'+(x<512?10:-10)+' 109','#503629',18)
    seam('M'+x+' 176 l'+(x<512?10:-10)+' 109',orange,10)
  }
  // Una tira de refuerzo envuelve cada dedo sin piezas duras en las juntas.
  panel('M240 512 H780 L726 569 Q530 658 290 576Z',orange)
  panel('M295 665 Q513 595 730 665 L760 833 Q524 878 272 828Z','#1a242d')
  panel('M200 912 Q528 841 816 907 V1024 H200Z',black)
  for(const x of [286,744]){
    seam('M'+x+' 615 V963','#0c1116',22)
    seam('M'+x+' 615 V950','#927f6e',5,[10,9])
  }
  for(const y of [706,728,750,847]){
    const path='M330 '+y+' q170 -24 360 1'
    seam(path,'#0d141c',9)
    seam('M330 '+(y+6)+' q170 -24 360 1','#414952',4)
  }
  const img=c.getImageData(0,0,1024,1024)
  for(let i=0;i<img.data.length;i+=4){
    const grain=(rng()+rng()-1)*20
    for(let j=0;j<3;j++)img.data[i+j]+=grain
  }
  c.putImageData(img,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}

const point=(x,y,z)=>new T.Vector3(x,y,z)
const soft=(x,p)=>Math.sign(x)*Math.pow(Math.abs(x),p)

// Cada anillo sigue la tangente de la falange. El perfil de la palma
// se ensancha en los metacarpianos y se cierra debajo de los dedos.
function shape(flex,open,pressed=false){
  const positions=[],uv=[],colors=[],idx=[]
  function skin(rings,palm=false){
    const steps=palm?48:24,base=positions.length/3
    for(let i=0;i<rings.length;i++){
      const {p,w,h,shade=1}=rings[i],t=i/(rings.length-1)
      const axis=rings[Math.min(i+1,rings.length-1)].p.clone().sub(rings[Math.max(0,i-1)].p).normalize()
      const right=point(1,0,0).addScaledVector(axis,-axis.x).normalize()
      const up=right.clone().cross(axis)
      for(let j=0;j<=steps;j++){
        const u=j/steps,a=(u-.25)*Math.PI*2
        const c=soft(Math.cos(a),palm?.77:.87),s=soft(Math.sin(a),palm?.77:.87)
        const q=p.clone().addScaledVector(right,c*w).addScaledVector(up,s*h)
        if(palm){
          const rear=clamp((t-.49)*3)
          const bulge=.5+.5*Math.cos(c*Math.PI*4.28+Math.PI)
          q.y+=rear*(.0035*bulge-.006*c*c)*Math.max(0,s)
          q.z+=rear*(.014*c*c+.007*c)
        }
        // El disco apoya primero. Al cargar peso, las falanges se extienden
        // contra el suelo sin atravesarlo. La base de la palma queda rígida.
        if(pressed&&!palm){
          const reach=T.MathUtils.smoothstep(-q.z,.041,.124)
          q.y=Math.max(.001-pad,q.y-reach*(.036+Math.max(0,q.y)*.42))
        }
        const ao=shade*(.64+.36*clamp(.53+.77*s))
        positions.push(q.x,q.y,q.z-.089);colors.push(ao,ao,ao)
        uv.push(u,1-(palm?0:.5)-(.006+.487*t))
        if(i&&j){
          const d=base+i*(steps+1)+j,b=d-steps-1
          idx.push(b-1,d-1,d,b-1,d,b)
        }
      }
    }
  }
  const ring=(x,y,z,w,h,shade)=>({p:point(x,y,z),w,h,shade})
  skin([
    ring(0,-.003,.102,.048,.042),ring(0,-.001,.093,.056,.046),
    ring(0,0,.082,.056,.045),ring(0,0,.067,.054,.044),
    ring(0,0,.060,.053,.043),ring(0,0,.054,.048,.037,.66),
    ring(-.002,0,.044,.048,.034),ring(-.003,0,.028,.052,.033),
    ring(-.003,0,.011,.057,.032),ring(-.003,.001,-.006,.061,.031),
    ring(-.002,.001,-.019,.062,.030),ring(0,.002,-.032,.063,.029),
    ring(0,.003,-.043,.063,.028),ring(0,.003,-.051,.062,.026),
    ring(0,.003,-.057,.059,.021,.81),ring(0,.002,-.062,.052,.015,.62),
    ring(0,.001,-.064,.027,.008,.45),ring(0,.001,-.0645,.0001,.0001,.4)
  ],true)
  // Longitud, abducción y flexión propias del índice, medio, anular y meñique.
  for(let digit=0;digit<4;digit++){
    const length=[.105,.117,.106,.085][digit]
    const r=[.0156,.0162,.0152,.0136][digit]
    const p=point([-.0415,-.0134,.015,.041][digit],[.004,.006,.004,.001][digit],
      [-.042,-.048,-.043,-.032][digit])
    const yaw=[-.174,-.046,.091,.254][digit]*(1+.83*open-.34*flex)
    const root=[-.094,-.079,-.031,.014][digit]+flex*(.13+.035*digit)-.065*open
    const bend=[.28,.37,.51,.57][digit]+flex*(.45+.055*digit)-open*.19
    const rings=[]
    for(let i=0;i<=32;i++){
      const t=i/32
      const angle=root+bend*(T.MathUtils.smoothstep(t,.31,.56)+.56*T.MathUtils.smoothstep(t,.64,.84))
      if(i)p.addScaledVector(point(Math.sin(yaw)*Math.cos(angle),-Math.sin(angle),-Math.cos(yaw)*Math.cos(angle)),length/32)
      const crease=Math.exp(-(((t-.422)/.026)**2))+Math.exp(-(((t-.71)/.024)**2))
      const tip=Math.sqrt(Math.max(.0001,1-clamp((t-.857)/.143)**2))
      const scale=(1.13-.34*t-.05*crease+.054*Math.cos(4*Math.PI*t))*tip
      const knuckle=.0036*Math.exp(-(((t-.11)/.16)**2))
      rings.push({p:p.clone(),w:r*scale,h:1.01*r*scale+knuckle,shade:(1-.22*crease)*(.62+.38*clamp(t*4))})
    }
    skin(rings)
  }
  const f=.014*flex-.018*open
  skin([
    ring(-.019,-.004,.053,.016,.018,.7),
    ring(-.031,-.007,.037,.031,.023),
    ring(-.043,-.012,.021,.032,.024),
    ring(-.052,-.016,.008,.030,.023),
    ring(-.062+f*.21,-.02,-.007,.026,.021),
    ring(-.069+f*.38,-.022,-.019,.021,.019),
    ring(-.075+f*.65,-.021,-.033,.018,.017),
    ring(-.079+f*.81,-.019,-.043,.017,.016,.8),
    ring(-.081+f,-.017,-.054,.016,.016),
    ring(-.081+f,-.017,-.064,.014,.014),
    ring(-.08+f,-.018,-.071,.010,.011),
    ring(-.079+f,-.019,-.075,.005,.006),
    ring(-.078+f,-.02,-.076,.0001,.0001)
  ])
  const geo=new T.BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  return geo
}

// Las dos manos comparten geometría, textura y poses. La GPU interpola
// las posiciones y normales de los dedos sin reconstruir mallas al girar.
export function gloves(leather){
  const geo=shape(0,0)
  const poses=[shape(1,0),shape(0,1),shape(0,1,true)]
  for(const name of ['position','normal'])geo.morphAttributes[name]=poses.map(g=>g.attributes[name])
  const material=leather.clone()
  material.map=gloveTexture()
  material.roughness=.78
  material.onBeforeCompile=leather.onBeforeCompile
  return side=>{
    const hand=new T.Group(),surface=new T.Mesh(geo,material)
    hand.scale.x=side
    surface.position.z=.089
    hand.add(surface)
    hand.flex=r=>{
      const carve=side*r.steer
      const open=clamp(.84*r.brake+.77*carve+(r.fall?clamp((r.t-r.fall.t)*6)*clamp((2.32-r.t+r.fall.t)*2):0))
      const curl=clamp(.14+.42*r.tuck-.46*carve+.38*r.shake+.12*side)
      // La rotación se hace en la muñeca para mantener la unión con la manga.
      surface.rotation.set(.064+.084*r.tuck+.044*side,.016+.057*side,.44-.085*carve+.047*r.brake-.068*side)
      surface.morphTargetInfluences[0]=curl*(1-open)
      surface.morphTargetInfluences[1]=open
    }
    return hand
  }
}
