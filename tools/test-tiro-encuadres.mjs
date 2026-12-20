// Reproduce la matriz del informe 89ec65e con el módulo de cámara que usa el juego.
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import fs from 'node:fs'
const js=buildSync({
 stdin:{contents:`export {matchFrame,opticalCamera} from './src/tiro-foto.js'
 export {setPiece} from './src/tiro-lectura.js'
 export {situation} from './src/tiro-partido.js'
 export {Vector3,PerspectiveCamera} from 'three'`,resolveDir:process.cwd()},
 alias:{three:'three-tenis'},bundle:true,platform:'node',format:'esm',write:false
}).outputFiles[0]
const {Vector3,PerspectiveCamera,situation,setPiece,matchFrame,opticalCamera}=await import('data:text/javascript;base64,'+Buffer.from(js.contents).toString('base64'))
const V=(...a)=>new Vector3(...a)
const matrix=[]
for(const kind of ['libre','larga','lateral','penal','pase','centro','corner']){
 for(const side of [1,2]){
  const play=situation(kind,side)
  const spots=[play.spot||{x:6*play.side,z:21}]
  if(kind==='libre'){
   for(const tier of ['facil','normal','crack'])for(let i=1;i<=12;i++)spots.push(setPiece(kind,i,0,tier,play.side))
  }else if(['larga','lateral'].includes(kind)){
   for(let i=1;i<=6;i++)spots.push(setPiece(kind,i,0,'normal',play.side))
  }
  for(const {x,z} of spots){
  const B=V(x,0,z),f=V(-x,0,(play.wide?play.depth:0)-z).normalize(),r=V(-f.z,0,f.x)
  for(const sign of [-1,1])for(const [w,h] of [[1920,1080],[1280,960],[1024,1024],[414,896]]){
   const lane=r.clone().multiplyScalar(sign)
   const runner=B.clone().addScaledVector(f,-2.3).addScaledVector(lane,-1.25).setY(.92)
   const source=new PerspectiveCamera(40,w/h,.03,250)
   for(const cameraName of ['vuelo','banda','altura']){
    const ball={position:B.clone().multiplyScalar(.52).setY(2.6)}
    const {camera}=opticalCamera(cameraName,source,ball.position,ball,{B,f,lane,r,sign},{J:{pel:runner}},3.66)
    const pos=camera.position
    assert.ok(Math.abs(pos.x)<37&&pos.z>=-4.6,[kind,cameraName,pos.toArray()].join(' '))
    const p=ball.position.clone().project(camera)
    assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1,[kind,cameraName,p.toArray()].join(' '))
   }
   for(const type of ['cabecera','frontal']){
    const shot={B,f,lane,r}
    const check=(ball,setup)=>{
     const res=matchFrame(type,w/h,shot,runner,ball,3.66)
     const camera=new PerspectiveCamera(res.fov,w/h,.026,240)
     camera.position.copy(res.position);camera.lookAt(res.target);camera.updateMatrixWorld(true)
     const points=[ball,V(-3.66,0,0),V(3.66,0,0),V(-3.66,2.44,0),V(3.66,2.44,0)]
     if(setup)points.push(runner.clone().setY(0),runner.clone().setY(1.96))
     const depth=Math.min(...points.map(a=>-a.clone().applyMatrix4(camera.matrixWorldInverse).z))
     const edge=Math.max(...points.map(a=>{const p=a.clone().project(camera);return Math.max(Math.abs(p.x),Math.abs(p.y))}))
     const row=[kind+' '+x.toFixed(2)+'/'+z.toFixed(2),side,sign,w+'x'+h,type,res.fov.toFixed(3),depth.toFixed(3),edge.toFixed(4)]
     assert.ok(depth>0&&edge<1&&res.fov<110,JSON.stringify(row))
     assert.ok(Math.abs(camera.position.x)<40.8&&camera.position.z> -7.8,JSON.stringify(row))
     if(setup)matrix.push(row)
    }
    check(B.clone().setY(.11),true)
    if(play.wide)check(V(1.6,1.5,play.depth),false)
   }
  }
 }
 }
}
assert.equal(matrix.length,1760)
fs.mkdirSync('qa',{recursive:true})
fs.writeFileSync('qa/tiro-encuadres.csv',['jugada;lado;pie;formato;vista;fov;profundidad_min;limite',...matrix.map(row=>row.join(';'))].join('\n'))
console.log('Tiro Libre · 1760 encuadres iniciales y 96 de recepción, más 2640 vistas de vuelo, banda y altura dentro de los límites de cámara')
