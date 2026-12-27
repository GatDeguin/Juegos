import * as T from 'three'
import {botanical,dormers,gable,scattered,vine} from './district.js'
import {surfaces} from './surfaces.js'
import {amberGlass,streetLights,sunDirection} from './lighting.js'
import {kiln,facade,flashing} from './terracotta.mjs'
import {linden,leaves,bark,hedge,ivy,breeze,streetTrees} from './park.js'
import {skyline,valley} from './skyline.js'
import {ambience} from './ambiente.js'
import {meadows} from './grass.js'
import {skyVolume} from './sky.js'
import {riverStrip,moldau} from './river.js'
import {barriers} from './fracture.js'
import {flags} from './cloth.js'
import {fountain} from './fountain.js'
import {timberBerm} from './berm.js'
import {balustrade,quayStart} from './balustrade.js'
import {balconyMesh} from './jardinera.js'
import {arcade,bridges,viaduct} from './quay.js'
import {center,half,heading,elevation,stairs,roof,bank,ramps,blocks,gates,lip,catchAt,split,clamp,mix} from './race.mjs'
import skyImage from './sky.webp'
import stucco from './facade.webp'
import paving from './paving.webp'
import stone from './stone.webp'
import tree from './tree.webp'
import crowd from './crowd.webp'

export const V=(...p)=>new T.Vector3(...p)
export function paint(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}
let seed=37
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
function materials(footprint,lights,manager){
  const loader=new T.TextureLoader(manager)
  function image(src,repeat=false){
    const t=loader.load(src)
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
    return t
  }
  const wood=paint(1024,1024,(c,w)=>{
    c.scale(2,2);w/=2
    c.fillStyle='#412823';c.fillRect(0,0,w,w)
    for(let i=0;i<16;i++){
      c.fillStyle='hsl(25 30% '+(39+rand()*17)+'%)';c.fillRect(0,i*32,w,30)
      for(let j=0;j<150;j++){
        c.fillStyle=rand()>.5?'#301b1240':'#ffe7ba37';c.fillRect(rand()*w,i*32+rand()*30,rand()*120,rand()*2)
      }
      const y=i*32
      // Keep scenery seeds stable by deriving wear solely from the plank number.
      const grain=c.createLinearGradient(0,0,w,0)
      for(let k=0;k<=12;k++){
        const wear=.09+.075*Math.cos(3.82*i+k*1.69)
        grain.addColorStop(k/12,'rgba(61,28,12,'+wear+')')
      }
      c.fillStyle=grain;c.fillRect(0,y,w,30)
      for(let f=0;f<18;f++){
        const v=y+2+f*1.5
        c.strokeStyle=f%3?'#49281134':'#ffe0a942';c.lineWidth=.43+f%4*.22
        c.beginPath();c.moveTo(0,v)
        for(let j=0;j<=w;j+=4){
          const dx=(j-24-(107*i)%448)/27
          c.lineTo(j,v+.95*Math.sin(j*.049+f+i)+Math.exp(-dx*dx)*Math.sin(f*.31)*4.1)
        }
        c.stroke()
      }
      const edge=c.createLinearGradient(0,y,0,y+32)
      for(const [k,v] of [[0,'#1c130fd9'],[.07,'#21191673'],[.24,'#241b1424'],[.81,'#ffe7bc14'],[.91,'#ffdf9977'],[1,'#1c130fbb']])edge.addColorStop(k,v)
      c.fillStyle=edge;c.fillRect(0,y,w,32)
      for(const x of [18,490]){
        c.fillStyle='#201915';c.beginPath();c.arc(x,y+15,2.2,0,7);c.fill()
        c.fillStyle='#8d7c6e';c.fillRect(x-1,y+14,2,1)
      }
      for(let j=0;j<5;j++){
        c.strokeStyle='#2e160e36';c.lineWidth=.6
        c.beginPath();c.ellipse(24+(107*i)%448,y+17,6+j*7,1+j*1.6,0,0,7);c.stroke()
      }
    }
    const data=c.getImageData(0,0,1024,1024)
    let noise=419
    for(let k=0;k<data.data.length;k+=4){
      noise=(Math.imul(noise,1664525)+1013904223)>>>0
      const v=(noise/4294967296-.5)*49
      for(let j=0;j<3;j++)data.data[k+j]+=v
    }
    c.putImageData(data,0,0)
  })
  // Conservar las posiciones históricas de los edificios al cambiar el tejado.
  for(let i=0;i<120;i++)rand()
  const {albedo,normals,w}=kiln()
  function clay(data,colorSpace){
    const tex=new T.DataTexture(data,w,w)
    tex.colorSpace=colorSpace
    tex.wrapS=tex.wrapT=T.RepeatWrapping
    tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
    tex.anisotropy=8;tex.generateMipmaps=true;tex.needsUpdate=true
    return tex
  }
  const tiles=clay(albedo,T.SRGBColorSpace)
  const arrow=paint(512,280,c=>{
    c.scale(2,2)
    const tint=c.createLinearGradient(0,0,0,140)
    for(const [t,ink] of [[0,'#736d58'],[.056,'#292e2d'],[.57,'#202428'],[.91,'#423d34'],[1,'#171b1a']])tint.addColorStop(t,ink)
    c.fillStyle=tint;c.fillRect(0,0,256,140)
    c.strokeStyle='#bba986';c.lineWidth=1.7;c.strokeRect(5,5,246,130)
    c.fillStyle='#e5df56'
    for(const x of [42,116]){
      c.beginPath();c.moveTo(x,16);c.lineTo(x+36,16);c.lineTo(x+82,70);c.lineTo(x+36,124);c.lineTo(x,124);c.lineTo(x+45,70);c.closePath();c.fill()
    }
    for(const x of [13,243])for(const y of [14,126]){
      c.fillStyle='#141718';c.beginPath();c.arc(x,y,4,0,7);c.fill()
      c.fillStyle='#b8b4aa';c.fillRect(x-2,y-3,4,4)
    }
    for(let j=0;j<1800;j++){
      const x=128+128*Math.cos(j*2.39),y=70+70*Math.sin(j*1.47)
      c.fillStyle=j%4?'#45291139':'#dec7ad38'
      c.fillRect(x,y,1+j%5,.5+j%3*.4)
    }
  })
  const dial=paint(256,256,c=>{
    c.fillStyle='#19232a';c.fillRect(0,0,256,256)
    c.translate(128,128);c.strokeStyle='#e9b771';c.lineWidth=7;c.beginPath();c.arc(0,0,120,0,7);c.stroke()
    c.fillStyle='#f2cd8a'
    for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillRect(-4,79,8,30)}
    c.rotate(.77);c.fillRect(-4,-84,8,88);c.rotate(-1.8);c.fillRect(-5,-63,10,67)
  })
  const finish=paint(1024,160,(c,w,h)=>{
    c.fillStyle='#10151b';c.fillRect(0,0,w,h)
    c.fillStyle='#d5ff21'
    for(const x of [0,90,180,775,865,955]){c.save();c.translate(x,0);c.transform(1,0,-.38,1,0,0);c.fillRect(0,0,54,h);c.restore()}
    c.fillStyle='white';c.textAlign='center';c.font='italic 900 121px Race,Impact';c.fillText('META',512,120)
  })
  const water=paint(512,512,c=>{
    c.fillStyle='#698593';c.fillRect(0,0,512,512)
    for(let i=0;i<5000;i++){c.fillStyle=rand()<.45?'#2b576c61':rand()<.17?'#ffe1aaa5':'#bbd1d35a';c.fillRect(rand()*512,rand()*512,2+45*rand(),rand()*3)}
  })
  const fork=paint(1024,256,(c,w,h)=>{
    c.fillStyle='#181e21';c.fillRect(0,0,w,h)
    c.fillStyle='#d5ff21';c.fillRect(0,0,w,12);c.fillRect(0,h-12,w,12)
    c.textAlign='center';c.font='italic 900 128px Race,Impact'
    c.fillText('←  PUENTE     /     SALTO  ↑',512,175,950)
  })
  const route=paint(384,112,(c,w,h)=>{
    c.fillStyle='#ffedbb';c.fillRect(0,0,w,h)
    c.fillStyle='#3c211b';c.fillRect(5,5,w-10,h-10)
    c.font='bold 80px Arial';c.fillStyle='#ffecba';c.fillText('17',17,84)
    c.font='bold 58px Arial';c.fillText('PRAHA',124,77)
  })
  const result={fork:new T.MeshBasicMaterial({map:fork,side:T.DoubleSide}),
    route:new T.MeshBasicMaterial({map:route,side:T.DoubleSide})}
  for(const [key,map] of Object.entries({plain:null,stone:image(stone,true),wall:image(stucco),road:image(paving,true),wood,tiles,leaf:image(tree),arrow,finish,dial,water})){
    const opts={map,vertexColors:true,side:T.DoubleSide}
    result[key]=['arrow','finish','leaf','dial'].includes(key)?new T.MeshBasicMaterial({...opts,alphaTest:.45}):new T.MeshLambertMaterial(opts)
  }
  result.arrow=new T.MeshStandardMaterial({map:arrow,emissiveMap:arrow,emissive:0x777369,roughness:.69,side:T.DoubleSide})
  result.sky=new T.MeshBasicMaterial({map:image(skyImage),fog:false,side:T.DoubleSide,depthWrite:false})
  result.sky.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      // La otra orilla recibe cielo frío. Mantener el sol y los rojos de las tejas.
      vec3 base=diffuseColor.rgb;
      float y=dot(base,vec3(.2126,.7152,.0722));
      float sun=smoothstep(.86,.995,vMapUv.x);
      float cloud=smoothstep(.48,.71,vMapUv.y);
      float air=(1.-sun)*(.50+.28*cloud);
      float farHill=smoothstep(.24,.53,vMapUv.y);
      diffuseColor.rgb=mix(base,mix(base,vec3(y),.54)*vec3(.62,.95,1.29)+vec3(.009,.027,.061),air);
      // Las fachadas de la orilla quedan delante del valle. Evitar que
      // el fondo sea más contrastado que la última fila con niebla.
      float skyline=1.-smoothstep(.44,.55,vMapUv.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.49,.58),(.03+.15*farHill+.18*skyline)*(1.-.8*cloud));
    `)
  }
  surfaces(result,footprint,lights.lamps)
  result.endGrain=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  result.tiles.normalMap=clay(normals,T.NoColorSpace)
  result.tiles.normalScale.set(.74,.74)
  result.blooms=new T.MeshLambertMaterial({map:paint(768,320,botanical),side:T.DoubleSide,alphaTest:.48,vertexColors:true})
  result.ivy=new T.MeshLambertMaterial({map:paint(768,768,ivy),side:T.DoubleSide,alphaTest:.43,vertexColors:true})
  result.crown=new T.MeshLambertMaterial({map:paint(512,512,leaves),side:T.DoubleSide,alphaTest:.41,vertexColors:true})
  for(const m of [result.crown,result.ivy,result.blooms])m.alphaToCoverage=true
  result.crown.onBeforeCompile=shader=>{
    // Luz transmitida por el reverso de la hoja. Evita siluetas negras al mirar hacia el sol.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 toSun=mat3(viewMatrix)*normalize(vec3(29.,17.,-36.));
      float scatter=pow(max(0.,dot(normalize(-vViewPosition),toSun)),3.);
      float thickness=.32+.62*diffuseColor.a+.17*dot(diffuseColor.rgb,vec3(.24,.65,.11));
      vec3 transmission=exp(-thickness*vec3(1.37,.94,3.51));
      float back=max(0.,dot(-normal,toSun));
      float edgeLight=smoothstep(.13,.44,length(vMapUv-.5));
      outgoingLight*=.84+.27*edgeLight;
      outgoingLight+=diffuseColor.rgb*(vec3(.20,.255,.151)+transmission*(.24+back)*(.56+3.6*scatter)*vec3(1.57,1.,.49));
      #include <opaque_fragment>
    `)
  }
  breeze(result.crown)
  const barkMap=paint(384,768,bark)
  result.bark=new T.MeshStandardMaterial({map:barkMap,bumpMap:barkMap,bumpScale:.063,
    roughness:.92,envMapIntensity:.19,side:T.DoubleSide,vertexColors:true})
  result.fans=new T.MeshBasicMaterial({map:image(crowd),side:T.DoubleSide,alphaTest:.48,vertexColors:true})
  result.lantern=amberGlass()
  result.event=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:paint(1024,128,(c,w,h)=>{
    c.fillStyle='#0e151b';c.fillRect(0,0,w,h)
    c.fillStyle='#d5ff21';c.fillRect(0,0,w,7)
    for(const x of [40,116,192,850,926,1002]){
      c.save();c.translate(x,12);c.transform(1,0,-.36,1,0,0);c.fillRect(0,0,39,h);c.restore()
    }
    c.textAlign='center';c.fillStyle='#fff';c.font='italic 900 104px Race,Impact';c.fillText('DESNIVEL   /   PRAGA',512,103,545)
  })})
  return result
}
// Emit a single indexed buffer per material and sector instead of a draw per prop.
class Batch{
  constructor(lights){this.lights=lights}
  bins={}
  planters=[]
  quad(m,a,b,c,d,tint=0xffffff,uv=[0,0,1,1]){
    const g=this.bins[m]??={pos:[],uv:[],ix:[],rgb:[]}
    const k=g.pos.length/3,[u,v,U,W]=uv
    g.pos.push(...a,...b,...c,...d);g.uv.push(u,v,U,v,U,W,u,W)
    g.ix.push(k,k+1,k+2,k,k+2,k+3)
    const color=new T.Color(tint)
    for(let i=0;i<4;i++)g.rgb.push(color.r,color.g,color.b)
  }
  box(x,y,z,w,h,d,color,mat='plain'){
    if(mat==='lantern')this.lights?.add(x,y,z,h)
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2
    this.quad(mat,[l,b,f],[r,b,f],[r,t,f],[l,t,f],color)
    this.quad(mat,[r,b,k],[l,b,k],[l,t,k],[r,t,k],color)
    this.quad(mat,[r,b,f],[r,b,k],[r,t,k],[r,t,f],color)
    this.quad(mat,[l,b,k],[l,b,f],[l,t,f],[l,t,k],color)
    this.quad(mat,[l,t,f],[r,t,f],[r,t,k],[l,t,k],color)
    this.quad(mat,[l,b,k],[r,b,k],[r,b,f],[l,b,f],color)
  }
  mesh(mats){
    const group=new T.Group()
    for(const [k,{pos,uv,ix,rgb}] of Object.entries(this.bins)){
      const g=new T.BufferGeometry()
      for(const [name,a,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(a,n))
      g.setIndex(ix);g.computeVertexNormals()
      const mesh=new T.Mesh(g,mats[k])
      if(k==='crown')mesh.customDepthMaterial=mats[k].userData.foliage.depth
      mesh.receiveShadow=true;mesh.castShadow=k!=='water'&&k!=='road'
      group.add(mesh)
    }
    return group
  }
}
const ink=0x19222a,lime=0xe1d24f,ivory=0xf4dec1,iron=0x325358
function rail(g,a,b,y,h,z,Z,w,color){
  const l=a-w/2,r=a+w/2,L=b-w/2,R=b+w/2
  g.quad('plain',[l,y,z],[L,h,Z],[L,h+w,Z],[l,y+w,z],color)
  g.quad('plain',[r,y+w,z],[R,h+w,Z],[R,h,Z],[r,y,z],color)
  g.quad('plain',[l,y+w,z],[r,y+w,z],[R,h+w,Z],[L,h+w,Z],color)
}
// El pasamanos queda por fuera del borde jugable, incluso en la escalera
// angosta. Los anclajes toman la altura del muro de cada tramo.
function banister(g,s,x,X,A,B,side){
  const a=x+side*.136,b=X+side*.136
  rail(g,a,b,A+.973,B+.973,-s,-s-1,.074,0x282c2b)
  rail(g,a,b,A+1.045,B+1.045,-s,-s-1,.036,0xa58056)
  rail(g,x+side*.291,X+side*.291,A+.23,B+.23,-s,-s-1,.178,0x766453)
  if(s%2===0){
    g.box(a,A+.883,-s,.05,.22,.054,ink)
    g.box(x+side*.25,A+.786,-s,.27,.059,.068,iron)
    g.box(x+side*.36,A+.811,-s,.072,.251,.169,ink)
    g.box(a,A+1.008,-s,.092,.092,.085,0x7c5736)
  }
}

function drain(g,curb){
  // Fundición enrasada, con dos hileras de ranuras y un borde gastado.
  function sheet(a,b,l,r,h,color){
    g.quad('plain',curb(a,l,h),curb(a,r,h),curb(b,r,h),curb(b,l,h),color)
  }
  sheet(.09,.91,-.58,-.131,.009,0x342b24)
  sheet(.115,.885,-.557,-.157,.013,0x716960)
  sheet(.14,.86,-.538,-.177,.017,0x141a1d)
  sheet(.14,.86,-.376,-.338,.021,0x61534b)
  for(let j=1;j<=9;j++){
    const t=.13+j*.073
    sheet(t,t+.023,-.54,-.175,.02,0x6e6860)
  }
}
function house(g,x,z,y,w,h,d,side){
  const X=x+side*w,Z=z-d,top=y+h
  const u=rand()<.5?0:.5,v=rand()<.5?0:.5,uv=[u+.005,v+.005,u+.495,v+.495]
  // La orientación y la manzana matizan la cal sin consumir otra semilla.
  const row=Math.abs(Math.floor(z/12)+Math.floor(x*.51))
  const tint=rand()<.5?[0xf7dfca,0xe6d7ce,0xf9dcb5][row%3]:[0xfff8ec,0xf7eeee,0xe3e6df][row%3]
  if(z===-741||z===-760){
    // Frente coral a la izquierda, ocre enfrente. Cada planta tiene su cornisa.
    const a=side<0?0:.5,b=side<0?.5:0
    uv.splice(0,4,a+.008,b+.008,a+.492,b+.492)
  }
  const near=w<=11||z<=-730&&z>=-785&&Math.abs(x)<16
  if(near){
    facade(g,x,y,z,X-x,0,h,0,1,tint,uv)
    facade(g,x,y,z,0,Z-z,h,-side,0,tint,uv)
  }else{
    g.quad('wall',[x,y,z],[X,y,z],[X,top,z],[x,top,z],tint,uv)
    g.quad('wall',[x,y,z],[x,y,Z],[x,top,Z],[x,top,z],tint,uv)
  }
  g.quad('wall',[X,y,Z],[X,y,z],[X,top,z],[X,top,Z],tint,uv)
  const mid=(x+X)/2
  if(w<=11&&z<-425&&z>-885||z<=-730&&z>=-775)dormers(g,x,z,top,w,d,side)
  if(w<=11||z<=-720&&z>=-785)gable(g,x,z,top,w,side)
  const lot=Math.abs(Math.floor(197*x+13*z))
  // En la segunda hilera alternan cubiertas bajas y de mayor pendiente.
  // Conservar las cotas de las ventanas y remates modelados de cerca.
  const ridge=near||z<=-720&&z>=-785?3:2.38+.23*(lot%7)
  const pitch=Math.hypot(w/2,ridge)
  const tileTint=[0xffede1,0xd9c0ad,0xe8dfdb,0xf8e1c4,0xfff6eb,0xdbccc8][lot%6]
  for(const e of [x,X]){
    g.quad('tiles',[e,top,z],[e,top,Z],[mid,top+ridge,Z],[mid,top+ridge,z],tileTint,[lot%12/16,0,lot%12/16+d/4,pitch/4])
  }
  if(near)flashing(g,mid+side*1.5,top,z-d*.7,side,w)
  g.quad('plain',[x,top,z],[X,top,z],[mid,top+ridge,z],[mid,top+ridge,z],0xd3ae90)
  g.box(mid,top,z-d/2,w+.45,.32,d+.6,ivory)
  g.box(mid+side*1.5,top+ridge-.5,z-d*.7,.86,3,.78,0xb88163)
  g.box(mid+side*1.5,top+ridge+1,z-d*.7,1,.23,.9,0x8a5a44)
  for(const f of [.37,.733])g.box(x,y+h*f,z-d/2,.25,.13,d,ivory)
  if(w===11||z<-565&&z>-825){
    // Street-facing relief. All offsets go towards the street, clear of the deck.
    const out=dist=>x-side*dist
    g.box(out(.16),top-.25,z-d/2,.38,.18,d+.17,0xb38a66)
    g.box(out(.23),top-.09,z-d/2,.12,.12,d+.25,iron)
    for(const edge of [z-.26,Z+.26]){
      g.box(out(.1),top-h/2,edge,.13,h,.145,0x684b35)
      for(let j=1;j<5;j++)g.box(out(.12),top-j*2.6,edge,.18,.08,.21,0xae8c59)
    }
    for(let j=0;j<4;j++){
      const zz=z-(j+.5)*d/4
      g.box(out(.235),top-.44,zz,.48,.42,.17,ivory)
      if(j%2===0)continue
      const shelf=top-4.15
      if(w===11||z===-760&&Math.abs(x)<10){
        g.planters.push({x,y:top-h/3-.44,z:z-(j===1?.46:.843)*d,side})
        continue
      }
      g.box(out(.28),shelf,zz,.61,.14,1.93,ivory)
      g.box(out(.31),shelf+.18,zz,.46,.31,1.63,0x803f24)
      for(const [p,tint] of [[.37,0x729444],[.56,0xffffff]]){
        const pos=(j,h)=>[out(p+h*.18),shelf+h,zz+j]
        g.quad('blooms',pos(-.94,.12),pos(.94,.12),pos(.94,.88),pos(-.94,.88),tint)
      }
    }
    if(z<-720&&z>-790||w===11&&z%24===0){
      const light=top-2.9,zz=z-d*.5
      g.box(out(.42),light+.68,zz,.92,.067,.074,ink)
      g.box(out(.83),light+.49,zz,.07,.36,.07,ink)
      g.box(out(.83),light,zz,.34,.55,.34,0xffcd7a,'lantern')
      for(const sign of [-1,1]){
        g.box(out(.83),light+sign*.32,zz,.48,.085,.48,ink)
        for(const e of [-1,1])g.box(out(.83+.17*sign),light,zz+e*.17,.04,.64,.04,ink)
      }
      g.box(out(.83),light+.405,zz,.315,.11,.315,ink)
    }
  }
}
function canopy(g,x,y,z,size){
  const r=size*.5,sway=Math.sin(z*4.67+x*3.21)
  const tint=sway<-.4?0xb49869:sway>.4?0xb1b996:0xe2d594
  const angle=.62*sway,shade=sway<0?[1,0,0,1]:[0,0,1,1]
  for(const a of [angle,angle+Math.PI*.49]){
    const dx=r*Math.cos(a),dz=r*Math.sin(a),drift=sway*r*.09
    g.quad('leaf',[x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx+drift,y+size,z+dz],[x-dx+drift,y+size,z-dz],tint,shade)
  }
  for(const a of [-1,1]){
    const h=y+.41*size+.096*sway*a*size,k=x+a*.46*r
    g.quad('leaf',[k-.62*r,h,z],[k+.62*r,h,z],[k+.64*r,h+.48*size,z+.16*r],[k-.64*r,h+.48*size,z+.16*r],0xe6cf8d,[.08,.26,.92,.98])
  }
}
function tower(g,x,y,z,h){
  const top=y+h
  g.box(x,y+h/2,z,6,h,6,0xd6bc93,'stone')
  for(const t of [top-7,top,top+3])g.box(x,t,z,6.6,.48,6.6,0x816144)
  g.box(x,top+1.5,z,5.85,3,5.85,iron)
  for(let i=0;i<24;i++){
    const p=(j,r,dy)=>[x+Math.sin(j*Math.PI/12)*r,top+dy,z+Math.cos(j*Math.PI/12)*r]
    const stack=[[4.7,3],[3.32,4.04],[2.7,5],[2.25,8],[1.1,9],[1,11],[1.55,11.5],[.12,16]]
    for(let j=1;j<stack.length;j++){
      const [R,H]=stack[j-1],[r,h]=stack[j]
      g.quad('plain',p(i,R,H),p(i+1,R,H),p(i+1,r,h),p(i,r,h),[0x397b72,0x438376,0x3a7067][i%3])
      g.quad('plain',p(i,R+.045,H),p(i+.077,R+.045,H),p(i+.077,r+.045,h),p(i,r+.045,h),0x2a433b)
    }
    for(const [r,h] of [[2.7,5],[2.33,7.61],[1.11,9],[1.58,11.5]]){
      g.quad('plain',p(i,r+.095,h-.07),p(i+1,r+.095,h-.07),p(i+1,r+.095,h+.07),p(i,r+.095,h+.07),0xa08551)
    }
  }
  g.box(x,top+16,z,.15,4,.15,0xe2b16a)
  for(const a of [-1,1]){
    for(const b of [-1,1]){
      const X=x+a*2.8,Z=z+2.8*b
      for(const h of [-7.4,-1.1,.36,2.7])g.box(X,top+h,Z,.72,.23,.75,0xcbb597)
      g.box(X,top-3.5,Z,.54,6.9,.54,0xba9973)
      g.box(X,top+1.46,Z,.48,3.06,.46,0xd8be94)
      g.box(X,top+3,Z,.85,.29,.87,0x934d26)
    }
  }
  for(let i=-2;i<=2;i++){
    g.box(x+i,top+1.49,z+2.94,.71,2.08,.19,0x242631)
    for(let j=0;j<8;j++)g.box(x+i,top+.64+j*.24,z+3.05,.68,.095,.16,0x66594a)
  }
  g.quad('dial',[x-2.45,top-5.95,z+3.03],[x+2.45,top-5.95,z+3.03],[x+2.45,top-1.05,z+3.03],[x-2.45,top-1.05,z+3.03])
}
function arch(g,s){
  const w=half(s)+.22,x=center(s),y=elevation(s),z=-s
  for(const side of [-1,1]){
    g.box(x+side*(w+.26),y+1.7,z,1.08,4.9,1.4,0xebd5ba,'stone')
    g.box(x+side*(w+.26),y+3.65,z,1.4,.42,1.72,ivory)
    const pillar=x+side*(w+.26)
    for(const h of [.24,3.29,3.88])g.box(pillar,y+h,z,1.28,h<1?.56:.13,1.62,0xab9279,'stone')
    if(s>=900&&s<1024){
      const k=pillar-side*.34
      g.box(k,y+2.7,z+.72,.21,.88,.12,ink)
      g.box(k,y+3.08,z+1.03,.08,.095,.74,iron)
      g.box(k,y+2.68,z+1.36,.31,.49,.31,0xffde8e,'lantern')
      for(const h of [2.4,2.96])g.box(k,y+h,z+1.36,.44,.09,.44,ink)
      for(const a of [-1,1])g.box(k+a*.16,y+2.68,z+1.52,.036,.54,.036,iron)
      g.box(k,y+2.29,z+1.36,.11,.15,.11,ink)
    }
  }
  const pt=(i,r,f)=>[x+Math.cos(i*Math.PI/20)*r,y+3.65+Math.sin(i*Math.PI/20)*r,z+f]
  for(let i=0;i<20;i++){
    const R=w+1.06
    g.quad('stone',pt(i,w,.7),pt(i,R,.7),pt(i+1,R,.7),pt(i+1,w,.7),i%2?0xf7e0c5:0xffffff,[0,0,.25,.21])
    g.quad('stone',pt(i,w,.7),pt(i+1,w,.7),pt(i+1,w,-.7),pt(i,w,-.7))
    const a=i+.025,b=i+.975,inner=w-.074,outer=w+.48,f=.89
    g.quad('stone',pt(a,inner,f),pt(a,outer,f),pt(b,outer,f),pt(b,inner,f),i%2?0xf0cd9c:0xffe6c3,[0,0,.16,.12])
    g.quad('plain',pt(a,inner,f),pt(b,inner,f),pt(b,w,.7),pt(a,w,.7),0x97765b)
  }
}
// Señales elevadas sobre el pasamanos. Las barreras de pista se montan
// aparte para que la lámina pueda desprenderse del respaldo en un choque.
function marker(g,s,x,direction,w,h,post){
  const X=center(s)+x,z=-s,y=elevation(s)+bank(s,x)+post
  g.box(X,y-post/2,z,.082,post,.082,iron)
  g.box(X,y+h*.5,z,w+.064,h+.064,.38,ivory)
  g.box(X,y+h/2,z,w,h,.46,ink)
  g.quad('arrow',[X-w/2,y,z+.24],[X+w/2,y,z+.24],[X+w/2,y+h,z+.24],[X-w/2,y+h,z+.24],0xffffff,direction>0?[0,0,1,1]:[1,0,0,1])
}
function segment(g,s,ironwork,streetRail){
  const n=s+1,m=s+.5,L=center(s),R=center(n),a=half(s),b=half(n),y=elevation(s),Y=elevation(n)
  const open=m>=lip&&m<catchAt
  const kick=ramps.find(d=>m>d-5&&m<d)
  const wood=roof(m)||s<14||kick
  const landing=s>=catchAt&&s<795
  const mat=landing?'road':wood?'wood':'road'
  const lift=t=>kick?(t-kick+5)*.19:0
  function lane(x,X,u,U,mat,start=0,stop=0){
    const st=stairs(m),cnt=st?2:1
    for(let i=0;i<cnt;i++){
      const t=i/cnt,f=(i+1)/cnt
      const pt=(p,xx,xx2,level=p)=>[mix(L,R,p)+mix(xx,xx2,p),mix(y,Y,level)+mix(start,stop,level)+lift(s+p)+bank(s+p,mix(xx,xx2,p)),-s-p]
      const l=pt(t,x,u),r=pt(t,X,U),q=pt(f,X,U,st?t:f),k=pt(f,x,u,st?t:f)
      const shade=landing?(mat==='wood'?0xffedce:0xffffff):st&&i===0?0xfdf1e1:mat==='wood'&&s>=1050?0xb1a49b:0xffffff
      const uv=mat==='wood'?[x/4.7,(s+t)/3.2,X/4.7,(s+f)/3.2]:[l[0]/4,(s+t)/4,r[0]/4,(s+f)/4]
      g.quad(mat,l,r,q,k,shade,uv)
      if(st){
        g.quad('plain',k,q,pt(f,X,U),pt(f,x,u),0x8b765e)
        const nose=(p,x,u)=>{const v=pt(p,x,u,t);v[1]+=.008;return v}
        g.quad('stone',nose(f-.038,x,u),nose(f-.038,X,U),nose(f,X,U),nose(f,x,u),0xf1e1cb,[0,(s+t)*.2,(X-x)/3,(s+t)*.2+.025])
      }
    }
  }
  if(s>=710&&s<736){
    // A broken line marks the last section where the rider can switch decks.
    if(s%3&&(s<711||s>=715&&s<724||s>=728))rail(g,L+split,R+split,y+.012,Y+.012,-s,-n,.054,lime)
    if(s===711||s===724){
      const height=t=>elevation(t)+.035
      g.quad('fork',[-3.95,height(s),-s],[3.95,height(s),-s],[3.95,height(s+4),-s-4],[-3.95,height(s+4),-s-4])
    }
  }
  if(m>=736&&m<catchAt){
    lane(-a,split,-b,split,'road')
    if(!open)lane(split,a,split,b,'wood',(s-736)*.225,(n-736)*.225)
    if(s===736)g.box(split,y+.07,-s,.11,.14,.16,lime)
    rail(g,L+split,R+split,y+.02,Y+.02,-s,-n,.1,lime)
    if(!open){
      const hi=t=>(t-736)*.225
      rail(g,L+split,R+split,y+hi(s),Y+hi(n),-s,-n,.09,lime)
      g.quad('plain',[L+split,y,-s],[R+split,Y,-n],[R+split,Y+hi(n),-n],[L+split,y+hi(s),-s],s%2?ink:lime)
    }
  }else if(landing&&s<772){
    const ramp=1.68,now=(772-s)*.069,next=(772-n)*.069
    lane(-a,now-ramp,-b,next-ramp,'road');lane(now-ramp,now+ramp,next-ramp,next+ramp,'wood');lane(now+ramp,a,next+ramp,b,'road')
    for(const side of [-1,1])rail(g,L+now+ramp*side,R+next+ramp*side,y+.015,Y+.015,-s,-n,.166,lime)
  }else if(s>=1050&&s<1158){timberBerm(g,s);lane(-1,a,-1,b,'road')}
  else lane(-a,a,-b,b,mat)
  if(kick&&n===kick)g.quad('wood',[R-b,Y,-n],[R+b,Y,-n],[R+b,Y+.95,-n],[R-b,Y+.95,-n])
  if(!open&&[...ramps,lip].some(d=>s===d-2||s===d-4)){
    const yy=y+lift(s)+(s>=736&&s<lip?(s-736)*.225:0)+.04,x=L+(s>=736&&s<lip?1.5:0)
    for(const side of [-1,1])g.quad('plain',[x,yy,-s],[x+side*1.2,yy-.19,-s+.75],[x+side*1.2,yy-.06,-s+.4],[x,yy+.1,-s-.35],lime)
  }
  for(const sign of [-1,1]){
    if(open&&sign>0)continue
    const x=L+a*sign,X=R+b*sign,A=y+bank(s,sign*a),B=Y+bank(n,sign*b)
    if(landing){
      // Inside faces follow the deck and terminate before the stone section.
      const edge=x+sign*.03,next=X+sign*.03
      const H=.74
      g.quad('plain',[edge,A,-s],[next,B,-n],[next,B+H,-n],[edge,A+H,-s],ink)
      rail(g,edge,next,A+H,B+H,-s,-n,.09,0x748080)
      if(s%3===0)g.box(edge,A+H*.5,-s,.115,H,.14,0x455052)
      if(s%9<=2){
        const p=(t,h)=>[mix(edge,next,t)-sign*.05,mix(A,B,t)+h,-s-t]
        for(const way of [-1,1])g.quad('plain',p(.2,.38+.23*way),p(.48,.38+.23*way),p(.85,.38),p(.57,.38),lime)
      }
      rail(g,x-sign*.15,X-sign*.15,A+.018,B+.018,-s,-n,.07,lime)
      g.quad('stone',[x,A,-s],[X,B,-n],[X,B-.5,-n],[x,A-.5,-s])
    }else if(wood){
      const off=t=>t>=736&&t<=lip&&sign>0?(t-736)*.225:lift(t)
      rail(g,x-sign*.19,X-sign*.19,A+off(s)+.01,B+off(n)+.01,-s,-n,.095,lime)
      g.quad('wood',[x,A+off(s),-s],[X,B+off(n),-n],[X,B-.49,-n],[x,A-.49,-s])
    }else{
      // Cordones con junta, chaflán y una fase distinta de piedra por tramo.
      const u=(s*.617+sign*.172)%1,v=(s*.238)%1
      const curb=(t,dx,h)=>[mix(x,X,t)+sign*dx,mix(A,B,t)+h,-s-t]
      const tint=[0xe3d6c8,0xddd5ca,0xede5d8,0xd4c9bd][(s+sign+1)%4]
      for(const [l,low,r,high,col] of [[-.12,-.008,-.12,.197,0xb6a99a],[-.12,.197,-.085,.226,0xf7ecda],[-.085,.226,.117,.226,tint],[.117,.226,.117,-.02,0xb7aa9c]]){
        const du=Math.hypot(r-l,high-low)*.48
        g.quad('stone',curb(0,l,low),curb(0,r,high),curb(.985,r,high),curb(.985,l,low),col,[u,v,u+du,v+.47])
        g.quad('stone',curb(.985,l,low),curb(.985,r,high),curb(1,r,high),curb(1,l,low),0x625a54,[u,v+.47,u+du,v+.48])
      }
      g.quad('road',[x,A-.02,-s],[X,B-.02,-n],[X+sign*4,B-.02,-n],[x+sign*4,A-.02,-s],0xd5c2a7,[0,s/4,1,n/4])
      if(!stairs(m)&&!bank(m,-a)&&s%13===5)drain(g,curb)
    }
    const wall=(s>=385&&s<486)||(s>=896&&s<1030&&sign<0)||(s>=1050&&s<1160&&sign<0)||(s>=135&&s<202&&sign<0)
    if(wall){
      const d=sign*.38
      g.quad('stone',[x+d,A-.6,-s],[X+d,B-.6,-n],[X+d,B+6,-n],[x+d,A+6,-s],0xffffff,[s/6,0,n/6,1])
      rail(g,x+d,X+d,A+6,B+6,-s,-n,.35,ivory)
      if(s<490)banister(g,s,x,X,A,B,sign)
      if(s%4===0&&((s>=136&&s<199)||(s>=390&&s<481)||(s>=901&&s<1025)||(s>=1055&&s<1155)))vine(g,-s,sign,5.4)
      if(s%12===0){
        const u=x+d-sign*.39
        g.box(u,A+3.27,-s,.83,.073,.083,ink)
        g.box(u-sign*.33,A+3.02,-s,.074,.43,.08,ink)
        g.box(u-sign*.33,A+2.66,-s,.27,.42,.27,0xffcc73,'lantern')
        for(const a of [-1,1]){
          g.box(u-sign*.33,A+2.66+a*.24,-s,.37,.071,.37,ink)
          g.box(u-sign*.33+.125*a,A+2.66,-s+.136,.043,.46,.039,ink)
        }
      }
    }else if(s>=quayStart){
      ironwork.add(s,x,X,A,B)
      if(s%2===0)g.box(x,A+.24,-s,.154,.14,.154,0x252d2d)
    }else if(!roof(s)||open&&sign<0){
      streetRail.add(s,x,X,A,B)
    }
    if(!wood&&s<1240&&s%5!==0)scattered(g,s,x,X,A,B,sign,stairs(m))
    if(s%28===10&&!wall&&!wood&&s<1255){
      const k=x+sign*.47
      g.box(k,A+2.2,-s,.12,4.6,.12,ink);g.box(k,A+4.6,-s,.42,.72,.42,0xffedbb,'lantern')
      for(const d of [-.2,.2])for(const e of [-.2,.2])g.box(k+d,A+4.6,-s+e,.038,.76,.038,ink)
      for(const h of [.4,1.1,3.98])g.box(k,A+h,-s,.18,.12,.18,0x8f6c3e)
      for(const h of [4.25,5])g.box(k,A+h,-s,.58,.13,.58,ink)
      g.box(k,A+5.17,-s,.17,.27,.17,ink)
    }
    if(s%15===0&&s>10&&!open&&s<1270&&!(s>726&&s<775)){
      const delta=heading(s+10)-heading(s)
      if(Math.abs(delta)>.067&&sign*delta<0)marker(g,s,sign*(a+.11),-sign,1.1,.78,1.31)
      else if(!wall&&Math.abs(delta)<=.067&&s%30===0){
        const bx=x+sign*.074
        g.box(bx,A+1.26,-s,.105,.49,.099,iron)
        g.box(bx,A+1.413,-s,.115,.155,.11,lime)
      }
    }
  }
  if(s>=900&&s<1024){
    arcade(g,s)
    if(s%8===4)arch(g,s)
  }
  if(s>=885){
    g.quad('stone',[L+a+.5,y,-s],[R+b+.5,Y,-n],[R+b+.5,-2.35,-n],[L+a+.5,-2.35,-s],0xffffff,[s/5,1,n/5,0])
  }
}
function neighborhood(g,s){
  const y=elevation(s),x=center(s)
  for(const side of [-1,1]){
    if(s>=880&&side>0)continue
    const high=roof(s),park=s>124&&s<339
    const mid=s+6
    const bound=side*Math.max(...Array.from({length:14},(_,i)=>side*center(s+i)+half(s+i)))
    if(!(s>=720&&s<780)){
      if(park||s<60||s>490&&s<558||s>1010&&s<1210){
        const k=bound+side*4
        const plaza=s>490&&s<558
        const opening=s<60||park&&s<207||plaza||park&&s>=288&&side<0
        if(!park||s%24===0){
          const size=8+rand()*3
          if(!opening||plaza||s%36===0)canopy(g,k,elevation(mid)-1,-mid,opening?size*.62:size)
        }
        if(s<1250)for(let i=0;i<3;i++)canopy(g,k+side*(4+Math.sin(i+s)*1.66),elevation(s+i*4)-1.61,-s-i*4,(opening?2.95:4.8)+Math.cos(i*49+s)*1.9)
        if(park&&side>0&&s>=144&&s<=192){
          const saved=seed
          house(g,bound+2.35,-s,y-9.8,11,11+(s%36)*.118,12,side)
          seed=saved
        }
        if(plaza&&(side<0||s>=528)){
          const saved=seed
          house(g,bound+side*3.6,-s,y-4,11,10+s%5,11.8,side)
          seed=saved
        }
        g.quad('stone',[k-side*5,y-1,-s],[k+side*13,y-1,-s],[k+side*13,elevation(s+12)-1,-s-12],[k-side*5,elevation(s+12)-1,-s-12],0x677235,[0,0,5,4])
      }else if(!high||rand()<.78){
        const base=(high?y-15-rand()*4:y-4)-12*clamp((s-777)/14)*clamp((866-s)/22)
        const trim=high&&s<696?1.72+1.94*Math.cos(s*.729+side):0
        const h=high?14:12+rand()*6
        // En el cruce hay casas a medida. Desplazar la hilera normal
        // hasta la calle siguiente para evitar que dos fachadas se solapen.
        const offset=s===780?29:s>1200?4:high?1.8:1.2
        house(g,bound+side*offset,-s,base+trim,11,h,12,side)
      }
    }
    for(let i=1;i<=3;i++){
      const terrace=s>=792&&s<866?6*Math.sin((s-792)/74*Math.PI):0
      const base=y-11-i*4-rand()*8-(s<150||park?6:0)-15*clamp((s-758)/30)*clamp((898-s)/32)+terrace
      house(g,x+side*(13*i+6),-s,base,13,13+rand()*6,13,side)
    }
    if(s%60===0&&!high&&s<880&&!park)canopy(g,bound+side*3.5,y-1,-s,10)
  }
}
function finalStraight(g,s){
  const x=center(s),y=elevation(s),z=-s
  for(const sign of [-1,1]){
    const edge=x+sign*(half(s)-.08)
    const next=center(s+6)+sign*(half(s+6)-.08),down=elevation(s+6)
    const surface=s%18===0?'event':'plain'
    g.quad(surface,[edge,y+.16,z],[next,down+.16,z-6],[next,down+.94,z-6],[edge,y+.94,z],surface==='event'?0xffffff:ink,sign>0?[1,0,0,1]:[0,0,1,1])
    if(surface==='plain')for(let j=0;j<4;j++){
      const at=(u,h)=>[edge-sign*.037,y+h,z-u]
      const u=.49+j*1.16
      g.quad('plain',at(u,.24),at(u+.33,.24),at(u+.71,.78),at(u+.38,.78),lime)
    }
    if(s%24)continue
    const pole=edge+sign*.59
    g.box(pole,y+2.45,z,.068,4.9,.068,ink)
  }
}
function oppositeBank(g,s){
  if(bridges.includes(s))viaduct(g,s)
  if(s>=888&&s%12===0){
    const old=seed
    const width=84+Math.sin(s*.035)*4
    g.box(width+6,-.81,-s-6,17,2.48,12.1,0x806653,'stone')
    house(g,width,-s,.19,13,10+8*Math.cos(s*6.431)**2,12,1)
    if(s%96===0)tower(g,width+6,-1,-s,23)
    seed=old
  }
}
function details(g,s){
  if(s===6)for(const side of [-1,1]){
    const x=side*(half(s)+.22),y=elevation(s)
    g.box(x,y+2,-s,.068,4.42,.068,iron)
  }
  if([7,41,128,163,188,240,287,304,347,482,546,717,789,824,1102,1188,1221,1251].includes(s))linden(g,s,-1)
  if([19,84,153,198,248,277,322,359,508,693,797,852].includes(s))linden(g,s,1)
  if(s%2===0){
    if(s>=135&&s<203||s>=247&&s<=343||s>=504&&s<=538||s>=783&&s<=859)hedge(g,s,1)
    if(s>=214&&s<=350||s>=490&&s<=520||s>=784&&s<=862)hedge(g,s,-1)
  }
  if(s>=1230&&s<=1302&&s%6===0)finalStraight(g,s)
  if(s===1308){
    const x=center(s),y=elevation(s),z=-s
    g.box(x,y+1,z,9,2.1,.74,ink)
    g.quad('event',[x-4.5,y+.4,z+.38],[x+4.5,y+.4,z+.38],[x+4.5,y+1.7,z+.38],[x-4.5,y+1.7,z+.38])
  }
  if([384,486,498,560,882].includes(s))arch(g,s)
  if([63,267,504,784,1080].includes(s))tower(g,center(s)+(s===784?18.3:-19),elevation(s)-12,-s,s===784?19.9:28)
  if(gates.includes(s)||s===1280){
    const w=half(s),X=center(s),Y=elevation(s)
    for(const side of [-1,1]){
      const x=X+side*w
      g.box(x,Y+2.5,-s,.32,5.3,.34,ink)
      for(let i=0;i<4;i++)g.box(x,Y+2.1+.6*i,-s,.36,.28,.38,lime)
      if(s!==1280){
        g.box(x+side*.62,Y+3.5,-s,1.06,3.25,.11,ink)
        for(let i=0;i<3;i++)g.box(x+side*.62,Y+2.7+i*.6,-s,1.07,.27,.13,lime)
      }
    }
    if(s===1280){
      for(const side of [-1,1]){
        const k=X+side*(w+.5)
        for(const a of [-1,1])for(const dz of [-.44,.44])g.box(k+a*.4,Y+2.89,-s+dz,.112,5.8,.116,ink)
        for(let j=0;j<9;j++){
          const h=Y+.61*j
          const a=k+(j%2?.39:-.39),b=2*k-a
          g.quad('plain',[a,h,-s+.44],[a,h+.12,-s+.44],[b,h+.73,-s+.44],[b,h+.61,-s+.44],iron)
        }
        for(const a of [-1,1])for(const b of [-1,1]){
          g.box(k+a*.16,Y+5.81+.15*b,-s+.46,.31,.28,.26,ink)
          g.box(k+a*.16,Y+5.81+.15*b,-s+.6,.245,.205,.055,0xffce72,'lantern')
        }
      }
      g.box(X,Y+4.71,-s-.46,w*2,1.63,.88,ink)
      for(const h of [3.94,5.47])g.box(X,Y+h,-s,w*2+.4,.09,.27,lime)
      for(let i=-6;i<=6;i++){
        const k=X+i*.78
        g.box(k,Y+5.69,-s,.49,.31,.36,iron)
        g.box(k,Y+5.69,-s+.2,.41,.23,.06,0xfff4cc,'lantern')
      }
      g.quad('finish',[X-w,Y+4,-s],[X+w,Y+4,-s],[X+w,Y+5.4,-s],[X-w,Y+5.4,-s])
      for(let j=0;j<4;j++)for(let i=0;i<20;i++){
        const x=X-w+i*w/10
        g.box(x+w/20,elevation(s-j*.43)+.033,-s+j*.43,w/10,.03,.43,(j+i)%2?ink:0xffffff)
      }
    }
  }
  for(const [d,x,w,h] of blocks)if(s===d){
    if(d===527){
      // Perfil torneado de la fuente. El borde conserva el ancho del obstáculo.
      const X=center(d),Y=elevation(d)
      const point=(i,r,y)=>[X+r*Math.cos(i*Math.PI/16),Y+y,-d+r*Math.sin(i*Math.PI/16)]
      const profile=[[w,-.24],[w,.09],[1.27,.14],[1.32,.44],[w,.48],[w,.59],[1.22,.59],[1.22,.49],
        [.28,.49],[.28,.68],[.17,.76],[.17,.91],[.64,1.09],[.68,1.21],[.66,1.28],[.12,1.28],[.09,h],[0,h]]
      for(let i=0;i<32;i++){
        for(let j=1;j<profile.length;j++){
          const a=profile[j-1],b=profile[j],water=j===8||j===15
          g.quad(water?'basin':'stone',point(i,...a),point(i,...b),point(i+1,...b),point(i+1,...a),
            water?0x60adb8:i%4?ivory:0xdcc2a3,[i/8,0,(i+1)/8,.18])
        }
      }
    }
  }
  if(s===750){
    g.quad('road',[-48,39,-726],[48,39,-726],[48,39,-768],[-48,39,-768],0xffffff,[0,0,22,10])
    for(const z of [-crossing-.73,-crossing+.73]){
      g.box(0,39.05,z,95,.13,.12,iron)
      g.box(0,39.12,z,95,.02,.076,0xc1b29c)
    }
    // Catenaria baja por debajo de la pasarela izquierda. El hilo de
    // contacto y la zapata comparten altura incluso cuando avanza el coche.
    for(const z of [-crossing-.048,-crossing+.048])g.box(0,contactHeight,z,95,.027,.022,ink)
    for(const sign of [-1,1]){
      const x=sign*5.5
      g.box(x,contactHeight+.125,-crossing,.043,.26,.046,ink)
      g.box(x,contactHeight+.294,-crossing,.075,.075,6.98,ink)
      for(const dz of [-.3,.3])g.box(x,contactHeight+.294,-crossing+dz,.14,.14,.21,0x98734d)
    }
    for(const a of [-1,1]){
      for(let i=0;i<3;i++)house(g,a*(5.93+i*13),-760,32.2,13,i?11.3:(a>0?11.7:13.45),12,a)
      house(g,a*(a<0?5.9:6.6),-741,37.1,11,a<0?14.2:12.8,13.5,a)
      const prev=seed
      house(g,a*5.96,-772,29,11,a>0?13:11.2,11,a)
      house(g,a*6.4,-783,26,11,a>0?10.5:13,10.5,a)
      seed=prev
      // Escaparates y faroles del cruce. Dejar libre el puente de la izquierda.
      const X=a*(a<0?5.9:6.6)
      for(const dz of [745,752,754]){
        g.box(X-a*.37,48,-dz,.82,.068,.06,iron)
        g.box(X-a*.72,47.57,-dz,.31,.49,.31,0xffba5c,'lantern')
        for(const h of [47.27,47.86])g.box(X-a*.72,h,-dz,.45,.087,.45,ink)
        for(const sign of [-1,1])g.box(X-a*.72+sign*.159,47.57,-dz+.16,.034,.51,.034,ink)
      }
      for(let i=2;i<7;i+=2){
        const s=765+i*5
        canopy(g,a*(10.65+i%3),elevation(s)-5,-s,7.5+i%4)
      }
      streetTrees(g,a)
    }
  }
  if(s>1210&&s<1290&&s%7===0)for(const side of [-1,1]){
    const x=center(s)+side*(half(s)+1.1),y=elevation(s)
    for(let row=0;row<2;row++){
      const cuts=[0,.266,.548,.8,1]
      for(let j=0;j<4;j++){
        const phase=s*17+side*5+row*43+j*91
        const i=(s+row*2+side+1+j*(s%2?1:3))%4,flip=Math.sin(phase)>0
        const tint=[0xfff5df,0xffddad,0xc2d0ed,0xdda9a3][(s+side+row+j)%4]
        const start=s+row*.76+(side>0?.84:0)+1.71*j
        const a=x+side*(row*1.5+.65+.43*Math.sin(phase*4)),b=a-side*(.55+.3*Math.cos(phase))
        const Y=elevation(start)+row*.27-.13,h=2.07+.19*Math.cos(phase*2.481)
        const width=(cuts[i+1]-cuts[i])*6.03
        g.quad('fans',[a,Y,-start],[b,Y-.07,-start-width],[b,Y+h-.07,-start-width],[a,Y+h,-start],tint,
          [cuts[flip?i+1:i],0,cuts[flip?i:i+1],1])
      }
    }
  }
}
const crossing=756.68
const tramY=39.12,tramScale=.9,contactHeight=42.56
function makeTram(mats){
  const g=new Batch(),red=0xe2170d,cream=0xffedbb,steel=0x827368
  // Elliptical ends and rolled roof, built as rings around the undercarriage.
  const ring=(i,y,w=1.32,l=5.52)=>{
    const theta=Math.PI*(i%16)/15-Math.PI/2,sign=i%32<16?1:-1
    return [sign*(l+Math.cos(theta)*.76),y,sign*Math.sin(theta)*w]
  }
  const profile=[[.12,1.16,5.36],[.25,1.31,5.5],[.32,1.34,5.5],[1.46,1.34,5.5],[1.51,1.36,5.5],[1.59,1.32,5.5],[2.91,1.29,5.5],[3.04,1.32,5.5],[3.09,1.31,5.5],[3.23,1.19,5.47],[3.36,.88,5.41],[3.4,.01,5.32]]
  for(let i=0;i<32;i++){
    for(let j=1;j<profile.length;j++){
      if(j===6)continue
      const lo=profile[j-1],hi=profile[j]
      g.quad('enamel',ring(i,...lo),ring(i+1,...lo),ring(i+1,...hi),ring(i,...hi),
        [0,ink,steel,red,0xdeb688,cream,ink,cream,0x685f55,0xd0beb0,0xe0cbb3,0xc6b4a2][j])
    }
    if(i%16<15){
      g.quad('glass',ring(i,1.57),ring(i+1,1.57),ring(i+1,2.93,1.29),ring(i,2.93,1.29))
      if(i%4===0)g.box(...ring(i,2.24),.088,1.43,.09,cream)
    }
  }
  g.box(0,1.57,0,11.3,.06,2.6,0x6e4032)
  // Pantógrafo plegado en rombo con aisladores de porcelana.
  const roof=3.451,top=(contactHeight-tramY)/tramScale
  g.box(0,roof,0,2.75,.105,1.09,0x483a34)
  g.box(0,top-.022,0,.15,.046,1.8,ink)
  for(const a of [-1,1]){
    const mid=(top+roof)*.5,elbow=a*1.19
    g.box(elbow,mid,0,.098,.093,1.04,0x7f311d)
    g.box(a*.31,roof+.084,0,.083,.088,1.01,0x392622)
    for(const side of [-1,1]){
      const z=side*.44
      for(const j of [-1,1])g.box(a*.31,roof+.081+j*.026,z,.153,.031,.157,0xe8c69f)
      const bar=(x,h,z)=>[x,h,z]
      for(const [x,h] of [[a*.31,roof+.1],[0,top-.04]]){
        g.quad('plain',bar(x,h,z-.031),bar(elbow,mid,z-.031),bar(elbow,mid,z+.031),bar(x,h,z+.031),0xa3532d)
        g.quad('plain',bar(x,h,z+.031),bar(elbow,mid,z+.031),bar(elbow,mid-.047,z+.031),bar(x,h-.047,z+.031),ink)
      }
    }
  }
  // Destination board, rain gutters and the ribs of the rolled roof.
  g.box(0,2.68,1.36,2.23,.52,.078,ink)
  g.quad('route',[-1.08,2.44,1.41],[1.08,2.44,1.41],[1.08,2.92,1.41],[-1.08,2.92,1.41])
  for(let i=-10;i<=10;i++){
    if(Math.abs(i)<3||Math.abs(i)>=5&&Math.abs(i)<=8)continue
    g.box(i*.5,3.384,0,.037,.048,1.72,0xa48b78)
  }
  for(const a of [-1,1]){
    g.box(0,3.018,a*1.322,11,.093,.048,red,'enamel')
    g.box(0,1.56,a*1.35,11,.078,.064,cream)
    g.box(0,.46,a*1.35,11,.053,.052,cream)
    g.box(0,1.316,a*1.35,11,.084,.068,red,'enamel')
    for(let i=-5;i<=5;i++){
      const x=i
      g.box(x,2.25,a*1.3,.968,1.34,.02,0xffffff,'glass')
      for(const j of [-1,1])g.box(x+j*.487,2.25,a*1.31,.046,1.34,.072,cream)
      g.box(x,2.64,a*1.34,.974,.038,.033,0xdab687)
      g.box(x,2.48,a*.83,.03,1.82,.03,0xdeae71)
      if(Math.abs(i)===4){
        g.box(x,1.58,a*1.346,1,2.84,.072,cream)
        for(const j of [-1,1])g.box(x+j*.234,1.65,a*1.39,.395,2.28,.05,0x392e2a)
      }else{
        g.box(x,1.75,a*.76,.17,.45,.53,0xb55e2b)
        g.box(x,.96,a*1.342,.022,.94,.012,0x932819)
      }
    }
    g.box(a*3.86,.2,0,2.3,.52,2.45,ink)
    g.box(a*3.2,3.4,0,1.4,.16,1.17,steel)
    for(let i=-5;i<=5;i++)g.box(a*3.2+i*.113,3.49,0,.064,.035,1,ink)
    for(const z of [-.8,.8]){
      g.box(a*6.1,1.06,z,.14,.215,.21,0xffe8ad)
      g.box(0,3.34,z,10.9,.045,.051,steel)
    }
    g.box(a*6.23,.48,0,.2,.17,1.62,iron)
  }
  return g.mesh({...mats,
    enamel:new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0xffd8bd,shininess:23,emissive:0x850703}),
    glass:new T.MeshStandardMaterial({color:0x896645,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide,metalness:.49,roughness:.16,envMapIntensity:.88})})
}
export function city(scene,footprint,engine){
  seed=123
  const manager=new T.LoadingManager()
  const ready=new Promise((resolve,reject)=>{
    manager.onLoad=resolve
    manager.onError=()=>reject(new Error('No se pudo cargar la ciudad'))
  })
  const lights=streetLights(),mats=materials(footprint,lights,manager),chunks=[],planters=balconyMesh()
  const moveAir=ambience(scene,mats.fans),grass=meadows(scene),sky=skyVolume(mats.sky)
  const river=moldau(scene,engine,mats)
  const ironwork=balustrade(scene,lights.lamps,footprint.trace)
  const streetRail=balustrade(scene,lights.lamps,footprint.trace,{street:true})
  const batches=[]
  const fabric=flags(scene),panels=barriers(scene),jets=fountain(scene,mats)
  for(let start=-48;start<1344;start+=48){
    const g=new Batch(lights),shore=new Batch(lights)
    for(let s=start;s<start+48;s++){
      segment(g,s,ironwork,streetRail)
      if(s%12===0)neighborhood(g,s)
      oppositeBank(shore,s)
      details(g,s)
    }
    const mesh=g.mesh(mats)
    batches.push(mesh)
    if(start+48>885){
      mesh.add(riverStrip(mats.water,start))
      const bank=shore.mesh(mats)
      batches.push(bank)
      bank.children.forEach(m=>m.layers.enable(1))
      mesh.add(bank)
      g.planters.push(...shore.planters)
    }
    const flowers=g.planters.length?planters(g.planters):null
    if(flowers)mesh.add(flowers)
    chunks.push({mesh,start,flowers});scene.add(mesh)
  }
  lights.bake()
  const landmarks=new Batch()
  skyline(landmarks)
  const district=landmarks.mesh(mats)
  district.children.forEach(mesh=>{mesh.castShadow=false;mesh.receiveShadow=false})
  scene.add(district)
  const tram=makeTram(mats);scene.add(tram)
  // Coche corto entre las terrazas. La cubierta no alcanza el piso del puente.
  tram.scale.set(.643,tramScale,.8)
  mats.sky.map.wrapS=T.MirroredRepeatWrapping
  mats.sky.map.repeat.set(-1.8,2.04)
  // Un valle fijo, centrado a mitad de la bajada. La distancia es
  // escénica, conserva las proporciones del panorama cilíndrico.
  const bg=valley(mats.sky)
  scene.add(bg)
  scene.background=new T.Color(0xaad2f1)
  scene.fog=new T.FogExp2(0x9cb5cb,.0057)
  const hemi=new T.HemisphereLight(0xc3dfff,0xffbb86,1.18)
  const sun=new T.DirectionalLight(0xffd8a0,5.1)
  hemi.layers.enable(1);bg.layers.enable(1)
  const overWater=sun.clone()
  overWater.layers.set(1);overWater.position.copy(sunDirection)
  scene.add(overWater)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-23,right:23,top:22,bottom:-22,near:1,far:112})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.radius=1.7
  sun.shadow.normalBias=.016;sun.shadow.bias=-.00018
  const sunDir=sunDirection,across=V(0,1,0).cross(sunDir).normalize()
  const vertical=sunDir.clone().cross(across).normalize()
  // Fijar la rejilla de sombra en el mundo. La cámara avanza sin que las
  // sombras de las hojas vuelvan a muestrearse entre téxeles en cada cuadro.
  const snap=(p,axis,width)=>{
    const texel=width/sun.shadow.mapSize.x
    const d=p.dot(axis)
    p.addScaledVector(axis,Math.round(d/texel)*texel-d)
  }
  scene.add(hemi,sun,sun.target)
  function draw(r,camera,low,stable){
    moveAir(r,low)
    grass(r,low)
    ironwork.draw(r,low)
    streetRail.draw(r,low)
    panels(r)
    fabric(r)
    jets(r,low)
    sky(r,low,stable)
    for(const {mesh,start,flowers} of chunks){
      mesh.visible=start<r.s+(low?114:186)&&start+48>r.s-26
      if(flowers)flowers.visible=start<r.s+(low?29:56)&&start+48>r.s-8
    }
    const s=r.s+13
    sun.target.position.set(center(s),elevation(s),-s)
    snap(sun.target.position,across,46)
    snap(sun.target.position,vertical,44)
    sun.position.copy(sun.target.position).add(sunDir)

    tram.position.set(clamp(3.06+(r.s-750)*.195,-16,16),tramY,-crossing)
    footprint.tram.value.copy(tram.position)
    mats.crown.userData.foliage.clock.value=low?0:r.t
    river(r,camera,low,sky.simple)
  }
  return {draw,ready,shadow:sun.shadow,world:{batches,mats,trace:footprint.trace,rig:footprint.rig}}
}
