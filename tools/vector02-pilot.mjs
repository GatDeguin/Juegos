// Piloto de pruebas para la simulación y el HTML compilado. Sólo devuelve entradas.
export function pilot(g,route,cam){
  function point(g){
    const blockedByCivil=aim=>g.units.some(u=>{
      if(!u.friend||u.leave>1.2)return false
      const q=g.head(u),pad=g.gun.spread*q.d
      return Math.abs(aim.x-q.x)*q.d*16/9<u.r+pad+.22&&Math.abs(aim.y-q.y)*q.d<1.35+pad
    })
    const hostile=g.units.filter(u=>u.age>=0&&u.hp>0&&!u.friend&&!(u.kind==='boss'&&g.bossShield))
    hostile.sort((a,b)=>a.next-b.next)
    for(const p of g.projectiles){
      if(!p.thrown)continue
      const aim=g.mark(p)
      if(!blockedByCivil(aim)&&g.trace(aim)?.p===p)return aim
    }
    for(const u of hostile){
      const head=g.head(u)
      for(const y of [0,.11,.35,.54,-.087])for(const x of [0,.29,-.29]){
        const aim={x:head.x+x/(head.d*16/9),y:head.y+y/head.d}
        if(aim.x<0||aim.x>1||aim.y<0||aim.y>1||blockedByCivil(aim))continue
        const target=g.trace(aim)
        if(target?.u===u||target?.b||target?.fixture||target?.p)return aim
      }
    }
  }
    if(g.phase==='task'){
      const job=g.sector.job
      const index=job==='route'?route-1:job==='verify'?1:g.signed
      const aim=g.targets()[index]
      return {aim,cam,fire:!g.tracking&&!g.terminal&&!cam&&g.free&&g.actionTime>.45}
    }
    if(g.phase!=='fight')return {}
    if(!g.ammo[g.weapon]||g.projectiles.some(p=>!p.thrown&&!p.stray&&p.age>p.duration-.12))return {covered:true}
    if(g.cover>.015)return {}
    const aim=point(g)
    if(aim)return {aim,fire:g.weapon!==0||(!g.triggerHeld&&!g.burst&&g.cool<=0)}
    const friend=g.units.find(u=>u.friend&&!u.rescued)
    return friend&&!g.terminal?{aim:g.head(friend)}:{covered:g.projectiles.length>0}

}
