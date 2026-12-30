// Project every sample into the real reflection texture and count any UVs
// that would stretch its border. Control frames come from the shipping shader.
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const dense=process.argv.includes('--dense')
const portrait=process.argv.includes('--portrait')
const qa=process.env.RASANTE_FRAMES||'qa/rasante/lago'
const previous=process.env.RASANTE_BASE
const files=[...previous?[['A',path.join(previous,'Rasante-Offline.html')]]:[],['B','Rasante-Offline.html']]
const version=name=>createHash('sha256').update(fs.readFileSync(name)).digest('hex')
fs.mkdirSync(qa,{recursive:true})
const report={errors:[],runs:[],dense,portrait}
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--use-angle=d3d11']})
try{
 for(const [label,file] of files){
  const p=await b.newPage({viewport:portrait?{width:648,height:1152}:{width:1152,height:648},offline:true})
  p.on('pageerror',e=>report.errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(-450))})
  await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
  await p.goto(pathToFileURL(file).href+'?qa=1')
  const control=await p.evaluate(async({dense,portrait})=>{
   const q=__flight
   for(const k of ['sound','settings','quality','home','explore','lab','exp-lake'])q.act(k)
   await q.prepare(false)
   const {view,f}=q.current
   const rows=[]
   while(!f.done&&f.t<12){
    const s=f.s
    q.tick({turn:+(s>4155&&s<4175)-+(s>4200&&s<4220),dive:0})
    if(f.ticks%(dense?2:12)===0||f.ticks===449)rows.push(q.current.history.at(-1))
   }
   q.act('home')
   const lake=view.cam.parent.getObjectByName('RS-Lago')
   const mat=lake.material
   const canvas=view.engine.domElement
   const mask=document.createElement('canvas')
   mask.width=portrait?216:384;mask.height=portrait?384:216
   const ctx=mask.getContext('2d',{willReadFrequently:true})
   ctx.imageSmoothingEnabled=false
   window.freeze=(s,mode)=>{
    const frame=rows.find(r=>r.t>=s)
    view.render(frame,mode,true)
    return canvas.toDataURL('image/png').split(',')[1]
   }
   window.measure=()=>{
    view.resize('high')
    const test='uv=clamp(uv,.002,.998);'
    if(!mat.fragmentShader.includes(test))throw Error('Actualizar sonda de proyección')
    mat.fragmentShader=mat.fragmentShader.replace(test,[
     'if(any(lessThan(uv,vec2(.002)))||any(greaterThan(uv,vec2(.998))))gl_FragColor=vec4(.65,0.,.65,1.);',
     'else gl_FragColor=vec4(0.,.65,0.,1.);',
     'return;',test
    ].join('\n'))
    mat.needsUpdate=true
    const summary={}
    for(const mode of ['front','chase','pov']){
     const counts=[]
     for(const row of rows){
      view.render(row,mode,true)
      ctx.drawImage(canvas,0,0,mask.width,mask.height)
      const pix=ctx.getImageData(0,0,mask.width,mask.height).data
      let clipped=0,inside=0
      for(let i=0;i<pix.length;i+=4){
       const r=pix[i],g=pix[i+1],b=pix[i+2]
       if(r>135&&b>135&&r-g>70&&b-g>70)clipped++
       else if(g>135&&g-r>65&&g-b>65)inside++
      }
      counts.push({tick:Math.round(row.t*120),clipped,inside})
     }
     const sum=k=>counts.reduce((s,v)=>s+v[k],0)
     summary[mode]={samples:counts.length,clipped:sum('clipped'),inside:sum('inside'),worst:Math.max(...counts.map(v=>v.clipped)),counts}
    }
    return summary
   }
   return {done:f.done,splash:f.splash,crashes:f.crashes,trajectory:rows.map(r=>[r.s,r.x,r.y,r.t,r.gap])}
  },{dense,portrait})
  assert(control.done&&control.splash?.arm==='left'&&!control.crashes)
  for(const [s,mode] of [[3.4,'front'],[3.6,'front'],[3.74,'front'],[3.9,'front'],[4.6,'front'],[3.74,'chase'],[3.74,'pov']]){
   const data=await p.evaluate(([t,m])=>freeze(t,m),[s,mode])
   fs.writeFileSync(path.join(qa,label+'-'+mode+'-'+s+'.png'),Buffer.from(data,'base64'))
  }
  await p.setViewportSize(portrait?{width:432,height:768}:{width:768,height:432})
  const summary=await p.evaluate(()=>measure())
  report.runs.push({label,version:version(file),control,summary})
  for(const [k,v] of Object.entries(summary))console.log(label,k,v.samples,v.clipped,v.inside,v.worst)
  await p.close()
 }
 const a=report.runs[0],now=report.runs.at(-1)
 if(previous){
  assert.deepEqual(a.control,now.control)
  assert(a.summary.front.clipped>10000)
  assert(now.summary.front.clipped<a.summary.front.clipped*.04)
 }
 for(const pass of Object.values(now.summary)){
  assert(pass.inside>100000)
  assert.equal(pass.clipped,0)
 }
 assert.deepEqual(report.errors,[])
}finally{
 fs.writeFileSync(path.join(qa,'lago.json'),JSON.stringify(report,null,2))
 await b.close()
}
