import * as T from 'three'
import {residue} from './spall.js'

// Intersección de la chapa con los semiplanos más próximos al sitio s.
function cell(s,sites,w,bottom,top){
 let poly=[[-w,bottom],[w,bottom],[w,top],[-w,top]]
 for(const p of sites){
  if(p===s)continue
  const x=p[0]-s[0],y=p[1]-s[1],d=((s[0]+p[0])*x+(s[1]+p[1])*y)*.5
  const out=[]
  let a=poly[poly.length-1],da=a[0]*x+a[1]*y-d
  for(const b of poly){
   const db=b[0]*x+b[1]*y-d
   if((da>0)!==(db>0)){
    const t=da/(da-db)
    out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
   }
   if(db<=0)out.push(b)
   a=b;da=db
  }
  poly=out
 }
 return poly
}

const dt=1/120,half=.019,front=.1325-half
const back=new T.Color(0x23333e)

// Las pruebas y las prácticas anteriores sólo indicaban el ancho total.
export function panelsOf(b){
 if(b.panels?.length)return b.panels
 const w=b.width/3
 return [-1,0,1].map((s,i)=>({x:w*s,z:0,w,h:b.tops?.[i]??b.height??1.1}))
}

export function fracture(body,b,finish={}){
 const response=residue(b.surface)
 const paint=new T.Color(finish.paint??0x374650),cut=new T.Color(finish.cut??0x92a1a7)
 const edge=cut.clone().lerp(new T.Color(0xfff8e9),.35)
 const panels=panelsOf(b)
 const width=panels.reduce((sum,p)=>sum+p.w,0)
 let seed=(b.owner||0)+1581
 function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 const pos=[],norm=[],rgb=[],rim=[],pieces=[]
 function vertex(x,y,z,nx,ny,nz,c){
  pos.push(x,y,z);norm.push(nx,ny,nz);rgb.push(c.r,c.g,c.b)
  if(c===edge)rim.push(pos.length-3)
 }
 // La misma triangulación sirve para chapa sana, grieta y desprendimiento.
 let span=0,column=0
 for(const [index,panel] of panels.entries()){
  const {h}=panel,bottom=Math.min(.107,h*.105),top=h-.059
  const w=(panel.w-Math.min(.05,panel.w*.13))*.5
  // Repartir nueve columnas según el ancho. Un portón de una hoja
  // debe astillarse con una densidad similar a una hilera de cajones.
  span+=panel.w
  const end=Math.min(9-(panels.length-1-index),Math.max(column+1,Math.round(span*9/width)))
  const cols=end-column
  column=end
  const sites=[]
  for(let j=0;j<5;j++)for(let i=0;i<cols;i++){
   sites.push([w*((i+.12+.76*random())*2/cols-1),bottom+(top-bottom)*(j+.12+.76*random())/5])
  }
  for(const s of sites){
   const poly=cell(s,sites,w,bottom,top)
   let x=0,y=0,area=0
   for(let i=0;i<poly.length;i++){
    const a=poly[i],p=poly[(i+1)%poly.length],cross=a[0]*p[1]-a[1]*p[0]
    x+=(a[0]+p[0])*cross;y+=(a[1]+p[1])*cross;area+=cross
   }
   x/=3*area;y/=3*area
   const start=pos.length,first=rim.length
   for(let i=0;i<poly.length;i++){
    const a=poly[i],p=poly[(i+1)%poly.length]
    const ax=a[0]-x,ay=a[1]-y,bx=p[0]-x,by=p[1]-y
    const len=Math.hypot(bx-ax,by-ay),nx=(by-ay)/len,ny=(ax-bx)/len
    vertex(0,0,half,0,0,1,paint)
    vertex(ax,ay,half,0,0,1,edge)
    vertex(bx,by,half,0,0,1,edge)
    vertex(0,0,-half,0,0,-1,back)
    vertex(bx,by,-half,0,0,-1,back)
    vertex(ax,ay,-half,0,0,-1,back)
    vertex(ax,ay,half,nx,ny,0,cut)
    vertex(ax,ay,-half,nx,ny,0,cut)
    vertex(bx,by,half,nx,ny,0,cut)
    vertex(bx,by,half,nx,ny,0,cut)
    vertex(ax,ay,-half,nx,ny,0,cut)
    vertex(bx,by,-half,nx,ny,0,cut)
   }
   pieces.push({x:x+panel.x,y,z:panel.z,pivot:h*.5,start,end:pos.length,first,last:rim.length,
    mass:Math.min(1.4,Math.sqrt(.064/area)),spin:random(),kick:random(),yaw:random()-.5,
    center:new T.Vector3(),rot:new T.Euler(0,0,0,'YXZ'),matrix:new T.Matrix4(),damage:0})
  }
 }
 const geometry=new T.BufferGeometry()
 function attribute(name,values){
  const a=new T.Float32BufferAttribute(values,3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(name,a)
  return a
 }
 const position=attribute('position',pos),normal=attribute('normal',norm),color=attribute('color',rgb)
 const material=new T.MeshStandardMaterial({vertexColors:true,metalness:finish.metalness??.57,roughness:finish.roughness??.45})
 // Una sola textura continua cuando la placa está entera. Cada esquirla
 // conserva sus marcas en el espacio original del tablero al separarse.
 if(finish.weather){
  const coords=new Float32Array(pos.length/3*2)
  for(const p of pieces)for(let i=p.start;i<p.end;i+=3){
   const j=i/3*2
   coords[j]=p.x+pos[i]
   coords[j+1]=p.y+pos[i+1]
  }
  geometry.setAttribute('uv',new T.BufferAttribute(coords,2))
  material.onBeforeCompile=sh=>{
   sh.uniforms.frontStock={value:b.near?1+b.owner%3:0}
   sh.uniforms.wearMap={value:finish.weather}
   sh.uniforms.woodPanel={value:b.surface==='timber'?1:0}
   sh.vertexShader='varying vec2 board;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nboard=uv;')
   sh.fragmentShader='varying vec2 board; uniform float woodPanel,frontStock; uniform sampler2D wearMap;\n'+sh.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec4 fleck=texture2D(wearMap,board*vec2(1.78,.77));
    vec4 cut=texture2D(wearMap,board*vec2(1.05+woodPanel*4.,.15)+.06*fleck.a);
    float grime=smoothstep(.49,.76,fleck.a+.15*(cut.a-.5));
    float baseShade=smoothstep(.025,.39,board.y);
    diffuseColor.rgb*=(.71+.29*baseShade)*(1.13-.36*grime+.47*(fleck.b-.5)+(cut.a-.5)*(.33+woodPanel*.62));
    // Inserto estructural del refugio. Los pliegues, marcas de fijación
    // y pintura desgastada quedan sujetos a los fragmentos al separarse.
    if(frontStock>.5){
      vec2 uv=board*vec2(1.+.17*frontStock,1.3);
      vec4 dirt=texture2D(wearMap,uv*vec2(.42,1.9));
      float n=dirt.r-.83;
      float edge=min(.5575-abs(board.x),.172-abs(board.y-.279));
      float stud=length(abs(board-vec2(0.,.279))-vec2(.512,.128));
      float groove=abs(edge-.018-n*.0015);
      float grimeBand=1.-smoothstep(.002,.009,groove);
      float fastener=1.-smoothstep(.014,.018,stud);
      vec3 c=diffuseColor.rgb;
      c*=clamp(1.+.92*n+.49*(fleck.r-.82)+.37*(cut.r-.8),.49,1.38);
      c*=.67+.33*smoothstep(.0,.017,edge);
      c*=1.-.77*grimeBand;
      float chip=1.-smoothstep(.001,.006,abs(edge-.014+n*.006));
      c+=vec3(.114,.108,.084)*chip;
      if(frontStock<2.5){
        float band=1.-smoothstep(.013,.016,abs(board.y-.177+n*.004));
        float stripe=step(.41,fract(7.*board.x+board.y*5.));
        vec3 caution=mix(vec3(.016,.028,.038),vec3(.87,.41,.038),stripe);
        c=mix(c,caution,band*smoothstep(.61,.86,dirt.r)*smoothstep(.022,.046,edge)*.81);
      }else{
        vec2 gap=abs(fract(3.1*board)-.5);
        c*=1.-.41*(1.-smoothstep(.002,.009,gap.x));
      }
      diffuseColor.rgb=mix(c,vec3(.046+.18*smoothstep(.007,.01,stud)),fastener);
    }
    float speck=smoothstep(.67,.84,fleck.a+.24*(fleck.b-.5))*(1.-woodPanel);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.165,.134),speck*.68);
   `)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(roughness+.21*grime+.11*(cut.b-.5),.16,.96);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+vec3(.064*(fleck.xy-.5),0.));')
  }
 }
 const mesh=new T.Mesh(geometry,material)
 // Volumen conservador para toda la trayectoria, incluido el paso del jugador.
 geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.55,1),width+1.35)
 body.add(mesh)
 const tmp=new T.Vector3(),tint=new T.Color()
 let hp=-1,frame=-1,low=false,tilt=0
 function start(p,b,reduced){
  const dx=p.x-(b.hitX??0),dy=p.y-(b.hitY??p.pivot)
  const distance=Math.hypot(dx,dy,b.hitZ==null?0:p.z+.14-b.hitZ)
  if(b.hp>0){
   const stage=b.max-b.hp
   const spread=b.near?.135+.018*stage:.56*stage
   const damage=stage?Math.min(1,Math.max(0,(spread-distance)*(b.near?6.1:1.65))):0
   p.damage=stage?Math.max(p.damage,damage):0
  }
  // El anclaje inicial sigue la inclinación del bastidor hasta el último impacto.
  p.rot.set(tilt,0,0)
  p.matrix.makeRotationFromEuler(p.rot)
  p.center.set(p.x,p.y-p.pivot,front).applyMatrix4(p.matrix)
  p.center.y+=p.pivot
  p.center.z+=p.z-tilt*.023/.042
  p.scale=1-p.damage*(b.near?.071:.129)
  tint.copy(paint).multiplyScalar(1-p.damage*(b.near?.36:.72))
  for(let i=p.start;i<p.end;i+=36)tint.toArray(color.array,i)
  tint.copy(paint).lerp(edge,b.hp?p.damage*.39:.085)
  for(let i=p.first;i<p.last;i++)tint.toArray(color.array,rim[i])
  const impulse=(reduced?.19:1)*p.mass/(.72+distance)
  // El anverso desprende escamas hacia el tirador. El cuerpo arrastra
  // los trozos grandes en la dirección del tiro, incluso desde atrás.
  const dir=b.hitZ==null?1:b.hitZ>=p.z?-1:1
  const eject=p.mass>1.27&&p.kick>.56?-dir:dir
  p.drag=Math.exp(-dt*p.mass*response.drag*.69)
  p.vx=impulse*(dx*1.52+p.yaw*.38)
  p.vy=impulse*(.26+p.kick*.72+dy*1.6)
  p.vz=eject*((reduced?.15:.78)+impulse*(.45+p.spin*.94))
  p.wx=(p.spin>.5?1:-1)*(2.7+impulse*5.5)*(reduced?.36:1)
  p.wy=impulse*5*p.yaw
  p.wz=impulse*(p.kick-.5)*8
  p.grounded=false
 }
 function step(p){
  const c=p.center,r=p.rot
  p.vx*=p.drag;p.vz*=p.drag;p.vy=p.vy*p.drag-9.81*dt
  c.x+=p.vx*dt;c.y+=p.vy*dt;c.z+=p.vz*dt
  r.x+=p.wx*dt;r.y+=p.wy*dt;r.z+=p.wz*dt
  if(p.grounded){
   // Pequeña inclinación residual para evitar caras coplanares en los restos.
   const flat=(Math.round(r.x/Math.PI-.5)+.5)*Math.PI+p.yaw*.043
   r.x+=(flat-r.x)*.16
   const drag=.971-response.grip*.092
   p.vx*=drag;p.vz*=drag;p.wy*=drag;p.wz*=drag
  }
  p.matrix.makeRotationFromEuler(r)
  const m=p.matrix.elements
  // Un vértice de cada arista por ambas caras para calcular el apoyo exacto.
  let bottom=0
  for(let i=p.start+3;i<p.end;i+=36)bottom=Math.min(bottom,m[1]*pos[i]+m[5]*pos[i+1])
  const floor=Math.abs(m[9])*half-bottom*p.scale+.002
  if(c.y<floor){
   c.y=floor
   if(p.vy<0){
    p.vy=p.vy<-.65?-p.vy*(low?.04:response.bounce):0
    if(!p.grounded){
     const slip=1-response.grip*.65
     p.vx*=slip;p.vz*=slip;p.wx*=-.41;p.wz*=.36
    }
    if(p.vy<.39){p.wx=0;p.grounded=true}
   }
  }
 }
 function update(b,reduced=false){
  const tick=b.hp?0:Math.round(Math.min(1.88,b.breakAge)*120)
  if(hp===b.hp&&frame===tick&&low===reduced)return
  if(hp!==b.hp||tick<frame||low!==reduced){
   if(b.hp)tilt=(1-b.hp/b.max)*.042
   hp=b.hp;frame=0;low=reduced
   for(let i=0;i<pieces.length;i++)start(pieces[i],b,reduced)
   color.needsUpdate=true
  }
  for(let j=0;j<pieces.length;j++){
   const p=pieces[j]
   for(let k=frame;k<tick;k++)step(p)
   for(let i=p.start;i<p.end;i+=3){
    tmp.set(pos[i]*p.scale,pos[i+1]*p.scale,pos[i+2]).applyMatrix4(p.matrix).add(p.center).toArray(position.array,i)
    tmp.fromArray(norm,i).applyMatrix4(p.matrix).toArray(normal.array,i)
   }
  }
  frame=tick;position.needsUpdate=true;normal.needsUpdate=true
 }
 update(b)
 return {update,dispose(){mesh.removeFromParent();geometry.dispose();material.dispose()}}
}
