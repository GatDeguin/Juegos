// Flujo real del torneo con desenlaces forzados, en un perfil aislado.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
  const p=await b.newPage({offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,450))})
  await p.addInitScript(()=>{
    let seed=1511
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  })
  await p.goto(pathToFileURL(process.argv[2]||'docs/Liza.html').href+'#quieto')
  await p.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  const result=await p.evaluate(()=>{
    const check=(ok,msg)=>{if(!ok)throw Error(msg)}
    const saved=store.get()
    for(let i=1;i<7;i++){
      saved.run={...START(),i,pts:847,weapon:'armas'}
      delete saved.run.tour
      Game.menu()
      check(Game.rival().name===RIVALS[i].name&&Game.run.pts===847&&Game.run.weapon==='armas','Partida anterior '+i)
    }
    Game.run=START();Game.modo='torneo';input.mode='mouse';Game.fight()
    const names=[]
    for(let i=0;i<TOUR.length;i++){
      const spec=Game.en.spec
      check(Game.st==='intro'&&Game.run.i===i&&$('#ronda').textContent.includes((i+1)+' de '+TOUR.length),'Introducción '+i)
      check(i===0||spec.skill>RIVALS[TOUR[i-1]].skill,'Progresión '+i)
      names.push(spec.name)
      if(i===5||i===8){
        const p=Game.pts,g=Game.en.ge
        Game.end(false);Game.after();Game.menu();Game.fight()
        check(Game.en.ge===g&&Game.en.spec.skill<spec.skill&&Game.pts===p&&Game.en.spec.name===spec.name,'Reintento '+i)
      }
      Game.st='fight';Game.en.set('guardia')
      for(let k=0;k<7;k++)Game.tick(1/60,k*1000/60)
      Game.en.attack(Game.pl)
      check(Game.en.A&&Game.en.p.every(v=>Number.isFinite(v.lengthSq())),'Ataque '+i)
      Game.end(true);Game.after()
      if(i<TOUR.length-1){
        check(Game.st==='loot'&&$('#lstats').textContent.includes(RIVALS[TOUR[i+1]].name),'Botín '+i)
        $('#items button').click()
        check(store.get().run.i===i+1&&store.get().run.tour===2,'Guardado '+i)
      }
    }
    check(Game.st==='champ'&&saved.run===null&&saved.logros.liza&&$('#ctext').textContent.includes(TOUR.length+' rivales'),'Campeón')
    return {names,record:saved.rec.torneo}
  })
  assert.equal(new Set(result.names).size,13)
  assert.ok(result.record>0)
  assert.deepEqual(errors,[])
  console.log(result)
}finally{await b.close()}
