import * as T from 'three'

// Local reflection across the tangent at the waterline. Only the rider, board
// and lights use layer 1. Surface ripples perturb this projection in the water shader.
export function reflection(renderer,scene,rig,lights){
 const target=new T.WebGLRenderTarget(384,240)
 target.texture.name='BRAVA · reflejo'
 const mirror=new T.PerspectiveCamera()
 const matrix=new T.Matrix4(),normal=new T.Vector3(),focus=new T.Vector3()
 const color=new T.Color()
 rig.traverse(part=>part.layers.enable(1))
 lights.forEach(light=>light.layers.enable(1))
 mirror.layers.set(1)
 function draw(camera,s,water){
   normal.set(-.134*Math.max(0,s.x+1.75),1,0).normalize()
   const planeY=water+normal.x/normal.y*s.x
   mirror.position.copy(camera.position)
   mirror.position.y-=planeY
   mirror.position.reflect(normal)
   mirror.position.y+=planeY
   camera.getWorldDirection(focus).reflect(normal).add(mirror.position)
   mirror.up.set(0,1,0).applyQuaternion(camera.quaternion).reflect(normal)
   mirror.lookAt(focus)
   mirror.projectionMatrix.copy(camera.projectionMatrix)
   mirror.updateMatrixWorld()
   matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   const alpha=renderer.getClearAlpha()
   renderer.getClearColor(color)
   renderer.setClearColor(0,0)
   const previous=renderer.getRenderTarget()
   renderer.setRenderTarget(target)
   renderer.render(scene,mirror)
   renderer.setRenderTarget(previous)
   renderer.setClearColor(color,alpha)
 }
 return {texture:target.texture,matrix,draw}
}
