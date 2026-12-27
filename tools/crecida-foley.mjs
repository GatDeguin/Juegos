// Fuentes de efectos originales. Render de cinco tomas con variaciones de casco, cuero, agua y trueno.
import fs from 'node:fs'
import path from 'node:path'
import {seed} from '../src/crecida/trayecto.js'
const dir=path.resolve('qa/crecida/foley')
fs.mkdirSync(dir,{recursive:true})
const rate=48000,rand=seed(716),events=[]
function source(name,duration,make){
  const N=Math.floor(rate*duration),buf=Buffer.alloc(44+N*2)
  buf.write('RIFF');buf.writeUInt32LE(buf.length-8,4);buf.write('WAVEfmt ',8);buf.writeUInt32LE(16,16)
  for(const [p,x] of [[20,1],[22,1],[32,2],[34,16]])buf.writeUInt16LE(x,p)
  buf.writeUInt32LE(rate,24);buf.writeUInt32LE(rate*2,28);buf.write('data',36);buf.writeUInt32LE(N*2,40)
  let r1=0,r2=0,r3=0,r4=0
  const pcm=[]
  for(let i=0;i<N;i++){
    const n=rand()*2-1,t=i/rate
    r1+=(n-r1)*.37;r2+=(n-r2)*.13;r3+=(r2-r3)*.022;r4+=(r3-r4)*.009
    pcm.push(make(t,n,r1,r2,r3,r4)*Math.min(1,t*1700,(duration-t)*60))
  }
  let peak=pcm.reduce((p,n)=>Math.max(p,Math.abs(n)),0)
  pcm.forEach((n,i)=>buf.writeInt16LE(Math.round(26800*n/peak),44+i*2))
  fs.writeFileSync(path.join(dir,name+'.wav'),buf)
  events.push(name)
}
const {sin,exp}=Math
for(const [name,pitch] of [['tierra',1],['puente',1.45]]){
  source(name,.49,(t,n,a,b,c)=>{
    const hit=(x,f)=>x<0?0:exp(-x*29)*(sin(f*x+2.3*(1-exp(-x*158)))+.48*sin(f*1.53*x)+.22*sin(f*3.21*x))
    return (hit(t,525*pitch)+.55*hit(t-.016,948*pitch))*.52+exp(-t*34)*(.93*a+1.52*b+4*c)+
      (pitch===1?1.5*b*exp(-t*16):.42*exp(-t*14)*sin(701*t))
  })
}
source('agua',.62,(t,n,a,b,c)=> (n*.085+a*.85+b+1.1*c)*exp(-t*6.7)*(.55+.29*sin(t*54)+.18*sin(t*84))+
 .19*sin(1310*t+3396*t*t)*exp(-t*15))
source('bufido',1.1,(t,n,a,b,c,d)=> (1+.52*sin(148*t+17*sin(t*4)))*(.14*b+.9*c+d)*exp(-t*4)*Math.min(1,t*20))
source('trueno',6.2,(t,n,a,b,c,d)=>((2*d+c)*(.72+.17*sin(9*t)+.14*sin(14*t))+.2*b*exp(-t*1.68))*
 (exp(-t*.63)+.71*exp(-Math.abs(t-1.3)*2.1)+.22*exp(-Math.abs(t-3.1)*4.7))*(1-exp(-t*28)))
fs.writeFileSync(path.join(dir,'lote.txt'),events.map(k=>path.join(dir,k+'.wav')+'\t'+path.join(dir,k+'-mix.wav')).join('\r\n')+
 '\r\n<CONFIG\r\n SRATE 24000\r\n NCH 1\r\n>\r\n')
fs.writeFileSync(path.join(dir,'Crecida.wsources'),`<?xml version="1.0" encoding="UTF-8"?>\n<ExternalSourcesList SchemaVersion="1" Root="${dir}">\n`+
  events.map(k=>` <Source Path="${k}-mix.wav" Conversion="PCM As Input"/>`).join('\n')+'\n</ExternalSourcesList>')
