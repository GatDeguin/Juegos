import * as T from 'three'

// The chest turns independently from the pelvis. The rings are sewn together at
// the centre of the back, so the zipper and the yoke follow the twisting spine.
export function suit(parent,mat){
 const rings=[
   [-.18,.09,.079],[-.1,.169,.132],[0,.195,.147],[.12,.185,.136],
   [.24,.158,.126],[.32,.151,.12],[.4,.158,.123],[.51,.175,.132],
   [.64,.188,.139],[.75,.207,.142],[.83,.222,.142],[.9,.233,.136],
   [.97,.219,.122],[1.03,.184,.099],[1.08,.106,.085],[1.12,.083,.078]
 ]
 const count=48,geo=new T.BufferGeometry(),indices=[],uv=[]
 const pos=new T.BufferAttribute(new Float32Array(3*(count+1)*rings.length),3)
 for(let i=0;i<rings.length;i++)for(let j=0;j<=count;j++){
   const id=i*(count+1)+j
   uv.push(j/count,rings[i][0])
   if(i>0&&j>0)indices.push(id-count-2,id-count-1,id-1,id-1,id-count-1,id)
 }
 geo.setAttribute('position',pos);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices)
 const fabric=mat(0x102a34,28)
 const shade=fabric.onBeforeCompile
 fabric.customProgramCacheKey=()=>'brava-suit'
 fabric.onBeforeCompile=shader=>{
   shade(shader)
   shader.vertexShader='varying vec2 tailoring;\n'+shader.vertexShader.replace('localSurface=position;','localSurface=position;tailoring=uv;')
   shader.fragmentShader='varying vec2 tailoring;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     float seam=min(tailoring.x,1.-tailoring.x);
     float h=tailoring.y;
     float panel=h+.145*smoothstep(.0,.21,seam);
     if(panel>.86&&h<1.05)diffuseColor.rgb=vec3(.012,.034,.041);
     if(abs(panel-.86)<.011)diffuseColor.rgb=vec3(.53,.045,.011);
     if(abs(seam-.21+.028*sin(h*5.))<.004)diffuseColor.rgb=vec3(.042,.084,.084);
     if(seam<.014&&h>.2)diffuseColor.rgb=vec3(.002,.005,.007);
     if(seam<.003&&h>.22)diffuseColor.rgb=vec3(.051,.079,.081)*(.69+.26*cos(h*256.));
     if(seam<.012&&h>.92&&h<1.01)diffuseColor.rgb=vec3(.37,.39,.32);
     if(tailoring.x>.041&&tailoring.x<.102&&abs(abs(tailoring.x-.071)-.24*(.76-h))<.006&&h<.76)
       diffuseColor.rgb=vec3(.83,.75,.57);
     if(h>1.015)diffuseColor.rgb=vec3(.003,.01,.012);
   `)
 }
 const obj=new T.Mesh(geo,fabric);obj.frustumCulled=false;parent.add(obj)
 const centre=new T.Vector3(),lateral=new T.Vector3(),back=new T.Vector3(),axis=new T.Vector3()
 return (hip,top,hipAngle,angle,tilt,compress)=>{
   for(let i=0;i<rings.length;i++){
     const [u,rad,depth]=rings[i]
     const orientation=hipAngle+(angle-hipAngle)*Math.min(1,Math.max(0,u))
     centre.lerpVectors(hip,top,u)
     centre.z+=Math.sin(Math.PI*u)*(.036+.048*compress)
     axis.subVectors(top,hip);axis.z+=Math.cos(Math.PI*u)*(.036+.048*compress)*Math.PI;axis.normalize()
     lateral.set(Math.cos(orientation),tilt*u,Math.sin(orientation))
     back.crossVectors(lateral,axis).normalize();lateral.crossVectors(axis,back).normalize()
     for(let j=0;j<=count;j++){
       const a=j*Math.PI*2/count,x=Math.sin(a)*rad,z=Math.cos(a)*depth
       pos.setXYZ(i*(count+1)+j,centre.x+x*lateral.x+z*back.x,centre.y+x*lateral.y+z*back.y,centre.z+x*lateral.z+z*back.z)
     }
   }
   pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
