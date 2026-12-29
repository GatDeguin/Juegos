// Poll the real controller mapping with a standard-layout virtual pad.
// No browser, camera, local storage or captures.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as physics from '../src/vision/ring.mjs'
import {GymCircuit,stations} from '../src/vision/gym-circuit.mjs'
import {HeavyBag} from '../src/vision/heavy-bag.mjs'
import {circuitSummary} from '../src/gym-coach.js'
const source=readFileSync(new URL('../src/base/pu.js',import.meta.url),'utf8')
const part=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to))
const device={index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
let connected=true,save
const nav={getGamepads:()=>connected?[device]:[]},story={options:{southpaw:false}}
const qe={playback:false},camera={status:'off'},reel={view:null}
const Y={easy:false,deadzone:.45,keys:['KeyJ','KeyK','KeyN','KeyM']}
const {Yr,puPunch,Input,zs,hd,dd,puPads}=new Function('JuegosTV','navigator','story','qe','Je','impactReel','Y','matchMedia','localStorage',
  part('var Ge =','var Uh =')+part('function puStickPunch','var Gc =')+
  part('var cd = "pulso.boxing.v1"','var jo =')+'return {Yr,puPunch,Input:$o,zs,hd,dd,puPads}')(
  {...physics,HeavyBag,GymCircuit},nav,story,qe,camera,reel,Y,()=>({matches:false}),
  {getItem:()=>save,setItem:(key,value)=>{save=value}})
const commands=[],input=new Input(Y,cmd=>commands.push(cmd))
const opts={mode:'arcade',rival:3,seed:41,seconds:30,rounds:1,duel:1,esquina:1,
  arm3d:1,contacto:1,impulse:1,respuesta:1,cuerpo:1,amague:1}
function poll(keys=[],x=0,y=0,play=true){
  device.buttons.forEach((b,i)=>b.pressed=keys.includes(i))
  device.axes[2]=x;device.axes[3]=y
  input.poll(play)
}
function next(...args){poll(...args);return input.tick()}
function punch(bits,lt=4){
  const hand=+(!!(bits&10)),low=!!(bits&12),arc=bits&~15
  const shoulder=low?[lt]:[]
  if(!arc||device.mapping!=='standard')
    return Y.easy?next([hand+(low?2:0)]):next([...shoulder,hand+2])
  const x=hand?1:-1
  return arc===512?next(shoulder,x,0):next(shoulder,x*.707,arc===1024?-.707:.707)
}
let variants=0
const masks=new Set()
for(const southpaw of [false,true])for(const easy of [false,true])for(const deadzone of [.25,.45,.65]){
  Object.assign(Y,{easy,deadzone})
  story.options.southpaw=southpaw
  for(let n=1;n<=10;n++)for(const low of n<=6?[false,true]:[n>8]){
    const f=qe.f=new Yr({...opts,southpaw})
    f.resume();f.enemy.high=low
    input.clear()
    assert.equal(next(),0)
    const wanted=puPunch(n,low,southpaw),mask=punch(wanted,deadzone===.45?4:6)
    masks.add(mask)
    assert.equal(mask,wanted)
    assert.ok(puPads.stick.stroke(mask))
    f.step(mask)
    for(let j=0;j<11;j++)f.step(next())
    assert.deepEqual([f.stats.thrown,f.stats.landed,f.duel.last.technique,f.duel.last.high,f.duel.last.side],
      [1,1,wanted&~15,!low,wanted&10?1:-1])
    variants++
  }
}
assert.equal(masks.size,16)
Y.easy=false;Y.deadzone=.45
const f=qe.f=new Yr(opts)
f.resume()
assert.equal(next(),0)
assert.equal(next([],0,.97),0)
assert.equal(next([],.71,.71),0,'Diagonal al volver del eje vertical')
assert.equal(next(),0)
for(let i=0;i<15;i++)assert.equal(next([],i%2?.45:-.51,.1),0,'Deriva')
poll([],1,0);poll([],.7,-.7);poll([],0,0)
assert.equal(input.tick(),514,'Pulso breve entre dos pasos')
assert.equal(input.tick(),0)
assert.equal(next([],-1,0),513)
for(let i=0;i<36;i++)assert.equal(next([],.71,-.71),0,'Repetición sin centrar')
next()
assert.equal(next([11],-.8,-.7),16384)
assert.equal(next([],-1,0),0,'Amague con R3')
next()
assert.equal(next([5],1,0),256)
assert.equal(next([7]),128)
assert.equal(next([12]),128)
assert.equal(next([13]),64)
assert.equal(next([14]),16)
assert.equal(next([15]),32)
next([9]);assert.deepEqual(commands,['pause'])
input.clear()
next([],1,0,false);assert.equal(next([],1,0),0,'Palanca sostenida al reanudar')
for(const [object,key,value] of [[qe,'playback',true],[reel,'view',{}],[camera,'status','ready'],[f,'state','count'],[f,'state','intro']]){
  const old=object[key]
  next();object[key]=value
  assert.equal(next([],-1,0),0)
  object[key]=old
  assert.equal(next([],-1,0),0)
}
next();poll([],1,0);input.pending=1025
assert.equal(input.tick(),1025,'La palanca contaminó el golpe de teclado')
next();poll([],1,0);connected=false
assert.equal(next(),0)
assert.equal(commands.at(-1),'disconnected')
connected=true
next()
// Every station can be finished from the available buttons. Standard
// stick users must still produce the right arc in full-technique mode.
let sessions=0
for(const mapping of ['standard',''])for(const simple of [false,true])for(const southpaw of [false,true])
for(const exercise of stations){
  device.mapping=mapping
  Y.easy=simple
  const f=qe.f=new Yr({mode:'bag',exercise,simple,southpaw,rival:0,contacto:1,arm3d:1})
  const b=f.bag,c=b.circuit
  input.clear()
  for(let i=0;i<20;i++)f.step(next())
  while(!c.completed&&b.frame<7300&&c.errors<3){
    if(c.goal)f.step(b.frame<Math.max(c.ready+22,c.due-7)?next():punch(c.goal.bits))
    else{
      const side=c.action==='d'?c.rebound.exit||-1:c.action==='l'?-1:c.action==='r'?1:0
      f.step(next([7,side<0?14:side>0?15:c.action==='b'?13:-1]))
    }
  }
  const label=JSON.stringify({mapping,simple,southpaw,exercise,goal:c.goal,info:c.info})
  assert.equal(c.wins,3,label)
  assert.equal(c.errors,0,label)
  const assisted=!mapping&&['pads','shadow','combos'].includes(exercise)
  assert.equal(circuitSummary(b,es=>es,[]).row[10],Number(simple||assisted),label)
  sessions++
}
for(const mapping of ['standard','']){
  device.mapping=mapping;Y.easy=false
  const b=(qe.f=new Yr({mode:'bag',exercise:'combos',rival:0})).bag
  b.circuit.goal={technique:512}
  assert.equal(next([2]),mapping?1:513)
  input.keyboard=2
  assert.equal(next(),2)
  input.keyboard=0
  b.guide={bits:1026}
  assert.equal(next([3]),1026)
  input.taps.set(1,1)
  assert.equal(next(),1)
  input.clear()
}
const tape=new zs(opts),list=[...masks]
for(let i=0;i<3000&&!tape.done;i++)tape.tick(i%37===0?list[i/37%list.length]:0)
assert.ok(tape.done)
tape.commit(hd())
story.options.southpaw=!story.options.southpaw
assert.ok(dd(hd().replay))
assert.ok(list.every(mask=>tape.tape.keys.some(row=>row[1]===mask)))
console.log(variants,'golpes en ambas guardias y tres zonas muertas,',sessions,'circuitos, asistencia por origen y repetición completa OK.')
