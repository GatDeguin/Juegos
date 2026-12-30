import * as T from 'three'

// El puesto elevado recibe al guardia después de entrar por la puerta.
export function rostrum(scene,g){
 const lifts=g.platform?[g.platform]:[]
 if(!lifts.length)return {update(){},dispose(){}}
 const pose=new T.Object3D(),tint=new T.Color(),banks=[]
 function batch(label,geo,mat,size){
   const mesh=new T.InstancedMesh(geo,mat,lifts.length*size)
   mesh.name='ARGOS / '+label
   mesh.count=0;mesh.frustumCulled=false
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
   mesh.setColorAt(0,tint)
   scene.add(mesh);banks.push(mesh)
   return mesh
 }
 const shell=batch('Puente de mando',new T.BoxGeometry(),
   new T.MeshStandardMaterial({metalness:.56,roughness:.46}),80)
 const tubes=batch('Actuadores',new T.CylinderGeometry(.5,.5,1,12),
   new T.MeshStandardMaterial({metalness:.72,roughness:.29}),24)
 const light=batch('Testigos de altura',new T.BoxGeometry(),new T.MeshBasicMaterial(),12)
 const frame=0x334552,seal=0x0c1720,steel=0xa6bcc7,brass=0xce7326
 const states=lifts.map(b=>({b,open:-1,y:-1}))
 function draw({b,open,y}){
   const live=y>.025,hub=live?0xff902a:0x58dccc
   function part(x,h,z,w,t,d,c,angle=0,mesh=shell){
     pose.position.set(b.x+x,h,b.z+z)
     pose.scale.set(w,t,d);pose.rotation.z=angle
     pose.updateMatrix()
     mesh.setMatrixAt(mesh.count,pose.matrix)
     mesh.setColorAt(mesh.count++,tint.setHex(c).multiplyScalar(mesh===light?1.84:1))
   }
   // Marco a ras del piso. Los dos postigos se recogen en el brocal.
   part(0,.004,0,1.29,.008,1.236,seal)
   for(const s of [-1,1]){
     part(.629*s,.012,0,.038,.014,1.23,steel)
     part(0,.012,.603*s,1.214,.014,.031,frame)
     if(open<.998){
       const w=.602*(1-open)
       part(s*(.605-w*.5),.011,0,w,.011,1.166,frame)
       part(s*(.605-w*.5),.018,.46,w,.004,.041,brass)
     }
     part(.451*s,.021,.605,.186,.01,.023,hub,0,light)
   }
   if(!live)return
   // Acabado superior a la cota de la planta, aun durante la subida.
   part(0,y-.077,0,1.23,.126,1.18,frame)
   part(0,y-.012,0,1.17,.024,1.133,seal)
   for(let i=-5;i<=5;i++)part(0,y-.006,i*.095,1.13,.012,.058,frame)
   part(0,y-.095,.593,1.19,.093,.015,seal)
   part(0,y-.084,.605,.33,.022,.013,hub,0,light)
   for(const s of [-1,1]){
     part(.557*s,y-.078,0,.108,.139,1.178,steel)
     part(.511*s,y-.088,.602,.094,.083,.022,frame)
     part(.511*s,y-.087,.617,.051,.042,.011,hub,0,light)
     for(let j=0;j<3;j++)
       part(s*(.242+.073*j),y-.092,.611,.042,.084,.013,brass,s*.427)
   }
   if(y<=.17)return
   // El vástago cromado queda encastrado entre collar y tablero.
   const span=y-.14,base=span*.39,rod=span*.73
   for(const s of [-1,1]){
     const x=s*.364
     const cylinder=(center,h,d,c)=>part(x,center,.153,d,h,d,c,0,tubes)
     cylinder(base*.5,base,.209,frame)
     cylinder(base+.5*(rod-base),rod-base,.154,0x6d8999)
     cylinder(rod+.5*(span-rod),span-rod,.098,steel)
     for(const h of [base*.19,base,rod]){
       cylinder(h,Math.min(.054,.08*span),h===rod?.174:.236,h===base?brass:seal)
     }
     part(x,span-.034,.153,.226,.068,.214,frame)
     part(s*.46,span*.5,-.39,.081,span,.104,frame)
     part(s*.46,span*.5,-.332,.032,span,.014,steel)
     // Cruceta trasera corrediza sin una pantalla opaca delante.
     const rear=span*.64
     part(0,span*.5,-.385+s*.029,Math.hypot(.91,rear),.041,.037,frame,s*Math.atan2(rear,.91))
     part(s*.46,span*.82,-.383,.124,.085,.141,brass)
   }
 }
 function update(){
   let dirty=false
   for(const item of states){
     const {b}=item,u=b.unit,open=T.MathUtils.clamp(b.open,0,1)
     const y=open&&u?T.MathUtils.clamp(u.y,0,b.deck)*(u.hp<=0?open:1):0
     if(item.open!==open||item.y!==y)dirty=true
     item.open=open;item.y=y
   }
   if(!dirty)return
   for(const m of banks)m.count=0
   for(const item of states)draw(item)
   for(const m of banks){
     m.visible=m.count>0
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
   }
 }
 update()
 return {update,dispose(){
   for(const m of banks){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose()}
 }}
}
