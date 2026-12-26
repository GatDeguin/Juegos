import * as T from 'three'
import {clamp} from './route.js'
import {fbm,randomSource,relief,value} from './surfaces.js'

// Placas de corteza alargadas. La segunda distancia marca las grietas.
// Los centros de los dos bordes coinciden al envolver el tronco.
function fissure(x,y){
  let first=10,second=10
  for(let i=Math.floor(x)-1;i<=Math.floor(x)+1;i++){
    for(let j=Math.floor(y)-1;j<=Math.floor(y)+1;j++){
      const a=i+.12+.76*value(i&31,j&7)
      const b=j+.12+.76*value((i&31)+43,j&7)
      const d=(x-a)**2+(y-b)**2
      if(d<first){second=first;first=d}else if(d<second)second=d
    }
  }
  return clamp(1-6*(Math.sqrt(second)-Math.sqrt(first)))
}

function bark(){
  const n=512,heights=new Float32Array(n*n),rgb=new Uint8ClampedArray(4*n*n)
  const random=randomSource(93621)
  for(let i=0;i<n*n;i++){
    const u=(i%n)/n,v=Math.floor(i/n)/n
    const warp=value(8*u,8*v,8)-.5
    const s=u+.016*warp+.005*(value(32*u,32*v,32)-.5)
    const t=v+.012*(value(16*u,16*v,16)-.5)
    const plates=fissure(32*s,8*t)
    const groove=value(64*s,8*t,8),chip=value(128*s,32*t,32)
    const grain=random()-.5,stain=value(s*16,t*16,16)-.5
    const fiber=clamp((.34-groove)*3+(.29-chip)*.64)
    const cut=clamp((.38+.48*chip)*plates+.72*fiber)
    heights[i]=.5+.21*groove+.14*chip+.072*grain-.31*cut
    const scale=(.83+.53*stain+.26*warp+.2*chip+.17*grain)*(1-.64*cut)
    rgb[4*i]=129*scale;rgb[4*i+1]=(101+13*warp)*scale
    rgb[4*i+2]=(87+19*warp)*scale;rgb[4*i+3]=255
  }
  const map=new T.DataTexture(new Uint8Array(rgb.buffer),n,n)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
  return new T.MeshStandardMaterial({map,normalMap:relief(heights,n,2.1),
    vertexColors:true,roughness:.94})
}

// Las medidas son fracciones de la altura del pino. La base y los puntos
// de encuentro con la copa se mantienen en sus coordenadas originales.
export function coastalTrunk(group,base,crown,h,limbs){
  const across=new T.Vector3(.6,0,.8)
  const at=(y,bend,lean=0)=>base.clone().lerp(crown,y/.73)
    .addScaledVector(across,h*bend).add(new T.Vector3(-.8,0,.6).multiplyScalar(lean*h))
  const positions=[],colors=[],uv=[],indices=[]
  function stem(points,radii,rows,cols,main){
    const curve=new T.CatmullRomCurve3(points)
    const start=positions.length/3
    for(let j=0;j<=rows;j++){
      const t=j/rows,k=t*(points.length-1),seg=Math.min(points.length-2,Math.floor(k))
      const r=h*T.MathUtils.lerp(radii[seg],radii[seg+1],k-seg)
      const center=curve.getPoint(t),axis=curve.getTangent(t)
      const right=across.clone().addScaledVector(axis,-across.dot(axis)).normalize()
      const front=right.clone().cross(axis)
      const y=(center.y-base.y)/h
      for(let i=0;i<=cols;i++){
        const u=i/cols,a=(u-.25)*Math.PI*2
        const c=Math.cos(a),s=Math.sin(a)
        const twist=.13*Math.sin(9*y)+.3*y
        const fold=Math.cos(9*a+twist*4)+.68*Math.cos(15*a-13*y)
        const barkNoise=fbm(4*c+1.8*y,4*s+3*y)-.5
        const root=main?Math.exp(-Math.max(0,y-.04)*14):0
        const ridges=.032*fold+.17*barkNoise+root*(.21+.22*Math.cos(6*a-.6))
        const knot=main?Math.hypot((u-.57)*26,(y-.29)*36):10
        const lip=Math.exp(-(((knot-.87)/.41)**2))
        const width=r*(1+ridges+.19*lip)
        const point=center.clone().addScaledVector(right,width*c).addScaledVector(front,width*s)
        positions.push(point.x,point.y,point.z)
        const tone=(.89+.23*barkNoise+.077*fold+.16*lip-.61*clamp(1-knot))
          *(.66+.34*clamp((y-.035)*8))*(1-.32*clamp((y-.52)*7))
        colors.push(tone,tone,tone)
        uv.push(u+.035*twist+.014*lip,y*h/3.68+.02*lip)
        if(i&&j){
          const d=start+j*(cols+1)+i,b=d-cols-1
          indices.push(b-1,d-1,d,b-1,d,b)
        }
      }
    }
  }
  const split=at(.418,-.012,.01)
  const trunk=[base,at(.085,.007),at(.17,.019,.008),at(.236,.022,.011),
    at(.31,.011,.006),at(.367,-.003,.006),split,at(.482,-.023,.01),
    at(.54,-.014,.005),at(.62,-.004),crown]
  stem(trunk,[.048,.037,.032,.030,.028,.027,.029,.022,.021,.018,.012],112,72,true)
  // La bifurcación continúa hasta la rama exterior ya existente.
  const outer=limbs.reduce((a,b)=>a.end.dot(across)>b.end.dot(across)?a:b)
  const to=outer.end
  stem([split,split.clone().lerp(to,.18).addScaledVector(across,h*.014),
    split.clone().lerp(to,.37).addScaledVector(across,h*.052),
    split.clone().lerp(to,.68).addScaledVector(across,h*.042),to],
    [.021,.018,.015,.012,.007],48,36,false)
  // Encajar la base de cada rama dentro del fuste curvado a su altura original.
  const axis=new T.CatmullRomCurve3(trunk)
  for(const {start,end} of limbs){
    if(end===to)continue
    let lo=0,hi=1
    for(let i=0;i<10;i++){
      const t=(lo+hi)/2
      if(axis.getPoint(t).y<start.y)lo=t
      else hi=t
    }
    const joint=axis.getPoint((lo+hi)/2)
    const bend=joint.clone().lerp(end,.38)
    bend.y-=.021*h
    stem([joint,bend,end],[.015,.012,.007],14,14,false)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,bark())
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
}
