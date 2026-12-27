// Verificar las matrices que llegan al render, incluidas las de celebración.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:960,height:540},offline:true})
 const errores=[]
 p.on('pageerror',e=>errores.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errores.push(m.text().slice(0,300))})
 await p.goto(pathToFileURL(process.argv[2]||'docs/Tercer-Toque.html').href)
 await p.waitForFunction(()=>window.__listo,null,{timeout:100000})
 await p.evaluate(()=>{TT.r.setAnimationLoop(null);TT.J.ctl='mouse'})
 for(const sede of ['galpon','playa','terraza','estadio']){
  const dato=await p.evaluate(async sede=>{
   await TT.jugar(sede,{semilla:1})
   const {pub}=TT.J.mundo, butacas=new Map()
   let mirando=1,desajuste=0,malSentados=0
   for(const {im,g,t} of pub.L){
    const {position,iA}=g.attributes
    const m=im.instanceMatrix.array
    // Los cinco modelos sentados tienen los pies por delante de la cadera.
    let pie=Infinity,maxY=-Infinity
    for(let v=0;v<position.count;v++){
     pie=Math.min(pie,position.getZ(v))
     if(position.getZ(v)<.2)maxY=Math.max(maxY,position.getY(v))
    }
    for(let j=0;j<im.count;j++){
     const k=16*j,x=m[k+12],y=m[k+13],z=m[k+14]+pie*m[k+10]
     const cos=-(m[k+4]*x+m[k+5]*y)/Math.hypot(x,y)/m[k+10]
     mirando=Math.min(mirando,cos)
     const sentado=iA.getW(j)>.5
     if(sentado!==(maxY>.395)||sentado&&['playa','terraza'].includes(sede))malSentados++
     const key=x+' '+y
     if(!butacas.has(key))butacas.set(key,[])
     butacas.get(key)[t]=z
     if(sede==='galpon'){
      const f=Math.round((Math.abs(x)-8.45+(sentado?.02:.42))/.78)
      desajuste=Math.max(desajuste,Math.abs(z-(.06+.40*f)))
     }
    }
   }
   for(const par of butacas.values()){
    if(!par.every(Number.isFinite)||par.length!==2)throw Error('Butaca sin continuidad')
    desajuste=Math.max(desajuste,Math.abs(par[1]-par[0]))
   }
   return {n:butacas.size,mirando,desajuste,malSentados}
  },sede)
  console.log(sede,dato)
  assert.ok(dato.n>5&&dato.mirando>0)
  assert.equal(dato.malSentados,0)
  assert.ok(dato.desajuste<.065)
 }
 assert.deepEqual(errores,[])
}finally{await b.close()}

// Bloqueo doble con la armadora justo detrás del rematador en la toma lateral.
import {proyectar} from '../src/tercer-toque/src/repeticion.js'
const f={t:1,c:[[2.19,-1.12,.60],[-3,-6,0],[3.01,-5.99,0],[-2.9,-2.4,0],[2.92,-2.41,0],[.69,-1.39,0],[-.27,7.1,0],[2.51,5.89,0],[-3.03,5.89,0],[2.94,.43,.60],[-2.94,2.35,0],[2.24,.43,.60]],b:[2.227,.2956,2.818]}
const g=[{...f,t:0,toque:{kind:'arm'}},{...f,t:.90,toque:{yo:true,kind:'remate'}},f]
const gap=([x,y])=>{
 const [j,,,,,vera]=f.c
 const dx=j[0]-x,dy=j[1]-y
 return Math.abs(dx*(vera[1]-y)-dy*(vera[0]-x))/Math.hypot(dx,dy)
}
for(const film of [g,g.slice(0,2)]){
 const view=proyectar(film)
 assert.equal(view.impacto,.9)
 assert.ok(gap(view.desde)>.55)
}
