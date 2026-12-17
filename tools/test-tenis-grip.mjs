// Barrer derecha, revés y saque en el mismo rig que se usa en el partido.
// Comparamos matrices de las mallas dibujadas, no solo los puntos de la IK.
export function checkGrip(){
  const t=window.__tenis,vec=(...v)=>new t.THREE_V(...v)
  let center=0,axis=0,minRadius=1,roll=0,poses=0,maxFingerGap=0
  const hands=[]
  for(const p of t.players){
    const v=p.v,original={...v},s=p.hs,face=p.side
    const racket=p.racket,grip=racket.userData.grip
    const side=p.hand==='right'?'R':'L'
    const rigs=[p.rig,p.povR].filter(Boolean)
    hands.push(side)
    const saved=p.rig.gripFrame
    p.rig.gripFrame=null
    let prev
    for(let i=0;i<=120;i++){
      const a=i*Math.PI/60,m=Math.sin(a),h=Math.max(0,-Math.cos(a))**6
      Object.assign(v,{rx:p.x+s*.92*m,ry:1.22+h*1.28,rz:p.z-face*.57,
        dx:s*.79*m,dy:.44+.54*h,dz:-face*(.49-.28*h),strain:Math.sin(a*7)*.86,contact:h})
      p.rig.lt-=1/60
      t._t.drawPlayer(p,1/60)
      racket.updateMatrixWorld(true)
      for(const r of rigs){
        r.g.updateMatrixWorld(true)
        const hand=r.hands.find(h=>h.side===side)
        if(!hand.fixed||r.hands.find(h=>h.side!==side).fixed)throw Error('Mano armada incorrecta')
        const o=hand.o
        const hub=racket.worldToLocal(o.getWorldPosition(vec()))
        const tip=racket.worldToLocal(o.localToWorld(vec(.05,0,0)))
        center=Math.max(center,hub.distanceTo(vec(0,-grip,0)))
        axis=Math.max(axis,tip.sub(hub).normalize().distanceTo(vec(0,1,0)))
        if(r===p.rig){
          const q=o.getWorldQuaternion(o.quaternion.clone())
          if(prev)roll=Math.max(roll,q.angleTo(prev))
          prev=q
        }
        if(i===0){
          const pos=o.geometry.attributes.position
          const closest=[1,1,1,1]
          for(let j=0;j<pos.count;j++){
            const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
            const rho=Math.hypot(y,z)
            minRadius=Math.min(minRadius,rho)
            if(y>.011){
              const k=Math.max(0,Math.min(3,Math.floor((x+.04)/.02)))
              closest[k]=Math.min(closest[k],rho)
            }
          }
          maxFingerGap=Math.max(maxFingerGap,...closest.map(r=>Math.abs(r-.019)))
        }
        poses++
      }
    }
    Object.assign(v,original)
    p.rig.gripFrame=saved
    t._t.drawPlayer(p,0)
  }
  if(!hands.includes('R')||!hands.includes('L')||poses!==484||!(center<.0001&&axis<.0001&&minRadius>.018&&maxFingerGap<.001&&roll<.35))
    throw Error('Agarre '+JSON.stringify({hands,poses,center,axis,minRadius,maxFingerGap,roll}))
  return {hands,poses,center,axis,minRadius,maxFingerGap,roll}
}
