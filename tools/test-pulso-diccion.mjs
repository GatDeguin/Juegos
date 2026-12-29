// node tools/test-pulso-diccion.mjs docs/Pulso.html [--optimize] [--all]
// Decode only the embedded dialogue. No live audio, capture or saved frames.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {chromium} from 'playwright'
import {articulate,diccion} from '../src/vision/diccion.mjs'

const source=process.argv.slice(2).find(k=>!k.startsWith('--'))||'docs/Pulso.html'
const all=process.argv.includes('--all'),optimize=process.argv.includes('--optimize')
const html=fs.readFileSync(source,'utf8'),start=html.indexOf('CHAPTERS=[{"no":0')
assert.ok(start>0,'El archivo debe contener la historia de Pulso')
const scenes=JSON.parse(html.slice(start+9,html.indexOf(']}]',start)+3))
const clips=scenes.flatMap(({no,lines})=>lines.map((line,j)=>({no,j,...line})))
  .filter(({no,j})=>all||['0.1','0.2','0.3','0.5','0.6','1.1','1.2','1.3','5.2','5.3',
    '8.1','8.2','8.3','16.1','16.2','18.3','18.4','18.5'].includes(no+'.'+j))
assert.ok(clips.length>=18)
const still=()=>({open:0,round:0,energy:0})
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--disable-gpu-shader-disk-cache']})
let trials
try{
  const page=await browser.newPage({offline:true})
  await page.addScriptTag({type:'module',content:fs.readFileSync('src/vision/diccion.mjs','utf8')+
    '\nwindow.probe={speechTarget,diccion}'})
  await page.waitForFunction(()=>window.probe)
  trials=await page.evaluate(async clips=>{
    const {speechTarget,diccion}=window.probe
    const hz=48000,decoder=new OfflineAudioContext(1,1,hz)
    const trials=[]
    for(const {audio,no,j,who} of clips){
      const src=Uint8Array.from(atob(audio.split(',')[1]),x=>x.charCodeAt(0))
      const clip=await decoder.decodeAudioData(src.buffer),signal=clip.getChannelData(0)
      const pcm=new Uint8Array(256),cut={speechHz:hz,speechPCM:pcm,index:j,line:{who}}
      function read(time){
        const end=Math.round(time*hz)
        let power=0
        for(let i=0;i<pcm.length;i++){
          const sample=Math.min(255,Math.max(0,Math.floor(128+128*(signal[end+i-256]||0)*.69)))
          pcm[i]=sample
          power+=(sample-128)**2
        }
        cut.level=Math.min(1,Math.sqrt(power/256)/20)
        cut.t=cut.speechTime=time
      }
      const frames=[]
      for(let k=0;k<clip.duration*60+12;k++){
        const time=k/60
        // Non-causal reference: integrate 15 overlapping windows of the
        // decoded waveform. Allow one frame for the articulator to respond.
        let open=0,round=0,energy=0,sum=0
        for(let part=-7;part<=7;part++){
          read(time-.016+part*.005)
          const target=speechTarget(cut.level,pcm,hz)
          const weight=Math.exp(-.5*(part/3.9)**2)
          open+=target.open*weight;round+=target.round*weight;energy+=target.energy*weight
          sum+=weight
        }
        read(time)
        const goal=speechTarget(cut.level,pcm,hz)
        const pose=diccion(cut)
        const check=pose.open
        if(diccion(cut).open!==check)throw Error('Pose acumulada dos veces en un cuadro')
        frames.push([goal,{open:open/sum,round:round/sum,energy:energy/sum},{...pose}])
      }
      trials.push({no,j,who,frames})
    }
    return trials
  },clips)
}finally{await browser.close()}

// The last chapters remain outside the fit. Metrics are acoustic and
// temporal proxies, not a ground-truth recording of the actors' mouths.
const training=trials.filter(c=>c.no<8),control=trials.filter(c=>c.no>=8)
function score(data,k){
  let loss=0,n=0,raw=0,aperture=0,change=0,rawChange=0,peak=0,rawPeak=0
  for(const {frames} of data){
    const pose=still()
    let before=0,diff=0,previous=0,previousDiff=0
    for(const [goal,ref,live] of frames){
      const {open,round,energy}=k?articulate(pose,goal,1/60,k):live
      const dx=open-before
      const jitter=dx-diff
      change+=jitter**2
      peak=Math.max(peak,Math.abs(dx))
      const ox=goal.energy-previous
      rawChange+=(ox-previousDiff)**2
      rawPeak=Math.max(rawPeak,Math.abs(ox))
      previousDiff=ox
      previous=goal.energy
      raw+=(goal.energy-ref.open)**2
      aperture+=(open-ref.open)**2
      loss+=(open-ref.open)**2+.35*(round-ref.round)**2+.5*(energy-ref.energy)**2+
        .65*jitter**2+2*Math.max(0,Math.abs(dx)-.225)**2
      before=open;diff=dx;n++
    }
  }
  return {n,loss:Math.sqrt(loss/n),raw:Math.sqrt(raw/n),aperture:Math.sqrt(aperture/n),
    rawChange:Math.sqrt(rawChange/n),change:Math.sqrt(change/n),rawPeak,peak}
}
if(optimize){
  let k=[.016,.022,.021,.016],best=score(training,k).loss,wins=0
  console.log('Inicial',score(control,k))
  for(let i=0;i<100;i++){
    const step=.016*Math.pow(.937,i),prior=k
    for(let j=0;j<8;j++){
      const candidate=prior.slice(),axis=j>>1
      candidate[axis]=Math.max(.009,Math.min(.11,candidate[axis]+(j%2?step:-step)))
      const loss=score(training,candidate).loss
      if(loss<best){k=candidate;best=loss;wins++}
    }
  }
  console.log('100 vueltas, 800 candidatos',k,wins,score(control,k))
}
for(const who of ['Inés','Vega']){
  const group=control.filter(c=>c.who===who)
  const metrics=score(group)
  assert.ok(metrics.n>300)
  assert.ok(metrics.loss<.12&&metrics.peak<.41)
  assert.ok(metrics.aperture<metrics.raw*.45&&metrics.change<metrics.rawChange*.44)
  for(const {frames} of group){
    for(const [, ,p] of frames)assert.ok(p.open>=0&&p.open<=1&&p.energy>=0&&p.energy<=1&&Math.abs(p.round)<=1)
    assert.ok(frames.at(-1)[2].open<.025)
  }
  console.log(who,metrics)
}
const fixed={line:{who:'Inés'},index:2,t:0,level:.58}
assert.ok(diccion(fixed).open>0)
assert.deepEqual(diccion({...fixed,award:{}}),still())
fixed.index++;fixed.t+=.1;fixed.level=0
assert.equal(diccion(fixed).open,0)
fixed.index++;fixed.elapsed=0;fixed.speechTime=3.9;fixed.level=.88
assert.equal(diccion(fixed).open,0,'La voz anterior no pasa al siguiente interlocutor')
for(const fps of [15,24,30,60,90,120]){
  const clip={line:{who:'Inés'},index:1,level:0,t:0}
  diccion(clip)
  clip.level=.75
  for(let j=1;j<=fps;j++){
    clip.t=j/fps
    const mouth=diccion(clip)
    assert.ok(mouth.open>0&&mouth.open<.59&&mouth.energy<=.751)
  }
  assert.ok(Math.abs(diccion(clip).energy-.75)<1e-6)
  clip.level=0
  for(let j=1;j<=fps;j++){clip.t=1+j/fps;diccion(clip)}
  assert.ok(diccion(clip).open<1e-6)
}
const track={line:fixed.line,index:1,t:0,speechHz:48000,speechPCM:new Uint8Array(256)}
for(let i=0;i<track.speechPCM.length;i++)track.speechPCM[i]=128+Math.round(29*Math.sin(i*.093))
track.level=.88
for(let i=0;i<300;i++){track.t=i/60;diccion(track)}
assert.ok(diccion(track).open>.1&&Math.abs(diccion(track).round)>.02)
const ms=performance.now()
for(let i=300;i<10300;i++){track.t=i/60;diccion(track)}
const spent=performance.now()-ms
console.log('Clips',trials.length,'muestras',score(trials).n,'microsegundos por cuadro en Node',(spent*.1).toFixed(2))
