// Se ejecuta en el mismo paso fijo y con las mismas hojas que resuelven los tocados.
export function exchange(T,q,hero,rival,own,other,settings){
  const V=T.Vector3,smooth=T.MathUtils.smoothstep
  const tell=[.55,.405,.29],windowLength=[.88,.73,.58]
  const attackPoint=new V(),velocity=new V(),axis=new V(),elbow=new V()
  const hint=document.createElement('div')
  hint.id='cruce'
  hint.hidden=true
  hint.setAttribute('role','status')
  document.getElementById('hud').appendChild(hint)
  function cue(text='',positive=false,ratio=1){
    if(hint.textContent!==text){
      hint.textContent=text
      hint.hidden=!text
      hint.classList.toggle('turno',positive)
    }
    if(text)hint.style.setProperty('--resto',ratio.toFixed(3))
  }
  function reset(){
    q.lost=false
    q.parried=null
    Object.assign(q.ai,{t:0,react:0,distT:0,committed:false,lunged:false,lunged2:false,engT:0})
    hero.control=null
    cue()
  }
  function track(input,active){
    q.lost=!!(active&&input?.camera&&!input.tracked&&!q.lockout)
    if(q.lost){cue('En pausa · Mostrá el brazo armado');return false}
    if(!active||q.lockout)cue()
    hero.control=input?.camera&&input.tracked?input:null
    hero.root.x=hero.control?.lean||0
    return true
  }
  // Pole vector projected on the plane normal to the upper arm–wrist axis.
  // Fade to the resting bend near extension, where the projection vanishes.
  function pole(fencer,shoulder,target,inverse,rest){
    const c=fencer.control
    if(!c||!c.pole)return rest
    axis.subVectors(target,shoulder).normalize()
    elbow.copy(c.elbow).applyMatrix3(local.getNormalMatrix(inverse))
    elbow.addScaledVector(axis,-axis.dot(elbow))
    const k=c.pole*smooth(elbow.length(),.022,.088)
    return rest.normalize().lerp(elbow.normalize(),k)
  }
  const local=new T.Matrix3()
  function free(fencer,b,inverse,ik,arm,forearm){
    const c=fencer.control
    if(!c||c.freeWeight<.002)return
    local.getNormalMatrix(inverse)
    const target=axis.copy(c.freeHand).applyMatrix3(local).add(b.shL)
    const bend=elbow.copy(c.freeElbow).applyMatrix3(local)
    const p=b.elL.clone(),w=b.wrL.clone()
    ik(b.shL,target,arm,forearm,bend,p,w)
    b.elL.lerp(p,c.freeWeight)
    b.wrL.lerp(w,c.freeWeight)
  }
  // For an interrupted lunge, enter the recovery curve at the same reach.
  function withdraw(op){
    if(op.lungeT>=0&&op.lungeT<.46){
      const x=.5-Math.sin(Math.asin(2*op.lunge-1)/3)
      op.lungeT=.46+.45*x
    }
  }
  function bind(hit,dt,base,dir){
    const a=q.ai,pl=q.pl,op=q.op
    if(!hit||q.state!=='fight'||q.hits.length||a.mode==='open'||q.lost)return
    // Actual transverse motion at the contact, excluding solver penetration
    // correction. A sustained slide must not grant a fresh right of way.
    const arm=.045+own.len*hit.ua
    velocity.subVectors(base,pl.prevBase).addScaledVector(dir,arm)
      .addScaledVector(pl.prevDir,-arm).divideScalar(dt)
    const sideSpeed=Math.hypot(velocity.x,velocity.y)
    const attacking=a.mode==='attack'||a.mode==='riposte'
    if(a.mode==='parry'&&hit.ub<.68&&hit.ua>.3&&hit.speed>.12){
      q.priority=q.parried='op';q.prioT=q.t
      a.mode='riposte';a.t=0;a.lunged2=false;op.attackT=q.t
      pl.angVel.y-=3.4*(Math.sign(hit.normal.x)||1)
      return
    }
    if(!(sideSpeed>.32||attacking&&hit.ub>.22&&hit.speed>.08))return
    const sign=Math.abs(velocity.x)>.23?Math.sign(velocity.x):
      Math.abs(hit.normal.x)>.25?-Math.sign(hit.normal.x):Math.sign(other.tip().x)||-1
    const strength=T.MathUtils.clamp(.8+.08*sideSpeed+.22*(hit.ub-hit.ua),.66,1.18)
    Object.assign(a,{mode:'open',t:0,side:sign,power:strength,
      duration:windowLength[settings.difficulty]*strength,contact:hit.point.clone(),
      from:op.aim.clone(),cool:1.65,react:0,engage:0})
    q.priority=q.parried='pl';q.prioT=q.t
    withdraw(op)
    op.attackT=-9
    op.angVel.y+=sign*3.25*strength
    op.offV.x+=sign*.68*strength
    op.offV.y-=.23
    pl.angVel.y+=sign*.7
    cue('Hoja desviada · Respondé al peto',true)
  }
  function plan(dt){
    const a=q.ai,op=q.op
    if(q.state!=='fight'){cue();return}
    if(a.mode==='windup'){
      const x=Math.min(1,a.t/tell[settings.difficulty])
      const load=Math.sin(Math.PI*x)
      const gain=1-Math.exp(-46*dt)
      op.hand.y+=.25*gain*load
      op.hand.z+=.11*gain*load
      // Cargar el brazo a la altura de la línea elegida y, antes del
      // fondo, ofrecer el tercio débil al cruce en vez de esconderlo.
      op.aim.x+=load*(a.line?.27:-.23)
      op.aim.y+=load*(a.line?-.11:.22)
      op.want=0
      cue(a.line?'Ataque bajo · Desviá la hoja':'Ataque alto · Desviá la hoja',false,1-x)
      if(x>=1){a.mode='attack';a.t=0}
    }else if(a.mode==='open'){
      const k=smooth(a.t,0,.075)*(1-smooth(a.t,a.duration,a.duration+.29))
      op.want=0
      op.aim.lerp(a.from,1-smooth(a.t,0,.09))
      op.aim.x+=a.side*1.62*k
      op.aim.y-=.36*k
      op.hand.x-=a.side*.16*(1-Math.exp(-46*dt))*k
      op.hand.y-=.054*(1-Math.exp(-46*dt))*k
      op.roll+=a.side*.78*Math.min(1,dt*12)*k
      op.up.set(Math.sin(op.roll),Math.cos(op.roll),0)
      if(a.t<a.duration)cue('Hoja desviada · Respondé al peto',true,1-a.t/a.duration)
      else{
        cue()
        if(a.t>=a.duration+.29){
          a.mode='retreat';a.t=0;a.cool=1.05+Math.random()
          if(q.priority==='pl'&&q.prioT<q.t-a.duration){
            q.priority=q.parried=null
          }
        }
      }
    }else{
      // Once committed, the point follows a line in world space. Stepping
      // back or leaning clear must work without making the torso invulnerable.
      if(a.mode==='attack'||a.mode==='riposte'){
        if(!a.committed||a.t<dt*1.5){
          attackPoint.copy(op.aim)
          a.committed=true
        }
        op.aim.copy(attackPoint)
      }else a.committed=false
      cue()
    }
  }
  // Pavonado en la hoja propia con dos filos bruñidos. El canto viaja con
  // la pronación, sin alterar la malla de la colisión ni dibujar un retículo.
  const steel=own.mesh.material.clone()
  own.mesh.material=steel
  steel.color.setHex(0x1e3656)
  steel.metalness=.77
  steel.roughness=.33
  steel.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 foilUV;\n'+s.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nfoilUV=uv;')
    s.fragmentShader='varying vec2 foilUV;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float bevel = smoothstep(.62,.98,cos(12.56637*foilUV.x));
        float brush = sin(foilUV.x*50.2655+foilUV.y*8.)*.011;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74,.82,.86), bevel)+brush;`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor-.12*bevel+brush,.17,.48);`)
  }
  own.tape.material=own.tape.material.clone()
  own.tape.material.color.setHex(0x266997)
  return {reset,track,pole,free,bind,plan}
}
