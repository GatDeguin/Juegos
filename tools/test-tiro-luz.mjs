import {buildSync} from 'esbuild'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three-tenis'
import {RGBELoader} from 'three-tenis/addons/loaders/RGBELoader.js'
const code=buildSync({entryPoints:['src/tiro-luz.js'],bundle:true,format:'esm',platform:'node',write:false,alias:{three:'three-tenis'}}).outputFiles[0].contents
const {meterSky}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
for(const [file,day] of [['kloofendal_48d_partly_cloudy_puresky',1],['belfast_sunset_puresky',.4],['kloppenheim_02_puresky',0]]){
 const samples=[]
 for(const size of [1,2]){
  const buffer=fs.readFileSync('docs/tenis/'+file+'_'+size+'k.hdr')
  const image=new RGBELoader().parse(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength))
  const cloud={...image,data:image.data.slice()}
  const {sun,mean,sky,direct,harmonics,field}=meterSky({image},day)
  assert(Math.abs(sun.length()-1)<1e-5&&sun.y>0)
  assert.ok([...sky.toArray(),...direct.toArray()].every(Number.isFinite))
  const read=v=>harmonics.getIrradianceAt(v,new T.Vector3())
  const up=read(new T.Vector3(0,1,0)),down=read(new T.Vector3(0,-1,0))
  assert.ok(up.length()>down.length()&&up.length()<8)
  assert.equal(field.length,17*17*4)
  const openAt=(x,z)=>field[(z*17+x)*4+3]
  assert(openAt(8,12)>openAt(8,2)&&openAt(8,12)>openAt(0,12),'sombra de la tribuna')
  const storm=meterSky({image:cloud},day,1)
  assert(storm.sun.angleTo(sun)<1e-6,'la nube no debe desplazar el sol')
  assert(storm.harmonics.coefficients.every(v=>v.toArray().every(Number.isFinite)))
  assert.notDeepEqual(storm.harmonics.coefficients,harmonics.coefficients)
  const peak=data=>{
    let high=0
    for(let i=1;i<data.length/2;i+=4)high=Math.max(high,data[i])
    return T.DataUtils.fromHalfFloat(high)
  }
  assert(peak(cloud.data)<peak(image.data),'reducción de altas luces HDR')
  samples.push({sun,up,mean,field,storm})
 }
 const [a,b]=samples,angle=T.MathUtils.radToDeg(a.sun.angleTo(b.sun))
 console.log(file,'Δ sol',angle.toFixed(3),'° · Δ irradiancia',a.up.distanceTo(b.up).toFixed(3),'· altura',T.MathUtils.radToDeg(Math.asin(a.sun.y)).toFixed(1))
 assert(Math.max(...a.field.map((v,i)=>Math.abs(v-b.field[i])))<6,'irradiancia local según la resolución')
 assert(Math.max(...a.storm.field.map((v,i)=>Math.abs(v-b.storm.field[i])))<6,'irradiancia bajo lluvia')
 assert(angle<1&&a.up.distanceTo(b.up)<.1)
 assert(Math.abs(a.mean/b.mean-1)<.02)
}
