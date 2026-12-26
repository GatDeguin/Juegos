// Ninguna superficie de esta prueba se rasteriza. El único dato de cámara
// es un píxel húmedo. Debe reflejar el triángulo más cercano fuera de vista.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage()
  const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
    import * as T from 'three'
    import {makeRayTracer} from './src/desnivel/ray-tracing.js'
    import {riderRig} from './src/desnivel/ray-rider.js'
    window.test=()=>{
      const renderer=new T.WebGLRenderer()
      const camera=new T.OrthographicCamera(-1,1,1,-1,0,1),group=new T.Group()
      const mat=new T.MeshBasicMaterial()
      for(let i=0;i<12;i++){
        const wall=new T.PlaneGeometry(5,5).rotateX(Math.PI/2)
        wall.translate(i>1?i*3:0,3+i,-5-i)
        const tint=new Float32Array(12)
        for(let j=0;j<4;j++)tint[3*j+Number(i>0)]=1
        wall.setAttribute('color',new T.BufferAttribute(tint,3))
        group.add(new T.Mesh(wall,mat))
      }
      group.children.reverse()
      const rig=riderRig()
      for(const point of rig.value)point.set(200,200,200)
      const world={batches:[group],mats:{wall:{},tiles:{},road:{},wood:{},stone:{},plain:mat},trace:{value:false},rig}
      const pixel=new T.DataTexture(new Float32Array([.5,.5,.5,1.54]),1,1,T.RGBAFormat,T.FloatType)
      pixel.needsUpdate=true
      const shift={value:0}
      const u={px:{value:new T.Vector2(1,1)},eyeToWorld:{value:new T.Matrix4()},
        sunlight:{value:new T.Vector3(0,1,0)},grit:{value:pixel},shift}
      const tracer=makeRayTracer(renderer,new T.PlaneGeometry(2,2),
        'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        'varying vec2 v;uniform vec2 px;uniform mat4 eyeToWorld;uniform vec3 sunlight;uniform sampler2D beauty;uniform float shift;vec3 eye(vec2 uv){return vec3(shift,-1.,-1.);}vec3 surfaceNormal(vec2 uv,vec3 p){return vec3(0.,1.,0.);}',
        u,{value:pixel},{matrix:new T.Matrix4()},world)
      tracer.resize(2,2,true)
      const draw=()=>{
        tracer.render(camera)
        const result=new Uint16Array(4)
        renderer.readRenderTargetPixels(renderer.getRenderTarget(),0,0,1,1,result)
        return Array.from(result,x=>T.DataUtils.fromHalfFloat(x))
      }
      const near=draw()
      shift.value=-2
      const miss=draw()
      shift.value=0
      // El casco pertenece al volumen que rodea la cadera del ciclista.
      rig.value[6].set(.59,.18,-2.464)
      rig.value[7].set(.26,.45,-2.464)
      rig.value[8].set(0,.5,-2.464)
      const helmet=draw()
      renderer.setRenderTarget(null)
      tracer.resize(2,2,false)
      return {near,miss,helmet,disabled:!world.trace.value&&!tracer.rayMap.value}
    }
  `},bundle:true,write:false}).outputFiles[0].text
  await p.addScriptTag({content:code})
  const {near,miss,helmet,disabled}=await p.evaluate(()=>window.test())
  console.log({near,miss,helmet,disabled})
  assert.ok(near[0]>.18&&near[1]<.01&&near[3]===1)
  assert.deepEqual(miss,[0,0,0,0])
  assert.ok(helmet[2]>.35&&helmet[3]===1)
  assert.ok(disabled)
}finally{await browser.close()}
