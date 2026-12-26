import * as T from 'three'
import {radiance} from './radiance.js'

// Clip a convex polygon by the perpendicular bisectors of the other
// seeds. Each resulting cell is one fractured basalt column, not a decal.
export function fracture(sites,halfX,halfZ){
 return sites.map(([x,z])=>{
   let poly=[[-halfX,-halfZ],[halfX,-halfZ],[halfX,halfZ],[-halfX,halfZ]]
   for(const [a,b] of sites){
     const dx=a-x,dz=b-z
     if(!dx&&!dz)continue
     const side=([u,v])=>(u-(a+x)*.5)*dx+(v-(b+z)*.5)*dz
     const next=[]
     for(let k=0;k<poly.length;k++){
       const p=poly[k],r=poly[(k+1)%poly.length],lo=side(p),hi=side(r)
       if(lo<=0)next.push(p)
       if((lo<0&&hi>0)||(lo>0&&hi<0)){
         const t=lo/(lo-hi)
         next.push([p[0]+(r[0]-p[0])*t,p[1]+(r[1]-p[1])*t])
       }
     }
     poly=next
   }
   return poly
 })
}

function dice(key){
 return ()=>((key=Math.imul(1664525,key)+1013904223>>>0)/4294967296)
}
function headland(seed){
 const rand=dice(seed),sites=[],sedge=[]
 const xyz=[],color=[]
 function tri(p,q,r,tint){
   xyz.push(...p,...q,...r)
   color.push(tint,tint,tint)
 }
 for(let i=0;i<136;i++)sites.push([10*(rand()-.5),6*(rand()-.5)])
 const cells=fracture(sites,5,3)
 for(let i=0;i<cells.length;i++){
   const [x,z]=sites[i],poly=cells[i]
   const ridge=1-(x*x*.044+z*z*.118)+.13*Math.sin(2.4*x+z)
   if(ridge<-.03)continue
   const height=.18+ridge*(1.41-.235*x)+.51*(rand()-.5)
   const slope=.23*rand()-.15
   const cap=[x,height,z]
   const tint=.68+.54*rand()
   for(let j=0;j<poly.length;j++){
     const p=poly[j],q=poly[(j+1)%poly.length]
     const tip=([a,b],h,k)=>[x+k*(a-x)+.12*(height-h),h+slope*(a-x)+.07*(b-z),z+k*(b-z)]
     const a=tip(p,height,.81),b=tip(q,height,.81)
     const c=tip(p,height-.15,.986),d=tip(q,height-.15,.986)
     const e=tip(p,-.57,1),f=tip(q,-.57,1)
     tri(cap,b,a,tint);tri(a,b,c,tint*.92);tri(c,b,d,tint*.91)
     tri(c,d,e,tint*.76);tri(e,d,f,tint*.76)
     if(height>.65&&rand()>.14){
       const u=.72*rand(),v=(1-u)*rand()
       sedge.push([x+u*(a[0]-x)+v*(b[0]-x),height-.052,z+u*(a[2]-z)+v*(b[2]-z),.24+.57*rand(),rand()*6.28])
     }
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('tone',new T.Float32BufferAttribute(color,1))
 geo.computeVertexNormals()
 return {geo,sedge}
}

// A bent tuft with thin pointed blades and a few seed heads. One shared
// alpha cutout keeps silhouettes sharp as the player passes the reef.
function grassMask(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d'),rand=dice(373)
 for(let j=0;j<35;j++){
   const x=41+rand()*46,y=6+rand()*64,bend=(x-64)*1.45+24*(rand()-.5)
   const green=119+Math.floor(rand()*105)
   ctx.fillStyle='rgb('+green+','+green+','+green+')'
   ctx.beginPath();ctx.moveTo(x-3,128)
   ctx.quadraticCurveTo(x-2,67,x+bend,y)
   ctx.quadraticCurveTo(x+4,68,x+4,128);ctx.fill()
   if(j%5===0){
     ctx.beginPath();ctx.ellipse(x+bend,y,2.2,8,bend*.012,0,Math.PI*2);ctx.fill()
   }
 }
 const tex=new T.CanvasTexture(canvas)
 tex.name='BRAVA · Pasto costero'
 return tex
}

export function skerries(scene,lighting,field){
 const uniforms={...lighting,field:{value:field},tuft:{value:grassMask()}}
 const rock=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
   vertexShader:`
   attribute float tone;
   varying vec3 pos,n;
   varying float pigment;
   void main(){
     pos=position;n=normal;pigment=tone;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
   fragmentShader:radiance+`
   uniform sampler2D field;
   uniform float discharge;
   varying vec3 pos,n;
   varying float pigment;
   void main(){
     vec2 uv=vec2(.74*pos.x+.69*pos.z,pos.y-.21*pos.x);
     float basalt=texture2D(field,.48*uv).r+.38*texture2D(field,uv*1.96).g;
     float wet=1.-smoothstep(.24,.94,pos.y+.19*basalt);
     vec3 N=normalize(n+.27*(texture2D(field,uv*1.74).rgb-.5));
     float warm=max(0.,dot(N,normalize(vec3(.84,.21,-.65))));
     vec3 c=mix(vec3(.097,.099,.133),vec3(.345,.242,.182),warm);
     c*=pigment*(.72+.47*basalt)*(1.-.29*wet);
     c+=vec3(.057,.078,.083)*wet+.081*max(N.y,0.)*vec3(.66,.66,.32);
     c=mix(c,vec3(.186,.249,.315)*(.62+.47*basalt+.31*warm),storm*.78);
     c+=vec3(.12,.21,.33)*discharge*warm;
     gl_FragColor=vec4(hdr?linearLight(c):c,1.);
   }`})
 const blades=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
   vertexShader:`
   varying vec2 st;
   varying float tint;
   uniform float gameTime,storm;
   void main(){
     vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
     float id=instanceMatrix[3].x;
     float bend=sin(3.7*gameTime+id*8.)+.48*sin(7.1*gameTime+id*1.3);
     p.x-=(.112+storm*.125+.057*bend)*uv.y*uv.y;
     st=uv;
     tint=.68+.32*sin(id*47.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:radiance+`
   uniform sampler2D tuft;
   varying vec2 st;
   varying float tint;
   void main(){
     vec4 blade=texture2D(tuft,st);
     if(blade.a<.37)discard;
     vec3 c=mix(vec3(.118,.134,.094),vec3(.61,.49,.2),st.y*(.53+.39*tint));
     c*=.52+.62*blade.r;
     c=mix(c,c.bgr*vec3(.81,.98,.89),.68*storm);
     gl_FragColor=vec4(hdr?linearLight(c):c,1.);
   }`})
 const card=new T.PlaneGeometry(1,1,1,3).translate(0,.5,0)
 const plants=new T.Object3D()
 const stacks=[[-16,39,.96],[-13.6,143,.72],[-20,235,1.21],[-15.9,352,.84]]
 const centres=stacks.map(()=>new T.Vector3())
 const groups=stacks.map(([x,d,scale],k)=>{
   const group=new T.Group(),{geo,sedge}=headland(1384+k*1731)
   const rocks=new T.Mesh(geo,rock)
   const grass=new T.InstancedMesh(card,blades,sedge.length*2)
   grass.name='BRAVA · Pasto '+k
   let i=0
   for(const [a,y,b,h,theta] of sedge){
     plants.position.set(a,y,b)
     plants.scale.set(h*.92,h,h)
     for(let j=0;j<2;j++){
       plants.rotation.y=theta+j*1.571
       plants.updateMatrix();grass.setMatrixAt(i++,plants.matrix)
     }
   }
   group.add(rocks,grass);group.scale.setScalar(scale);scene.add(group)
   return group
 })
 return {centres,update(s){
   for(let i=0;i<groups.length;i++){
     const [x,d,r]=stacks[i],z=s.d-d
     const group=groups[i]
     // Keep the reef fixed in world space. Its silhouette falls below
     // the haze line at the far edge of the ocean mesh.
     const fade=1-T.MathUtils.smoothstep(-z,58,104)
     group.position.set(x,-.32*(1-fade),z)
     group.scale.y=r*fade
     group.visible=z<7&&fade>0
     centres[i].set(x,z,group.visible?r*fade:0)
   }
 }}
}
