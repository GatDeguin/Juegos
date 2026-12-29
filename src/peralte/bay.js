import * as T from 'three'
import {track,clamp} from './route.js'
import {fbm,value,randomSource} from './surfaces.js'
import {seaLevel} from './ocean.js'
import {sunDir} from './atmosphere.js'

const tau=Math.PI*2,v=(x,y,z)=>new T.Vector3(x,y,z)
// Dos cadenas de montañas cierran la bahía. La malla está fija en el mundo,
// también al reflejar desde el mar. La cresta se muestrea con más densidad
// que el pie para conservar las aristas contra la luz del atardecer.
function ridge(far){
  const n=1728,rows=31,stride=n+1
  const positions=new T.BufferAttribute(new Float32Array(stride*(rows+1)*3),3)
  const colors=new T.BufferAttribute(new Float32Array(positions.array.length),3)
  const triangles=[],seed=far?32:71
  for(let i=0;i<=n;i++){
    const angle=i/n*tau
    const x=Math.sin(angle),z=-Math.cos(angle)
    const valley=clamp((x*sunDir.x+z*sunDir.z-.79)*5.24)
    // The NE island extends past 2.9 km from the centre of the bay.
    // Set both foothills behind its coast, including in the sea mirror.
    const outer=clamp((x*.85-z*.53-.82)/.16)
    const clearance=outer*outer*(3-2*outer)
    const range=(far?3720:2930)+clearance*946
    const profile=.61*fbm(x*5+seed,z*5+seed)+.39*fbm(x*2.5+seed,z*2.5+seed)
    const bench=.4+.6*fbm(x*12+seed,z*12+seed)
    const coast=1-.46*clamp((z+.34)*1.21)
    const mass=coast*((far?343:182)+profile*(far?930:695))*(1-.65*valley**2)
    for(let j=0;j<=rows;j++){
      const t=j/rows,idx=i+j*stride
      const shape=1-Math.pow(Math.abs(t-.8)/.8,1.37)
      const u=seed+x*19+1.23*t,w=seed+z*19+t*2.1
      let crest=0,frequency=1,weight=.54
      for(let k=0;k<5;k++){
        crest+=weight*(1-Math.abs(value(u*frequency,w*frequency)*2-1))
        frequency*=2.07;weight*=.52
      }
      const r=range+(t-.8)*(946-clearance*331)+286*(profile-.4)+69*(crest-.5)
      const gullies=fbm(x*54+t*1.4+seed,z*54+t*1.84+seed)
      const h=(mass*(.53+.31*crest+.21*bench+.084*gullies)*shape-51)*(1-clamp((t-.81)*5.3))
      positions.setXYZ(idx,r*x,seaLevel+h-6,-926+r*z)
      if(i&&j)triangles.push(idx-stride-1,idx-1,idx,idx,idx-stride,idx-stride-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',positions);g.setAttribute('color',colors)
  g.setIndex(triangles);g.computeVertexNormals()
  const p=v(),normal=v()
  for(let i=0;i<positions.count;i++){
    p.fromBufferAttribute(positions,i);normal.fromBufferAttribute(g.attributes.normal,i)
    if(normal.y<0)normal.negate()
    const y=p.y-seaLevel,light=clamp(normal.dot(sunDir)*1.27-.05)
    const snow=clamp((y-515+110*normal.y+97*(fbm(p.x*.014,p.z*.014)-.6))*.022)
    const rock=clamp(.25+normal.y*.3+normal.x*.48+normal.z*.19+.22*fbm(p.x*.018,p.z*.018))*(far?.53:.92)
    const scattering=clamp((p.x*sunDir.x+(p.z+926)*sunDir.z)/Math.hypot(p.x,p.z+926))**6
    const haze=clamp(Math.exp(-Math.max(0,y)*.006)+.52*scattering+.26*clamp(p.z*.001))
    const c=new T.Color(far?0x826880:0x394759).multiplyScalar(.61+rock*.56)
    c.lerp(new T.Color(0x998ca0),snow*.52)
    const key=(.69+.84*snow)*light*(.52+scattering*.58)
    c.r+=key*.76;c.g+=key*.25;c.b+=key*.077
    c.lerp(new T.Color(.37+scattering*.71,.225+scattering*.171,.216),haze*.69)
    colors.setXYZ(i,c.r,c.g,c.b)
  }
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}))
  mesh.layers.enable(1)
  return mesh
}

// La curvatura de cada cajón se construye entre las costillas. El arnés y
// las líneas giran con el ala al entrar en la corriente ascendente.
function wing(Batch,accent){
  const group=new T.Group(),b=new Batch(),cords=[]
  const ink=0x241e31
  function sample(u,t){
    const a=u*1.17,w=Math.sqrt(1-.82*u*u)
    return v(6.35*Math.sin(a),1.1-6.28*(1-Math.cos(a))+
      w*(.36*Math.sin(t*Math.PI)+.099*Math.sin(Math.PI*36*(u+1)*.5)**2),
      1.16*u*u+(t-.5)*2.63*w)
  }
  for(let i=0;i<72;i++){
    const a=i/36-1,h=a+1/36
    for(let j=0;j<6;j++){
      const t=j/6,q=t+1/6
      const stripe=Math.abs(i-35.5)-j*1.55
      const c=stripe>28||j===5?ink:stripe>24||j===0?0xffe9b2:accent
      b.quad(sample(a,t),sample(h,t),sample(h,q),sample(a,q),new T.Color(c).multiplyScalar(i%2?1.52:1))
    }
    const edge=u=>sample(u,0).add(v(0,-.21,.08))
    b.quad(sample(a,0),edge(a),edge(h),sample(h,0),accent)
  }
  for(const d of [-1,1]){
    for(let i=0;i<5;i++){
      const root=v(d*.21,-5.69,.08)
      const fork=v(d*(.39+.44*i),-3.88-.23*i,.11*i)
      cords.push(...root.toArray(),...fork.toArray())
      for(const dt of [-.046,.046]){
        cords.push(...fork.toArray(),...sample(d*(.088+i*.211+dt),.41).toArray())
      }
    }
    b.rod(v(d*.08,-6.38,.16),v(d*.32,-5.69,-.07),.09,.064,ink)
    b.rod(v(d*.07,-6.61,.07),v(d*.11,-6.72,-.74),.131,.072,ink)
  }
  b.rod(v(0,-6.73,.15),v(0,-5.98,.04),.298,.21,ink,10)
  b.rod(v(0,-5.99,0),v(0,-5.65,0),.171,.117,accent,8)
  b.mesh(group,{},false)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(cords,3))
  group.add(new T.LineSegments(g,new T.LineBasicMaterial({color:ink,transparent:true,opacity:.43})))
  return group
}
export function bay(scene,Batch){
  scene.add(ridge(true),ridge(false))
  const flights=[[107,32,14,0xff4810],[274,55,19,0x16c6ce],[593,36,25,0xff9828],
    [965,43,26,0xe54324],[1293,32,17,0xff641b],[1577,59,33,0x29c9c2],[1733,32,17,0xff5122]]
    .map(([s,x,y,color])=>{
      const g=wing(Batch,color),p=track(s,x,y)
      scene.add(g);return {s,p,g}
    })
  return r=>{
    for(const {s,p,g} of flights){
      g.visible=s>r.s-47&&s<r.s+290
      if(!g.visible)continue
      const angle=(r.t-s/21)*.32+s*.011+1.57
      g.position.set(p.x+11*Math.cos(angle),p.y+2.4*Math.sin(angle*.85),p.z+15*Math.sin(angle))
      g.rotation.set(.21+.05*Math.sin(angle),Math.atan2(11*Math.sin(angle),-15*Math.cos(angle)),.19+.065*Math.sin(angle*.79),'YXZ')
    }
  }
}
// Casas escalonadas al pie de los cerros. Los cimientos nacen en los mismos
// vértices de la costa, sin geolocalizaciones aproximadas ni sprites de fondo.
export function village(scene,Batch,geometry,seed){
  const b=new Batch(),random=randomSource(seed)
  const field=geometry.attributes.position,colors=[0xf9cd91,0xe6914d,0xdb6b42,0xffefd1,0xc8bebe]
  const locations=[]
  for(let i=0;i<field.count;i++){
    const p=v().fromBufferAttribute(field,i)
    const h=p.y-seaLevel
    if(h<3||h>53||fbm(p.x*.007,p.z*.007)<.39||random()<.83)continue
    if(locations.some(site=>p.distanceToSquared(site)<238))continue
    locations.push(p)
    const x=4.5+random()*4,z=4.2+random()*3,hgt=6+random()*10
    const base=(u,w,t)=>v(p.x+u*x,p.y+hgt+t,p.z+w*z)
    // Terraza de piedra debajo de la casa y cipreses en la pendiente.
    const wall=new T.Color(colors[Math.floor(random()*colors.length)])
    for(const d of [-1,1]){
      const lo=-hgt-19,hi=-hgt+.31
      const stone=d===1?0x91634e:0x654c43
      b.quad(base(-1.16,d*1.22,lo),base(1.16,d*1.22,lo),base(1.16,d*1.22,hi),base(-1.16,d*1.22,hi),stone)
      b.quad(base(d*1.16,-1.22,lo),base(d*1.16,1.22,lo),base(d*1.16,1.22,hi),base(d*1.16,-1.22,hi),stone)
      const col=wall.clone().multiplyScalar(d===-1?.25:.48)
      b.quad(base(-1,d,-hgt-7),base(1,d,-hgt-7),base(1,d,0),base(-1,d,0),col)
      b.quad(base(d,-1,-hgt-7),base(d,1,-hgt-7),base(d,1,0),base(d,-1,0),col.clone().multiplyScalar(.74))
      b.tri(base(d,-1,0),base(d,1,0),base(d,0,2.7),col)
      b.quad(base(-1.14,d*1.1,0),base(1.14,d*1.1,0),base(1.14,0,2.7),base(-1.14,0,2.7),d>0?0xb44929:0xff8146)
      for(const t of [-3,-7]){
        const light=()=>random()<.39?new T.Color(3.4,1.42,.32):new T.Color(0x373537)
        b.quad(base(.5*d-.148,1.013,t-1),base(.5*d+.148,1.013,t-1),base(.5*d+.148,1.013,t+1),base(.5*d-.148,1.013,t+1),light())
        b.quad(base(-1.013,d*.44-.145,t-1),base(-1.013,d*.44+.145,t-1),base(-1.013,d*.44+.145,t+1),base(-1.013,d*.44-.145,t+1),light())
      }
    }
    b.quad(base(-1.16,-1.22,-hgt+.31),base(1.16,-1.22,-hgt+.31),base(1.16,1.22,-hgt+.31),base(-1.16,1.22,-hgt+.31),0xbc9269)
    if(random()<.8)b.rod(base(1.22,0,-hgt-6),base(1.24,0,random()*9),2.51,.39,0x244239,5)
    if(locations.length>=156)break
  }
  if(!locations.length)return
  const mesh=b.mesh(scene,{fog:false},false)
  mesh.layers.enable(1)
  mesh.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float haze=1.-exp(-.00038*gl_FragCoord.z/gl_FragCoord.w);
      outgoingLight=mix(outgoingLight,vec3(.29,.22,.23),haze);
      #include <opaque_fragment>`)
  }
}
