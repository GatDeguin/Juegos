// Medición anatómica independiente de la convención interna de la mano.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Esqueleto,aVector,sub,dot,cruz,nz,esc} from '../src/tercer-toque/src/cuerpo.js'

const archivo=id=>readFileSync(new URL('../src/tercer-toque/datos/'+id,import.meta.url))
const poses=JSON.parse(archivo('poses.json')),bones=JSON.parse(archivo('huesos.json'))
let total=0,min=1
for(const nombre of ['m1','m2','m3','m4','f1','f2','f3','pov']){
  const entrada=gunzipSync(archivo('g_'+nombre+'.bin.gz'))
  const n=entrada.readUInt32LE(0),cab=JSON.parse(entrada.subarray(4,4+n))
  const sk=new Esqueleto(bones,cab.meta)
  for(const nombrePose of ['bloqueo','rem_golpe','armado','parado','planch','recep','saque']){
    const pose=poses[nombrePose],v=aVector(pose,aVector(poses.parado))
    sk.pose(v)
    const cual=(k,s)=>sk.hueso(k+'.'+s)
    for(const s of 'LR'){
      const signo=s==='L'?1:-1,mu=cual('wrist',s)
      const eje=nz(sub(cual('finger3-1',s),mu))
      const ancho=nz(sub(cual('finger2-1',s),cual('finger5-1',s)))
      const palma=esc(nz(cruz(eje,ancho)),signo)
      const [x,y,z]=pose['hand'+s].palm
      const d=dot(palma,nz([-x,-y,z]))
      min=Math.min(min,d)
      assert.ok(d>.5,nombre+' '+nombrePose+' '+s+' orientación '+d)
      if(nombrePose==='bloqueo'){
        assert.ok((mu[0]-cual('finger1-3',s)[0])*signo>.04)
        assert.ok((cual('finger5-3',s)[0]-mu[0])*signo>.04)
      }
      if(nombrePose==='parado'){
        const ab=cual('finger3-3',s)
        const c=v.slice();c[s==='L'?26:46]+=19
        sk.pose(c)
        assert.ok(dot(palma,sub(cual('finger3-3',s),ab))>.01)
        sk.pose(v)
      }
      total++
    }
  }
}
console.log(total,'manos verificadas. Alineación mínima',min)
