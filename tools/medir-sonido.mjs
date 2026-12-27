// Observador exclusivo de prueba. Sin cambiar volumen ni reanudar contextos.
// Deriva cada conexión final hacia un analizador en paralelo sin salida.
export function medirSonido(){
 const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect
 const data=[],taps=new Map(),meters=new Map()
 window.__audioPrueba={data,primero:null}
 function mark(){
  if(window.__audioPrueba.primero===null)window.__audioPrueba.primero=Math.round(performance.now())
 }
 for(const k of ['pointerdown','keydown','touchend'])window.addEventListener(k,mark,{capture:true,once:true})
 AudioNode.prototype.connect=function(dest,output=0){
  const r=Reflect.apply(connect,this,arguments),ctx=this.context
  if(dest===ctx.destination&&ctx instanceof AudioContext){
   if(!meters.has(ctx)){
    const tap=ctx.createAnalyser(),info={estados:[ctx.state],pico:0,muestras:0,inicio:null,ultimo:null}
    tap.fftSize=4096
    meters.set(ctx,tap);data.push(info)
    ctx.addEventListener('statechange',()=>info.estados.push(ctx.state))
    const buf=new Float32Array(tap.fftSize)
    const timer=setInterval(()=>{
     if(ctx.state==='closed')return clearInterval(timer)
     if(ctx.state!=='running')return
     tap.getFloatTimeDomainData(buf)
     let peak=0
     for(const x of buf)peak=Math.max(peak,Math.abs(x))
     if(peak>.00005){
      info.muestras++
      const t=Math.round(performance.now())
      info.inicio??=t;info.ultimo=t
      info.pico=Math.max(+peak.toFixed(6),info.pico)
     }
    },45)
   }
   const tap=meters.get(ctx)
   connect.call(this,tap,output)
   taps.set(this,tap)
  }
  return r
 }
 AudioNode.prototype.disconnect=function(dest){
  const r=Reflect.apply(disconnect,this,arguments)
  if(taps.has(this)&&(arguments.length===0||typeof dest==='number'||dest===this.context.destination)){
   if(dest===this.context.destination)disconnect.call(this,taps.get(this))
   taps.delete(this)
  }
  return r
 }
}
