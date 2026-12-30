import {takes} from './audio-takes.js'

// No se requiere fetch, servidor ni otro contexto para el fichero portátil.
// El ataque y la cola tienen relojes separados del paso de la simulación.
export function recordings(ctx,{gain,pan,filter,random}){
  const bank={},errors=[]
  const ready=Promise.all(Object.entries(takes).map(async ([name,mp3])=>{
    try{
      let bytes
      if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(mp3)
      else{
        const raw=atob(mp3)
        bytes=new Uint8Array(raw.length)
        for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      }
      bank[name]=await ctx.decodeAudioData(bytes.buffer)
    }catch{errors.push(name)}
  }))
  function one(name,out,t,side,level,speed=1,hz=16000,span=1.5){
    const buffer=bank[name]
    if(!buffer||!level)return
    const s=ctx.createBufferSource(),amp=gain(level,out)
    s.buffer=buffer
    const rate=speed*(.964+.068*random())
    s.playbackRate.value=rate
    const color=filter('lowpass',Math.min(hz,ctx.sampleRate*.44),-3)
    if(side)s.connect(color).connect(pan(side)).connect(amp)
    else s.connect(color).connect(amp)
    const d=Math.min(span,buffer.duration/rate)
    amp.gain.setValueAtTime(level,t+d*.51)
    amp.gain.exponentialRampToValueAtTime(.00004,t+d)
    s.start(t);s.stop(t+d+.004)
  }
  function muzzle(out,t,side,weapon,pitch){
    const heavy=weapon===2,auto=weapon===1
    one(heavy?'cannon':'crack',out,t,side,heavy?.71:auto?.395:.62,
      pitch*(heavy?.89:auto?1.36:1),auto?11900:15900,heavy?1.19:auto?.167:.61)
    one(heavy?'latch':'slide',out,t+(heavy?.263:auto?.027:.047),side+.12,
      heavy?.28:auto?.124:.183,heavy?.79:auto?1.38:1.09,10130,.197)
  }
  return {ready,bank,errors,one,muzzle}
}
