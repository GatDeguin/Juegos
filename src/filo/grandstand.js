import * as T from 'three'
import {rnd} from './mountain.js'

// One indexed figure shared by all spectators. Coordinates are metres, +Z faces the piste.
function spectator(){
 const pos=[],seam=[],index=[]
 function skin(rows,cloth,limb=0,n=9){
  const first=pos.length/3
  rows.forEach(([y,w,depth=w,x=0,z=0],i)=>{
   for(let k=0;k<n;k++){
    const a=k/n*Math.PI*2
    pos.push(x+Math.sin(a)*w,y,z+Math.cos(a)*depth)
    seam.push(cloth,limb)
    if(i){
     const u=first+i*n+k,v=first+i*n+(k+1)%n
     index.push(u-n,v-n,v,u-n,v,u)
    }
   }
  })
 }
 function oval(x,y,z,w,h,d,col,bone,segments=7){
  skin([[-1,.04],[-.6,.77],[.23,1],[.79,.65],[1,.04]].map(([v,r])=>[y+v*h,w*r,d*r,x,z]),col,bone,segments)
 }
 for(const k of [-1,1]){
  skin([[.06,.068,.09,k*.146],[.25,.09,.099,k*.142],[.44,.076,.097,k*.137,.022],[.55,.103,.104,k*.124,.031],[.93,.124,.113,k*.102]],0)
  oval(k*.145,.076,.056,.094,.075,.149,0,0)
 }
 const profile=[[.72,.244,.165],[.78,.273,.184]]
 for(let j=0;j<5;j++){
  const y=.792+j*.113,w=.248+.026*Math.abs(j-2)/2
  profile.push([y,w-.012,.177],[y+.045,w,.204],[y+.102,w-.005,.197])
 }
 skin([...profile,[1.395,.213,.159],[1.446,.132,.136],[1.452,0]],1)
 skin([[.747,.008,.01,0,.185],[1.372,.009,.012,0,.198]],0,0,5)
 for(const k of [-1,1]){
  // Sleeves hang in bind pose. Vary the elbow and shoulder with the same pivot for every submesh.
  const x=.282*k
  skin([[.814,.062,.067,x,.128],[.874,.088,.093,x,.097],[.97,.092,.092,x,.071],[1.02,.081,.084,x,.058],[1.087,.097,.094,x,.022],[1.137,.086,.089,x],[1.29,.104,.119,k*.245],[1.37,.066,.086,k*.23],[1.39,.008,.01,k*.22]],1,k)
  skin([[.815,.077,.075,x,.126],[.87,.084,.095,x,.096]],0,k)
  oval(x,.751,.151,.072,.112,.069,0,k)
  oval(.233*k,.779,.19,.039,.051,.034,0,k)
  oval(k*.109,1.55,.01,.029,.046,.039,2,2)
  oval(k*.048,1.565,.137,.018,.009,.014,0,2,5)
  oval(k*.05,1.588,.132,.032,.007,.013,0,2,5)
 }
 oval(0,1.52,0,.124,.159,.145,2,2,11)
 oval(0,1.523,.144,.018,.026,.026,2,2)
 oval(0,1.395,0,.187,.095,.19,3,2,11)
 skin([[1.369,.17,.155],[1.437,.174,.183],[1.481,.151,.164]],3,2,11)
 skin([[1.601,.142,.164],[1.661,.139,.158],[1.721,.104,.125],[1.769,.056,.068],[1.774,.006,.008]],3,2,11)
 skin([[1.597,.149,.175],[1.653,.151,.174]],4,2,11)
 oval(0,1.782,.004,.048,.05,.044,5,2)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('panel',new T.Float32BufferAttribute(seam,2))
 geometry.setIndex(index);geometry.computeVertexNormals()
 return geometry
}

export function grandstand(scene){
 const mesh=spectator(),rows=2,places=36,count=2*rows*places
 const paint=new T.MeshStandardMaterial({roughness:.87,side:T.DoubleSide})
 const time={value:0},distance={value:0}
 paint.onBeforeCompile=p=>{
  p.uniforms.raceTime=time;p.uniforms.distanceRun=distance
  p.vertexShader=`attribute vec2 panel;
   attribute vec3 parka,hat,face;
   attribute vec4 person;
   varying vec3 fabricTone;
   uniform float raceTime,distanceRun;
   mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  `+p.vertexShader.replace('#include <beginnormal_vertex>',`
   float t=raceTime,seed=person.x;
   float delta=distanceRun+instanceMatrix[3].z;
   float cheer=smoothstep(-23.,-2.,delta+7.*person.w)*(1.-smoothstep(4.,19.,delta));
   float beat=sin(t*(5.+.93*seed)+seed*44.);
   float greeting=(.16+.82*cheer)*(.71+.26*beat);
   float side=panel.y;
   float sleeve=abs(side)==1.?1.:0.;
   float activeSide=step(.24,fract(seed*31.+side*.245));
   float turn=side*(.12+activeSide*(.33+person.z*.67+greeting*1.82))*sleeve;
   float look=atan(delta*.19)*person.y*.58+.13*sin(t+seed*12.);
   #include <beginnormal_vertex>
   objectNormal.xy=rot(turn)*objectNormal.xy;
   if(side>1.5)objectNormal.xz=rot(look)*objectNormal.xz;
  `).replace('#include <begin_vertex>',`
   vec3 transformed=position;
   float c=panel.x;
   vec3 gloves=vec3(.016,.023,.038);
   fabricTone=c<.5?gloves:c<1.5?parka:c<2.5?face:c<3.5?hat:c<4.5?mix(hat,gloves,.48):vec3(.88,.83,.76);
   if(c>4.5&&person.w<.53)transformed.y-=.094;
   if(sleeve>.5){
    vec2 hinge=vec2(side*.236,1.291);
    transformed.xy=hinge+rot(turn)*(transformed.xy-hinge);
    transformed.z+=max(0.,1.17-position.y)*.23*(1.+beat);
   }
   if(side>1.5)transformed.xz=rot(look)*transformed.xz;
   transformed.x+=.052*position.y*sin(seed*8.+t*(1.14+person.w));
   transformed.y+=max(0.,beat)*cheer*person.w*.118;
   transformed.z+=.053*position.y*cheer;
  `)
  p.fragmentShader='varying vec3 fabricTone;\n'+p.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=fabricTone;')
   .replace('#include <opaque_fragment>',`outgoingLight+=fabricTone*(vec3(.14,.123,.098)+vec3(.47,.328,.18)*max(0.,normal.y));
    #include <opaque_fragment>`)
 }
 const crowd=new T.InstancedMesh(mesh,paint,count),dummy=new T.Object3D()
 const palette=[0xed420c,0x234356,0x243249,0x1d5558,0xc5902b,0x8c2a25,0xc9d3da,0x353c4b,0x0c70a5,0x304441]
 const skins=[0x955638,0xe5ac83,0x5f3529,0xf2bc9b,0xc6865b,0xc38167]
 for(const [name,list,add] of [['parka',palette,3],['hat',palette,11],['face',skins,67]]){
  const a=new Float32Array(count*3)
  for(let i=0;i<count;i++)new T.Color(list[Math.floor(rnd(i*113+add)*list.length)]).toArray(a,i*3)
  mesh.setAttribute(name,new T.InstancedBufferAttribute(a,3))
 }
 const people=new T.InstancedBufferAttribute(new Float32Array(count*4),4)
 mesh.setAttribute('person',people)
 scene.add(crowd);crowd.visible=false
 let route
 const lane=(c,d)=>Math.max(10,c.half(d))
 function update(c,s,low){
  if(c!==route){
   route=c
   let i=0
   for(let row=0;row<rows;row++)for(const side of [-1,1])for(let n=0;n<places;n++,i++){
    const a=rnd(i+21),b=rnd(i*37+2),d=c.length-17+n*.82+.33*row+.14*b
    const edge=lane(c,d),base=c.y(d,side*(c.half(d)-.36))
    dummy.position.set(c.center(d)+side*(edge+.83+row*.92+a*.19),base+.12+row*.56,-d)
    dummy.rotation.y=-side*(1.04+b*.25)+.32*(a-.5)
    dummy.scale.set(.84+.25*b,.89+.22*a,1)
    dummy.updateMatrix();crowd.setMatrixAt(i,dummy.matrix);people.setXYZW(i,rnd(i+81),side,b,rnd(i*13+2))
   }
   people.needsUpdate=crowd.instanceMatrix.needsUpdate=true;crowd.computeBoundingSphere()
  }
  crowd.count=low?count/2:count
  crowd.visible=c.length-s.d<(low?64:103)
  time.value=s.t;distance.value=s.d
 }
 return {crowd,update,hide(){crowd.visible=false}}
}
