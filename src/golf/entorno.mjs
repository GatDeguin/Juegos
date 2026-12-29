import * as T from 'three'
import {st} from './estado.mjs'

// Captura local para los materiales PBR. La cámara de juego ya tiene
// el mapa de sombras del campo. Reutilizarlo durante las seis vistas.
export function environment(api,hidden){
 const {renderer:r,scene}=api,sky=scene.environment
 const target=new T.WebGLCubeRenderTarget(st.quality==='low'?64:128,{type:T.HalfFloatType,generateMipmaps:false})
 const rig=new T.CubeCamera(.5,30000,target),filter=new T.PMREMGenerator(r)
 rig.coordinateSystem=r.coordinateSystem
 rig.updateCoordinateSystem()
 let face=0,hole=-1,map=null,failed=false
 function draw(){
  const camera=rig.children[face]
  const prev=r.getRenderTarget(),side=r.getActiveCubeFace(),level=r.getActiveMipmapLevel()
  const auto=r.shadowMap.autoUpdate,xr=r.xr.enabled,env=scene.environment
  const off=hidden.filter(o=>o?.visible)
  try{
   for(const o of off)o.visible=false
   // El cielo ilumina la sonda. Usar la captura anterior como luz aquí
   // acumularía el tinte del pasto en cada cambio de posición.
   scene.environment=sky
   r.shadowMap.autoUpdate=false
   r.xr.enabled=false
   r.setRenderTarget(target,face)
   r.render(scene,camera)
   face++
  }finally{
   r.setRenderTarget(prev,side,level)
   r.xr.enabled=xr
   r.shadowMap.autoUpdate=auto
   scene.environment=env
   for(const o of off)o.visible=true
  }
 }
 return {
  refresh(){
   const a=api.A
   if(failed||!api.sun.shadow.map||!['intro','settle','address'].includes(a.state))return
   const {x,y,z}=a.ball,p=rig.position
   if(hole!==a.hole||(p.x-x)**2+(p.z-z)**2>100||Math.abs(p.y-y-1.7)>1.6){
    if(hole!==a.hole)scene.environment=sky
    hole=a.hole
    p.set(x,api.height(x,z)+1.7,z)
    rig.updateMatrixWorld(true)
    face=0
   }
   if(face>6)return
   try{
    if(face<6)draw()
    else{
     map=filter.fromCubemap(target.texture,map)
     scene.environment=map.texture
     face++
    }
   }catch(err){
    failed=true
    scene.environment=sky
    console.warn('Golf · Reflejo local',err)
   }
  },
  dispose(){
   scene.environment=sky
   map?.dispose()
   target.dispose()
   filter.dispose()
  }
 }
}
