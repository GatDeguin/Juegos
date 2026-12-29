// Mide la goma de la zapatilla ya deformada, no la altura del hueso del tobillo.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Esqueleto,perfilSuela,geoCuerpo,aVector} from '../src/tercer-toque/src/cuerpo.js'
const archivo=id=>readFileSync(new URL('../src/tercer-toque/datos/'+id,import.meta.url))
const poses=JSON.parse(archivo('poses.json')),bones=JSON.parse(archivo('huesos.json'))
const tipos={uint8:Uint8Array,int8:Int8Array,uint16:Uint16Array,uint32:Uint32Array,float32:Float32Array}
let max=0,total=0
for(const nombre of ['m1','m2','m3','m4','f1','f2','f3','pov']){
  const entrada=gunzipSync(archivo('g_'+nombre+'.bin.gz'))
  const n=entrada.readUInt32LE(0),cab=JSON.parse(entrada.subarray(4,4+n)),b={}
  for(const [k,[a,c,t]] of Object.entries(cab.b))b[k]=new tipos[t](entrada.buffer,entrada.byteOffset+4+n+a,c)
  const sk=new Esqueleto(bones,cab.meta),geo=geoCuerpo({meta:cab.meta,b})
  const {position:p,aM,skinIndex:ix,skinWeight:peso}=geo.attributes
  sk.perfil=perfilSuela(geo,sk)
  const goma=[]
  for(let i=0;i<p.count;i++)if(aM.getX(i)===7)goma.push(i)
  for(const ang of [0,1,4,8,12,15,20,24,29,33,40,45,52]){
    const v=aVector(poses.base,aVector(poses.parado))
    v[56]=v[61]=ang
    sk.pose(v)
    const apoyo=[Infinity,Infinity]
    for(const i of goma){
      const lado=p.getX(i)>0?0:1,m=sk.mat
      let z=0
      for(let j=0;j<4;j++){
        const k=ix.getComponent(i,j)*16
        z+=peso.getComponent(i,j)*(m[k+2]*p.getX(i)+m[k+6]*p.getY(i)+m[k+10]*p.getZ(i)+m[k+14])
      }
      apoyo[lado]=Math.min(z,apoyo[lado])
    }
    for(const z of apoyo){
      assert.ok(Math.abs(z)<.001,nombre+' a '+ang+' grados queda a '+z+' m')
      max=Math.max(max,Math.abs(z))
      total++
    }
  }
}
console.log(total,'apoyos en piso plano. Máxima diferencia en mm',max*1000)
