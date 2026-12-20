import assert from 'node:assert/strict'
import {Match,cleanNames} from '../src/golf/partida.mjs'
import {loadSaved,saveAll,DEFAULT_LOOK,OPTIONS} from '../src/golf/guardado.mjs'

const game=(n,mode)=>new Match({players:Array.from({length:n},(_,i)=>({name:'J'+(i+1)})),mode,pars:[4,3,4]})

export function checkMatch(){
 { // sola o solo: el turno vuelve siempre a la misma persona
  const m=game(1);m.startHole(0);m.save({},1,120);assert.equal(m.next(),0);m.finish(4);assert.equal(m.next(),-1);assert.equal(m.mode,'golpes')
 }
 { // salen todos y después juega quien está más lejos
  const m=game(3);m.startHole(0);assert.equal(m.current,0)
  m.save({},1,80);assert.equal(m.next(),1);m.save({},1,150);assert.equal(m.next(),2);m.save({},1,100)
  assert.equal(m.next(),1);m.save({},2,20);assert.equal(m.next(),2)
 }
 { // quien embocó o llegó al máximo no vuelve a jugar el hoyo
  const m=game(2);m.startHole(0);m.finish(11);assert.equal(m.next(),1)
  for(let s=1;s<5;s++){m.save({},s,200-s);assert.equal(m.next(),1)}
  m.finish(5);assert.equal(m.next(),-1);m.startHole(1);assert.equal(m.current,1)
  assert.deepEqual(m.players.map(p=>p.strokes),[0,0])
 }
 { // la penalidad queda en la tarjeta de quien la hizo
  const m=game(2);m.startHole(0);m.save({},2,190);m.next();assert.equal(m.player.strokes,0);m.save({},1,60)
  assert.deepEqual(m.players.map(p=>p.strokes),[2,1])
 }
 { // por golpes y por hoyos pueden tener ganadores distintos
  const cards=[[4,4,9],[5,5,4]]
  for(const [mode,who] of [['golpes','J2'],['hoyos','J1']]){
   const m=game(2,mode);for(let h=0;h<3;h++){m.startHole(h);for(let i=0;i<2;i++){m.current=i;m.finish(cards[i][h])}}
   assert.deepEqual(m.champions(),[who]);assert.ok(m.over)
  }
  const m=game(2);for(let h=0;h<3;h++){m.startHole(h);for(const i of [0,1]){m.current=i;m.finish(4)}}
  assert.deepEqual(m.champions(),['J1','J2']);assert.equal(m.winner(0),-1)
 }
 assert.deepEqual(cleanNames(['','  Ana ','ana','ANA',null]),['Jugador 1','Ana','ana 2','ANA 3','Jugador 5'])
 assert.equal(cleanNames(['<img src=x onerror=alert(1)>'])[0].length,14)
 assert.ok(cleanNames(['👩‍🦰'.repeat(20)])[0].length>0)
 // Guardado dañado, viejo o bloqueado
 const store=v=>({getItem:()=>v,setItem(){throw Error('lleno')}})
 for(const s of [store('{'),store('null'),store('[]'),store('{"players":5,"mode":7}'),store('{"players":[{"name":3,"look":{"pelo":"x","piel":"rojo","contextura":"NaN"}}]}'),{getItem(){throw Error('bloqueado')}},undefined]){
  const d=loadSaved(s);assert.ok(d.players.length>=1&&d.players.length<=4)
  for(const p of d.players){assert.equal(typeof p.name,'string');for(const [k,o] of Object.entries(OPTIONS))assert.ok(o.values.some(v=>v[0]===p.look[k]),k+' '+p.look[k]);assert.ok(Number.isFinite(p.look.contextura));assert.match(p.look.piel,/^#[0-9a-f]{6}$/i)}
  assert.doesNotThrow(()=>saveAll(d,s))
 }
 assert.ok(DEFAULT_LOOK.pelo)
 console.log('gf turnos, tarjetas, nombres y guardado OK')
}
if(process.argv[1]?.endsWith('test-golf-partida.mjs'))checkMatch()
