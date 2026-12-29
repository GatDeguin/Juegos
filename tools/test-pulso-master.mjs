// Render the production effects, music, dialogue and master entirely in
// memory. No audio devices, screenshots, recordings or saved user data.
// node tools/test-pulso-master.mjs [--all] [--listen]
import {chromium} from 'playwright'
import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const listen=process.argv.includes('--listen'),all=process.argv.includes('--all')
const html=readFileSync('docs/Pulso.html','utf8'),at=html.indexOf('CHAPTERS=[{"no":0')
const scenes=JSON.parse(html.slice(at+9,html.indexOf(']}]',at)+3))
const clips=scenes.flatMap(s=>s.lines.map((l,j)=>({key:s.no+'.'+j,who:l.who,audio:l.audio})))
const fx=buildSync({stdin:{contents:`export * from './src/puerto/sound.js';export * from './src/puerto/club-theme.js'`,resolveDir:process.cwd()},
  format:'iife',globalName:'JuegosTV',bundle:true,write:false}).outputFiles[0].text
const code=readFileSync('src/base/pu.js','utf8')
const graph=code.slice(code.indexOf('  var jo = (i)'),code.indexOf('  var Y = hd()'))
const bank=readFileSync('src/props/pulso-fx.mp3').toString('base64')
const music=readFileSync('src/props/pulso-club.ogg').toString('base64')
const browser=await chromium.launch({channel:'chrome',args:['--mute-audio','--disable-gpu']})
try{
  const p=await browser.newPage({offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.addScriptTag({content:fx+';const PULSO_CLUB='+JSON.stringify(music)+',PULSO_FX='+JSON.stringify(bank)+',Y={harbor:false};'+graph+';window.Mixer=qc;'})
  const results=await p.evaluate(async({listen,clips,all})=>{
    const db=x=>+Math.max(-120,20*Math.log10(x)).toFixed(2)
    function analyse(buf,start=0,end=buf.duration){
      const l=buf.getChannelData(0),r=buf.getChannelData(buf.numberOfChannels-1)
      const a=Math.round(start*buf.sampleRate),b=Math.round(end*buf.sampleRate)
      let peak=0,L=0,R=0,M=0,active=0,n=0
      const hop=Math.round(buf.sampleRate*.02)
      for(let i=a;i<b;i+=hop){
        const last=Math.min(i+hop,b)
        let block=0
        for(let j=i;j<last;j++){
          peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
          L+=l[j]*l[j];R+=r[j]*r[j]
          block+=.25*(l[j]+r[j])**2
        }
        M+=block
        if(block>(last-i)*.00004){n+=last-i;active+=block}
      }
      const rms=Math.sqrt(.5*(L+R)/(b-a))
      return {peak:db(peak),avg:db(rms),mono:db(Math.sqrt(M/(b-a))),speech:db(Math.sqrt(active/Math.max(1,n))),crest:db(peak/(rms||1))}
    }
    // Test intersample peaks at 4x with a windowed sinc reconstruction
    // around loud samples. This is a stress estimate, not a calibrated meter.
    function overs(buf){
      let peak=0
      const taps=Array.from({length:4},(_,phase)=>Array.from({length:24},(_,i)=>{
        const x=Math.PI*(i-11-phase/4)
        return x===0?1:Math.sin(x)/x*(.5+.5*Math.cos(x/12))
      }))
      for(let i=0;i<2;i++){
        const p=buf.getChannelData(i)
        for(let j=11;j<p.length-12;j++)if(Math.abs(p[j])>.35){
          for(const c of taps){
            let y=0
            for(let k=0;k<24;k++)y+=p[j+k-11]*c[k]
            peak=Math.max(peak,Math.abs(y))
          }
        }
      }
      return db(peak)
    }
    const rate=48000,decoder=new OfflineAudioContext(1,1,rate)
    const voices={},profile={}
    for(const item of clips){
      const raw=Uint8Array.from(atob(item.audio.split(',')[1]),x=>x.charCodeAt(0))
      const clip=await decoder.decodeAudioData(raw.buffer)
      if(['0.0','0.1','0.5','3.0','4.1'].includes(item.key))voices[item.key]=clip
      if(!all&&item.key!=='0.0'&&item.key!=='0.1')continue
      const c=new OfflineAudioContext(2,clip.length+4800,rate)
      const f=JuegosTV.ringMaster({ctx:c,bus(out,gain=1){const n=c.createGain();n.gain.value=gain;n.connect(out);return n}})
      f.master.gain.value=.75;f.voiceLevel.gain.value=.92
      const read=c.createBufferSource()
      read.buffer=clip;read.connect(f.speak);read.start()
      const before=analyse(clip),after=analyse(await c.startRendering())
      ;(profile[item.who]??=[]).push([item.key,before.speech,after.speech,after.peak])
    }
    const speech={}
    for(const [who,rows] of Object.entries(profile)){
      const metric=i=>{
        const a=rows.map(r=>r[i]).sort((a,b)=>a-b)
        return [a[0],a[a.length>>1],a.at(-1)]
      }
      speech[who]={n:rows.length,before:metric(1),after:metric(2),peak:metric(3)}
    }
    async function mix(hz,mode){
      const maximum=mode==='max',mute=mode==='mute',solo=mode==='solo'
      let seed=3531
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
      const c=new OfflineAudioContext(2,Math.ceil(hz*10.9),hz)
      const m=new Mixer(c),g=m.club
      clearInterval(m.pollId)
      await Promise.all([g.ready,m.theme.ready])
      if(!g.bank||!m.theme.playing)throw Error('club bank')
      const master=mute?0:maximum?1:.75,fx=maximum?1:.85,music=maximum?1:.5
      function talk(key){
        const a=c.createBufferSource()
        a.buffer=voices[key];a.connect(m.speak)
        a.start(c.currentTime)
      }
      m.mix(master,solo?0:music*.23,solo?0:fx*.4)
      m.voiceLevel.gain.value=maximum?1:.92
      m.scene('film',0)
      const render=c.suspend(.22),done=c.startRendering()
      await render
      async function advance(t){
        const mark=c.suspend(t)
        await c.resume();await mark
      }
      talk('0.0')
      await advance(2)
      talk('0.5')
      await advance(4.78)
      m.scene('fight',.87)
      m.mix(master,solo?0:music,solo?0:fx)
      g.audience({mode:'campaign',rival:maximum?17:4,grada:{cleared:maximum?17:4,wins:maximum?17:4}},true)
      // Offline rendering has no interactive clock callback. Advance only
      // the soundtrack scheduler, with the production cue times and layers.
      function tick(){
        const a=m.ctx
        m.ctx=new Proxy(a,{get(o,k){
          if(k==='state')return 'running'
          const v=o[k]
          return typeof v==='function'?v.bind(o):v
        }})
        m.clock()
        m.ctx=a
      }
      let i=0
      function strike(type){
        const side=++i%2?1:-1,body=type==='body'
        g.contact('boxing',.5+.14*side,type==='guard'?'block':type==='contra'?'counter':'land',
          {side,frame:i*12,technique:body?512:1024,high:!body,force:1.26,square:.92,zone:body?'body':type==='guard'?'glove':'head',
           contact:type==='guard'?'guard':'clean',impulse:maximum?18:15.1,speed:4.7,normalSpeed:4.2,direction:[side*.21,0,1]})
      }
      for(let t=0;t<114;t++){
        await advance(4.8+t*.05)
        tick()
        if(!t)m.event('bell',1,1)
        if(t===23||t===84)strike('guard')
        if(t===32||t===64||t===76)strike('body')
        if(t===40||t===71||t===81)strike('contra')
        if(t===89){m.event('down',1,1);g.canvas(false,1,.3)}
        if(t===43){m.voiceFocus(true);talk('0.0')}
        if(t===75)m.voiceFocus(false)
        if(t===91)m.event('warn',0,1)
        if(t===100)m.event('bell',1,-1)
        if(maximum&&t>=68&&t<=93&&t%3===0){strike('contra');strike('body');g.cheer(c.currentTime+.01,1)}
      }
      await c.resume()
      return done
    }
    const totals=[]
    for(const hz of listen?[44100]:[44100,48000]){
      for(const mode of listen?['default']:['default','max','mute','solo']){
        const buf=await mix(hz,mode)
        const row={mode,hz,total:analyse(buf),voice:analyse(buf,.27,1.47),fight:analyse(buf,4.8,10.45),estimate:overs(buf)}
        totals.push(row)
        if(listen){
          const pcm=new Int16Array(buf.length*2)
          for(let ch=0;ch<2;ch++){
            const p=buf.getChannelData(ch)
            for(let i=0;i<p.length;i++)pcm[i*2+ch]=Math.round(p[i]*32767)
          }
          const raw=new Uint8Array(pcm.buffer),chunks=[]
          for(let i=0;i<raw.length;i+=24576)chunks.push(btoa(String.fromCharCode(...raw.subarray(i,i+24576))))
          return {speech,totals,pcm:chunks.join('')}
        }
      }
    }
    return {speech,totals}
  },{listen,clips:all?clips:clips.filter(c=>c.key.startsWith('0.')),all})
  assert.deepEqual(errors,[])
  if(listen){
    const pcm=Buffer.from(results.pcm,'base64')
    const header=Buffer.alloc(44)
    header.write('RIFF');header.writeUInt32LE(pcm.length+36,4);header.write('WAVEfmt ',8);header.writeUInt32LE(16,16)
    header.writeUInt16LE(1,20);header.writeUInt16LE(2,22);header.writeUInt32LE(44100,24);header.writeUInt32LE(176400,28)
    header.writeUInt16LE(4,32);header.writeUInt16LE(16,34);header.write('data',36);header.writeUInt32LE(pcm.length,40)
    process.stdout.write('data:audio/wav;base64,'+Buffer.concat([header,pcm]).toString('base64'))
  }else{
    console.log(JSON.stringify(results.speech))
    for(const row of results.totals){
      const {mode,hz,total,voice,fight,estimate}=row
      console.log(hz,mode,JSON.stringify({peak:total.peak,estimate,voice:voice.speech,round:fight.avg,crest:fight.crest,mono:fight.mono}))
      if(mode==='mute')assert.equal(total.peak,-120)
      else{
        assert.ok(total.peak<-.45&&estimate<-.2)
        assert.ok(voice.speech>-38&&voice.speech< -9)
        if(mode!=='solo')assert.ok(fight.crest>6&&fight.mono>fight.avg-3)
      }
    }
    if(all)assert.equal(Object.values(results.speech).reduce((n,v)=>n+v.n,0),clips.length)
  }
}finally{await browser.close()}
