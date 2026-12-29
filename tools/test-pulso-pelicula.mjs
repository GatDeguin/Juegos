// Full duration, no skips. Revisit the unlocked films in an ephemeral
// profile. The league fights and their score are deliberately not simulated.
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const file=process.argv.includes('--web')?'docs/Pulso.html':'Pulso.html'
const short=process.argv.includes('--breve')
const ids=short?[0,3,4,18]:Array.from({length:19},(_,i)=>i)
const browser=await chromium.launch({channel:'chrome',args:['--ignore-gpu-blocklist']})
try{
  const p=await browser.newPage({offline:true,viewport:{width:1280,height:720}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',e=>{if(e.type()==='error'&&!/Failed to load resource/.test(e.text()))errors.push(e.text().slice(-160))})
  await p.addInitScript(()=>{
    const save={version:1,cleared:18}
    localStorage.setItem('pulso.boxing.v1',JSON.stringify(save))
    localStorage.setItem('juegos.pu.historia',JSON.stringify({finished:true,seen:Object.fromEntries(Array.from({length:19},(_,k)=>[k,true]))}))
  })
  await p.goto(pathToFileURL(file).href+'#qa')
  await p.waitForFunction(()=>window.storyTest&&JuegosTV.ringArt().ready)
  await p.locator('[data-act="chapters"]').first().click()
  const before=await p.evaluate(()=>{
    const {story:s,world:w}=storyTest
    const q=window.q={lines:[],problems:[],party:0,draws:0,inserts:new Set()}
    const media=HTMLMediaElement.prototype,play=media.play
    const stamp=cut=>cut.scene.no+'.'+cut.index
    media.play=function(...args){
      if(s.cut&&!s.cut.award&&this.src===s.cut.line.audio){
        const row={id:stamp(s.cut),who:s.cut.line.who,start:performance.now(),ended:false}
        q.lines.push(row)
        this.addEventListener('playing',()=>row.sound=performance.now(),{once:true})
        this.addEventListener('ended',()=>row.ended=true,{once:true})
        this.addEventListener('error',()=>q.problems.push(['audio',row.id]),{once:true})
      }
      return play.apply(this,args)
    }
    const draw=w.draw
    const sub=document.querySelector('#speech'),txt=sub.querySelector('span'),who=sub.querySelector('strong')
    const sent=new Set(),warn=(id,problem)=>{
      const k=id+problem
      if(!sent.has(k)){sent.add(k);q.problems.push([id,problem])}
    }
    w.draw=function(...args){
      const out=draw.apply(this,args),cut=s.cut
      if(!cut)return out
      ++q.draws
      if(cut.award){
        if(+document.querySelector('#champion').style.opacity>.9)q.party++
        return out
      }
      const id=stamp(cut)
      if(!q.film||q.film.id!==id){
        q.film={id,first:performance.now()}
        q.rows.push(q.film)
        if(txt.textContent!==cut.line.es||who.textContent!==cut.line.who)warn(id,'subtítulos')
        const b=sub.getBoundingClientRect()
        if(b.left<0||b.right>innerWidth+1||b.bottom>innerHeight+1||b.height<4)warn(id,'encuadre')
        if(!w.scene.getObjectByName('Inés · entrenadora')?.visible)warn(id,'entrenadora')
        if(w.scene.getObjectByName('Banco del club')?.visible)q.inserts.add(id)
        if(cut.beforeSunrise&&!cut.corner&&(!w.inGym||w.harbor))warn(id,'hora del club')
      }
      q.film.gain=Math.max(q.film.gain||0,cut.level)
      return out
    }
    q.rows=[]
    return JSON.stringify(s.progress)
  })
  let count=0
  for(const n of ids){
    const size=await p.evaluate(n=>{
      if(storyTest.story.cut)throw Error('superposición')
      pulso.activate('chapter'+n)
      const s=storyTest.story.cut
      if(s.scene.no!==n)throw Error('orden de capítulos')
      return s.scene.lines.length
    },n)
    count+=size
    await p.waitForFunction(()=>!storyTest.story.active,null,{timeout:120000})
    const progress=await p.evaluate(()=>[q.rows.length,q.lines.length,q.lines.filter(l=>l.ended).length,q.draws])
    console.log('Escena',n,...progress)
  }
  const data=await p.evaluate(()=>{
    const unexpected=q.rows.filter((row,i)=>{
      const v=q.lines[i]
      return !v||v.id!==row.id||!v.ended||!v.sound||!row.gain||row.id.endsWith('.0')&&v.start<row.first
    }).map(x=>x.id)
    return {n:q.rows.length,spoken:q.lines.length,unexpected,problems:q.problems,party:q.party,inserts:[...q.inserts],
      before:JSON.stringify(storyTest.story.progress)}
  })
  console.log('Planos de objetos',data.inserts.join(' '),'título',data.party,'cuadros')
  if(data.problems.length)console.log(data.problems)
  assert.deepEqual(errors,[])
  assert.equal(data.before,before)
  assert.equal(data.spoken,count)
  assert.equal(data.n,count)
  assert.deepEqual(data.unexpected,[])
  assert.deepEqual(data.problems,[])
  assert.ok(data.party>0)
  assert.equal(data.inserts.length,short?2:11)
}finally{await browser.close()}
