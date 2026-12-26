import * as T from 'three'
import {track,clamp} from './route.js'
import {randomSource,fbm,value} from './surfaces.js'
import {seaLevel} from './ocean.js'
import {sunDir} from './atmosphere.js'

function pos(s,x,y){
  const p=track(s,x,y)
  return new T.Vector3(p.x,p.y,p.z)
}
// Las dos distancias más cortas al mosaico de fracturas miden cuánto se
// ha erosionado cada junta. Se deforman en metros, a lo largo de la ladera.
function erosion(u,v){
  const x=Math.floor(u),y=Math.floor(v)
  let a=10,b=10
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    const dx=i+.18+.64*value(i,j)-u,dy=j+.16+.68*value(i+79,j-27)-v
    const d=dx*dx+dy*dy
    if(d<a){b=a;a=d}else if(d<b)b=d
  }
  return Math.max(0,1-3.65*(Math.sqrt(b)-Math.sqrt(a)))**2
}

// Una superficie continua, con mayor densidad en los primeros metros de
// altura. Dos columnas auxiliares igualan las normales entre tramos.
function escarpment(start,material){
  const cols=500,rows=46,stride=rows+1,count=(cols+3)*stride
  const positions=new T.BufferAttribute(new Float32Array(count*3),3)
  const colors=new T.BufferAttribute(new Float32Array(count*3),3)
  const texcoords=new T.BufferAttribute(new Float32Array(count*2),2)
  const index=new Uint16Array((cols+2)*rows*6)
  const stone=new T.Color(0xc28a65)
  let k=0
  for(let i=0;i<=cols+2;i++){
    const s=start+(i-1)*100/cols,p=track(s)
    const height=7+Math.max(0,4+4.7*Math.sin(s*.047)+5*Math.sin(s*.024))+3*fbm(s*.11,4)
    const cos=Math.cos(p.h),sin=Math.sin(p.h)
    for(let j=0;j<=rows;j++){
      const n=i*stride+j,t=j/rows
      const y=t*(.33+.67*t)*height-.65
      const level=p.y+y
      const weather=fbm(s*.62,level*.93)-.5
      const u=s*.32+.085*level+.33*(value(s*.21,level*.64)-.5)+.12*weather
      const v=level*.78+.09*Math.sin(s*.76)+.30*(value(s*.24,level*.4)-.5)+.13*weather
      const joint=erosion(u,v)
      const beds=fbm(u*.49,v*1.75)
      const block=fbm(u*.97,v*.58)
      // La erosión diferencial deja una cornisa en el lecho resistente y
      // excava una fisura estrecha en el contacto con la capa más blanda.
      const layer=.69*level+.51*value(s*.088,level*.34)+.18*weather+.105*Math.sin(s*.54)
      const phase=layer-Math.floor(layer)
      const cut=clamp(1-Math.abs(phase-.18)*5.4)
      const step=clamp((phase-.20)*5.6)-phase
      const strength=.035+.34*value(.26*s,level*.34)
      const ledge=.82*(beds-.49)+1.16*(block-.48)+.34*weather+strength*(step-.36*cut)
      const slope=-6.26-5.2*t*t-2.7*t*t*t+1.44*(fbm(.072*s,level*.19)-.5)
      const distance=clamp(slope+ledge-.34*joint,-6.22-1.7*Math.max(0,y),-5.32)
      positions.setXYZ(n,p.x+distance*cos,level+p.bank*distance,p.z+distance*sin)
      const ao=(1-.52*joint)*(1-.68*cut*strength)*(.58+.42*clamp((y+.08)*1.42))
      const rust=fbm(s*.57,level*.26)-.5
      const c=ao*(.85+.68*(beds-.5)+.57*(block-.5)+.37*weather+.09*step)
      colors.setXYZ(n,stone.r*c,stone.g*c*(.97+.23*weather+.57*rust),stone.b*c*(.94+.18*weather+.86*rust))
      texcoords.setXY(n,(s+.31*weather+.09*distance)/3.95,(level+.13*weather+2.2*t*t)/3.51)
      if(i<cols+2&&j<rows){
        const a=n,b=n+stride,c=n+1,d=b+1
        index[k++]=a;index[k++]=b;index[k++]=c
        index[k++]=c;index[k++]=b;index[k++]=d
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',positions);geo.setAttribute('color',colors);geo.setAttribute('uv',texcoords)
  geo.setIndex(new T.BufferAttribute(index,1))
  geo.computeVertexNormals()
  geo.setDrawRange(rows*6,cols*rows*6)
  const wall=new T.Mesh(geo,material)
  wall.castShadow=wall.receiveShadow=true
  wall.layers.enable(1)
  return wall
}
export function headland(b,start,group,material){
  group.add(escarpment(start,material))
  for(let s=start;s<start+100;s++){
    const a=pos(s,5.8,-.05),c=pos(s+1,5.8,-.05)
    const base=p=>new T.Vector3(p.x+3,seaLevel-3,p.z)
    b.quad(a,c,base(c),base(a),0x8b5442)
  }
}
// El eje largo sigue la cresta. El eje transversal cubre las dos laderas
// hasta debajo del agua, también en la escena reflejada.
function island(x,z,r,h,angle,profile){
  const width=192,depth=128,stride=width+1,size=stride*(depth+1)
  const grid=new Float32Array(size),coords=new T.BufferAttribute(new Float32Array(size*3),3)
  const colors=new T.BufferAttribute(new Float32Array(size*3),3)
  const uv=new T.BufferAttribute(new Float32Array(size*2),2)
  const cos=Math.cos(angle),sin=Math.sin(angle),step=r*2.32/width
  const sunX=sunDir.x*cos+sunDir.z*sin,sunZ=sunDir.z*cos-sunDir.x*sin
  const index=[]
  for(let j=0;j<=depth;j++)for(let i=0;i<=width;i++){
    const id=j*stride+i,u=(i-width/2)*step/r,v=(j-depth/2)*step/r
    const a=3.1*u+x,b=3.1*v+z
    const bend=fbm(a,b)-.5
    const across=v+.21*bend+.082*Math.sin(u*5+x)
    const along=u+.21*across+.125*bend
    const t=clamp(.5+.5*along)*(profile.length-1)
    const k=Math.min(profile.length-2,Math.floor(t))
    const spine=profile[k]+(profile[k+1]-profile[k])*(t-k)
    // Las quebradas se ensanchan hacia la costa. El contorno de la orilla
    // y las cumbres salen del mismo campo de alturas.
    const ridge=1-2*Math.abs(fbm(2.2*a+1.4*bend,1.2*b)-.5)
    const side=Math.abs(across)*(.78+.66*value(a+21,b))
    const land=spine*(1-1.22*side)-.83*side
    const grain=fbm(10*a,7*b)-.5
    const strata=37*land+8*bend+4*grain+3*u+2*value(a+5,b)
    const ledge=(.005+.022*value(a,b+37))*Math.tanh(3*Math.sin(strata))
    const y=h*(land+.34*bend+.21*(ridge-.76)+grain*.079+ledge-.035)
    grid[id]=Math.min(y,(1.10-Math.abs(u))*r,(.71-Math.abs(v))*r)
    coords.setXYZ(id,x+r*(u*cos-v*sin),seaLevel+grid[id],z+r*(u*sin+v*cos))
    uv.setXY(id,(u+.33*v)*r/84,(grid[id]+v*r*.28+u*r*.092)/62)
  }
  // El sol es fijo. Proyectar la sombra de cada cresta una vez al crear
  // la isla evita extender el mapa de sombras de la pista varios kilómetros.
  const horizon=new Float32Array(size)
  horizon.fill(-1e4)
  const shift=-sunX/sunZ,fall=step*sunDir.y/(-sunZ)
  const litSide=Math.sign(-z*sunDir.x+x*sunDir.z)
  for(let j=1;j<depth;j++)for(let i=1;i<width;i++){
    const n=j*stride+i,y=grid[n],k=Math.floor(i+shift),w=i+shift-k
    const a=(j-1)*stride+k
    const shade=(1-w)*horizon[a]+w*horizon[a+1]-fall
    horizon[n]=Math.max(y,shade)
    if(Math.max(y,grid[n+1],grid[n+stride],grid[n+stride+1])>= -3)
      index.push(n,n+stride,n+1,n+1,n+stride,n+stride+1)
    if(y< -h*.23)continue
    const nx=(grid[n-1]-grid[n+1])/(2*step),nz=(grid[n-stride]-grid[n+stride])/(2*step)
    const up=1/Math.hypot(nx,1,nz)
    const incidence=(sunX*nx+sunDir.y+sunZ*nz)*up
    const direct=clamp(incidence)*clamp((y-shade)/step+.48)
    // La luz lateral del cielo sigue las caras expuestas de cada espolón.
    // Se mide el relieve a dos escalas para conservarlo en la distancia.
    const left=grid[n-Math.min(5,i)],right=grid[n+Math.min(5,width-i)]
    const broad=(left-right)/(10*step)
    const side=litSide*(.49*nx*up+.51*broad/Math.hypot(1,broad))
    const crest=clamp(.56+(y-.5*(left+right))/(step*5))
    const cover=fbm(i*.16+x,j*.19)
    const rock=clamp(2.26*(1-up)+1.22*cover-1.13+Math.max(0,y/h-.43))
    const sky=(.22+.78*up)*(.29+1.41*cover)*(.15+1.43*crest)
    const warm=(1.58*direct+clamp(side*1.64-.03)*(.17+.59*crest))*(.23+.77*rock)
    colors.setXYZ(n,sky*(.038+.205*rock)+.91*warm,
      sky*(.098+.046*rock)+.32*warm,sky*(.104+.008*rock)+.084*warm)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',coords);geo.setAttribute('color',colors)
  geo.setAttribute('uv',uv);geo.setIndex(index)
  return geo
}

export function islands(scene,map,settle){
  const material=new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,fog:false})
  // Perspectiva atmosférica solo en las islas. Las cimas quedan más
  // despejadas que la costa y el color se atenúa al alejarse de la cámara.
  material.onBeforeCompile=shader=>{
    shader.uniforms.waterline={value:seaLevel}
    shader.vertexShader='uniform float waterline; varying float haze;\n'+shader.vertexShader.replace('#include <color_vertex>',`
      #include <color_vertex>
      float altitude=max(0.,position.y-waterline);
      float range=length(position-cameraPosition);
      haze=1.-exp(-range*(.00011+.00019*exp(-altitude*.037)));
    `)
    shader.fragmentShader='varying float haze;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.23,.253),haze);
    `)
  }
  for(const spec of [
    [1390,-1060,432,255,.16,[0,.34,.55,.4,.74,.97,.58,.48,.32,0]],
    [636,-2060,319,162,.08,[0,.4,.61,.96,1.06,.56,.74,.55,.38,0]],
    [138,-2420,376,113,.64,[0,.21,.56,.81,1,.96,.51,.71,.31,0]],
    [2210,-2300,405,265,.32,[0,.26,.41,.93,1.18,.95,.64,.42,.21,0]]
  ]){
    const mesh=new T.Mesh(island(...spec),material)
    mesh.layers.enable(1)
    scene.add(mesh)
    if(spec[0]<1500)settle(mesh.geometry,spec[0])
  }
}

export function stacks(stone){
  const rng=randomSource(1256)
  for(let j=0;j<26;j++){
    const p=pos(100+j*70,55+rng()*230,0)
    const size=6+rng()*21
    for(let i=0;i<4;i++){
      const x=p.x+rng()*size,z=p.z+rng()*size*2,h=size*(.27+rng()*.79)
      let base
      for(let k=0;k<6;k++){
        const ring=[]
        for(let a=0;a<15;a++){
          const theta=a*Math.PI*2/15
          const f=fbm(Math.sin(theta)*2+j,Math.cos(theta)*2+k*.4)
          const radius=size*(.48+f*.66)*(1-.19*k)
          ring.push(new T.Vector3(x+Math.sin(theta)*radius*.67+k*h*.046,
            seaLevel+h*(.216*k-.16+(f-.5)*.27),z+Math.cos(theta)*radius))
        }
        if(base)for(let a=0;a<15;a++){
          const next=(a+1)%15
          stone.quad(base[a],base[next],ring[next],ring[a],k===1?0x593a36:0x965d43)
        }
        base=ring
      }
      for(let a=1;a<14;a++)stone.tri(base[0],base[a],base[a+1],0xad7d60)
    }
  }
}
export function rockUV(batch){
  for(let i=0;i<batch.pos.length;i+=3){
    const x=batch.pos[i],y=batch.pos[i+1],z=batch.pos[i+2]
    batch.uv.push((z+.51*x)*.19,(y+.21*x)*.29)
  }
}
