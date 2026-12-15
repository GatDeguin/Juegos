import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome',args:['--enable-unsafe-swiftshader']})
fs.mkdirSync('qa',{recursive:true})
const errors=[]
try{
  for(const [id,name] of Object.entries({pu:'Pulso',ve:'VectorZero-Webcam',vu:'Vuelo-Salvaje-Webcam'})){
    const page=await browser.newPage({viewport:{width:1152,height:648}})
    const photo=async label=>page.screenshot({path:'qa/'+id+'-'+label+'.jpg',quality:91})
    page.on('pageerror',e=>{errors.push(e);console.error(id,e.stack?.slice(0,500))})
    page.on('console',m=>{
      if(m.type()==='error'&&/shader|GL_INVALID|TypeError/i.test(m.text()))errors.push(m.text().slice(0,320))
    })
    await page.goto(pathToFileURL('docs/'+name+'.html').href+'#qa')
    await page.waitForFunction(()=>window.storyTest&&document.querySelector('#ui button'))
    const counts=await page.evaluate(async()=>{
      let voices=0
      for(const line of [...CHAPTERS.flatMap(s=>s.lines),...Object.values(RADIO)]){
        const track=new Audio(line.audio)
        await new Promise((ok,fail)=>{track.onloadedmetadata=ok;track.onerror=fail;track.load()})
        if(track.duration>0&&(!line.time||Math.abs(track.duration-line.time)<.065))voices++
      }
      return {voices,expected:CHAPTERS.flatMap(s=>s.lines).length+Object.keys(RADIO).length}
    })
    assert.equal(counts.voices,counts.expected)
    await page.evaluate(()=>{storyTest.story.progress.seen[0]=true;storyTest.start(0)})
    if(id==='pu'){
      await page.evaluate(()=>storyTest.story.options.pov=2)
      await page.waitForFunction(()=>storyTest.story.stage.gloves?.[0].root.visible)
      await page.waitForTimeout(450)
      await photo('guante')
      const stats=await page.evaluate(()=>{
        const f=pulso.fight
        f.player.stamina=30
        f.open=15;f.strike();f.open=15;f.strike()
        return [f.player.stamina,f.streak,f.events.some(e=>e.kind==='flow')]
      })
      assert.deepEqual(stats,[50,2,true])
    }
    if(id==='ve'){
      await page.waitForFunction(()=>storyTest.game.e.phase==='open'&&storyTest.game.e.actors.filter(p=>p.k<20&&p.age>0).length>=2)
      const state=await page.evaluate(()=>{
        const e=storyTest.game.e
        e.fire(e.panels[0])
        const charged=e.charged
        for(let i=0;i<17;i++)e.update()
        e.fire(e.actors.find(a=>a.k<20&&a.age>0).pos)
        return [e.panels[0].broken,charged,e.charged,e.events.some(a=>a.name==='cascade')]
      })
      assert.deepEqual(state,[true,true,false,true])
      await page.waitForTimeout(78)
      await photo('enlace')
    }
    if(id==='vu'){
      await page.waitForFunction(()=>storyTest.game.stage==='live')
      const score=await page.evaluate(()=>{
        const r=storyTest.game
        r.steady=.21;r.focus=0;r.fire(0)
        return r.score
      })
      assert.ok(score>=165)
      await page.waitForFunction(()=>!!localStorage.getItem('juegos.vu.foto.0'))
      const picks=await page.evaluate(()=>{
        const w=qa.world
        return w.current.map(b=>qa.hit(w.coords(b)))
      })
      assert.deepEqual(picks,[-1,1])
      await page.evaluate(()=>storyTest.story.album())
      await page.waitForSelector('#studio .prints a img')
      await photo('album')
      await page.keyboard.press('Escape')
    }
    const stats=await page.evaluate(async id=>{
      const {story,world}=storyTest
      const r=world.renderer||world.gl
      const draw=()=>new Promise(resolve=>requestAnimationFrame(resolve))
      const start=await draw()
      for(let j=0;j<30;j++)await draw()
      const fps=Math.round(31000/((await draw())-start))
      const gl=r.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
      const result={...story.stage.fx.lens.stats,fps,gpu:debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):'WebGL2'}
      story.options.cinematic=false
      await draw()
      story.options.cinematic=true
      const chapters=CHAPTERS
      let frames=0
      for(const scene of chapters.slice(1)){
        if(scene===chapters.at(-1))story.end(()=>{})
        else storyTest.start(scene.no)
        for(const line of scene.lines){
          if(story.cut?.line.who!==line.who||story.cut?.scene.no!==scene.no)throw Error('Bad scene '+scene.no)
          story.cut.elapsed=story.cut.duration*.51
          story.frame();frames++
          story.cut.elapsed=story.cut.duration+2
          story.frame()
        }
      }
      return {...result,frames,finished:story.progress.finished}
    },id)
    console.log(id,counts,stats)
    assert.ok(stats.finished)
    await page.evaluate(()=>{
      const {story}=storyTest
      story.progress.finished=false
      story.end(()=>{})
      const last=CHAPTERS.at(-1)
      for(let j=1;j<last.lines.length;j++){story.cut.elapsed=story.cut.duration+2;story.frame()}
      story.cut.elapsed=story.cut.duration*.66;story.frame()
    })
    await photo('final')
    await page.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
