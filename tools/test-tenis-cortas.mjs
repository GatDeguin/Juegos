import assert from 'node:assert/strict'

// ONLY=te TENIS_CORTAS=1. Landmarks simulados a 30 Hz, con el integrador
// y la calibración reales del juego en Chrome. No requiere una cámara.
export async function testShortBalls(page){
 const result=await page.evaluate(async()=>{
  const t=window.__tenis
  t.stop()
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
  let seed=37
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function play({fps=60,ratio=1.16,delay=.30,surface='duro',start=-6,depth=2.2,spin=-207,aim=.78,x=0,offset=.32,assist=true,mode='single',slot=0,hand='right',lost=false,camRate=30,zoomHip=true}={}){
   const t=__tenis,{S,ball}=t
   Object.assign(S,{mode,surface,assist,diff:'normal',voice:false,wind:'sin',replays:false,hand0:hand,hand1:hand})
   t.startMatch()
   const pl=t._t.humans[slot],s=pl.side
   S.input='camera'
   const lm=Array.from({length:33},()=>({x:.5,y:.35,visibility:1}))
   const pose=(r=1,shoulder=r)=>{
    const sw=.17*shoulder,mx=(mode==='single'?.5:.26+slot*.48)+x*s*.7/8.23
    const q={mx,sy:.31,sw,lm}
    lm[0].y=.16
    for(const i of [11,12]){lm[i].x=1-mx+(i===11?-1:1)*sw/2;lm[i].y=.31}
    for(const i of [23,24]){lm[i].y=.31+.38*r;lm[i].visibility=zoomHip?1:.2}
    for(const i of [15,16]){lm[i].x=1-mx-(i===16?1:-1)*offset*sw/.651;lm[i].y=.31+(1.4-aim)*sw/(.651*.94)}
    t._t.applyPose(pl,q)
   }
   if(mode==='single'){
     S.toss={t0:S.gt,hitAt:0,p:t.players[1]}
     t._t.startCalib()
     if(S.toss||ball.live)throw Error('Se arrastró una jugada a la calibración')
     for(let i=0;i<150;i++){pose();t.tick(1,1/30)}
     if(!pl.sw0||S.phase!=='serve')throw Error('calibración fallida')
   }else{pl.sw0=.17;pose()}
   const sol=t.solveShot(x,1.14,start*s,x,depth*s,7.6,spin,0,.3)
   const opp=t.players.find(p=>p.side===-s)
   Object.assign(S,{phase:'rally',rally:2,hitstop:0,toss:null})
   document.querySelector('#hint').textContent=''
   Object.assign(ball,{x,z:s*start,y:1.14,vx:sol.vx,vy:sol.vy,vz:sol.vz,wx:sol.w.x,wy:sol.w.y,wz:sol.w.z,live:true,bounces:0,rolling:false,serve:false,wasServe:false,let:false,netHit:false,lastSide:-s,hitT:S.gt,hitter:opp})
   ball.stamp++;ball.pstamp++

   let closest=99,topSpeed=0,contact=null,land=null,net=false,sample=0
   for(let f=0;f<fps*5&&S.phase==='rally';f++){
    const sec=f/fps, r=1+(ratio-1)*Math.min(1,Math.max(0,(sec-delay)/.32))
    if(sec+1e-6>=sample&&(!lost||sec<.53)){pose(r);sample+=1/camRate}
    t.tick(1,1/fps)
    closest=Math.min(closest,Math.abs(pl.plane))
    topSpeed=Math.max(topSpeed,Math.abs(pl.vz))
    if(ball.hitter===pl){
     const b=t.predictPath(5)
     const point=b.find(q=>q.event===1)
     if(point)land=[+point.x.toFixed(2),+point.z.toFixed(2)]
     net=b.some(q=>q.event===2)
     const hit=pl.strike
     contact=[+sec.toFixed(3),+hit.z.toFixed(3),+hit.y.toFixed(3),hit.type]
     break
    }
   }
   return {surface,fps,ratio,start,depth,plane:+closest.toFixed(3),speed:+topSpeed.toFixed(2),contact,land,net}
  }
  const plays=[]
  for(const surface of ['duro','arcilla','pasto'])for(const fps of [30,60,120]){
   for(const start of [-11,-6,-3,-1.85])for(const depth of [1.5,2.2,3.6]){
    plays.push(play({surface,fps,start,depth,delay:start===-1.85?.18:.30}))
   }
  }
  // Variar lado, efecto, mano hábil, posición lateral y frecuencia del detector.
  const extra=[
   play({hand:'left'}),play({start:-3,ratio:1.35}),
   play({camRate:12,zoomHip:false}),play({depth:2.75,spin:-230,start:-5.3,x:1.25}),
   play({depth:1.95,start:-3.4,spin:-231,x:-1.3}),play({mode:'vs',slot:1})
  ]
  return {plays,extra,manual:play({assist:false,ratio:1.21,aim:1.08,offset:.08}),
   wide:play({assist:false,ratio:1.21,aim:1.08,offset:.6}),
   idle:play({ratio:1.03}),lost:play({lost:true}),late:play({delay:1.9})}
 })
 const {plays,extra,manual,idle,lost,late}=result
 function valid(r,side){
  assert.ok(r.contact&&r.land&&!r.net&&Math.abs(r.land[0])<=4.115&&
    r.land[1]*side<0&&Math.abs(r.land[1])<11.885,JSON.stringify(r))
  assert.ok(r.plane>=.819&&r.speed<=10.46)
 }
 for(const r of plays)valid(r,1)
 extra.forEach((r,i)=>valid(r,i===extra.length-1?-1:1))
 valid(manual,1)
 for(const r of [idle,lost,late,result.wide])assert.equal(r.contact,null)
 assert.equal(idle.plane,11.485)
 assert.ok(lost.plane>9)
 console.log('Tenis ·',plays.length,'dejadas a 30/60/120 Hz, variantes, sin ayuda, reposo, oclusión y reacción tardía OK')
}
