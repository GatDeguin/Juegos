import * as T from 'three'

// Diez huellas persistentes por puesto, en coordenadas del objeto. El punto
// de contacto se toma de la superficie real, también en tapas escalonadas.
export function marksOn(root,plan){
 const geo=new T.PlaneGeometry(1,1)
 const mat=new T.ShaderMaterial({
  depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  uniforms:{tint:{value:new T.Color(({timber:0xc79762,polymer:0x7f8f8a,concrete:0xaca89f})[plan.surface]??0xafbabc)}},
  vertexShader:`varying vec2 xy;
   void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 xy;
   uniform vec3 tint;
   void main(){
    float a=atan(xy.y,xy.x+.00001),r=length(xy);
    float d=r*(1.+.095*sin(13.*a)+.08*sin(a*27.+2.)+.13*sin(7.*a));
    float split=pow(max(0.,cos(a*8.+sin(a*11.)+.21*cos(r*26.))),36.);
    float edge=1.-smoothstep(.24,.43,d);
    float lip=(1.-smoothstep(.026,.108,abs(d-.278)))*(.59-.39*xy.y/max(.01,r));
    vec3 c=mix(vec3(.006,.007,.009),tint,lip);
    float alpha=max(edge,.5*(1.-smoothstep(.23,.92,d)))+split*(1.-smoothstep(.2,.93,r));
    gl_FragColor=vec4(c,min(1.,alpha));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.InstancedMesh(geo,mat,10)
 mesh.count=0;mesh.frustumCulled=false
 const targets=root.children.slice()
 root.add(mesh)
 const probe=new T.Raycaster(),pose=new T.Object3D()
 let n=0
 return {
  clear(){n=mesh.count=0},
  dent(e){
   const i=n++,x=e.strikeX??T.MathUtils.clamp(.13*e.sourceX+.86*e.endX+.072*Math.sin(i*5.87),-.49,.49)
   const y=-.173-.055*Math.sin(i*2.37+1)
   root.updateWorldMatrix(true,true)
   const origin=root.localToWorld(new T.Vector3(x,y,.5))
   probe.set(origin,new T.Vector3(0,0,-1).transformDirection(root.matrixWorld))
   const hit=probe.intersectObjects(targets,true)[0]
   const p=hit?root.worldToLocal(hit.point):new T.Vector3(x,y,.044)
   pose.position.copy(p);pose.position.z+=.002
   const size=(e.pressure?.143:.194)+.024*Math.sin(i*4.6)
   pose.rotation.z=i*2.4;pose.scale.set(size,size*(.873+.235*Math.sin(i*5.81)),1)
   pose.updateMatrix()
   mesh.setMatrixAt(i%10,pose.matrix);mesh.count=Math.min(n,10);mesh.instanceMatrix.needsUpdate=true
   return root.localToWorld(p)
  },
  dispose(){mesh.removeFromParent();mesh.dispose();geo.dispose();mat.dispose()}
 }
}
